// Daily sync: pulls 6th Grade Division games and scores from the ICCL site into index.html.
// Keeps the site's own extras (OT marks, notes, jersey overrides, game film) untouched.
// Usage: node scripts/sync-iccl.mjs [path/to/saved-schedule.html]
import { readFile, writeFile } from "node:fs/promises";
import { parseICCL, SOURCE_URL } from "./iccl-parse.mjs";

const INDEX = new URL("../index.html", import.meta.url);

async function getHtml() {
  if (process.argv[2]) return readFile(process.argv[2], "utf8");
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(SOURCE_URL, { headers: { "user-agent": "mcsbasketball.com schedule sync" } });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.text();
    } catch (e) { last = e; await new Promise(res => setTimeout(res, 5000)); }
  }
  throw new Error("Could not load the ICCL schedule page: " + last);
}

const page = await readFile(INDEX, "utf8");
const start = page.indexOf("const GAMES = [");
const end = page.indexOf("\n];", start);
if (start < 0 || end < 0) throw new Error("GAMES block not found in index.html");
const oldGames = new Function("return " + page.slice(start + "const GAMES = ".length, end + 3))();

const { games, unknownTeams } = parseICCL(await getHtml());
if (games.length < 40) throw new Error(`Only ${games.length} division games found on the ICCL page; not updating (the page may be down or its layout changed).`);
for (const n of unknownTeams) console.log(`::warning::New 6th grade team on the ICCL page that the site doesn't know yet: "${n}"`);

// existing extras, by exact game and by matchup (for rescheduled games)
const byExact = new Map(), byPair = new Map();
for (const g of oldGames) { byExact.set(`${g[0]}|${g[1]}|${g[2]}`, g); byPair.set(`${g[1]}|${g[2]}`, g); }

const next = games.map(g => {
  const old = byExact.get(`${g.when}|${g.a}|${g.h}`) || byPair.get(`${g.a}|${g.h}`);
  const scored = g.as != null && g.hs != null;
  let note = g.desc || "";
  if (!note && old && old[6]) {
    if (scored ? old[6] === "OT" : old[6] !== "OT") note = old[6];
  }
  const jer = old && old[7] ? old[7] : "";
  const row = [g.when, g.a, g.h, g.as, g.hs, g.site];
  if (note || jer) row.push(note);
  if (jer) row.push(jer);
  return row;
});

const norm = list => JSON.stringify(list.map(r => [...r]).sort((x, y) => (x[0] + x[1]).localeCompare(y[0] + y[1])));
if (norm(next) === norm(oldGames)) { console.log(`No changes: ${next.length} games already up to date.`); process.exit(0); }

// report what changed
const key = r => `${r[0]} ${r[1]}@${r[2]}`;
const oldMap = new Map(oldGames.map(r => [key(r), r]));
const newMap = new Map(next.map(r => [key(r), r]));
for (const [k, r] of newMap) {
  const o = oldMap.get(k);
  if (!o) console.log("Added/moved:", k, r[5]);
  else if (JSON.stringify(o) !== JSON.stringify(r)) console.log("Updated:", k, r[3] != null ? `${r[3]}-${r[4]}` : "", r[5]);
}
for (const k of oldMap.keys()) if (!newMap.has(k)) console.log("Removed/moved:", k);

const body = next.map(r => " " + JSON.stringify(r)).join(",\n");
let out = page.slice(0, start) + "const GAMES = [\n" + body + "\n];" + page.slice(end + 3);
const today = new Date().toLocaleDateString("en-US", { timeZone: "America/Indianapolis", month: "short", day: "numeric", year: "numeric" });
out = out.replace(/const UPDATED = "[^"]*";/, `const UPDATED = "${today}";`);
await writeFile(INDEX, out);
console.log(`Updated index.html: ${next.length} games, last updated ${today}.`);
