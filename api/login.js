// POST /api/login — checks the admin password.
import { checkPassword, storageReady, json } from "./_lib.js";

export async function POST(request) {
  const bad = checkPassword(request);
  if (bad) { await new Promise(r => setTimeout(r, 600)); return bad; } // slow down guessing
  return json({ ok: true, storage: storageReady() ? "missing" : "ready" });
}
