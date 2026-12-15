import {CHALLENGE_IDS} from './progress.mjs';

const challengeIds = new Set(CHALLENGE_IDS);
const localCalendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Matamoros', year: 'numeric', month: '2-digit', day: '2-digit'
});
export const schoolDate = ms => localCalendar.format(ms);

// Collapse repeatable rewards and legacy milestones into the same game.
// Only these public game codes may leave the room, never an arbitrary ledger key.
function gameId(key) {
  const reward = key.startsWith('play:') ? key.slice(5) : key;
  const [type, id] = reward.split(':');
  if (['challenge','step','pair'].includes(type) && challengeIds.has(id)) return id;
  if (type === 'quiz') return 'quiz';
  if (/^theater[:-]/.test(reward)) return 'theater';
  if (/^pacman[:-]/.test(reward)) return 'pacman';
  if (reward === 'trompo-win') return 'trompo';
  if (reward === 'goal') return 'futbol';
  return 'otros';
}

function period(days) {
  const accounts = new Set(), games = new Map();
  for (const day of days) {
    for (const [id, players] of day.games) {
      if (!games.has(id)) games.set(id, new Set());
      for (const player of players) {
        accounts.add(player);
        games.get(id).add(player);
      }
    }
  }
  return {
    unique: accounts.size,
    days: days.map(d => ({date:d.date, unique:d.accounts.size})),
    games: Array.from(games, ([id, players]) => ({id, unique:players.size}))
      .sort((a,b) => b.unique - a.unique || a.id.localeCompare(b.id))
  };
}

// Only aggregate periods and a one-way fingerprint survive between requests.
// The game's award trigger updates the small score table on every new award.
const ppHistory = new WeakMap();
export async function participationReport(db, group, roster, positions, presenceAge, asOf) {
  const members = [...roster.members.keys()].sort();
  const enrolled = hash => roster.members.has(roster.short ? hash.slice(0,32) : hash);
  let online = 0, saved = 0;
  for (const [hash, row] of positions) {
    if (row.player.group === group && !row.player.role && enrolled(hash) &&
        row.expires > asOf && row.seen > asOf - presenceAge) online++;
  }

  // Full roster hashes use the primary keys. The reviewed fallback contains
  // prefixes only. Resolve those in the small profile/score tables, never in
  // the award history. The award trigger maintains one score per account.
  const scores = [];
  const memberColumn = roster.short ? 'substr(member_hash,1,32)' : 'member_hash';
  for (let start = 0; start < members.length; start += 64) {
    const batch = members.slice(start, start + 64);
    const matches = memberColumn + ' IN (' + batch.map(() => '?').join(',') + ')';
    saved += db.prepare('SELECT COUNT(*) AS n FROM sala_progress WHERE ' + matches)
      .bind(...batch).first().n;
    const rows = db.prepare('SELECT member_hash,points,updated_at FROM sala_game_scores WHERE group_id=? AND points>0 AND ' +
      matches + ' ORDER BY member_hash').bind(group, ...batch).all().results;
    for (const row of rows) scores.push([row.member_hash,row.points,row.updated_at]);
  }
  const summary = {group, asOf, roster:members.length, saved, rewarded:scores.length, online};
  const dayKey = schoolDate(asOf);
  const input = JSON.stringify([dayKey, members, scores]);
  const fingerprint = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input)));
  let groups = ppHistory.get(db);
  if (!groups) ppHistory.set(db,groups = new Map());
  const previous = groups.get(group);
  if (previous && asOf >= previous.at && asOf - previous.at < 300000 &&
      fingerprint.every((byte,i) => previous.fingerprint[i] === byte)) {
    return {...summary,periods:previous.periods};
  }

  // UTC arithmetic here generates calendar labels only. Derive each event's
  // date in Nuevo Laredo independently, including the 23- and 25-hour days.
  const first = Date.parse(dayKey + 'T00:00:00Z') - 29 * 86400000;
  const days = Array.from({length:30}, (_, i) => ({
    date:new Date(first + i * 86400000).toISOString().slice(0,10),
    accounts:new Set(), games:new Map()
  }));
  const calendar = new Map(days.map(d => [d.date,d]));
  const hours = new Map();

  for (let start = 0; start < scores.length; start += 64) {
    const hashes = scores.slice(start,start + 64).map(row => row[0]);
    // The (member_hash, earned_at) index bounds the scan. Matamoros midnights
    // fall on a whole UTC hour, so duplicate awards in an hour can be collapsed.
    const events = db.prepare(`SELECT DISTINCT member_hash, reward_key,
        CAST(earned_at / 3600000 AS INTEGER) AS hour
      FROM sala_awards WHERE member_hash IN (${hashes.map(() => '?').join(',')})
        AND earned_at BETWEEN ? AND ? AND group_id=?`)
      .bind(...hashes, first, asOf, group).all().results;
    for (const {member_hash:member, reward_key:key, hour} of events) {
      if (!hours.has(hour)) hours.set(hour, calendar.get(schoolDate(hour * 3600000)));
      const day = hours.get(hour);
      if (!day) continue; // Hours before the first local midnight.
      const id = gameId(key);
      day.accounts.add(member);
      if (!day.games.has(id)) day.games.set(id, new Set());
      day.games.get(id).add(member);
    }
  }
  const periods = {today:period(days.slice(-1)), week:period(days.slice(-7)), month:period(days)};
  // A future-dated ledger entry must be reconsidered once its time arrives.
  if (!scores.some(row => row[2] > asOf)) groups.set(group,{at:asOf,fingerprint,periods});
  return {...summary,periods};
}
