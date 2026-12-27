// Shared helpers for the difficulty pipeline (Node 18+, no dependencies).
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import dns from "node:dns";
import vm from "node:vm";

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
export const HERE = path.join(ROOT, "tools/difficulty");
export const CACHE = process.env.CACHE_FILE ? path.resolve(process.env.CACHE_FILE) : path.join(HERE, "cache/songs.json");
export const JUDGE_DIR = process.env.JUDGE_DIR ? path.resolve(process.env.JUDGE_DIR) : path.join(HERE, "judgements");
export const WORK = process.env.WORK_DIR ? path.resolve(process.env.WORK_DIR) : path.join(HERE, "work");
export const OUT = process.env.TIERS_OUT ? path.resolve(process.env.TIERS_OUT) : path.join(ROOT, "data/tiers.js");

export const readJSON = (f, fallback) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : fallback);
export const writeJSON = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + ".tmp", JSON.stringify(v)); fs.renameSync(f + ".tmp", f); };

// The catalog the game uses (or another file, for tests: CATALOG=path/to/artists.js).
export function loadCatalog() {
  const file = process.env.CATALOG ? path.resolve(process.env.CATALOG) : path.join(ROOT, "data/artists.js");
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), ctx);
  const list = ctx.window.ARTISTS;
  if (!Array.isArray(list) || !list.length) throw new Error("catalog not found or empty: " + file);
  const seen = new Set();
  return list.map(([name, g, d, id]) => {
    if (!name || !id) throw new Error("bad catalog row: " + JSON.stringify([name, g, d, id]));
    if (seen.has(id)) throw new Error("duplicate artist id in catalog: " + id + " " + name);
    seen.add(id);
    return { name, g, d, id: String(id) };
  });
}

// The game's own title/version rules, taken from app.js so the keys always match the game.
export function gameRules() {
  const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  const a = src.indexOf("function stripAccents"), b = src.indexOf("/* ------------------------------------------------------------\n   Network");
  if (a < 0 || b < 0) throw new Error("cannot find the normalisation section in app.js");
  const ctx = vm.createContext({});
  vm.runInContext(src.slice(a, b) + "\n;this.r={titleKey,cleanTitle,isBadVersion,creditStartsWith,stripAccents};", ctx);
  return ctx.r;
}
export const XMAS = /christmas|xmas|natale|navidad|noel|jingle|sleigh|santaclaus|silentnight|feliz|rudolph|snow/;

// ---- network: system DNS first, DNS-over-HTTPS (1.1.1.1) when the local resolver refuses
const dohCache = new Map();
function doh(host) {
  return new Promise((resolve, reject) => {
    https.get({ host: "1.1.1.1", path: `/dns-query?name=${host}&type=A`, headers: { accept: "application/dns-json" }, timeout: 10000 }, (res) => {
      let b = ""; res.on("data", (c) => (b += c));
      res.on("end", () => { try { const ip = (JSON.parse(b).Answer || []).filter((x) => x.type === 1).map((x) => x.data)[0]; ip ? resolve(ip) : reject(new Error("no A record for " + host)); } catch (e) { reject(e); } });
    }).on("error", reject);
  });
}
function lookup(host, opts, cb) {
  const done = (ip) => (opts && opts.all ? cb(null, [{ address: ip, family: 4 }]) : cb(null, ip, 4));
  if (dohCache.has(host)) return done(dohCache.get(host));
  dns.lookup(host, { family: 4 }, (err, ip) => {
    if (!err) return done(ip);
    doh(host).then((ip2) => { dohCache.set(host, ip2); done(ip2); }, (e) => cb(e));
  });
}
function getOnce(host, p) {
  return new Promise((resolve, reject) => {
    const req = https.request({ host, path: p, lookup, timeout: 20000, headers: { "user-agent": "GuessTheSongTools/1.0 (offline data build for a hobby quiz game)" } }, (res) => {
      let b = ""; res.on("data", (c) => (b += c));
      res.on("end", () => {
        if (res.statusCode === 403 || res.statusCode === 429) return reject(Object.assign(new Error("rate limited"), { rate: true }));
        try { resolve(JSON.parse(b)); } catch { reject(new Error(`bad JSON from ${host} (${res.statusCode})`)); }
      });
    });
    req.on("error", reject); req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("socket", (sock) => { if (!sock.__guarded) { sock.__guarded = true; sock.on("error", () => {}); } });   // a dropped connection must not crash the run
    req.end();
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// One rate limiter per host, shared by concurrent workers.
const slots = {};
export async function api(host, p, gapMs) {
  // network outages: keep retrying for up to ~15 minutes before giving up
  for (let attempt = 0; attempt < 40; attempt++) {
    const now = Date.now(); slots[host] = Math.max((slots[host] || 0) + gapMs, now);
    const wait = slots[host] - now; if (wait > 0) await sleep(wait);
    try {
      const d = await getOnce(host, p);
      if (d && d.error && d.error.code === 4) { await sleep(5000); continue; }   // Deezer quota
      return d;
    } catch (e) {
      if (attempt === 3 && !e.rate) console.warn(`  … ${host}: ${e.message}, retrying`);
      await sleep(e.rate ? 60000 : Math.min(30000, 2000 * (attempt + 1)));
    }
  }
  throw new Error(`giving up on ${host}${p.slice(0, 80)}`);
}

// ---- judgements: judgements/*.txt, lines "id|E=k,k|H=k,k|V=k,k" (later files win per artist)
export function loadJudgements() {
  const map = {};
  if (!fs.existsSync(JUDGE_DIR)) return map;
  for (const f of fs.readdirSync(JUDGE_DIR).filter((f) => f.endsWith(".txt") && !f.startsWith("review")).sort()) {
    for (const line of fs.readFileSync(path.join(JUDGE_DIR, f), "utf8").split("\n")) {
      if (!line.trim() || line.startsWith("#")) continue;
      const [id, ...parts] = line.split("|");
      const m = {};
      for (const p of parts) { const [t, ks] = p.split("="); for (const k of (ks || "").split(",").map((x) => x.trim()).filter(Boolean)) m[k] = t.trim(); }
      map[id.trim()] = m;
    }
  }
  return map;
}
// review files: lines "id|key|keep" or "id|key|demote" (an easy song checked with the strict bar)
export function loadReviews() {
  const map = {};
  if (!fs.existsSync(JUDGE_DIR)) return map;
  for (const f of fs.readdirSync(JUDGE_DIR).filter((f) => f.startsWith("review") && f.endsWith(".txt")).sort()) {
    for (const line of fs.readFileSync(path.join(JUDGE_DIR, f), "utf8").split("\n")) {
      const [id, k, v] = line.split("|").map((x) => (x || "").trim());
      if (id && k && v) map[id + "|" + k] = v;
    }
  }
  return map;
}
