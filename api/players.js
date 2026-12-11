// POST /api/players — player profile photos (headshot and action photo).
//   multipart form: player, kind = "head" (files: head, avatar) or "action" (file: action). WebP or PNG, made in the browser.
//   JSON { action: "reset", player, kind } goes back to the photo built into the site.
import { checkPassword, storageReady, readData, writeData, putImage, removeFiles, cleanKey, json } from "./_lib.js";

const MAX = 3 * 1024 * 1024;
const FILES = { head: ["head", "avatar"], action: ["action"] };
const kindOf = b => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? "png"
  : b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 ? "webp" : null;

export async function POST(request) {
  const bad = checkPassword(request) || storageReady();
  if (bad) return bad;
  const type = request.headers.get("content-type") || "";

  if (type.startsWith("multipart/form-data")) {
    let form;
    try { form = await request.formData(); } catch { return json({ error: "Couldn't read the upload." }, 400); }
    const player = cleanKey(form.get("player")), kind = String(form.get("kind") || "");
    if (!player) return json({ error: "Unknown player." }, 400);
    if (!FILES[kind]) return json({ error: "Unknown photo type." }, 400);
    const parts = [];
    for (const f of FILES[kind]) {
      const file = form.get(f);
      if (!file || typeof file === "string") return json({ error: "Missing photo." }, 400);
      if (file.size > MAX) return json({ error: "Photo is too large." }, 413);
      const bytes = new Uint8Array(await file.arrayBuffer()), ext = kindOf(bytes);
      if (!ext) return json({ error: "Photos must be PNG or WebP." }, 415);
      parts.push([f, bytes, ext]);
    }
    const urls = await Promise.all(parts.map(([f, bytes, ext]) => putImage(`${player}-${f}.${ext}`, bytes, `image/${ext}`, "players")));
    const d = await readData();
    d.players = d.players || {};
    const before = d.players[player] || {};
    const old = FILES[kind].map(f => before[f]).filter(Boolean);
    d.players[player] = { ...before, ...Object.fromEntries(parts.map(([f], i) => [f, urls[i]])), updated: new Date().toISOString() };
    await writeData(d);
    await removeFiles(old).catch(() => {});
    return json({ ok: true, players: d.players });
  }

  let body;
  try { body = await request.json(); } catch { return json({ error: "Couldn't read the request." }, 400); }
  const player = cleanKey(body.player);
  if (body.action !== "reset" || !player || !FILES[body.kind]) return json({ error: "Unknown request." }, 400);
  const d = await readData();
  d.players = d.players || {};
  const cur = d.players[player] || {}, old = FILES[body.kind].map(f => cur[f]).filter(Boolean);
  for (const f of FILES[body.kind]) delete cur[f];
  if (cur.head || cur.action) d.players[player] = cur; else delete d.players[player];
  await writeData(d);
  await removeFiles(old).catch(() => {});
  return json({ ok: true, players: d.players });
}
