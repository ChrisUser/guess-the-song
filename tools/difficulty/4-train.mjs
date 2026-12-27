// Train the automatic model on the judged songs and save it to model.json.
// Reports accuracy on artists the model never saw (5-fold, split by artist), i.e. the real
// situation of a new artist entering the catalog.
//   node tools/difficulty/4-train.mjs
import fs from "node:fs";
import path from "node:path";
import { loadCatalog, readJSON, loadJudgements, loadReviews, CACHE, HERE } from "./lib.mjs";
import { artistFeatures, train, score, tuneCuts, easyCut, tierOf, FEATURES } from "./model.mjs";
const EASY_PRECISION = 0.8;   // when the model says "facile", it must be right at least 4 times in 5
const EASY_OPTS = { trees: 150, depth: 5, minLeaf: 20 };
const salted = (id, salt) => { let h = salt; for (const ch of id) h = (h * 37 + ch.charCodeAt(0)) >>> 0; return h; };
const fitAll = (rows) => {
  const m = train(rows.map((r) => r.x), rows.map((r) => Math.min(r.y, 2)));          // X/V/H scale
  m.cuts = [99, ...tuneCuts(rows.map((r) => score(m, r.x)), rows.map((r) => Math.min(r.y, 2))).slice(1)];
  const isE = (r) => (r.y === 3 ? 1 : 0);
  // the "facile" cut is chosen on scores of artists left out of training (3 inner folds)
  const oof = [], oofE = [];
  for (let f = 0; f < 3; f++) {
    const tr = rows.filter((r) => salted(r.artist, 11) % 3 !== f), te = rows.filter((r) => salted(r.artist, 11) % 3 === f);
    const e = train(tr.map((r) => r.x), tr.map(isE), EASY_OPTS);
    for (const r of te) { oof.push(score(e, r.x)); oofE.push(isE(r)); }
  }
  m.easy = train(rows.map((r) => r.x), rows.map(isE), EASY_OPTS);
  m.easy.cut = easyCut(oof, oofE, EASY_PRECISION);
  if (process.env.CURVE) {
    const totalE = oofE.reduce((a, b) => a + b, 0);
    for (const p of [0.5, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85]) {
      const c = easyCut(oof, oofE, p); let tp = 0, n = 0;
      oof.forEach((s, i) => { if (s >= c) { n++; tp += oofE[i]; } });
      console.log(`  target ${p}: precision ${(100 * tp / Math.max(1, n)).toFixed(0)}% · easy found ${(100 * tp / totalE).toFixed(0)}% (${tp}/${totalE})`);
    }
  }
  return m;
};

const MODEL = process.env.MODEL_FILE ? path.resolve(process.env.MODEL_FILE) : path.join(HERE, "model.json");
const catalog = loadCatalog();
const cache = readJSON(CACHE, {});
const judged = loadJudgements();
const reviews = loadReviews();
const Y = { X: 0, V: 1, H: 2, E: 3 };

const rows = [];   // { artist, x, y }
for (const a of catalog) {
  const c = cache[a.id], j = judged[a.id];
  if (!c || !j) continue;
  const F = artistFeatures(a, c);
  for (const [k] of c.songs) {
    if (!(k in j)) continue;
    let t = j[k];
    if (t === "E" && reviews[a.id + "|" + k] === "demote") t = "H";
    rows.push({ artist: a.id, x: F[k], y: Y[t] });
  }
}
console.log(`training songs: ${rows.length} from ${new Set(rows.map((r) => r.artist)).size} artists`);

// 5-fold cross-validation by artist
const artists = [...new Set(rows.map((r) => r.artist))].sort();
const fold = (id) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 5; };
const cm = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
for (let f = 0; f < (process.env.SKIP_CV ? 0 : 5); f++) {
  const tr = rows.filter((r) => fold(r.artist) !== f), te = rows.filter((r) => fold(r.artist) === f);
  const m = fitAll(tr);
  const T = { X: 0, V: 1, H: 2, E: 3 };
  for (const r of te) cm[r.y][T[tierOf(m, r.x)]]++;
  process.stdout.write(`  fold ${f + 1}/5\r`);
}
const n = rows.length, exact = cm.reduce((s, r, i) => s + r[i], 0);
const predE = cm.reduce((s, r) => s + r[3], 0), rightE = cm[3][3];
const near = cm.reduce((s, r, i) => s + r.reduce((t, v, j) => t + (Math.abs(i - j) <= 1 ? v : 0), 0), 0);
const lostKnown = cm[3][0] + cm[2][0];
console.log(`\nunseen artists: exact tier ${(100 * exact / n).toFixed(1)}% · within one tier ${(100 * near / n).toFixed(1)}%`);
console.log(`"facile" precision ${(100 * rightE / Math.max(1, predE)).toFixed(1)}% (${rightE}/${predE}) · easy songs found ${(100 * rightE / cm[3].reduce((a, b) => a + b, 0)).toFixed(1)}%`);
console.log(`known songs (E/H) wrongly discarded: ${lostKnown}`);
console.log("confusion (rows = judgement X V H E, cols = model X V H E):");
["X", "V", "H", "E"].forEach((t, i) => console.log(`  ${t}  ${cm[i].map((v) => String(v).padStart(6)).join("")}`));

// final model on everything
const m = fitAll(rows);
m.features = FEATURES;
m.trained = new Date().toISOString().slice(0, 10);
m.songs = rows.length;
m.cv = { exact: +(exact / n).toFixed(3), easyPrecision: +(rightE / Math.max(1, predE)).toFixed(3) };
fs.writeFileSync(MODEL, JSON.stringify(m));
console.log(`saved ${path.relative(process.cwd(), MODEL)} (${(fs.statSync(MODEL).size / 1024).toFixed(0)} KB), cuts ${m.cuts}`);
