/* ============================================================
   Guess the Song — indovina il brano con ascolti incrementali.
   Static HTML/CSS/JS. Data: iTunes Search/Lookup API (no key).
   Audio: Web Audio API (sample-accurate snippets), HTMLAudio fallback.
   ============================================================ */
"use strict";

/* ------------------------------------------------------------
   Config
   ------------------------------------------------------------ */
const COUNTRY = "IT";
const STEPS = [0.1, 0.5, 2, 6, 15, 30];         // seconds unlocked at each attempt (the last one is the whole 30 s preview)
const WORTH = [1000, 800, 650, 500, 350, 200];  // points for a right answer at each attempt
const MAX_GUESSES = STEPS.length;               // one row per attempt: a skip or a wrong guess unlocks the next snippet
const MAX_T = STEPS[STEPS.length - 1];
const MAX_POINTS = WORTH[0];
const TOP_PER_ARTIST = 14;      // only an artist's best-known songs are eligible
const LOOKUP_CHUNK = 6;         // artists per iTunes lookup request (requests run in parallel)
const LOOKUP_LIMIT = 40;        // songs per artist per lookup (server time grows with it)
const HISTORY_KEY = "gts.history.v2";
const PREFS_KEY = "gts.prefs.v2";
const BEST_KEY = "gts.best.v2";
const CACHE_PREFIX = "gts.artist.v2.";
const CACHE_TTL = 1000 * 60 * 60 * 24 * 3;

const ERAS = [
  { id: "60s", label: "Anni '60", code: "6", year: [1955, 1969] },
  { id: "70s", label: "Anni '70", code: "7", year: [1970, 1979] },
  { id: "80s", label: "Anni '80", code: "8", year: [1980, 1989] },
  { id: "90s", label: "Anni '90", code: "9", year: [1990, 1999] },
  { id: "00s", label: "Anni 2000", code: "0", year: [2000, 2009] },
  { id: "10s", label: "Anni 2010", code: "1", year: [2010, 2019] },
  { id: "20s", label: "Anni 2020", code: "2", year: [2020, 2029] },
];
const GENRES = [
  { id: "p", label: "Pop" },
  { id: "r", label: "Rock" },
  { id: "h", label: "Hip-hop" },
  { id: "e", label: "Dance" },
  { id: "s", label: "R&B" },
  { id: "d", label: "Disco" },
  { id: "i", label: "Italiana" },
];
const SIZES = [5, 10, 20, 30];
const YEAR_MIN = 1955;
const YEAR_MAX = new Date().getFullYear();

/* ------------------------------------------------------------
   Small utilities
   ------------------------------------------------------------ */
const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtInt = (n) => Math.round(n).toLocaleString("it-IT");
const fmtSec = (s) => (s < 1 ? s.toLocaleString("it-IT", { minimumFractionDigits: 1 }) : String(s)) + " s";

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function stripAccents(s) { return (s || "").normalize("NFD").replace(/[̀-ͯ]/g, ""); }
function store(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } }
function load(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } }

/* ------------------------------------------------------------
   Title / artist normalisation
   ------------------------------------------------------------ */
