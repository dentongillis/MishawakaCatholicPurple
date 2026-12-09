# Mishawaka Catholic Purple 6

Team site for the Mishawaka Catholic Saints 6th grade boys basketball team (ICCL Boys B-Team, 6th Grade Division, 2026–27).

The whole site is one file, `index.html`. It has:

- **Team:** next game with time, gym directions and jersey color (home = white, away = purple), record, rank, stats, upcoming games and results
- **Schedule:** every game, with filters for upcoming games and results
- **Standings:** the full 6th Grade Division table; tap any team to see its schedule and results
- **Film:** game video on YouTube, organized by game and quarter

Schedule and scores come from the [ICCL Boys B-Team Basketball schedule](https://www.icclsports.org/boys/bteam/basketball/schedule.html).

## Updating

All the data lives in the block marked `DATA — edit here to update the site` near the top of the script in `index.html`:

- `GAMES`: one row per game: `[date time, visitor, home, visitor score, home score, gym]`. Use `null` scores for games not played yet. Add `"OT"` after the gym for an overtime game.
- `VIDEOS`: game film, keyed by game date and opponent (for example `"2026-12-06-sj"`). Each period is `[label, YouTube video id, start seconds]`.
- `TEAMS`: team names, colors and logos.
- `UPDATED`: the date shown in the footer.

Records, standings, rank, streaks and averages all calculate from `GAMES` automatically.

## Hosting

The site is static. To publish it with GitHub Pages, go to **Settings → Pages**, choose **Deploy from a branch**, then pick `main` and `/ (root)`. When the site is hosted, game film plays on the page. When it's opened inside Claude, each quarter opens on YouTube.
