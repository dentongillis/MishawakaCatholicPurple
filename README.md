# Mishawaka Catholic Purple 6

Team site for the Mishawaka Catholic Saints 6th grade boys basketball team (ICCL Boys B-Team, 6th Grade Division, 2026–27).

The whole site is one file, `index.html`. It has:

- **Team:** next game with time, gym directions and jersey color (home = white, away = purple), record, rank, stats, upcoming games and results
- **Schedule:** every game, with filters for upcoming games and results
- **Standings:** the full 6th Grade Division table; tap any team to see its schedule and results
- **Roster:** every player with jersey number, games played, and points, rebounds and assists (totals and per-game averages)
- **Player profiles:** tap any player for his own page: photo, height and weight, season stats with team rank, a "Get to know" Q&A, season highs, game log, and a flippable trading card that can be saved as an image
- **Media:** game video on YouTube, organized by game and quarter, plus game and team photos

Schedule and scores come from the [ICCL Boys B-Team Basketball schedule](https://www.icclsports.org/boys/bteam/basketball/schedule.html).

## Updating

All the data lives in the block marked `DATA — edit here to update the site` near the top of the script in `index.html`:

- `GAMES`: one row per game: `[date time, visitor, home, visitor score, home score, gym]`. Use `null` scores for games not played yet. Add `"OT"` after the gym for an overtime game.
- `VIDEOS`: game film, keyed by game date and opponent (for example `"2026-12-06-sj"`). Each period is `[label, YouTube video id, start seconds]`.
- `ROSTER`: players as `[number, first name, last name]`. The Roster page lists them in a table sorted by number. To add stat columns later, add entries to `ROSTER_COLS` next to the roster page code.
- `BIOS`: each player's profile, keyed by `first-last` (for example `"declan-shannon"`): height in inches, weight in pounds, favorite players, fun fact, favorite subject, foods and teams. Set `pic:1` once his photos are in `players/`.
- `CHEER`: the team cheerleaders as `[first, last, role, brother's jersey number]`, with photos in `players/` like the boys. Their cards use `cards/cheer-front.webp` and `cards/cheer-back.webp`. `CHEER_BIOS` holds their Q&A once it's in.
- `TIERS`: the built-in card tiers, as `[number, name, picture]`, with pictures in `cards/` (1000 × 1327-ish, same layout as Gilded and Shimmer: blank number plate top right, blank name plate at the bottom, 2026–27 printed in).
- `players/`: profile photos with transparent backgrounds, as `<first-last>-head.webp` (square headshot), `-action.webp` (full-body action cutout) and `-avatar.webp` (face crop for small circles).
- `TEAMS`: team names, colors and logos.
- `UPDATED`: the date shown in the footer.

Records, standings, rank, streaks and averages all calculate from `GAMES` automatically.

## Admin page (stats and photos)

`mcsbasketball.com/admin` is a password-protected page (not linked from the site). Pick a game on the left, then use its tabs to enter each player's points, rebounds and assists, paste the YouTube link for each quarter (with an optional start time), and add, edit or delete photos. "Team photos" holds pictures that aren't from one game. "Card levels" has a − / + for each player's trading card level, and "Card tiers" holds the card designs players unlock (tier 1 is the original card; upload a picture for tier 2 and up, name it, and add more tiers past 10). A player's card shows his highest unlocked tier, with arrows to flip back through the others. "Player photos" replaces any boy's headshot or action photo; the page trims cut-out photos and makes the small circle version automatically, and "Use original" goes back to the photo in `players/`.

- Blank stat boxes mean "not recorded". Averages only count games where that stat was kept.
- Photos are resized in the browser before upload (up to 2000px), then stored with a smaller preview.
- Stats and photos are saved in a Vercel Blob store, not in this repo. Every save also keeps a dated backup copy in `data/history/`.
- The server code is in `api/`. The password is checked on the server against the `ADMIN_PASSWORD` environment variable in Vercel. It is never stored in this repo.

Vercel setup (one time): connect a **public Blob store** to the project (Storage → Create → Blob), add an `ADMIN_PASSWORD` environment variable, then redeploy.

## Automatic updates

Every morning at about 7:45 AM Indiana time, a GitHub Actions job (`.github/workflows/iccl-sync.yml`) runs `scripts/sync-iccl.mjs`. The script reads the ICCL schedule page and updates the games, times, gyms and scores in `index.html`. If anything changed, it saves the change, and Vercel republishes mcsbasketball.com within about a minute.

- The script never touches game film (`VIDEOS`), overtime marks, notes or jersey overrides.
- If the ICCL page is down or its layout changes, the job stops without changing anything, and GitHub emails the repo owner about the failed run.
- To run it right away, open the **Actions** tab, choose **Daily ICCL sync**, and click **Run workflow**.

## Hosting

The site is static. To publish it with GitHub Pages, go to **Settings → Pages**, choose **Deploy from a branch**, then pick `main` and `/ (root)`. When the site is hosted, game film plays on the page. When it's opened inside Claude, each quarter opens on YouTube.