// Text inside brackets or after " - " that marks a variant of the song.
function qualifiers(name) {
  const q = [];
  (name || "").replace(/[\(\[]([^\)\]]*)[\)\]]/g, (_, inner) => { q.push(inner); return ""; });
  const dash = (name || "").split(/\s+[-–—]\s+/);
  if (dash.length > 1) q.push(dash.slice(1).join(" "));
  return q.join(" | ").toLowerCase();
}
const RE_BAD_QUAL = /\b(live|unplugged|remix|rmx|re-?mix|acoustic|acustic|instrumental|strumentale|karaoke|a ?cappella|acapella|demo|reprise|interlude|skit|intro|outro|commentary|rehearsal|session|mixed|medley|megamix|sped up|slowed|nightcore|orchestral|symphonic|piano version|spanish version|versione spagnola|english version|(?:club|dub|dance|extended|dj|house|vocal|virgin|extra|night|garage|vip|12") mix|extended|dub|vip|rework|re-?recorded|taylor's version)\b/;
const RE_BAD_COLLECTION = /karaoke|tribute|in the style of|originally performed|made famous|\blive (at|in|from|on|aus|a|al|dal)\b|\(live\)|\[live\]|unplugged|- live\b|lullaby|ninna nanna|8-bit|piano tribute/i;
const OK_MIX = new Set(["single", "album", "original", "radio", "mono", "stereo", "7\"", "lp", "main", "edit", "remastered", "2009", "2011", "2012", "2014", "2015", "2017", "2018", "2019", "2021", "2022", "2023"]);
function isBadVersion(t) {
  const q = qualifiers(t.trackName);
  if (q && RE_BAD_QUAL.test(q) && !/taylor's version/.test(q)) return true;
  // any "<something> mix" except the ones that mean the standard recording
  for (const m of q.matchAll(/([\w"']+) mix\b/g)) if (!OK_MIX.has(m[1])) return true;
  if (RE_BAD_COLLECTION.test(t.collectionName || "")) return true;
  if (/^live\b/i.test(t.collectionName || "")) return true;
  if (/karaoke|originally performed|made famous|in the style of/i.test(t.trackName || "")) return true;
  if (/^\s*(intro|outro|interlude|skit|prelude|reprise)\b/i.test(t.trackName || "")) return true;
  if (/\s\/\s/.test(t.trackName || "")) return true;
  if (/\b(remix|rmx|live version|acoustic version)\b/i.test(t.trackName || "")) return true;   // mash-ups and medleys: "Song A / Song B"
  return false;
}
// Comparable title: no brackets, no " - Remastered", no feat., no punctuation.
function titleKey(name) {
  let s = stripAccents(name).toLowerCase();
  s = s.replace(/[\(\[][^\)\]]*[\)\]]/g, " ");
  s = s.split(/\s+[-–—]\s+/)[0];
  s = s.replace(/\b(feat|ft|featuring)\b\.?.*$/, " ");
  s = s.replace(/^\s*the\s+/, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "");
  return s;
}
// Display title: keep meaningful parentheses, drop remaster/version/feat noise.
const RE_NOISE = /\b(remaster(ed)?|rimasterizzat[oa]|version|versione|radio edit|edit|mono|stereo|deluxe|bonus track|\d{4}|mix|from .*|feat\.?|ft\.?|featuring|with)\b/i;
function cleanTitle(name) {
  let s = (name || "").replace(/\s*[\(\[]([^\)\]]*)[\)\]]/g, (m, inner) => (RE_NOISE.test(inner) ? "" : m));
  s = s.replace(/\s+[-–—]\s+.*(remaster|version|edit|mono|stereo|mix|live).*$/i, "");
  return s.trim() || name;
}
// Primary act of an artist credit ("Bob Marley & The Wailers feat. X" -> "bob marley and the wailers").
function artistTokens(name) {
  return stripAccents(name).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
}
function artistKey(name) {
  const lower = stripAccents(name).toLowerCase();
  const primary = lower.split(/\s*(?:,|;|\bfeat\.?|\bft\.?|\bfeaturing\b|\bwith\b|\bvs\.?|\bx\b)\s/)[0];
  return artistTokens(primary).filter((w) => w !== "the").join("");
}
// Does a credit start with the given act as a whole word sequence?
function creditStartsWith(credit, act) {
  const c = artistTokens(credit), a = artistTokens(act);
  if (!a.length || c.length < a.length) return false;
  for (let i = 0; i < a.length; i++) if (c[i] !== a[i]) return false;
  if (c.length === a.length) return true;
  return ["and", "feat", "ft", "featuring", "with", "x", "vs"].includes(c[a.length]);
}
function sameArtist(a, b) {
  const ka = artistKey(a), kb = artistKey(b);
  return !!ka && (ka === kb || creditStartsWith(a, b) || creditStartsWith(b, a));
}
// Guests that iTunes keeps in the title: "I Need a Doctor (feat. Eminem & Skylar Grey)".
function featuredIn(trackName) {
  const m = (trackName || "").match(/[\(\[]\s*(?:feat\.?|ft\.?|featuring|with|con)\s+([^\)\]]+)[\)\]]|\s[-–—]?\s*(?:feat\.|ft\.|featuring)\s+(.+)$/i);
  if (!m) return [];
  return (m[1] || m[2]).split(/\s*(?:,|&|\band\b|\be\b|\bx\b)\s*/i).map((x) => x.trim()).filter((x) => x.length > 1);
}
// Full credit: main act plus title guests not already named in it.
function fullCredit(artistName, trackNames) {
  const guests = [];
  for (const n of trackNames) for (const g of featuredIn(n)) {
    if (!creditMentions(artistName, g) && !guests.some((x) => artistKey(x) === artistKey(g))) guests.push(g);
  }
  return guests.length ? `${artistName} feat. ${guests.join(" & ")}` : artistName;
}
// Every act named in a credit ("Dr. Dre feat. Eminem & Skylar Grey" -> 3 acts).
function creditActs(credit) {
  return stripAccents(credit || "").toLowerCase()
    .split(/\s*(?:,|&|\band\b|\bfeat\.?|\bft\.?|\bfeaturing\b|\bwith\b|\bvs\.?|\bx\b)\s*/)
    .map((x) => artistTokens(x).filter((w) => w !== "the").join("")).filter((k) => k.length >= 3);
}
// Guessed artist counts if it is the main act or any guest, on either side.
function sharesArtist(a, b) {
  if (sameArtist(a, b)) return true;
  const ka = creditActs(a), kb = new Set(creditActs(b));
  return ka.some((k) => kb.has(k));
}
const RE_COMPILATION = /greatest hits|best of|the very best|essential|collection|anthology|gold|hits|number ones|#1'?s|platinum|singles|the definitive|20th century masters|ultimate|playlist|now that's|antologia|raccolta|tutto/i;

/* ------------------------------------------------------------
   Network: fetch with JSONP fallback (e.g. very old browsers)
   ------------------------------------------------------------ */
let jsonpSeq = 0;
function jsonp(url, timeout = 12000) {
  return new Promise((resolve, reject) => {
    const cb = "__gts_cb_" + jsonpSeq++;
    const script = document.createElement("script");
    const timer = setTimeout(() => { cleanup(); reject(new Error("timeout")); }, timeout);
    function cleanup() { delete window[cb]; script.remove(); clearTimeout(timer); }
    window[cb] = (data) => { cleanup(); resolve(data); };
    script.onerror = () => { cleanup(); reject(new Error("network")); };
    script.src = url + (url.includes("?") ? "&" : "?") + "callback=" + cb;
    document.head.appendChild(script);
  });
}
async function getJSON(url, timeout = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) { const e = new Error("http " + res.status); e.status = res.status; throw e; }
    return await res.json();
  } catch (e) {
    if (e.status) throw e;              // the API answered (e.g. 403 rate limit): don't retry via JSONP
    return jsonp(url, timeout);
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------
   Catalog: per-artist song lists (cached in localStorage)
   ------------------------------------------------------------ */
const memCache = new Map();
function compactTrack(t) {
  return [t.trackId, t.trackName, t.artistName, t.artistId, t.collectionName || "", (t.releaseDate || "").slice(0, 4),
    t.previewUrl || "", (t.artworkUrl100 || "").replace("100x100bb", "{s}").replace("100x100", "{s}"), t.trackTimeMillis || 0, t.kind || ""];
}
function expandTrack(a) {
  return { trackId: a[0], trackName: a[1], artistName: a[2], artistId: a[3], collectionName: a[4], year: parseInt(a[5], 10) || null,
    previewUrl: a[6], artwork: a[7], ms: a[8], kind: a[9] };
}
function cacheGet(id) {
  if (memCache.has(id)) return memCache.get(id);
  const v = load(CACHE_PREFIX + id, null);
  if (v && Date.now() - v.ts < CACHE_TTL) { const tracks = v.t.map(expandTrack); memCache.set(id, tracks); return tracks; }
  return null;
}
function cachePut(id, raw) {
  const tracks = raw.map(compactTrack);
  memCache.set(id, tracks.map(expandTrack));
  const entry = { ts: Date.now(), t: tracks };
  if (store(CACHE_PREFIX + id, entry)) return;
  // quota hit: evict the oldest half of the cache and retry once
  const keys = Object.keys(localStorage).filter((k) => k.startsWith(CACHE_PREFIX))
    .map((k) => ({ k, ts: (load(k, {}) || {}).ts || 0 })).sort((a, b) => a.ts - b.ts);
  keys.slice(0, Math.ceil(keys.length / 2)).forEach(({ k }) => localStorage.removeItem(k));
  store(CACHE_PREFIX + id, entry);
}

// One request fetches the most popular songs of up to LOOKUP_CHUNK artists.
async function fetchArtists(artists) {
  const missing = artists.filter((a) => !cacheGet(a.id));
  const chunks = [];
  for (let i = 0; i < missing.length; i += LOOKUP_CHUNK) chunks.push(missing.slice(i, i + LOOKUP_CHUNK));
  // chunks run in parallel: a round costs 1-4 requests, far below the ~20/min API limit
  const settled = await Promise.allSettled(chunks.map(fetchChunk));
  const limited = settled.find((r) => r.status === "rejected" && r.reason instanceof RateLimitError);
  if (limited && settled.every((r) => r.status === "rejected")) throw limited.reason;
  return artists.map((a) => ({ artist: a, tracks: cacheGet(a.id) || [] }));
}
async function fetchChunk(chunk) {
  {
    const url = `https://itunes.apple.com/lookup?id=${chunk.map((a) => a.id).join(",")}&entity=song&limit=${LOOKUP_LIMIT}&country=${COUNTRY}`;
    let data;
    try { data = await getJSON(url, 20000); }
    catch (e) { if (e.status === 403 || e.status === 429) throw new RateLimitError(); return; }
    const groups = new Map(chunk.map((a) => [a.id, []]));
    let current = null;
    for (const r of data.results || []) {
      if (r.wrapperType === "artist") { current = groups.has(r.artistId) ? r.artistId : null; continue; }
      if (current && r.wrapperType === "track") groups.get(current).push(r);
    }
    for (const [id, tracks] of groups) cachePut(id, tracks);
  }
}
class RateLimitError extends Error {}

/* ------------------------------------------------------------
   Song candidates for one artist
   ------------------------------------------------------------ */
function artistSongs(artist, tracks) {
  const groups = new Map();
  tracks.forEach((t, idx) => {
    if (!t.previewUrl || (t.kind && t.kind !== "song")) return;
    if (t.artistId !== artist.id && !creditStartsWith(t.artistName, artist.n)) return;   // features on others' songs
    if (t.ms && (t.ms < 90000 || t.ms > 900000)) return;                                // skits, intros, suites
    if (isBadVersion(t)) return;
    const key = titleKey(t.trackName);
    if (!key) return;
    let g = groups.get(key);
    if (!g) { g = { key, rank: idx, year: null, versions: [] }; groups.set(key, g); }
    g.rank = Math.min(g.rank, idx);
    g.versions.push({ t, idx });
  });
  const songs = [];
  for (const g of groups.values()) {
    // representative recording: not from a compilation, earliest, most popular
    g.versions.sort((a, b) =>
      (RE_COMPILATION.test(a.t.collectionName) - RE_COMPILATION.test(b.t.collectionName)) ||
      ((a.t.year || 9999) - (b.t.year || 9999)) || (a.idx - b.idx));
    const t = g.versions[0].t;
    // Year: earliest original-album release; compilations carry later (or bogus) dates.
    const originals = g.versions.filter((v) => v.t.year && !RE_COMPILATION.test(v.t.collectionName));
    const pool = originals.length ? originals : g.versions.filter((v) => v.t.year);
    g.year = pool.length ? Math.min(...pool.map((v) => v.t.year)) : null;
    songs.push({
      id: `${artist.id}:${g.key}`,
      key: g.key,
      title: cleanTitle(t.trackName),
      artist: fullCredit(t.artistName, g.versions.map((v) => v.t.trackName)),
      artistId: artist.id,
      year: g.year,
      preview: t.previewUrl,
      artwork: t.artwork ? t.artwork.replace("{s}", "600x600bb") : "",
      thumb: t.artwork ? t.artwork.replace("{s}", "100x100bb") : "",
      rank: g.rank,
    });
  }
  songs.sort((a, b) => a.rank - b.rank);
  songs.forEach((s, i) => (s.pop = i));   // 0 = the artist's best-known song
  return songs;
}

/* ------------------------------------------------------------
   Pool resolution
   ------------------------------------------------------------ */
function decadeCode(year) {
  if (year < 1970) return "6";
  if (year >= 2020) return "2";
  return String(Math.floor((year % 100) / 10));
}
const DECADE_ORDER = ["6", "7", "8", "9", "0", "1", "2"];
function decadesForRanges(ranges) {
  const set = new Set();
  for (const [a, b] of ranges) for (let y = a; y <= b; y += 1) set.add(decadeCode(y));
  return set;
}
function neighbours(codes) {
  const out = new Set();
  codes.forEach((c) => {
    const i = DECADE_ORDER.indexOf(c);
    if (i > 0) out.add(DECADE_ORDER[i - 1]);
    if (i < DECADE_ORDER.length - 1) out.add(DECADE_ORDER[i + 1]);
  });
  return out;
}

function inArtistEra(artist, year) {
  // tolerate a couple of years either side of a tagged decade (a 1979 single from an '80s act)
  return [year - 2, year, year + 2].some((y) => artist.d.includes(decadeCode(y)));
}

// "Tutti insieme" only means something with two or more genres picked.
const genreAll = () => state.genreMode === "all" && state.genres.size >= 2;
function currentFilters() {
  const ranges = state.customYear
    ? [[state.customYear, state.customYear]]
    : [...state.eras].map((id) => ERAS.find((e) => e.id === id).year);
  return { ranges, genres: new Set(state.genres), genreAll: genreAll() };
}

// Artists that fit the filters. "strict" match genre AND decade tags; "near" only
// touch an adjacent decade (catalog tags are approximate, the year filter on each
// song is the real gate, so they are a safe second tier).
// Does a credit mention the act anywhere ("Sfera Ebbasta & Elodie" mentions Elodie)?
function creditMentions(credit, act) {
  const c = artistTokens(credit), a = artistTokens(act);
  if (!a.length) return false;
  outer: for (let i = 0; i + a.length <= c.length; i++) {
    for (let k = 0; k < a.length; k++) if (c[i + k] !== a[k]) continue outer;
    return true;
  }
  return false;
}
const isExcluded = (credit) => [...state.excluded].some((name) => creditMentions(credit, name));

function resolvePool(filters) {
  const decades = decadesForRanges(filters.ranges);
  const near = neighbours(decades);
  const byGenre = (a) => !filters.genres.size || (filters.genreAll
    ? [...filters.genres].every((g) => a.g.includes(g))     // intersection: Pop AND Italiana
    : [...a.g].some((g) => filters.genres.has(g)));          // union: Pop OR Italiana
  const strict = [], adjacent = [];
  for (const a of ARTISTS) {
    if (!a.id || !byGenre(a) || state.excluded.has(a.n)) continue;
    if (!decades.size || [...a.d].some((d) => decades.has(d))) strict.push(a);
    else if ([...a.d].some((d) => near.has(d))) adjacent.push(a);
  }
  return { strict, adjacent };
}

/* ------------------------------------------------------------
   Round builder
   ------------------------------------------------------------ */
function history() { return new Set(load(HISTORY_KEY, [])); }
function remember(songs) {
  const h = load(HISTORY_KEY, []).filter((id) => !songs.some((s) => s.id === id));
  store(HISTORY_KEY, h.concat(songs.map((s) => s.id)).slice(-500));
}

// Weighted pick without replacement, favouring well-known songs.
function weightedOrder(songs) {
  return songs
    .map((s) => ({ s, k: Math.pow(Math.random(), 1 / Math.exp(-s.pop / 4)) }))   // #0 ≫ #4 ≫ #8
    .sort((a, b) => b.k - a.k)
    .map((x) => x.s);
}

/* ------------------------------------------------------------
   Difficulty: how recognisable a song is for an Italian player (data/tiers.js, built offline:
   per-song judgement of Italian recognisability, cross-checked with Deezer play counts)
   1 = facile (green) · 2 = difficile (red) · 3 = molto difficile (purple) · 0 = sconosciuto, never played
   ------------------------------------------------------------ */
const TIER_NAME = { 1: "Facile", 2: "Difficile", 3: "Molto difficile" };
const tierCache = new Map();
function tierMap(artistId) {
  if (tierCache.has(artistId)) return tierCache.get(artistId);
  const raw = window.TIERS && window.TIERS[artistId];
  let m = null;
  if (raw != null) {
    m = new Map();
    raw.split("|").forEach((part, i) => part && part.split(",").forEach((k) => k && m.set(k, i + 1)));
  }
  tierCache.set(artistId, m);
  return m;
}
// Annotate an artist's songs with .tier (and .score to order inside a tier).
function rateSongs(artist, songs) {
  const m = tierMap(artist.id);
  for (const s of songs) {
    let t = 0;
    if (m) {
      t = m.get(s.key) || 0;
      if (!t) for (const k of titleKeys(s.title)) if (m.has(k)) { t = m.get(k); break; }
    } else {
      t = s.pop === 0 ? 2 : s.pop < 4 ? 3 : 0;   // act missing from the data: cautious guess
    }
    s.tier = t;
    s.score = 100 - s.pop;                        // inside a tier: the artist's better-known songs first
  }
}
// Easiest first; inside each tier keep the same act from playing twice in a row.
function orderByDifficulty(list) {
  const out = [];
  for (const t of [1, 2, 3, 0]) out.push(...spreadArtists(list.filter((s) => (s.tier || 0) === t).sort((a, b) => b.score - a.score)));
  return out;
}

// Avoid the same act twice in a row whenever possible.
function spreadArtists(list) {
  const out = [];
  const rest = list.slice();
  while (rest.length) {
    const prev = out[out.length - 1];
    let i = rest.findIndex((s) => !prev || s.artistId !== prev.artistId);
    if (i < 0) i = 0;
    out.push(rest.splice(i, 1)[0]);
  }
  return out;
}

async function buildRound(target, onProgress) {
  const filters = currentFilters();
  const inYears = (y) => !filters.ranges.length || (y != null && filters.ranges.some(([a, b]) => y >= a && y <= b));
  const { strict, adjacent } = resolvePool(filters);
  if (!strict.length && !adjacent.length) return { songs: [], reserve: [], decoys: [] };

  const seen = history();
  const tiers = [shuffle(strict.slice()), shuffle(adjacent.slice())];
  const perArtist = new Map();      // artistId -> eligible songs (weighted order)
  const decoys = [];
  let requested = 0;

  // How many acts to sample: one per song up to 24, so rounds stay varied.
  const wantArtists = clamp(target, 6, 24);
  const usable = () => [...perArtist.values()].filter((l) => l.length).length;
  const supply = () => [...perArtist.values()].reduce((n, l) => n + Math.min(l.length, 3), 0);

  async function pull(batch) {
    requested += batch.length;
    onProgress(Math.min(0.9, requested / (wantArtists + 4)));
    const results = await fetchArtists(batch);
    for (const { artist, tracks } of results) {
      const songs = artistSongs(artist, tracks);
      songs.forEach((s) => decoys.push(s));
      rateSongs(artist, songs);
      // No year filter: stay inside the decades the act is known for (no late-career deep cuts).
      const fits = filters.ranges.length ? (s) => inYears(s.year) : (s) => s.year != null && inArtistEra(artist, s.year);
      // songs featuring an excluded artist never make the round (they still help as search decoys)
      const fits2 = (s) => fits(s) && !(state.excluded.size && isExcluded(s.artist));
      // practically unknown songs are never played, not even to fill a round
      const known = (s) => s.tier > 0;
      const eligible = songs.filter((s) => s.pop < TOP_PER_ARTIST && fits2(s) && known(s));
      // deeper cuts only when an artist has few hits inside the selected years
      const deep = songs.filter((s) => s.pop >= TOP_PER_ARTIST && s.pop < TOP_PER_ARTIST * 2 && fits2(s) && known(s));
      perArtist.set(artist.id, weightedOrder(eligible.length >= 2 ? eligible : eligible.concat(deep)));
    }
  }

  for (const tier of tiers) {
    while (tier.length && (usable() < wantArtists || supply() < target * 1.3)) {
      const span = filters.ranges.reduce((n, [a, b]) => n + b - a + 1, 0);
      const batch = span && span <= 3 ? LOOKUP_CHUNK * 5 : LOOKUP_CHUNK * 3;   // one year: few hits per artist
      await pull(tier.splice(0, batch));
    }
    if (usable() >= Math.min(wantArtists, 4) && supply() >= target) break;
  }

  // Round-robin across artists: everyone's first pick before anyone's second.
  const picked = [];
  const usedKeys = new Set();
  const order = shuffle([...perArtist.keys()]);
  // Difficulty mix: about 40% facili, 35% difficili, the rest molto difficili.
  const quota = { 1: Math.round(target * 0.4), 2: Math.round(target * 0.35) };
  quota[3] = target - quota[1] - quota[2];
  const room = (s) => picked.filter((x) => x.tier === s.tier).length < (quota[s.tier] ?? 0);
  const take = (allowSeen, mixed) => {
    for (let pass = 0; pass < 4 && picked.length < target; pass++) {
      for (const id of order) {
        if (picked.length >= target) break;
        const list = perArtist.get(id);
        const taken = picked.filter((s) => s.artistId === id).length;
        if (taken > pass) continue;
        const s = list.find((x) => !usedKeys.has(x.key) && (allowSeen || !seen.has(x.id)) && (!mixed || room(x)));
        if (!s) continue;
        usedKeys.add(s.key);
        picked.push(s);
      }
    }
  };
  take(false, true);
  if (picked.length < target) take(false, false);   // the pool can't fill the mix: take what there is
  if (picked.length < target) take(true, false);    // replay older songs rather than come up short


  const reserve = [];
  for (const id of order) for (const s of perArtist.get(id)) {
    if (!usedKeys.has(s.key) && reserve.length < 24) { usedKeys.add(s.key); reserve.push(s); }
  }
  onProgress(1);
  return { songs: orderByDifficulty(shuffle(picked)), reserve, decoys };
}

/* ------------------------------------------------------------
   Guess search index (round decoys + live iTunes search)
   ------------------------------------------------------------ */
const searchIndex = { items: [], keys: new Set() };
function indexAdd(title, artist, artistId, pop = 50) {
  const id = artistKey(artist) + ":" + titleKey(title);
  if (!titleKey(title) || searchIndex.keys.has(id)) return;
  searchIndex.keys.add(id);
  const words = artistTokens(title + " " + artist);
  searchIndex.items.push({ id, title: cleanTitle(title), artist, artistId, pop, words, tkey: titleKey(title) });
}
function resetIndex(decoys) {
  searchIndex.items = [];
  searchIndex.keys = new Set();
  decoys.forEach((s) => indexAdd(s.title, s.artist, s.artistId, s.pop));
}
// Returns every match ranked; callers slice. Results are never capped silently:
// the dropdown says how many more there are, so a missing song is never assumed absent.
function searchLocal(query, limit = Infinity) {
  const q = artistTokens(query);
  if (!q.length) return [];
  const out = [];
  for (const it of searchIndex.items) {
    let score = 0, ok = true;
    for (const w of q) {
      const hit = it.words.findIndex((x) => x.startsWith(w));
      if (hit < 0) { ok = false; break; }
      score += hit === 0 ? 3 : 1;
    }
    if (!ok) continue;
    if (titleKey(it.title).startsWith(q.join(""))) score += 4;
    out.push({ it, score: score * 100 - it.pop });
  }
  out.sort((a, b) => b.score - a.score);
  const items = out.slice(0, limit).map((x) => x.it);
  items.total = out.length;
  return items;
}
const remoteCache = new Map();
let lastRemote = 0;
async function searchRemote(query) {
  const q = query.trim().toLowerCase();
  if (q.length < 3) return false;
  if (remoteCache.has(q)) return false;
  if (Date.now() - lastRemote < 2500) return false;   // stay well under the API rate limit
  lastRemote = Date.now();
  remoteCache.set(q, true);
  try {
    const data = await getJSON(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=20&country=${COUNTRY}`, 8000);
    let added = 0;
    (data.results || []).forEach((t, i) => {
      if (isBadVersion(t)) return;
      const before = searchIndex.items.length;
      indexAdd(t.trackName, fullCredit(t.artistName, [t.trackName]), t.artistId, 1000 + i);   // live results rank below the round's catalog
      added += searchIndex.items.length - before;
    });
    return added > 0;
  } catch { return false; }
}

/* ------------------------------------------------------------
   Audio engine
   ------------------------------------------------------------ */
const Player = {
  ctx: null,
  cache: new Map(),       // url -> Promise<{buffer, offset, peaks}>
  source: null,
  gain: null,
  el: null,               // HTMLAudio fallback element
  playing: null,          // { from, to, startedAt, el?, onEnd }
  stopTimer: null,

  ensure() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    if (!this.el) { this.el = $("player"); }
  },

  load(url) {
    if (this.cache.has(url)) return this.cache.get(url);
    const p = (async () => {
      if (!this.ctx) throw new Error("no-webaudio");
      let res;
      try { res = await fetch(url); } catch { throw Object.assign(new Error("network"), { network: true }); }
      // 404/403/410: the preview is gone for good; anything else (429, 5xx) is worth retrying
      if (!res.ok) throw Object.assign(new Error("http " + res.status), { network: ![403, 404, 410].includes(res.status) });
      let buf;
      try { buf = await res.arrayBuffer(); } catch { throw Object.assign(new Error("network"), { network: true }); }
      const buffer = await new Promise((resolve, reject) => {
        const r = this.ctx.decodeAudioData(buf, resolve, reject);
        if (r && r.then) r.then(resolve, reject);
      });
      const offset = leadingSilence(buffer);
      // start on a meaningful attack (see "Smart start"); any failure keeps the plain start
      let start = offset;
      try { start = pickAttack(mixMono(buffer), buffer.sampleRate, offset, hashSeed(url)); } catch { /* keep offset */ }
      const turned = start > offset ? rotateBuffer(this.ctx, buffer, offset, start) : null;
      if (turned) return { buffer: turned, offset: 0, peaks: computePeaks(turned, 0) };
      return { buffer, offset, peaks: computePeaks(buffer, offset) };
    })();
    p.catch(() => this.cache.delete(url));
    this.cache.set(url, p);
    // keep memory bounded: current + next few
    if (this.cache.size > 4) this.cache.delete(this.cache.keys().next().value);
    return p;
  },

  // Fallback probe: can an <audio> element play this URL at all?
  probe(url) {
    return new Promise((resolve) => {
      const a = new window.Audio();
      const done = (ok) => { a.removeAttribute("src"); a.load(); resolve(ok); };
      a.preload = "metadata";
      a.oncanplay = () => done(true);
      a.onloadedmetadata = () => done(true);
      a.onerror = () => done(false);
      setTimeout(() => done(false), 8000);
      a.src = url;
    });
  },

  play(track, from, to, onEnd) {
    this.stop();
    const dur = Math.max(0.05, to - from);
    if (track.buffer && this.ctx) {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + 0.02;
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = track.buffer;
      const fade = Math.min(0.012, dur / 6);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(1, t0 + fade);
      g.gain.setValueAtTime(1, t0 + dur - fade);
      g.gain.linearRampToValueAtTime(0, t0 + dur);
      src.connect(g).connect(ctx.destination);
      src.start(t0, track.offset + from, dur);
      src.onended = () => { if (this.source === src) { this.source = null; this.playing = null; onEnd && onEnd(); } };
      this.source = src;
      this.gain = g;
      this.playing = { from, to, startedAt: t0 };
      return true;
    }
    // HTMLAudio fallback: coarser timing, same behaviour
    const el = this.el;
    if (el.src !== track.url) el.src = track.url;
    try { el.currentTime = from; } catch { /* metadata not loaded yet: starts at 0 */ }
    const started = performance.now() / 1000;
    this.playing = { from, to, startedAt: started, el: true };
    el.play().catch(() => {});
    this.stopTimer = setTimeout(() => { this.stop(); onEnd && onEnd(); }, dur * 1000);
    return true;
  },

  // Keep the current playback going and only move its end further: no restart from 0.
  // Web Audio sources can't be lengthened, so a new source takes over at the same
  // sample position at the same instant (seamless), and the old one stops there.
  extend(track, to, onEnd) {
    const p = this.playing;
    if (!p) return false;
    if (to <= p.to) return true;
    if (p.el) {
      clearTimeout(this.stopTimer);
      const remaining = Math.max(0, to - this.position());
      p.to = to;
      this.stopTimer = setTimeout(() => { this.stop(); onEnd && onEnd(); }, remaining * 1000);
      return true;
    }
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.03;
    const at = p.from + (t - p.startedAt);
    if (!this.source || !track.buffer || at >= p.to - 0.015) return false;   // old clip already fading out: caller restarts
    const dur = to - at;
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    src.buffer = track.buffer;
    const fade = Math.min(0.012, dur / 6);
    g.gain.setValueAtTime(1, t);
    g.gain.setValueAtTime(1, t + dur - fade);
    g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(g).connect(ctx.destination);
    src.start(t, track.offset + at, dur);
    const old = this.source;
    old.onended = null;
    try { old.stop(t); } catch { /* already stopped */ }
    src.onended = () => { if (this.source === src) { this.source = null; this.playing = null; onEnd && onEnd(); } };
    this.source = src;
    this.gain = g;
    p.to = to;
    return true;
  },

  stop() {
    clearTimeout(this.stopTimer);
    if (this.source) {
      const src = this.source;
      this.source = null;
      try {
        const now = this.ctx.currentTime;
        this.gain.gain.cancelScheduledValues(now);
        this.gain.gain.setValueAtTime(this.gain.gain.value, now);
        this.gain.gain.linearRampToValueAtTime(0, now + 0.02);
        src.stop(now + 0.025);
      } catch { /* already stopped */ }
    }
    if (this.el && !this.el.paused) this.el.pause();
    this.playing = null;
  },

  // seconds into the clip (relative to the song start), or null when idle
  position() {
    const p = this.playing;
    if (!p) return null;
    const now = p.el ? performance.now() / 1000 : this.ctx.currentTime;
    return clamp(p.from + (now - p.startedAt), p.from, p.to);
  },
};

function leadingSilence(buffer) {
  const data = buffer.getChannelData(0);
  const limit = Math.min(data.length, Math.floor(buffer.sampleRate * 3));
  for (let i = 0; i < limit; i++) if (Math.abs(data[i]) > 0.015) return Math.max(0, i / buffer.sampleRate - 0.01);
  return 0;
}

/* ------------------------------------------------------------
   Smart start ("punto d'attacco")
   The 30 s preview usually begins mid-phrase, on a fade-in, a lone
   kick or a breath: 0.1 s of that says nothing. Instead the clip starts
   on a note attack inside a full, pitched, sustained passage, so the
   first snippet carries timbre and harmony. Not the "best" moment,
   though: one of the good ones, picked per song (stable for that song),
   so the hook is not handed out every time.
   The preview is then rotated (start → end, then the part before), so
   every later snippet keeps playing on, and the 30 s are all still there.
   Pure functions on samples, so tools can test them offline.
   ------------------------------------------------------------ */
const ATTACK = {
  frame: 1024,      // FFT size (≈23 ms at 44.1 kHz)
  hop: 512,         // ≈11.6 ms between frames
  tail: 16,         // seconds that must follow the start: snippets up to 15 s never wrap
  preroll: 0.015,   // start just before the attack, so its transient is heard
  keep: 0.3,        // share of the best-scoring attacks a start is drawn from
};

function fftPow(re, im) {          // in-place radix-2 FFT, returns nothing
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k, b = a + half;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi;
        re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

// Per-frame loudness (dB), pitched-ness (1 − spectral flatness), share of energy
// in the melodic band and onset strength (spectral flux) between two sample indexes.
function attackFrames(x, sr, from, to) {
  const N = ATTACK.frame, H = ATTACK.hop, half = N / 2, hz = sr / N;
  const lo = Math.max(1, Math.round(150 / hz)), mid = Math.round(5000 / hz), top = Math.min(half - 1, Math.round(8000 / hz));
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
  const re = new Float64Array(N), im = new Float64Array(N);
  let prev = new Float32Array(half);
  const out = { db: [], tonal: [], melodic: [], flux: [], at: [] };
  for (let s = from; s + N <= to; s += H) {
    for (let i = 0; i < N; i++) { re[i] = x[s + i] * win[i]; im[i] = 0; }
    fftPow(re, im);
    const cur = new Float32Array(half);
    let total = 0, band = 0, logSum = 0, linSum = 0, flux = 0;
    for (let k = 1; k < half; k++) {
      const p = re[k] * re[k] + im[k] * im[k];
      total += p;
      if (k >= lo && k <= mid) band += p;
      if (k >= lo && k <= top) { logSum += Math.log(p + 1e-12); linSum += p; }
      cur[k] = Math.log1p(1000 * Math.sqrt(p));
      const d = cur[k] - prev[k];
      if (d > 0) flux += d;
    }
    const nb = top - lo + 1;
    out.db.push(10 * Math.log10(total + 1e-12));
    out.tonal.push(1 - Math.exp(logSum / nb) / (linSum / nb + 1e-20));
    out.melodic.push(total > 0 ? band / total : 0);
    out.flux.push(flux);
    out.at.push(s);
    prev = cur;
  }
  return out;
}

function quantile(arr, q) {
  const a = Array.from(arr).sort((m, n) => m - n);
  return a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))] : 0;
}

// Score every note attack in [from, len − tail]; returns them best first.
function scoreAttacks(x, sr, from) {
  const H = ATTACK.hop;
  const last = x.length - Math.round(ATTACK.tail * sr);
  if (last <= from) return [];
  const f = attackFrames(x, sr, from, Math.min(x.length, last + Math.round(2.2 * sr)));
  const n = f.db.length;
  if (n < 20) return [];
  const loud = quantile(f.db, 0.9), fluxMed = quantile(f.flux, 0.5), fluxTop = quantile(f.flux, 0.95) || 1;
  const span = (sec) => Math.max(1, Math.round((sec * sr) / H));
  const A = span(0.1), B = span(0.5), C = span(2);
  const mean = (arr, i, k) => { let s = 0, m = 0; for (let j = i; j < Math.min(n, i + k); j++, m++) s += arr[j]; return m ? s / m : 0; };
  const level = (i, k) => clamp((mean(f.db, i, k) - loud) / 12 + 1, 0, 1);   // 1 = as loud as the song gets, 0 = 12 dB quieter
  const lastFrame = Math.floor((last - from) / H);
  const found = [];
  for (let i = 1; i < Math.min(n - 1, lastFrame); i++) {
    const fl = f.flux[i];
    if (fl <= fluxMed * 1.4 || fl < f.flux[i - 1] || fl < f.flux[i + 1]) continue;   // not an attack
    const score =
      1.2 * level(i, A) + 1.0 * mean(f.tonal, i, A) + 0.6 * mean(f.melodic, i, A) +   // the first 0.1 s: full, pitched, melodic
      0.6 * level(i, B) + 0.4 * mean(f.tonal, i, B) +                                // the 0.5 s does not collapse
      0.6 * level(i, C) +                                                            // nor the 2 s (no breakdowns)
      0.3 * Math.min(1, fl / fluxTop);                                               // a clear attack
    found.push({ sec: f.at[i] / sr, score });
  }
  return found.sort((a, b) => b.score - a.score);
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

// Seconds where the clip starts. `seed` in [0,1) chooses among the good attacks.
function pickAttack(x, sr, from, seed) {
  const all = scoreAttacks(x, sr, Math.round(from * sr));
  if (!all.length) return from;
  // good = top share, but at least 3 options when there are, so it is not always the same hook
  const good = all.slice(0, Math.max(Math.min(3, all.length), Math.ceil(all.length * ATTACK.keep)));
  // a minimum gap avoids drawing several near-identical frames of one hit
  const spread = [];
  for (const c of good) if (spread.every((p) => Math.abs(p.sec - c.sec) > 0.25)) spread.push(c);
  return Math.max(from, spread[Math.floor(seed * spread.length)].sec - ATTACK.preroll);
}

function mixMono(buffer) {
  const n = buffer.length, ch = buffer.numberOfChannels, x = new Float32Array(n);
  for (let c = 0; c < ch; c++) { const d = buffer.getChannelData(c); for (let i = 0; i < n; i++) x[i] += d[i] / ch; }
  return x;
}

// Start → end, then what came before the start: same audio, new first second.
function rotateBuffer(ctx, buffer, from, start) {
  const sr = buffer.sampleRate, s0 = Math.round(from * sr), s1 = Math.round(start * sr);
  if (s1 - s0 < sr * 0.05) return null;
  const len = buffer.length - s0, out = ctx.createBuffer(buffer.numberOfChannels, len, sr);
  const head = buffer.length - s1, ramp = Math.round(sr * 0.008);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c), o = out.getChannelData(c);
    o.set(d.subarray(s1), 0);
    o.set(d.subarray(s0, s1), head);
    for (let i = 0; i < ramp; i++) {           // no click at the seam
      o[head - 1 - i] *= i / ramp;
      o[head + i] *= i / ramp;
    }
  }
  return out;
}

// Waveform drawn on a square-root time scale, so 0.1 s still gets visible width
// and 16 s fits on the same bar (the segment widths grow like the snippets).
// Segment widths grow with the snippet but keep a minimum, so 0.1 s stays visible
// (Songless does the same: proportional bar, a few px for the first step).
const SEG_W = [0.04, 0.06, 0.1, 0.16, 0.26, 0.38];
const SEG_X = SEG_W.reduce((acc, w) => (acc.push((acc[acc.length - 1] || 0) + w), acc), []);
const BAR_COUNT = 120;
function secToX(sec) {
  sec = clamp(sec, 0, MAX_T);
  for (let i = 0; i < STEPS.length; i++) {
    if (sec <= STEPS[i]) {
      const t0 = i ? STEPS[i - 1] : 0, x0 = i ? SEG_X[i - 1] : 0;
      return x0 + ((sec - t0) / (STEPS[i] - t0)) * SEG_W[i];
    }
  }
  return 1;
}
function xToSec(x) {
  x = clamp(x, 0, 1);
  for (let i = 0; i < STEPS.length; i++) {
    if (x <= SEG_X[i] + 1e-9) {
      const t0 = i ? STEPS[i - 1] : 0, x0 = i ? SEG_X[i - 1] : 0;
      return t0 + ((x - x0) / SEG_W[i]) * (STEPS[i] - t0);
    }
  }
  return MAX_T;
}
const BAR_MID = Array.from({ length: BAR_COUNT }, (_, i) => xToSec((i + 0.5) / BAR_COUNT));
function computePeaks(buffer, offset) {
  const data = buffer.getChannelData(0);
  const sr = buffer.sampleRate;
  const peaks = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    const a = offset + xToSec(i / BAR_COUNT), z = offset + xToSec((i + 1) / BAR_COUNT);
    const i0 = Math.floor(a * sr), i1 = Math.min(data.length, Math.max(i0 + 32, Math.floor(z * sr)));
    let sum = 0, n = 0;
    const stride = Math.max(1, Math.floor((i1 - i0) / 500));
    for (let k = i0; k < i1; k += stride) { sum += data[k] * data[k]; n++; }
    peaks.push(n ? Math.sqrt(sum / n) : 0);
  }
  const max = Math.max(...peaks, 0.0001);
  return peaks.map((p) => Math.pow(p / max, 0.7));
}
// Placeholder when the audio cannot be decoded: uniform bars, never a fake waveform.
function fakePeaks() {
  return Array(BAR_COUNT).fill(0.35);
}

/* ------------------------------------------------------------
   State
   ------------------------------------------------------------ */
const prefs = load(PREFS_KEY, {});
const state = {
  eras: new Set(prefs.eras || []),
  genres: new Set(prefs.genres || []),
  genreMode: prefs.genreMode === "all" ? "all" : "any",
  customYear: null,
  roundSize: SIZES.includes(prefs.size) ? prefs.size : 10,
  playlist: [],        // [{ song, step, guesses: [], status, points, track }]
  reserve: [],
  index: 0,
  building: false,
  token: 0,            // invalidates stale async work when the round/song changes
  picked: null,        // song chosen in the search, waiting for "Conferma"
  excluded: new Set(prefs.excluded || []),   // catalog artist names never drawn
};
const HINT_KEY = "gts.heardOnce";
const cur = () => state.playlist[state.index];

function worthOf(entry) { return WORTH[entry.step]; }
function totalPoints() { return state.playlist.reduce((n, e) => n + (e.points || 0), 0); }

/* ------------------------------------------------------------
   Screens
   ------------------------------------------------------------ */
const screens = ["setup", "loading", "game", "results"];
function showScreen(name) {
  screens.forEach((s) => {
    const el = $("screen-" + s);
    const on = s === name;
    el.hidden = !on;
    el.classList.toggle("active", on);
  });
  document.body.dataset.screen = name;
  window.scrollTo({ top: 0 });
}
let toastTimer = null;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
}

/* ------------------------------------------------------------
   Setup screen
   ------------------------------------------------------------ */
function chipButton(label, pressed, onToggle) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "chip";
  b.textContent = label;
  b.setAttribute("aria-pressed", String(pressed));
  b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(on));
    onToggle(on);
  });
  return b;
}

function renderSetup() {
  const sizes = $("sizeSeg");
  $("eras").replaceChildren(...ERAS.map((e) => chipButton(e.label, state.eras.has(e.id),
    (on) => { on ? state.eras.add(e.id) : state.eras.delete(e.id); updateSetup(); })));
  $("genres").replaceChildren(...GENRES.map((g) => chipButton(g.label, state.genres.has(g.id),
    (on) => { on ? state.genres.add(g.id) : state.genres.delete(g.id); updateSetup(); })));
  sizes.replaceChildren(...SIZES.map((n) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "seg-opt";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(n === state.roundSize));
    b.textContent = n;
    b.addEventListener("click", () => {
      state.roundSize = n;
      sizes.querySelectorAll(".seg-opt").forEach((k) => k.setAttribute("aria-checked", String(k === b)));
      updateSetup();
    });
    return b;
  }));
  if (prefs.year) $("yearInput").value = prefs.year;
}

/* ---------- artists to avoid: token input with catalog autocomplete ---------- */
let exItems = [], exActive = 0;
function renderExcluded() {
  const list = $("exTokens");
  list.replaceChildren(...[...state.excluded].map((name) => {
    const li = document.createElement("li");
    li.className = "token";
    li.innerHTML = `<span></span><button type="button" class="token-x"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>`;
    li.querySelector("span").textContent = name;
    const x = li.querySelector("button");
    x.setAttribute("aria-label", `Rimetti ${name} nel pool`);
    x.addEventListener("click", () => { state.excluded.delete(name); renderExcluded(); updateSetup(); $("exInput").focus(); });
    return li;
  }));
  $("exClear").hidden = state.excluded.size < 2;
}
function closeExSuggest() {
  exItems = [];
  $("exSuggest").hidden = true;
  $("exInput").setAttribute("aria-expanded", "false");
  $("exInput").removeAttribute("aria-activedescendant");
}
function renderExSuggest() {
  const q = artistTokens($("exInput").value);
  if (!q.length) return closeExSuggest();
  exItems = ARTISTS
    .filter((a) => !state.excluded.has(a.n))
    .map((a) => {
      const w = artistTokens(a.n);
      let score = 0;
      for (const t of q) { const i = w.findIndex((x) => x.startsWith(t)); if (i < 0) return null; score += i === 0 ? 2 : 1; }
      return { a, score };
    })
    .filter(Boolean)
    .sort((x, y) => y.score - x.score || x.a.n.localeCompare(y.a.n))
    .slice(0, 7)
    .map((x) => x.a);
  const box = $("exSuggest");
  if (!exItems.length) {
    box.innerHTML = '<li class="sug-empty" role="presentation">Nessun artista del catalogo con questo nome.</li>';
  } else {
    exActive = clamp(exActive, 0, exItems.length - 1);
    box.replaceChildren(...exItems.map((a, i) => {
      const li = document.createElement("li");
      li.id = "ex-" + i;
      li.className = "sug";
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(i === exActive));
      li.textContent = a.n;
      li.addEventListener("mousedown", (e) => e.preventDefault());
      li.addEventListener("click", () => addExcluded(a.n));
      return li;
    }));
    $("exInput").setAttribute("aria-activedescendant", "ex-" + exActive);
  }
  if (box.hidden) { box.classList.remove("is-opening"); void box.offsetWidth; box.classList.add("is-opening"); }
  box.hidden = false;
  $("exInput").setAttribute("aria-expanded", "true");
}
function addExcluded(name) {
  state.excluded.add(name);
  $("exInput").value = "";
  closeExSuggest();
  renderExcluded();
  updateSetup();
  $("exInput").focus();
}
function onExKey(e) {
  if ((e.key === "ArrowDown" || e.key === "ArrowUp") && exItems.length) {
    e.preventDefault();
    exActive = (exActive + (e.key === "ArrowDown" ? 1 : -1) + exItems.length) % exItems.length;
    renderExSuggest();
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (exItems[exActive]) addExcluded(exItems[exActive].n);
  } else if (e.key === "Escape") {
    closeExSuggest();
  } else if (e.key === "Backspace" && !$("exInput").value && state.excluded.size) {
    state.excluded.delete([...state.excluded].pop());
    renderExcluded();
    updateSetup();
  }
}

function renderGenreMode() {
  const multi = state.genres.size >= 2;
  $("genreModeRow").hidden = !multi;
  $("genreModeNote").hidden = !multi;
  if (!multi) return;
  $("genreMode").querySelectorAll(".seg-opt").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.mode === state.genreMode)));
  const names = GENRES.filter((g) => state.genres.has(g.id)).map((g) => g.label);
  const list = names.slice(0, -1).join(", ") + (state.genreMode === "all" ? " e " : " o ") + names[names.length - 1];
  $("genreModeNote").textContent = state.genreMode === "all"
    ? `Solo artisti che sono insieme ${list}.`
    : `Artisti ${list}: basta uno dei generi.`;
}

function updateSetup() {
  const raw = $("yearInput").value.trim();
  const y = raw ? parseInt(raw, 10) : null;
  const yearValid = y != null && y >= YEAR_MIN && y <= YEAR_MAX;
  state.customYear = yearValid ? y : null;
  const yearErr = raw && !yearValid;
  $("yearInput").setAttribute("aria-invalid", String(!!yearErr));
  $("yearNote").textContent = yearErr
    ? `Inserisci un anno tra ${YEAR_MIN} e ${YEAR_MAX}.`
    : yearValid ? "Anno esatto attivo: i decenni selezionati vengono ignorati." : "Facoltativo. Restringe il round a un solo anno.";
  $("yearNote").classList.toggle("is-error", !!yearErr);
  $("eras").classList.toggle("is-overridden", yearValid);

  const { strict, adjacent } = resolvePool(currentFilters());
  const n = strict.length;
  let note;
  const ex = state.excluded.size ? ` (${state.excluded.size} ${state.excluded.size === 1 ? "escluso" : "esclusi"})` : "";
  if (!state.eras.size && !state.genres.size && !yearValid) note = `Nessun filtro: si pesca da ${n} artisti del catalogo${ex}.`;
  else if (!n && !adjacent.length) note = "Nessun artista corrisponde a questa combinazione. Allarga la selezione.";
  else if (n < 4) note = `Pool ristretto: ${n + adjacent.length} artisti. Il round potrebbe avere meno brani del previsto.`;
  else note = `${n} artisti nel pool${adjacent.length ? `, più ${adjacent.length} di confine` : ""}${ex}.`;
  $("poolNote").textContent = note;

  $("startCount").textContent = state.roundSize;
  $("startBtn").disabled = !!yearErr || (!n && !adjacent.length);
  renderGenreMode();
  store(PREFS_KEY, { eras: [...state.eras], genres: [...state.genres], genreMode: state.genreMode, size: state.roundSize, year: yearValid ? y : null, excluded: [...state.excluded] });
}

/* ------------------------------------------------------------
   Round lifecycle
   ------------------------------------------------------------ */
async function startRound() {
  if (state.building) return;
  state.building = true;
  Player.ensure();
  Player.stop();
  $("setupError").hidden = true;
  showScreen("loading");
  $("loadingMsg").textContent = `Preparo ${state.roundSize} brani per il tuo round…`;
  setLoadProgress(0);
  try {
    const { songs, reserve, decoys } = await buildRound(state.roundSize, setLoadProgress);
    if (!songs.length) throw new Error("empty");
    state.playlist = songs.map((song) => ({ song, step: 0, guesses: [], status: "playing", points: 0, track: null }));
    state.reserve = reserve;
    state.index = 0;
    state.poolSig = poolSignature();
    resetIndex(decoys);
    remember(songs);
    if (songs.length < state.roundSize) toast(`Trovati ${songs.length} brani su ${state.roundSize}: il pool è ristretto.`);
    showScreen("game");
    openSong();
  } catch (e) {
    const msg = e instanceof RateLimitError
      ? "iTunes sta limitando le richieste. Aspetta un minuto e riprova."
      : e.message === "empty"
        ? "Nessun brano trovato per questa combinazione. Prova ad allargare decenni o generi."
        : "Non riesco a contattare iTunes. Controlla la connessione e riprova.";
    $("setupError").textContent = msg;
    $("setupError").hidden = false;
    showScreen("setup");
  } finally {
    state.building = false;
  }
}
function setLoadProgress(p) { $("loadBar").style.transform = `scaleX(${clamp(p, 0.04, 1)})`; }
function poolSignature() {
  // "&" marks an intersection pool; union pools keep their old signature (and records)
  return [state.customYear || [...state.eras].sort().join(","), [...state.genres].sort().join(genreAll() ? "&" : ","), state.roundSize, [...state.excluded].sort().join(",")].join("|");
}

function waitForNetwork(ms) {
  return new Promise((resolve) => {
    const done = () => { clearTimeout(t); removeEventListener("online", done); resolve(); };
    const t = setTimeout(done, ms);
    addEventListener("online", done);
  });
}

// Prepare the current song's audio; swap in a reserve song if the preview is dead.
async function openSong() {
  const token = ++state.token;
  Player.stop();
  const entry = cur();
  renderSong();
  setWindowState("loading");
  $("barLoading").textContent = "Carico l'anteprima…";
  let offlineWait = 0;
  for (let attempt = 0; attempt < 4; attempt++) {
    const track = await loadTrack(entry.song);
    if (token !== state.token) return;
    if (track && track.network) {
      // wait for the connection and try the same song again
      $("barLoading").textContent = "Connessione assente: riprendo appena torna la rete…";
      offlineWait = Math.min(offlineWait ? offlineWait * 2 : 2000, 15000);
      await waitForNetwork(offlineWait);
      if (token !== state.token) return;
      $("barLoading").textContent = "Carico l'anteprima…";
      attempt--;
      continue;
    }
    if (track) {
      entry.track = track;
      setWindowState("ready");
      renderWave();
      renderControls();   // the play key is disabled until the preview is ready
      prefetchNext();
      if (attempt > 0) toast("Anteprima non disponibile: ho cambiato brano.");
      $("playHint").hidden = !!load(HINT_KEY, false) || state.index > 0;
      if (matchMedia("(pointer: fine)").matches) $("guessInput").focus({ preventScroll: true });
      return;
    }
    // same difficulty if possible, so the easy-to-hard order holds
    const want = entry.song.tier || 0;
    let ri = state.reserve.findIndex((r) => (r.tier || 0) === want);
    if (ri < 0) ri = 0;
    const replacement = state.reserve.splice(ri, 1)[0];
    if (!replacement) break;
    entry.song = replacement;
    indexAdd(replacement.title, replacement.artist, replacement.artistId, replacement.pop);
    renderSong();
  }
  // no playable replacement left: drop this song
  state.playlist.splice(state.index, 1);
  toast("Anteprima non disponibile: brano saltato.");
  if (state.index >= state.playlist.length) showResults();
  else openSong();
}
async function loadTrack(song) {
  try {
    const t = await Player.load(song.preview);
    return { buffer: t.buffer, offset: t.offset, peaks: t.peaks, url: song.preview };
  } catch (e) {
    // Connection trouble is not a dead preview: never throw the song away for it.
    if (e && e.network || !navigator.onLine) return { network: true };
    // Web Audio could not decode it: fall back to <audio> if the file plays at all.
    if (!(await Player.probe(song.preview))) return navigator.onLine ? null : { network: true };
    return { buffer: null, offset: 0, peaks: fakePeaks(song.id), url: song.preview };
  }
}
function prefetchNext() {
  const next = state.playlist[state.index + 1];
  if (next) Player.load(next.song.preview).catch(() => {});
}

/* ------------------------------------------------------------
   Game rendering
   ------------------------------------------------------------ */
const compact = () => matchMedia("(max-width: 620px)").matches;
const secLabel = (s) => compact()
  ? `${s.toLocaleString("it-IT")} s`
  : `${s.toLocaleString("it-IT")} ${s === 1 ? "secondo" : "secondi"}`;

const ICONS = {
  skip: '<path d="m6 7 5 5-5 5"/><path d="m13 7 5 5-5 5"/>',
  wrong: '<path d="M17 7 7 17"/><path d="m7 7 10 10"/>',
  artist: '<path d="M5 9.5c2.3-2 4.7 2 7 0s4.7-2 7 0"/><path d="M5 15.5c2.3-2 4.7 2 7 0s4.7-2 7 0"/>',
  title: '<path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor"/><circle cx="12" cy="12" r="8"/>',
  right: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
};
const VERDICT_NAME = { wrong: "sbagliato", artist: "artista giusto", title: "titolo giusto, altro artista", right: "esatto", skip: "saltato" };

function renderSong() {
  const entry = cur();
  const done = entry.status !== "playing";
  $("game").dataset.status = entry.status;
  const tier = entry.song.tier ?? 2;
  $("game").dataset.tier = tier;
  $("tierTag").textContent = TIER_NAME[tier] || TIER_NAME[3];
  $("songNo").textContent = state.index + 1;
  $("songTotal").textContent = state.playlist.length;
  $("scoreNum").textContent = fmtInt(totalPoints());
  clearPick(false);
  renderSlots();
  renderMarker();
  renderControls();
  closeSuggestions();
  $("guessInput").value = "";
  $("guessRow").hidden = done;
  $("reveal").hidden = !done;
  if (done) renderReveal();
}

function renderSlots() {
  const entry = cur();
  const rows = [];
  for (let i = 0; i < MAX_GUESSES; i++) {
    const g = entry.guesses[i];
    const li = document.createElement("li");
    li.className = "slot";
    if (!g) {
      if (i === entry.guesses.length && entry.status === "playing") li.classList.add("is-next");
      li.setAttribute("aria-label", `Tentativo ${i + 1}: libero`);
      rows.push(li);
      continue;
    }
    li.dataset.verdict = g.verdict;
    li.innerHTML = `<svg class="slot-icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[g.verdict]}</svg><span class="slot-text"></span>`;
    const text = li.querySelector(".slot-text");
    if (g.verdict === "skip") text.textContent = "Saltato";
    else {
      text.append(g.title + " - ");
      const a = document.createElement(g.verdict === "artist" ? "mark" : "span");
      a.textContent = g.artist || "";
      text.append(a);
    }
    li.setAttribute("aria-label", `Tentativo ${i + 1}: ${g.title ? `${g.title}, ${g.artist}, ` : ""}${VERDICT_NAME[g.verdict]}`);
    rows.push(li);
  }
  $("slots").replaceChildren(...rows);
}

// Songless-style pop: two states ~130 ms apart, stronger the better the outcome.
function popSlot(index) {
  const li = $("slots").children[index];
  if (!li) return;
  const kind = li.dataset.verdict === "right" ? "right" : li.dataset.verdict === "artist" || li.dataset.verdict === "title" ? "near" : "plain";
  li.classList.add("pop-" + kind);
  setTimeout(() => li.classList.remove("pop-" + kind), kind === "right" ? 180 : kind === "near" ? 150 : 120);
}

function renderMarker() {
  const entry = cur();
  const done = entry.status !== "playing";
  const sec = done ? Math.min(MAX_T, previewLength(entry)) : STEPS[entry.step];
  const x = done ? 1 : secToX(sec);
  const m = $("marker");
  m.style.left = (x * 100).toFixed(2) + "%";
  m.dataset.edge = x < 0.12 ? "start" : x > 0.88 ? "end" : "mid";
  $("markerLabel").textContent = done ? "Brano completo" : secLabel(sec);
  $("worthLabel").textContent = done ? "Presi" : "Vale";
  $("worthNum").textContent = fmtInt(done ? entry.points : worthOf(entry));
  $("playHint").querySelector("b").textContent = secLabel(STEPS[0]);
  paintWave();
}

function renderControls() {
  const entry = cur();
  if (!entry) return;
  const done = entry.status !== "playing";
  const playing = !!Player.playing;
  $("playBtn").classList.toggle("is-playing", playing);
  $("playBtn").disabled = !entry.track;
  $("playBtn").setAttribute("aria-label", playing ? "Ferma" : done ? "Ascolta tutta l'anteprima" : `Ascolta ${secLabel(STEPS[entry.step])}`);
  // one action key, three roles: Salta -> Conferma (something picked) -> Mi arrendo (last attempt)
  const btn = $("actionBtn");
  const role = state.picked ? "confirm" : entry.guesses.length >= MAX_GUESSES - 1 ? "giveup" : "skip";
  btn.dataset.role = role;
  btn.textContent = { confirm: "Conferma", giveup: "Mi arrendo", skip: "Salta" }[role];
  btn.classList.toggle("btn-go", role === "confirm");
  btn.classList.toggle("btn-light", role !== "confirm");
}
function previewLength(entry) {
  return entry.track && entry.track.buffer ? entry.track.buffer.duration - entry.track.offset : 30;
}

let waveRects = [];
function renderWave() {
  const entry = cur();
  const peaks = entry.track ? entry.track.peaks : fakePeaks();
  const svg = $("wave");
  let bars = "";
  peaks.forEach((p, i) => {
    const h = Math.max(0.1, p) * 58;
    bars += `<rect x="${(i + 0.18).toFixed(2)}" y="${((60 - h) / 2).toFixed(2)}" width="0.64" height="${h.toFixed(2)}" rx="0.32"/>`;
  });
  svg.setAttribute("viewBox", `0 0 ${peaks.length} 60`);
  svg.innerHTML = bars;
  waveRects = [...svg.children];
  if (!$("cuts").children.length) {
    $("cuts").replaceChildren(...SEG_X.slice(0, -1).map((x) => {
      const d = document.createElement("span");
      d.className = "cut";
      d.style.left = (x * 100).toFixed(2) + "%";
      return d;
    }));
  }
  paintWave();
}
// locked < unlocked (not heard yet) < heard; "played" = under the playhead right now
function paintWave(playedSec = null) {
  const entry = cur();
  if (!entry) return;
  const limit = entry.status === "playing" ? STEPS[entry.step] : MAX_T;
  const heard = entry.heard || 0;
  for (let i = 0; i < waveRects.length; i++) {
    const t = BAR_MID[i];
    const cls = playedSec != null && t <= playedSec ? "played" : t <= heard + 1e-6 ? "heard" : t <= limit ? "open" : "";
    if (waveRects[i].getAttribute("class") !== cls) waveRects[i].setAttribute("class", cls);
  }
}

function setWindowState(s) { $("bar").dataset.state = s; }

let rafId = 0;
function tick() {
  cancelAnimationFrame(rafId);
  const loop = () => {
    const pos = Player.position();
    const entry = cur();
    if (pos == null || !entry) {
      paintWave();
      $("fullBar").style.transform = "scaleX(0)";
      renderControls();
      return;
    }
    if (entry.status === "playing") entry.heard = Math.max(entry.heard || 0, pos);
    paintWave(pos);
    if (entry.status !== "playing") $("fullBar").style.transform = `scaleX(${(pos / previewLength(entry)).toFixed(4)})`;
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);
}

function playClip(len) {
  const entry = cur();
  if (!entry || !entry.track) return;
  Player.ensure();
  const end = Math.min(entry.status === "playing" ? len : previewLength(entry), previewLength(entry));
  Player.play(entry.track, 0, end, () => renderControls());
  if (!$("playHint").hidden) { $("playHint").hidden = true; store(HINT_KEY, true); }
  renderControls();
  tick();
}
function togglePlay() {
  const entry = cur();
  if (!entry || !entry.track) return;
  if (Player.playing) { Player.stop(); renderControls(); return; }
  playClip(STEPS[entry.step]);
}

/* ------------------------------------------------------------
   Guessing
   ------------------------------------------------------------ */
// Every reasonable way to write a title: "Boys (Summertime Love)" is also "Boys",
// "Summertime Love" and, with the refrain collapsed, "Boys Boys Boys".
function titleKeys(title) {
  const keys = new Set();
  const add = (t) => {
    const k = titleKey(t);
    if (k) keys.add(k);
    const words = artistTokens(t.replace(/[\(\[].*?[\)\]]/g, " ")).filter((w, i, a) => w !== a[i - 1]);
    if (words.length) keys.add(words.join(""));   // repeated words collapsed
  };
  add(title || "");
  for (const m of (title || "").matchAll(/[\(\[]([^\)\]]+)[\)\]]/g)) {
    if (!RE_NOISE.test(m[1]) && titleKey(m[1]).length >= 4) add(m[1]);   // alternate title in brackets
  }
  return keys;
}
function sameTitle(a, b) {
  const kb = titleKeys(b);
  return [...titleKeys(a)].some((k) => kb.has(k));
}
// Stage names and full names: "Sabrina" / "Sabrina Salerno", "Zucchero" / "Zucchero Fornaciari".
function aliasArtist(a, b) {
  const ta = artistTokens(artistKeySource(a)), tb = artistTokens(artistKeySource(b));
  const [s, l] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  return s.length > 0 && s.join("").length >= 3 && s.every((w, i) => l[i] === w);
}
const artistKeySource = (name) => stripAccents(name || "").toLowerCase().split(/\s*(?:,|;|\bfeat\.?|\bft\.?|\bfeaturing\b|\bwith\b)\s/)[0];

