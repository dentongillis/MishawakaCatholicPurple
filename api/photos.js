// POST /api/photos — add, edit or delete game photos.
//   multipart form (action=add): full, thumb (JPEG files, resized in the browser), game, caption, w, h
//   JSON {action:"update", id, game, caption} or {action:"delete", id}
import { checkPassword, storageReady, readData, writeData, putImage, removeFiles, cleanKey, cleanText, newId, json } from "./_lib.js";

const MAX = 4 * 1024 * 1024;

export async function POST(request) {
  const bad = checkPassword(request) || storageReady();
  if (bad) return bad;
  const type = request.headers.get("content-type") || "";

  if (type.startsWith("multipart/form-data")) {
    let form;
    try { form = await request.formData(); } catch { return json({ error: "Couldn't read the upload." }, 400); }
    const full = form.get("full"), thumb = form.get("thumb");
    if (!full || !thumb || typeof full === "string" || typeof thumb === "string") return json({ error: "Missing photo." }, 400);
    if (full.size > MAX || thumb.size > MAX) return json({ error: "Photo is too large." }, 413);
    const fb = new Uint8Array(await full.arrayBuffer()), tb = new Uint8Array(await thumb.arrayBuffer());
    const isJpeg = b => b[0] === 0xff && b[1] === 0xd8;
    if (!isJpeg(fb) || !isJpeg(tb)) return json({ error: "Photos must be JPEG." }, 415);
    const gameRaw = form.get("game");
    const game = gameRaw ? cleanKey(gameRaw) : "";
    if (game === null) return json({ error: "Unknown game." }, 400);
    const id = newId();
    const [url, thumbUrl] = await Promise.all([putImage(`${id}.jpg`, fb), putImage(`${id}-thumb.jpg`, tb)]);
    const photo = { id, url, thumb: thumbUrl, w: +form.get("w") || 0, h: +form.get("h") || 0, game, caption: cleanText(form.get("caption")), added: new Date().toISOString() };
    const d = await readData();
    d.photos.push(photo);
    await writeData(d);
    return json({ ok: true, photo, photos: d.photos });
  }

  let body;
  try { body = await request.json(); } catch { return json({ error: "Couldn't read the request." }, 400); }
  const d = await readData();
  const i = d.photos.findIndex(p => p.id === body.id);
  if (i < 0) return json({ error: "Photo not found." }, 404);
  if (body.action === "update") {
    const game = body.game ? cleanKey(body.game) : "";
    if (game === null) return json({ error: "Unknown game." }, 400);
    d.photos[i] = { ...d.photos[i], game, caption: cleanText(body.caption) };
  } else if (body.action === "delete") {
    const [p] = d.photos.splice(i, 1);
    await removeFiles([p.url, p.thumb].filter(Boolean));
  } else return json({ error: "Unknown action." }, 400);
  await writeData(d);
  return json({ ok: true, photos: d.photos });
}
