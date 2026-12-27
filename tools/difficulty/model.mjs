// Automatic difficulty model: no human/Claude judgement needed at run time.
// Gradient-boosted regression trees (pure JS) on features any script can fetch by itself
// (Deezer plays, iTunes order, artist era/genre, title language). Trained on the judged songs.
import { XMAS } from "./lib.mjs";

const IT_WORDS = /\b(il|lo|la|le|gli|di|che|non|per|una|uno|mi|ti|si|sei|sono|amore|come|cosa|piu|del|della|nel|con|tu|io|noi|vita|cuore|notte|sole|mare|ancora|sempre|quando|dove|tutto|tutti|ma|ci|anni|bella|mio|mia|tuo|tua|questo|questa|ciao|domani|ieri|cielo|ragazza|donna|uomo|estate|canzone)\b/i;
const EN_WORDS = /\b(the|you|your|me|my|i|in|of|love|baby|don't|dont|it|is|on|to|night|dance|tonight|be|we|all|girl|boy|man|heart|time|way|life|world|one|no|yes|oh)\b/i;
const DEC = { 6: 1960, 7: 1970, 8: 1980, 9: 1990, 0: 2000, 1: 2010, 2: 2020 };
export const FEATURES = ["rank", "noRank", "posItunes", "posDeezer", "relTop", "artistTop", "artistTop3", "artistHits", "italianAct", "italianTitle", "xmas", "eraFirst", "eraLast", "pop", "rock", "hiphop", "dance", "rnb", "disco", "songs", "rankVsTop3", "artistFans", "year", "yearInCareer", "yearUnknown",
  "itunesVersions", "deezerVersions", "wikiLangs", "hasWiki", "wikiShare", "artistWikiSongs", "artistOnWikidata"];

// All features of every song of one artist. artist = { g, d }, entry = cache entry { songs, ranks }.
export function artistFeatures(artist, entry) {
  const rank = (k) => (entry.ranks[k] == null ? null : entry.ranks[k] / 1000 - (XMAS.test(k) ? 150 : 0));
  const keys = entry.songs.map(([k]) => k);
  const ranked = keys.filter((k) => rank(k) != null).sort((a, b) => rank(b) - rank(a));
  const top = ranked.length ? rank(ranked[0]) : 0;
  const top3 = ranked.slice(0, 3).reduce((s, k) => s + rank(k), 0) / Math.max(1, Math.min(3, ranked.length));
  const hits = ranked.filter((k) => rank(k) >= 700).length;
  const italianAct = artist.g.includes("i") ? 1 : 0;
  const decs = [...artist.d].map((c) => DEC[c]).filter(Boolean).sort();
  const g = (c) => (artist.g.includes(c) ? 1 : 0);
  const year = (k) => (entry.years && entry.years[k]) || null;
  const ys = keys.map(year).filter(Boolean);
  const firstYear = ys.length ? Math.min(...ys) : decs[0] || 1990;
  const wd = (k) => (entry.wd || {})[k] || 0;   // Wikipedia languages with an article on the song
  const wdMax = Math.max(0, ...keys.map(wd));
  const wdSongs = keys.filter((k) => wd(k)).length;
  const out = {};
  entry.songs.forEach(([k, title], i) => {
    const r = rank(k);
    const itTitle = italianAct && !(EN_WORDS.test(title) && !IT_WORDS.test(title)) ? 1 : 0;
    out[k] = [r ?? 0, r == null ? 1 : 0, i, r == null ? 30 : ranked.indexOf(k), r == null || !top ? 0 : r / top, top, top3, hits,
      italianAct, itTitle, XMAS.test(k) ? 1 : 0, decs[0] || 1990, decs[decs.length - 1] || 1990,
      g("p"), g("r"), g("h"), g("e"), g("s"), g("d"), keys.length, (r ?? 0) - top3,
      Math.log10(Math.max(entry.fans || 0, 100)), year(k) || 0, year(k) ? year(k) - firstYear : 0, year(k) ? 0 : 1,
      Math.log2(1 + ((entry.versions || {})[k] || 0)), Math.log2(1 + ((entry.dzVersions || {})[k] || 0)),
      wd(k), wd(k) ? 1 : 0, wdMax ? wd(k) / wdMax : 0, wdSongs, entry.wdArtist ? 1 : 0];
  });
  return out;
}

// ---- gradient boosting (squared loss on an ordinal target: X=0 V=1 H=2 E=3), histogram splits
const BINS = 48;
function binning(X) {
  const F = X[0].length, edges = [];
  for (let f = 0; f < F; f++) {
    const vals = [...new Set(X.map((x) => x[f]))].sort((a, b) => a - b);
    const e = [];
    if (vals.length <= BINS) for (let i = 0; i < vals.length - 1; i++) e.push((vals[i] + vals[i + 1]) / 2);
    else { const all = X.map((x) => x[f]).sort((a, b) => a - b); for (let i = 1; i < BINS; i++) { const v = all[Math.floor((i * all.length) / BINS)]; if (!e.length || v > e[e.length - 1]) e.push(v); } }
    edges.push(e);
  }
  const B = X.map((x) => x.map((v, f) => { const e = edges[f]; let lo = 0, hi = e.length; while (lo < hi) { const m = (lo + hi) >> 1; if (v > e[m]) lo = m + 1; else hi = m; } return lo; }));
  return { edges, B };
}
function buildTree(Bn, edges, res, idx, depth, minLeaf) {
  let sum = 0; for (const i of idx) sum += res[i];
  const mean = sum / idx.length;
  if (depth === 0 || idx.length < 2 * minLeaf) return { v: mean };
  let best = null;
  for (let f = 0; f < edges.length; f++) {
    const nb = edges[f].length + 1, hs = new Float64Array(nb), hc = new Uint32Array(nb);
    for (const i of idx) { const b = Bn[i][f]; hs[b] += res[i]; hc[b]++; }
    let sl = 0, cl = 0;
    for (let b = 0; b < nb - 1; b++) {
      sl += hs[b]; cl += hc[b];
      const cr = idx.length - cl;
      if (cl < minLeaf || cr < minLeaf) continue;
      const sr = sum - sl, gain = (sl * sl) / cl + (sr * sr) / cr;
      if (!best || gain > best.gain) best = { f, b, gain };
    }
  }
  if (!best) return { v: mean };
  const L = [], R = []; for (const i of idx) (Bn[i][best.f] <= best.b ? L : R).push(i);
  return { f: best.f, t: +edges[best.f][best.b].toFixed(4), l: buildTree(Bn, edges, res, L, depth - 1, minLeaf), r: buildTree(Bn, edges, res, R, depth - 1, minLeaf) };
}
const evalTree = (n, x) => (n.v !== undefined ? n.v : evalTree(x[n.f] <= n.t ? n.l : n.r, x));

export function train(X, y, { trees = 100, depth = 4, lr = 0.12, minLeaf = 30, sample = 0.7, seed = 7 } = {}) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const { edges, B } = binning(X);
  const base = y.reduce((a, b) => a + b, 0) / y.length;
  const pred = new Array(y.length).fill(base);
  const model = { base, lr, trees: [] };
  for (let t = 0; t < trees; t++) {
    const res = y.map((v, i) => v - pred[i]);
    const idx = []; for (let i = 0; i < y.length; i++) if (rnd() < sample) idx.push(i);
    const tree = buildTree(B, edges, res, idx, depth, minLeaf);
    model.trees.push(tree);
    for (let i = 0; i < y.length; i++) pred[i] += lr * evalTree(tree, X[i]);
  }
  return model;
}
export const score = (model, x) => model.trees.reduce((s, t) => s + model.lr * evalTree(t, x), model.base);
// Two models: an ordinal one (X/V/H) and a dedicated "facile" detector tuned for precision.
export const tierOf = (model, x) => {
  if (model.easy && score(model.easy, x) >= model.easy.cut) return "E";
  const v = score(model, x), [e, h, f] = model.cuts;
  return v >= e && !model.easy ? "E" : v >= h ? "H" : v >= f ? "V" : "X";
};
// Lowest cut whose precision on "facile" stays >= target (maximises easy songs found).
export function easyCut(scores, isE, target = 0.8) {
  const order = scores.map((s, i) => [s, isE[i]]).sort((a, b) => b[0] - a[0]);
  let tp = 0, best = order.length ? order[0][0] + 1 : 1;
  for (let i = 0; i < order.length; i++) { tp += order[i][1]; if (i >= 20 && tp / (i + 1) >= target) best = order[i][0]; }
  return best;
}

// Cut points on the score: false "easy" costs triple, dropping a known song costs extra.
export function tuneCuts(scores, y) {
  let best = null;
  for (let e = 1.8; e <= 3.2; e += 0.05) for (let h = 0.9; h < e; h += 0.05) for (let f = 0.3; f < h; f += 0.05) {
    let c = 0;
    for (let i = 0; i < y.length; i++) {
      const p = scores[i] >= e ? 3 : scores[i] >= h ? 2 : scores[i] >= f ? 1 : 0;
      if (p === y[i]) continue;
      c += Math.abs(p - y[i]) + (p === 3 ? 2 : 0) + (p === 0 && y[i] >= 2 ? 1 : 0);
    }
    if (!best || c < best.c) best = { c, cuts: [+e.toFixed(2), +h.toFixed(2), +f.toFixed(2)] };
  }
  return best.cuts;
}