function judge(song, guess) {
  const titleOk = guess.tkey === song.key || sameTitle(guess.title || "", song.title);
  const artistOk = guess.artist ? (guess.artistId && guess.artistId === song.artistId) || sharesArtist(guess.artist, song.artist) : false;
  // same song under an alias of the artist: count it as right
  if (titleOk && (artistOk || (guess.artist && aliasArtist(guess.artist, song.artist)))) return "right";
  if (titleOk) return "title";
  if (artistOk) return "artist";
  return "wrong";
}

// Step 1: choosing from the list only fills the "chip"; nothing is spent yet.
function pick(item) {
  const entry = cur();
  if (!entry || entry.status !== "playing" || !item) return;
  if (entry.guesses.some((g) => g.tkey && g.tkey === titleKey(item.title) && artistKey(g.artist || "") === artistKey(item.artist || ""))) {
    toast("Hai già provato questo brano.");
    return;
  }
  state.picked = item;
  closeSuggestions();
  $("guessInput").value = "";
  $("pickText").textContent = `${item.title} - ${item.artist}`;
  $("pick").hidden = false;
  $("guessInput").hidden = true;
  renderControls();
  $("actionBtn").focus({ preventScroll: true });
}
function clearPick(focus = true) {
  state.picked = null;
  $("pick").hidden = true;
  $("guessInput").hidden = false;
  if (cur()) renderControls();
  if (focus) $("guessInput").focus({ preventScroll: true });
}

