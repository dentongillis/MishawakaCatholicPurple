// POST /api/cards — trading card tiers and each player's card level.
//   multipart form: tier (2–99), name, image (PNG, WebP or JPEG, made in the browser) adds or replaces a tier's picture
//   JSON { action: "name", tier, name }   renames a tier
//   JSON { action: "remove", tier }       removes an uploaded picture (a built-in tier goes back to its own picture)
//   JSON { action: "hide", tier, off }    hides or shows a built-in tier
//   JSON { action: "delete", tier }       deletes the tier: its picture and name are removed, built-in tiers included
//   JSON { action: "level", player, level } sets a player's card level (1–99)
import { checkPassword, storageReady, readData, writeData, putImage, removeFiles, cleanKey, json } from "./_lib.js";

const MAX = 4 * 1024 * 1024;
const tierOf = v => { const n = Number(v); return Number.isInteger(n) && n >= 2 && n <= 99 ? n : null; };
const cleanName = v => String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 30);
const kindOf = b => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? "png"
  : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "jpeg"
  : b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 ? "webp" : null;
const tidy = (d, n) => { const t = d.tiers[n]; if (t && !t.url && !t.name && !t.off && !t.deleted) delete d.tiers[n]; };

export async function POST(request) {
  const bad = checkPassword(request) || storageReady();
  if (bad) return bad;
  const type = request.headers.get("content-type") || "";

  if (type.startsWith("multipart/form-data")) {
    let form;
    try { form = await request.formData(); } catch { return json({ error: "Couldn't read the upload." }, 400); }
    const n = tierOf(form.get("tier"));
    if (!n) return json({ error: "Tiers go from 2 to 99." }, 400);
    const file = form.get("image");
    if (!file || typeof file === "string") return json({ error: "Missing picture." }, 400);
    if (file.size > MAX) return json({ error: "Picture is too large." }, 413);
    const bytes = new Uint8Array(await file.arrayBuffer()), ext = kindOf(bytes);
    if (!ext) return json({ error: "Pictures must be PNG, WebP or JPEG." }, 415);
    const url = await putImage(`tier-${String(n).padStart(2, "0")}.${ext === "jpeg" ? "jpg" : ext}`, bytes, `image/${ext}`, "cards");
    const d = await readData();
    d.tiers = d.tiers || {};
    const old = d.tiers[n]?.url, name = cleanName(form.get("name"));
    d.tiers[n] = { ...(d.tiers[n] || {}), url, ...(name ? { name } : {}) };
    delete d.tiers[n].off; delete d.tiers[n].deleted;
    await writeData(d);
    if (old) await removeFiles([old]).catch(() => {});
    return json({ ok: true, tiers: d.tiers, levels: d.levels });
  }

  let body;
  try { body = await request.json(); } catch { return json({ error: "Couldn't read the request." }, 400); }
  const d = await readData();
  d.tiers = d.tiers || {}; d.levels = d.levels || {};
  let old = null;
  if (body.action === "level") {
    const player = cleanKey(body.player), level = Number(body.level);
    if (!player || !Number.isInteger(level) || level < 1 || level > 99) return json({ error: "Levels go from 1 to 99." }, 400);
    if (level === 1) delete d.levels[player]; else d.levels[player] = level;
  } else {
    const n = tierOf(body.tier);
    if (!n) return json({ error: "Tiers go from 2 to 99." }, 400);
    const t = d.tiers[n] = { ...(d.tiers[n] || {}) };
    if (body.action === "name") { const name = cleanName(body.name); if (name) { t.name = name; delete t.deleted; } else delete t.name; }
    else if (body.action === "delete") { old = t.url; d.tiers[n] = { off: true, deleted: true }; }
    else if (body.action === "remove") { old = t.url; delete t.url; }
    else if (body.action === "hide") { if (body.off) t.off = true; else delete t.off; }
    else return json({ error: "Unknown request." }, 400);
    tidy(d, n);
  }
  await writeData(d);
  if (old) await removeFiles([old]).catch(() => {});
  return json({ ok: true, tiers: d.tiers, levels: d.levels });
}
