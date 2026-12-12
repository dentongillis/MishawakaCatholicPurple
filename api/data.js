// GET /api/data — public: stats, game film, photos, player profile photos, card tiers and card levels for the site. Cached briefly at Vercel's edge.
import { readData, json } from "./_lib.js";

export async function GET(request) {
  const fresh = new URL(request.url).searchParams.has("fresh");
  try {
    const d = await readData();
    return json({ stats: d.stats, videos: d.videos, photos: d.photos, players: d.players, tiers: d.tiers, levels: d.levels, updated: d.updated }, 200,
      { "cache-control": fresh ? "no-store" : "public, max-age=0, s-maxage=30, stale-while-revalidate=300" });
  } catch (e) {
    // storage not set up yet, or unavailable: the site simply shows no stats/photos
    return json({ stats: {}, videos: {}, photos: [], players: {}, tiers: {}, levels: {}, updated: null, unavailable: true }, 200, { "cache-control": "public, max-age=0, s-maxage=30" });
  }
}