// Step 2: "Conferma" spends the attempt.
function submitGuess(item) {
  const entry = cur();
  if (!entry || entry.status !== "playing" || !item) return;
  const guess = { title: item.title, artist: item.artist, artistId: item.artistId, tkey: titleKey(item.title) };
  if (!guess.tkey) return;
  const verdict = judge(entry.song, guess);
  const worth = worthOf(entry);
  entry.guesses.push({ ...guess, verdict });
  clearPick(false);
  if (verdict === "right") return finishSong("won", worth);
  if (verdict === "title") return finishSong("partial", Math.round(worth / 2));
  advance(false);
}

function onAction() {
  const entry = cur();
  if (!entry || entry.status !== "playing") return;
  if (state.picked) return submitGuess(state.picked);
  entry.guesses.push({ verdict: "skip" });
  if (entry.guesses.length >= MAX_GUESSES) return finishSong("skipped", 0);
  advance(true);
}

// A wrong guess or a skip fills a row and unlocks the next snippet.
function advance(autoplay) {
  const entry = cur();
  if (entry.guesses.length >= MAX_GUESSES) return finishSong("lost", 0);
  entry.step = Math.min(entry.guesses.length, STEPS.length - 1);
  const end = Math.min(STEPS[entry.step], previewLength(entry));
  renderSlots();
  popSlot(entry.guesses.length - 1);
  renderMarker();
  // Already listening: keep going into the newly unlocked part. Paused: a skip plays from the top.
  if (Player.playing && entry.track) {
    if (!Player.extend(entry.track, end, () => renderControls())) playClip(end);
  } else if (autoplay) {
    playClip(end);
  }
  renderControls();
  if (!autoplay && matchMedia("(pointer: fine)").matches) $("guessInput").focus({ preventScroll: true });
}

