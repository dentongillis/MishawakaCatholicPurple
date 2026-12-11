// POST /api/videos — save one game's film. Body: { game, periods: [{ label: "Q1", id: "<YouTube id>", start: 260 }] }
// An empty list is kept as [] so it also hides film typed into index.html for that game.
import { checkPassword, storageReady, readData, writeData, cleanKey, cleanYouTubeId, PERIODS, json } from "./_lib.js";

export async function POST(request) {
  const bad = checkPassword(request) || storageReady();
  if (bad) return bad;
  let body;
  try { body = await request.json(); } catch { return json({ error: "Couldn't read the request." }, 400); }
  const game = cleanKey(body.game);
  if (!game) return json({ error: "Unknown game." }, 400);
  if (!Array.isArray(body.periods) || body.periods.length > PERIODS.length) return json({ error: "Couldn't read the film list." }, 400);
  const seen = new Set(), periods = [];
  for (const p of body.periods) {
    const label = String(p?.label || "");
    if (!PERIODS.includes(label) || seen.has(label)) return json({ error: "Unknown quarter." }, 400);
    const id = cleanYouTubeId(p.id);
    if (!id) return json({ error: `The ${label} link isn't a YouTube video.` }, 400);
    const start = p.start == null || p.start === "" ? 0 : Number(p.start);
    if (!Number.isInteger(start) || start < 0 || start > 6 * 3600) return json({ error: `The ${label} start time isn't valid.` }, 400);
    seen.add(label);
    periods.push(start ? [label, id, start] : [label, id]);
  }
  periods.sort((a, b) => PERIODS.indexOf(a[0]) - PERIODS.indexOf(b[0]));
  const d = await readData();
  d.videos = d.videos || {};
  d.videos[game] = periods;
  await writeData(d);
  return json({ ok: true, videos: d.videos, updated: d.updated });
}
