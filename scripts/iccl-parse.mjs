// Reads the ICCL Boys B-Team schedule page and returns the 6th Grade Division games.
export const SOURCE_URL = "https://www.icclsports.org/boys/bteam/basketball/schedule.html";

// League team name -> site team id (only 6th Grade Division teams)
export const TEAM = {
  "Christ the King Blue 6": "ctkb",
  "Christ the King White 6": "ctkw",
  "Corpus 6": "cor",
  "Holy Cross 6": "hc",
  "Mishawaka Catholic Gold 6": "mcg",
  "Mishawaka Catholic Purple 6": "mcp",
  "Queen of Peace 5/6": "qop",
  "St. Joe 6": "sj",
  "St. Matthew 5/6": "smt",
  "St. Michael 5/6": "sm",
  "St. Pius Green 6": "spg",
  "St. Pius White 6": "spw",
  "St. Thomas More Academy 5/6": "stm"
};

// League gym name -> name shown on the site
export const SITE = {
  "St. Joe High School - Aux": "St. Joe HS Aux",
  "Marian High School - Aux": "Marian HS Aux",
  "Corpus": "Corpus Christi"
};

const clean = s => s.replace(/<[^>]+>/g, "").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&#39;|&apos;/gi, "'").replace(/\s+/g, " ").trim();
const cell = (row, cls) => {
  const m = row.match(new RegExp('<td[^>]*class="' + cls + '"[^>]*>([\\s\\S]*?)</td>', "i"));
  return m ? clean(m[1]) : null;
};
const to24 = t => {
  const m = t.match(/(\d{1,2}):(\d{2})\s*([AP])M/i);
  if (!m) return null;
  let h = +m[1] % 12;
  if (m[3].toUpperCase() === "P") h += 12;
  return String(h).padStart(2, "0") + ":" + m[2];
};

export function parseICCL(html) {
  const rows = html.split(/<tr[\s>]/i).slice(1);
  const games = [], unknownTeams = new Set();
  let date = null, cur = null;
  for (const r of rows) {
    const dh = cell(r, "schedule_dateheader");
    if (dh !== null) {
      const m = dh.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
      date = m ? `${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : null;
      cur = null;
      continue;
    }
    const tm = cell(r, "schedule_time");
    if (tm !== null) {
      cur = { time: to24(tm), site: cell(r, "schedule_site") || "", desc: cell(r, "schedule_description") || "", teams: {} };
      continue;
    }
    const team = cell(r, "schedule_team");
    if (team !== null && cur) {
      const m = team.match(/^([VH]):\s*(.+)$/);
      if (!m) continue;
      const sc = cell(r, "schedule_score") || "";
      cur.teams[m[1]] = { name: m[2].trim(), score: /^\d+$/.test(sc) ? +sc : null };
      if (cur.teams.V && cur.teams.H) {
        const a = TEAM[cur.teams.V.name], h = TEAM[cur.teams.H.name];
        if (a && h && date && cur.time) {
          games.push({ when: `${date} ${cur.time}`, a, h, as: cur.teams.V.score, hs: cur.teams.H.score, site: SITE[cur.site] || cur.site, desc: cur.desc });
        } else {
          // a 6th grade team name the site doesn't know yet (new or renamed team): report it
          for (const n of [cur.teams.V.name, cur.teams.H.name]) if (!TEAM[n] && / 6$/.test(n)) unknownTeams.add(n);
        }
        cur = null;
      }
    }
  }
  games.sort((x, y) => x.when.localeCompare(y.when) || x.a.localeCompare(y.a));
  return { games, unknownTeams: [...unknownTeams] };
}