function finishSong(status, points) {
  const entry = cur();
  entry.status = status;
  entry.points = points;
  Player.stop();
  renderSong();
  popSlot(entry.guesses.length - 1);
  if (entry.track) playClip(previewLength(entry));   // the reward: the song carries on
  $("nextBtn").focus({ preventScroll: true });
}

function renderReveal() {
  const entry = cur();
  const s = entry.song;
  const art = $("revealArt");
  art.hidden = !s.artwork;
  art.onerror = () => { art.hidden = true; };   // no broken-image icon when the cover fails
  if (s.artwork) { art.src = s.artwork; art.alt = `Copertina di ${s.title}`; }
  $("revealTitle").textContent = s.title;
  $("revealArtist").textContent = s.artist;
  $("revealYear").textContent = s.year ? String(s.year) : "";
  const n = entry.guesses.length;
  $("revealVerdict").textContent = {
    won: `punti · indovinato con ${secLabel(STEPS[entry.step])}${n > 1 ? `, al tentativo ${n}` : ""}`,
    partial: "punti · titolo giusto, ma era un altro artista",
    lost: "punti · era questo",
    skipped: "punti · era questo",
  }[entry.status];
  $("revealPoints").textContent = entry.points ? `+${fmtInt(entry.points)}` : "0";
  $("nextLabel").textContent = state.index >= state.playlist.length - 1 ? "Vedi il risultato" : "Prossimo brano";
}

