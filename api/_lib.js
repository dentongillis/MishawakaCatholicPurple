// Shared helpers for the admin API: password check and reading/writing site data in Vercel Blob.
// Site data lives in one JSON file:
// { stats: { [gameKey]: { [playerId]: {pts, reb, ast} } }, videos: { [gameKey]: [[label, youtubeId, startSeconds?], ...] },
//   photos: [...], players: { [playerId]: { head, avatar, action } } (URLs of profile photos uploaded on the admin page),
//   tiers: { [tierNumber]: { name, url, off, deleted } } (card tier pictures/names; off hides a built-in picture, deleted removes the tier), levels: { [playerId]: cardLevel } }
import { createHash, timingSafeEqual, randomUUID } from "node:crypto";

const DATA_PATH = "data/site.json";
const EMPTY = () => ({ stats: {}, videos: {}, photos: [], players: {}, tiers: {}, levels: {}, updated: null });

// ---- storage: Vercel Blob in production, a local folder when LOCAL_BLOB_DIR is set (testing only)
let blob = null;
async function store() {
  if (process.env.LOCAL_BLOB_DIR) return localStore();
  if (!blob) blob = await import("@vercel/blob");
  return {
    async read() {
      const r = await blob.get(DATA_PATH, { access: "public", useCache: false });
      if (!r || r.statusCode !== 200) return EMPTY();
      return JSON.parse(await new Response(r.stream).text());
    },
    async write(data) {
      const body = JSON.stringify(data);
      await blob.put(DATA_PATH, body, { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60 });
      // keep a dated backup of every save so nothing can be lost by mistake
      await blob.put(`data/history/site-${new Date().toISOString().replace(/[:.]/g, "-")}.json`, body, { access: "public", addRandomSuffix: true, contentType: "application/json" });
    },
    async putImage(name, bytes, type = "image/jpeg", folder = "photos") {
      const r = await blob.put(`${folder}/${name}`, bytes, { access: "public", addRandomSuffix: true, contentType: type });
      return r.url;
    },
    async remove(urls) { if (urls.length) await blob.del(urls); }
  };
}

function localStore() {
  const dir = process.env.LOCAL_BLOB_DIR;
  const base = process.env.LOCAL_BLOB_URL || "/_localblob";
  return import("node:fs/promises").then(fs => ({
    async read() { try { return JSON.parse(await fs.readFile(`${dir}/site.json`, "utf8")); } catch { return EMPTY(); } },
    async write(data) { await fs.writeFile(`${dir}/site.json`, JSON.stringify(data)); },
    async putImage(name, bytes) { const f = `${randomUUID().slice(0, 8)}-${name}`; await fs.writeFile(`${dir}/${f}`, Buffer.from(bytes)); return `${base}/${f}`; },
    async remove(urls) { for (const u of urls) await fs.rm(`${dir}/${u.split("/").pop()}`, { force: true }); }
  }));
}

export const readData = async () => { const d = await (await store()).read(); return { ...EMPTY(), ...d }; };
export const writeData = async d => { d.updated = new Date().toISOString(); await (await store()).write(d); return d; };
export const putImage = async (name, bytes, type, folder) => (await store()).putImage(name, bytes, type, folder);
export const removeFiles = async urls => (await store()).remove(urls);

// ---- auth
const digest = s => createHash("sha256").update(String(s)).digest();
export function checkPassword(request) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return json({ error: "The admin password hasn't been set up in Vercel yet (ADMIN_PASSWORD)." }, 503);
  const given = request.headers.get("x-admin-password") || "";
  if (!timingSafeEqual(digest(given), digest(expected))) return json({ error: "Wrong password." }, 401);
  return null;
}
export function storageReady() {
  if (process.env.LOCAL_BLOB_DIR || process.env.BLOB_READ_WRITE_TOKEN) return null;
  return json({ error: "Photo and stats storage isn't connected in Vercel yet (Blob store)." }, 503);
}

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

// ---- validation
export const cleanText = (s, max = 200) => String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
export const cleanKey = s => /^[a-z0-9-]{1,40}$/.test(String(s)) ? String(s) : null;
export const cleanStat = v => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 200 ? n : undefined; // undefined = invalid
};
export const PERIODS = ["Q1", "Q2", "Q3", "Q4", "OT", "OT2", "OT3"];
export const cleanYouTubeId = s => /^[A-Za-z0-9_-]{11}$/.test(String(s)) ? String(s) : null;
export const newId = () => randomUUID().slice(0, 12);
