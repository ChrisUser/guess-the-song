// Step 1 — for every catalog artist not in the cache yet: the songs the game can draw (iTunes,
// same rules as the game) and the Deezer play rank of each one. Incremental and resumable.
//   node tools/difficulty/1-fetch.mjs              only new artists / unfinished songs
//   node tools/difficulty/1-fetch.mjs --refresh    re-fetch everything (e.g. once a year)
//   node tools/difficulty/1-fetch.mjs --artist ID  re-fetch one artist
import { loadCatalog, gameRules, api, readJSON, writeJSON, CACHE } from "./lib.mjs";

const PER_ARTIST = 24;            // the game draws from an artist's ~14 best songs, plus deeper cuts
const args = process.argv.slice(2);
const refresh = args.includes("--refresh");
const itunesOnly = args.includes("--itunes-only");   // re-read songs/years from iTunes, keep measured plays
const only = args.includes("--artist") ? args[args.indexOf("--artist") + 1] : null;

const catalog = loadCatalog();
const R = gameRules();
const cache = readJSON(CACHE, {});
const save = () => writeJSON(CACHE, cache);
// never lose finished work: save on any crash or Ctrl-C
process.on("uncaughtException", (e) => { console.error("error:", e.message); save(); process.exit(1); });
process.on("SIGINT", () => { save(); process.exit(130); });
const nrm = (s) => R.stripAccents(s).toLowerCase().replace(/&/g, " and ").replace(/^the\s+/, "").replace(/[^a-z0-9]+/g, "");

const need = catalog.filter((a) => (only ? a.id === only : refresh || itunesOnly || !cache[a.id] || !cache[a.id].songs || !cache[a.id].years || !cache[a.id].versions));
console.log(`catalog ${catalog.length} · cached ${Object.keys(cache).length} · to fetch from iTunes ${need.length}`);

// 1) iTunes: 6 artists per lookup, ~20 requests/minute
for (let i = 0; i < need.length; i += 6) {
  const chunk = need.slice(i, i + 6);
  const d = await api("itunes.apple.com", `/lookup?id=${chunk.map((a) => a.id).join(",")}&entity=song&limit=200&country=IT`, 3000);
  for (const a of chunk) {
    const seen = new Set(), songs = [], years = {};
    for (const t of d.results || []) {
      if (t.wrapperType !== "track" || !t.previewUrl || (t.kind && t.kind !== "song")) continue;
      if (String(t.artistId) !== a.id && !R.creditStartsWith(t.artistName, a.name)) continue;
      if (t.trackTimeMillis && (t.trackTimeMillis < 90000 || t.trackTimeMillis > 900000)) continue;
      if (R.isBadVersion(t)) continue;
      const k = R.titleKey(t.trackName);
      if (!k || seen.has(k)) continue;
      seen.add(k); songs.push([k, R.cleanTitle(t.trackName)]);
      years[k] = parseInt((t.releaseDate || "").slice(0, 4), 10) || null;
      if (songs.length >= PER_ARTIST) break;
    }
    const old = cache[a.id];
    // keep ranks already measured for songs that are still there
    const ranks = {};
    if (old && old.ranks && !refresh) for (const [k] of songs) if (k in old.ranks) ranks[k] = old.ranks[k];
    // earliest release year per song (compilations carry later dates)
    for (const t of d.results || []) { const k = t.wrapperType === "track" && R.titleKey(t.trackName || ""); const y = parseInt((t.releaseDate || "").slice(0, 4), 10); if (k in years && y && (!years[k] || y < years[k])) years[k] = y; }
    // how many recordings of each song the act has on iTunes (live, compilations, reissues): hits have many
    const versions = {};
    for (const t of d.results || []) {
      if (t.wrapperType !== "track" || (String(t.artistId) !== a.id && !R.creditStartsWith(t.artistName || "", a.name))) continue;
      const k = R.titleKey(t.trackName || ""); if (k in years) versions[k] = (versions[k] || 0) + 1;
    }
    cache[a.id] = { name: a.name, songs, ranks, years, versions, dzVersions: (old && old.dzVersions) || {}, wiki: (old && old.wiki) || {}, fans: old && old.fans != null && !refresh ? old.fans : null, fetched: new Date().toISOString().slice(0, 10) };
    if (!songs.length) console.warn(`  ! ${a.name} (${a.id}): no playable songs on iTunes IT`);
  }
  save();
  if ((i / 6) % 10 === 0) console.log(`  itunes ${Math.min(i + 6, need.length)}/${need.length}`);
}