function nextSong() {
  Player.stop();
  if (state.index >= state.playlist.length - 1) return showResults();
  state.index++;
  openSong();
}

/* ------------------------------------------------------------
   Suggestions combobox
   ------------------------------------------------------------ */
let sugItems = [];
let sugActive = -1;
let sugTimer = 0;
let sugLoading = false;
const SUG_LIMIT = 40;   // enough for an artist's whole catalogue in the round; the list scrolls
function closeSuggestions() {
  sugItems = []; sugActive = -1; sugLoading = false;
  $("suggestions").hidden = true;
  $("suggestions").replaceChildren();
  $("guessInput").setAttribute("aria-expanded", "false");
  $("guessInput").removeAttribute("aria-activedescendant");
}
function renderSuggestions() {
  const box = $("suggestions");
  const q = $("guessInput").value.trim();
  if (!q || state.picked) return closeSuggestions();
  sugItems = searchLocal(q, SUG_LIMIT);
  const hidden = sugItems.total - sugItems.length;
  const items = [];
  if (!sugItems.length && !sugLoading) {
    const li = document.createElement("li");
    li.className = "sug-empty";
    li.setAttribute("role", "presentation");
    li.textContent = "Nessun brano trovato. Prova con il nome dell'artista.";
    items.push(li);
  }
  sugActive = sugItems.length ? clamp(sugActive, 0, sugItems.length - 1) : -1;
  const entry = cur();
  sugItems.forEach((it, i) => {
    const li = document.createElement("li");
    li.id = "sug-" + i;
    li.className = "sug";
    li.setAttribute("role", "option");
    li.setAttribute("aria-selected", String(i === sugActive));
    const tried = entry.guesses.some((g) => g.tkey && g.tkey === it.tkey && artistKey(g.artist || "") === artistKey(it.artist));
    if (tried) li.classList.add("is-tried");
    li.append(it.title + " - ");
    const b = document.createElement("b");
    b.textContent = it.artist;
    li.append(b);
    if (tried) { const t = document.createElement("small"); t.textContent = "già provato"; li.append(t); }
    li.addEventListener("mousedown", (e) => e.preventDefault());   // keep focus in the input
    li.addEventListener("click", () => pick(it));                  // click, not pointerdown: lets touch users scroll the list
    items.push(li);
  });
  if (hidden > 0) {
    const li = document.createElement("li");
    li.className = "sug-empty sug-more";
    li.setAttribute("role", "presentation");
    li.textContent = `Altri ${hidden} brani: aggiungi una parola del titolo per trovarli.`;
    items.push(li);
  }
  if (sugLoading) {
    const li = document.createElement("li");
    li.className = "sug-loading";
    li.setAttribute("role", "presentation");
    li.innerHTML = '<span class="spinner" aria-hidden="true"></span>Cerco su iTunes…';
    items.push(li);
  }
  const wasHidden = box.hidden;
  box.replaceChildren(...items);
  box.hidden = false;
  if (wasHidden) { box.classList.remove("is-opening"); void box.offsetWidth; box.classList.add("is-opening"); }
  $("guessInput").setAttribute("aria-expanded", "true");
  if (sugActive >= 0) $("guessInput").setAttribute("aria-activedescendant", "sug-" + sugActive);
  else $("guessInput").removeAttribute("aria-activedescendant");
}
function onGuessInput() {
  sugActive = 0;
  sugLoading = false;
  renderSuggestions();
  clearTimeout(sugTimer);
  const q = $("guessInput").value;
  if (q.trim().length < 3 || searchLocal(q).total >= 6) return;
  sugTimer = setTimeout(async () => {
    sugLoading = true;
    renderSuggestions();
    const added = await searchRemote(q);
    sugLoading = false;
    if ($("guessInput").value === q) renderSuggestions();
    return added;
  }, 400);
}
function onGuessKey(e) {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (!sugItems.length) return;
    e.preventDefault();
    sugActive = (sugActive + (e.key === "ArrowDown" ? 1 : -1) + sugItems.length) % sugItems.length;
    renderSuggestions();
    const el = $("sug-" + sugActive);
    el && el.scrollIntoView({ block: "nearest" });
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (sugItems[sugActive]) pick(sugItems[sugActive]);
    else if ($("guessInput").value.trim()) toast("Scegli un brano dall'elenco.");
  } else if (e.key === "Escape") {
    if (!$("suggestions").hidden) { e.preventDefault(); closeSuggestions(); }
  }
}

