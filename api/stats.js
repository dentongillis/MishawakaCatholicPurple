// POST /api/stats — save one game's player stats. Body: { game, players: { [playerId]: {pts, reb, ast} } }
// Blank values mean "not recorded" and are left out of averages.
import { checkPassword, storageReady, readData, writeData, cleanKey, cleanStat, json } from "./_lib.js";

export async function POST(request) {
  const bad = checkPassword(request) || storageReady();
  if (bad) return bad;
  let body;
  try { body = await request.json(); } catch { return json({ error: "Couldn't read the request." }, 400); }
  const game = cleanKey(body.game);
  if (!game) return json({ error: "Unknown game." }, 400);
  const players = {};
  for (const [pid, s] of Object.entries(body.players || {})) {
    if (!cleanKey(pid)) return json({ error: "Unknown player." }, 400);
    const row = {};
    for (const k of ["pts", "reb", "ast"]) {
      const v = cleanStat(s?.[k]);
      if (v === undefined) return json({ error: `${k.toUpperCase()} must be a whole number from 0 to 200.` }, 400);
      if (v !== null) row[k] = v;
    }
    if (Object.keys(row).length) players[pid] = row;
  }
  const d = await readData();
  // An empty game is kept as {} so clearing it also hides stats typed into index.html for that game
  d.stats[game] = players;
  await writeData(d);
  return json({ ok: true, stats: d.stats, updated: d.updated });
}