// 2) Deezer artist fans (how famous the act is): the exact-name match with the most-played top songs
const fanJobs = catalog.filter((a) => cache[a.id] && cache[a.id].fans == null);
console.log(`deezer artists to size up: ${fanJobs.length}`);
async function fansWorker() {
  while (fanJobs.length) {
    const a = fanJobs.shift();
    const s = await api("api.deezer.com", `/search/artist?q=${encodeURIComponent(a.name)}&limit=10`, 110);
    const hits = (s.data || []).filter((h) => nrm(h.name) === nrm(a.name)).sort((x, y) => y.nb_fan - x.nb_fan).slice(0, 3);
    let best = 0, fans = 0;
    for (const h of hits) {
      const top = await api("api.deezer.com", `/artist/${h.id}/top?limit=10`, 110);
      const sc = (top.data || []).reduce((n, x) => n + x.rank, 0);
      if (sc > best) { best = sc; fans = h.nb_fan; }
    }
    cache[a.id].fans = fans;
  }
}
await Promise.all(Array.from({ length: 6 }, fansWorker));
save();

// 3) Deezer: rank of each song still unmeasured, 8 workers on one rate limiter (quota 50 req / 5 s)
const jobs = [];
for (const a of catalog) {
  const c = cache[a.id]; if (!c) continue;
  for (const [k, title] of c.songs) if (!(k in c.ranks)) jobs.push({ a, k, title });
}
console.log(`deezer songs to measure: ${jobs.length}`);
let done = 0;
async function worker() {
  while (jobs.length) {
    const { a, k, title } = jobs.shift();
    const okArtist = (n) => { const x = nrm(n), y = nrm(a.name); return x === y || x.startsWith(y) || y.startsWith(x); };
    let best = null;
    for (const q of [`artist:"${a.name}" track:"${title}"`, `${a.name} ${title}`]) {
      const d = await api("api.deezer.com", `/search?q=${encodeURIComponent(q)}&limit=15`, 110);
      for (const r of d.data || []) {
        if (!okArtist(r.artist.name)) continue;
        if (R.titleKey(r.title_short || r.title) !== k && R.titleKey(r.title) !== k) continue;
        best = Math.max(best ?? 0, r.rank);
      }
      if (best != null) break;
    }
    cache[a.id].ranks[k] = best;
    if (++done % 500 === 0) { save(); console.log(`  deezer ${done}`); }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
save();

// 4) Deezer: how many recordings of the song by the act exist (compilations, live, reissues)
const vJobs = [];
for (const a of catalog) { const c = cache[a.id]; if (!c) continue; c.dzVersions ||= {}; for (const [k, title] of c.songs) if (!(k in c.dzVersions)) vJobs.push({ a, k, title }); }
console.log(`deezer version counts to fetch: ${vJobs.length}`);
done = 0;
async function vWorker() {
  while (vJobs.length) {
    const { a, k, title } = vJobs.shift();
    const d = await api("api.deezer.com", `/search?q=${encodeURIComponent(`artist:"${a.name}" track:"${title}"`)}&limit=1`, 110);
    cache[a.id].dzVersions[k] = d.total ?? 0;
    if (++done % 1000 === 0) { save(); console.log(`  versions ${done}`); }
  }
}
const versionsPhase = Promise.all(Array.from({ length: 8 }, vWorker));

// 5) Wikidata: for every song of the act, in how many Wikipedia languages it has an article
// (sitelinks). Artists are matched through their Apple Music/iTunes artist ID (property P2850),
// so one query covers ~80 artists. Songs and singles only (no albums with the same title).
async function wikidataPhase() {
  const todo = catalog.filter((a) => cache[a.id] && !cache[a.id].wd);
  console.log(`wikidata: ${todo.length} artists`);
  for (let i = 0; i < todo.length; i += 80) {
    const chunk = todo.slice(i, i + 80);
    const q = `SELECT ?itunes ?songLabel ?n WHERE {
      VALUES ?itunes { ${chunk.map((a) => `"${a.id}"`).join(" ")} }
      VALUES ?type { wd:Q134556 wd:Q7366 wd:Q2188189 wd:Q105543609 }
      ?artist wdt:P2850 ?itunes .
      ?song wdt:P175 ?artist ; wdt:P31 ?type ; wikibase:sitelinks ?n .
      SERVICE wikibase:label { bd:serviceParam wikibase:language "it,en". }
    }`;
    const d = await api("query.wikidata.org", "/sparql?format=json&query=" + encodeURIComponent(q), 1500);
    const found = new Set();
    for (const a of chunk) cache[a.id].wd = {};
    for (const b of (d.results && d.results.bindings) || []) {
      const a = chunk.find((x) => x.id === b.itunes.value); if (!a) continue;
      found.add(a.id);
      const k = R.titleKey(b.songLabel.value), n = +b.n.value;
      if (k && (cache[a.id].wd[k] || 0) < n) cache[a.id].wd[k] = n;
    }
    for (const a of chunk) cache[a.id].wdArtist = found.has(a.id);   // false: act not linked on Wikidata
    save();
    console.log(`  wikidata ${Math.min(i + 80, todo.length)}/${todo.length}`);
  }
}
// Deezer version counts and Wikidata run side by side (different hosts, separate limits)
await Promise.all([versionsPhase, wikidataPhase()]);
save();
console.log("fetch done.");