/* ------------------------------------------------------------
   Results
   ------------------------------------------------------------ */
const RANKS = [
  [0.9, "Juke-box umano"],
  [0.7, "Orecchio d'oro"],
  [0.5, "Habitué della radio"],
  [0.3, "Fischietta sotto la doccia"],
  [0.0001, "Ascoltatore distratto"],
  [0, "Ancora da sintonizzare"],
];
function showResults() {
  Player.stop();
  cancelAnimationFrame(rafId);
  const list = state.playlist;
  const total = totalPoints();
  const max = list.length * MAX_POINTS;
  const ratio = max ? total / max : 0;
  $("finalScore").textContent = fmtInt(total);
  $("finalMax").textContent = `su ${fmtInt(max)}`;
  $("finalRank").textContent = RANKS.find(([r]) => ratio >= r)[1];
  $("summaryHead").dataset.tone = ratio >= 0.55 ? "good" : ratio >= 0.25 ? "mid" : "bad";

  const solved = list.filter((e) => e.status === "won" || e.status === "partial");
  const fastest = list.filter((e) => e.status === "won").reduce((m, e) => Math.min(m, STEPS[e.step]), Infinity);
  $("statWon").textContent = `${solved.length} su ${list.length}`;
  $("statFast").textContent = Number.isFinite(fastest) ? fmtSec(fastest) : "nessuno";

  const best = load(BEST_KEY, {});
  const prev = best[state.poolSig];
  if ((prev == null || total > prev) && total > 0) { best[state.poolSig] = total; store(BEST_KEY, best); }
  $("statBest").textContent = prev == null
    ? (total > 0 ? "primo record su questo pool" : "nessun record ancora")
    : total > prev ? `nuovo record (prima ${fmtInt(prev)})` : `record su questo pool: ${fmtInt(prev)}`;

  // distribution: solved at attempt 1..6, X = not solved
  const buckets = Array(MAX_GUESSES + 1).fill(0);
  list.forEach((e) => { buckets[e.status === "won" || e.status === "partial" ? e.guesses.length - 1 : MAX_GUESSES]++; });
  const top = Math.max(1, ...buckets);
  $("dist").replaceChildren(...buckets.map((n, i) => {
    const li = document.createElement("li");
    li.className = "dist-row" + (i === MAX_GUESSES ? " is-miss" : "");
    li.innerHTML = `<span class="dist-label"></span><span class="dist-track"><span class="dist-bar"></span></span><span class="dist-n"></span>`;
    li.querySelector(".dist-label").textContent = i === MAX_GUESSES ? "X" : String(i + 1);
    li.querySelector(".dist-n").textContent = n;
    const bar = li.querySelector(".dist-bar");
    bar.style.setProperty("--w", n ? Math.max(0.06, n / top) : 0);
    bar.style.setProperty("--i", i);
    li.setAttribute("aria-label", `${i === MAX_GUESSES ? "Non indovinati" : `Al tentativo ${i + 1}`}: ${n}`);
    return li;
  }));

  $("recap").replaceChildren(...list.map((e) => {
    const li = document.createElement("li");
    li.className = "recap-row";
    li.dataset.status = e.status;
    li.innerHTML = `<img class="recap-art" alt="" loading="lazy" />
      <span class="recap-text"><b></b><span></span></span>
      <span class="recap-cells" aria-hidden="true"></span>
      <span class="recap-res"><span class="recap-pts"></span><span class="recap-how"></span></span>`;
    const img = li.querySelector("img");
    if (e.song.thumb) img.src = e.song.thumb;
    li.querySelector("b").textContent = e.song.title;
    const sub = li.querySelector(".recap-text span");
    sub.textContent = `${e.song.artist}${e.song.year ? " · " + e.song.year : ""}`;
    const dot = document.createElement("i");
    dot.className = "recap-tier";
    dot.dataset.tier = e.song.tier ?? 2;
    dot.title = TIER_NAME[e.song.tier] || TIER_NAME[3];
    sub.prepend(dot);
    li.querySelector(".recap-cells").replaceChildren(...cellsFor(e).map((v) => {
      const c = document.createElement("i");
      c.dataset.v = v;
      return c;
    }));
    li.querySelector(".recap-how").textContent = e.status === "won" ? fmtSec(STEPS[e.step])
      : e.status === "partial" ? "solo titolo" : e.status === "lost" ? "mancato" : "rivelato";
    li.querySelector(".recap-pts").textContent = e.points ? fmtInt(e.points) : "0";
    return li;
  }));
  showScreen("results");
}

