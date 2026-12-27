// Step 2 — write the work files for the songs that still need a human-quality judgement:
//   work/judge-N.tsv   artists with songs never judged (new artists, or new songs on iTunes)
//   work/review-N.tsv  songs judged "easy" that have not passed the strict review yet
// and work/PROMPT.md with the exact instructions for whoever does the judging (Claude agents).
import fs from "node:fs";
import path from "node:path";
import { loadCatalog, readJSON, loadJudgements, loadReviews, CACHE, WORK } from "./lib.mjs";

const CHUNK = 120;
const catalog = loadCatalog();
const cache = readJSON(CACHE, {});
const judged = loadJudgements();
const reviews = loadReviews();

fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(WORK, { recursive: true });

const toJudge = [], toReview = [], notFetched = [];
for (const a of catalog) {
  const c = cache[a.id];
  if (!c) { notFetched.push(a.name); continue; }
  const j = judged[a.id] || {};
  const fresh = c.songs.filter(([k]) => !(k in j));
  if (fresh.length) toJudge.push(`${a.id}\t${a.name}\t${a.g}\t${a.d}\t` + fresh.map(([k, t]) => `${k}=${t}`).join(" ; "));
  for (const [k, t] of c.songs) if (j[k] === "E" && !reviews[a.id + "|" + k]) toReview.push(`${a.id}\t${a.name}\t${a.d}\t${k}\t${t}`);
}
for (let i = 0; i < toJudge.length; i += CHUNK) fs.writeFileSync(path.join(WORK, `judge-${i / CHUNK}.tsv`), toJudge.slice(i, i + CHUNK).join("\n") + "\n");
for (let i = 0; i < toReview.length; i += 500) fs.writeFileSync(path.join(WORK, `review-${i / 500}.tsv`), toReview.slice(i, i + 500).join("\n") + "\n");

const stamp = new Date().toISOString().slice(0, 7);
fs.writeFileSync(path.join(WORK, "PROMPT.md"), `# Istruzioni per classificare i brani

Una sessione Claude Code (o più agenti in parallelo, uno per file) esegue questi due compiti.
Quando hanno finito: \`node tools/difficulty/3-build.mjs\`.

## A. File judge-N.tsv → tools/difficulty/judgements/${stamp}-judge-N.txt

You classify songs by how recognizable they are for a song-guessing game played by a broad ITALIAN audience
(mixed ages, casual listeners, not experts) hearing a short clip. Use only your own knowledge (no web).
Input lines: id<TAB>name<TAB>genres<TAB>decades<TAB>songs, songs = "key=Title ; key=Title ; ..." (genre letter i = Italian artist).
Classify EVERY song of EVERY artist in the file:
- E (facile): most Italians would recognize it: signature hits, evergreens, huge radio hits in Italy. Usually only 1–3 per artist, and only for well-known artists; lesser-known artists may have none.
- H (difficile): known to fans or to people who were around at the time; many casual players would miss it.
- V (molto difficile): minor single/album track known mainly to fans.
- X (sconosciuto): practically unknown to almost everyone. When unsure whether a song was ever notable, use X.
Be strict with E: an artist's 3rd–4th biggest song is usually H. Think of Italian radio/TV exposure (Sanremo, Festivalbar, ads, films), not US charts only.
Output: one line per artist, every song key listed exactly once, keys exactly as given:
id|E=key,key|H=key,key|V=key,key|X=key,key

## B. File review-N.tsv → tools/difficulty/judgements/review-${stamp}-N.txt

Strict review: every song in the file is currently "FACILE". The bar: a typical Italian adult hearing ~10 seconds would very
likely recognise it (THE signature song of a very famous act, an evergreen, a massive radio/TV hit in Italy). If in doubt, it is not facile.
Input lines: id<TAB>artist<TAB>decades<TAB>key<TAB>title. Output one line per input song: id|key|keep or id|key|demote.
`);

console.log(`artists to judge: ${toJudge.length} (files: ${Math.ceil(toJudge.length / CHUNK)})`);
console.log(`easy songs to review: ${toReview.length} (files: ${Math.ceil(toReview.length / 500)})`);
if (notFetched.length) console.log(`not fetched yet (run step 1 first): ${notFetched.length} — ${notFetched.slice(0, 8).join(", ")}${notFetched.length > 8 ? "…" : ""}`);
if (!toJudge.length && !toReview.length) console.log("nothing to judge: go straight to step 3.");
else console.log(`work files and instructions in ${path.relative(process.cwd(), WORK)}/`);