// one cell per attempt: skip, wrong, artist, title, right, or unused
function cellsFor(e) {
  const out = e.guesses.map((g) => g.verdict);
  while (out.length < MAX_GUESSES) out.push("unused");
  return out;
}
const EMOJI = { skip: "⬜", wrong: "🟥", artist: "🟨", title: "🟦", right: "🟩", unused: "⬛" };
function poolLabel() {
  if (state.customYear) return `Anno ${state.customYear}`;
  const parts = [];
  if (state.eras.size) parts.push(ERAS.filter((e) => state.eras.has(e.id)).map((e) => e.label).join(", "));
  if (state.genres.size) parts.push(GENRES.filter((g) => state.genres.has(g.id)).map((g) => g.label).join(genreAll() ? " + " : ", "));
  return parts.join(" · ") || "Tutto il catalogo";
}
function shareText() {
  const list = state.playlist;
  const rows = [];
  for (let i = 0; i < list.length; i += 2) {
    rows.push(list.slice(i, i + 2).map((e) => cellsFor(e).map((v) => EMOJI[v]).join("")).join("  "));
  }
  const total = totalPoints();
  return `Guess the Song · ${poolLabel()} · ${list.length} brani\n\n${rows.join("\n")}\n\nPunteggio ${fmtInt(total)}/${fmtInt(list.length * MAX_POINTS)} · ${$("finalRank").textContent}`;
}
async function share() {
  const text = shareText();
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ text }); return; }
    await navigator.clipboard.writeText(text);
    toast("Risultato copiato negli appunti.");
  } catch (e) {
    if (e && e.name === "AbortError") return;
    toast("Copia non riuscita.");
  }
}

/* ------------------------------------------------------------
   Exit dialog
   ------------------------------------------------------------ */
function askExit() {
  const d = $("exitDialog");
  if (typeof d.showModal === "function") d.showModal();
  else if (confirm("Uscire dal round? I progressi andranno persi.")) exitRound();
}
// Dialogs close with a short exit animation (100 ms) instead of vanishing.
function closeDialog(d, value) {
  if (!d.open || d.classList.contains("is-closing")) return;
  d.classList.add("is-closing");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  setTimeout(() => { d.classList.remove("is-closing"); d.close(value); }, reduce ? 0 : 100);
}
function wireDialog(d) {
  d.addEventListener("submit", (e) => { e.preventDefault(); closeDialog(d, e.submitter ? e.submitter.value : ""); });
  d.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(d, "cancel"); });
  d.addEventListener("click", (e) => { if (e.target === d) closeDialog(d, "cancel"); });   // click on the backdrop
}
function exitRound() {
  state.token++;
  Player.stop();
  cancelAnimationFrame(rafId);
  showScreen("setup");
}

/* ------------------------------------------------------------
   Wire up
   ------------------------------------------------------------ */
function init() {
  if (!Array.isArray(window.ARTISTS)) { document.body.textContent = "Catalogo mancante (data/artists.js)."; return; }
  window.ARTISTS = window.ARTISTS.map(([n, g, d, id]) => ({ n, g, d, id }));
  renderSetup();
  $("yearInput").min = YEAR_MIN;
  $("yearInput").max = YEAR_MAX;
  $("yearInput").addEventListener("input", updateSetup);
  $("startBtn").addEventListener("click", startRound);
  // drop names no longer in the catalog (old prefs)
  const known = new Set(ARTISTS.map((a) => a.n));
  [...state.excluded].forEach((n) => { if (!known.has(n)) state.excluded.delete(n); });
  renderExcluded();
  $("exInput").addEventListener("input", () => { exActive = 0; renderExSuggest(); });
  $("exInput").addEventListener("keydown", onExKey);
  $("exInput").addEventListener("blur", () => setTimeout(closeExSuggest, 150));
  $("exBox").addEventListener("click", (e) => { if (e.target === $("exBox") || e.target === $("exTokens")) $("exInput").focus(); });
  $("genreMode").querySelectorAll(".seg-opt").forEach((b) => b.addEventListener("click", () => {
    state.genreMode = b.dataset.mode;
    updateSetup();
  }));
  $("exClear").addEventListener("click", () => { state.excluded.clear(); renderExcluded(); updateSetup(); });
  $("clearBtn").addEventListener("click", () => {
    state.eras.clear(); state.genres.clear(); $("yearInput").value = "";
    document.querySelectorAll(".chip").forEach((b) => b.setAttribute("aria-pressed", "false"));
    updateSetup();
  });

  $("playBtn").addEventListener("click", togglePlay);
  $("actionBtn").addEventListener("click", onAction);
  $("pickClear").addEventListener("click", () => clearPick(true));
  wireDialog($("helpDialog"));
  wireDialog($("exitDialog"));
  $("nextBtn").addEventListener("click", nextSong);
  $("exitBtn").addEventListener("click", askExit);
  $("exitDialog").addEventListener("close", () => { if ($("exitDialog").returnValue === "exit") exitRound(); });
  $("helpBtn").addEventListener("click", () => $("helpDialog").showModal());

  const input = $("guessInput");
  input.addEventListener("input", onGuessInput);
  input.addEventListener("keydown", onGuessKey);
  input.addEventListener("blur", () => setTimeout(closeSuggestions, 150));
  input.addEventListener("focus", () => { if (input.value.trim()) renderSuggestions(); });

  $("logoLink").addEventListener("click", (e) => {
    e.preventDefault();
    const screen = document.body.dataset.screen;
    if (screen === "game") askExit();
    else if (screen !== "loading") showScreen("setup");
  });

  $("againBtn").addEventListener("click", startRound);
  $("newBtn").addEventListener("click", () => showScreen("setup"));
  $("shareBtn").addEventListener("click", share);

  // Keyboard: Space = play/stop (outside a non-empty search field)
  document.addEventListener("keydown", (e) => {
    if (document.body.dataset.screen !== "game" || document.querySelector("dialog[open]")) return;
    const typing = e.target === input && input.value.length > 0;
    if (e.key === " " && !typing && e.target.tagName !== "BUTTON") { e.preventDefault(); togglePlay(); }
    else if (state.picked && (e.key === "Escape" || (e.key === "Backspace" && e.target.tagName !== "INPUT"))) { e.preventDefault(); clearPick(true); }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { Player.stop(); if (cur()) renderControls(); } });

  showScreen("setup");
  updateSetup();
}

init();
