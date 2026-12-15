// The school identifier, display name, avatar and points are not save fields.
// A successful session supplies the owner, and only the award ledger grants points.
export const CHALLENGE_IDS = [
  'daniel', 'alexis', 'joaquin', 'dalila', 'criss', 'cesia', 'diana', 'dibujo',
  'ingles', 'uniforme', 'puntualidad', 'romina', 'memoangel', 'memoemilio'
];
export const STATIONS = ['fountain', 'classroom', 'field'];
const fields = ['v', 'scene', 'x', 'y', 'facing', 'started', 'completed', 'won',
  'goals', 'day', 'cleanup', 'quiz', 'challenges', 'pac', 'theater'];
const quizFields = ['station', 'index', 'correct', 'awarded'];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exact = (value, keys) => object(value) && Object.keys(value).length === keys.length &&
  keys.every(key => Object.hasOwn(value, key));
const integer = (n, max = 100000000, min = 0) => Number.isSafeInteger(n) && n >= min && n <= max;
const boolean = value => typeof value === 'boolean';
const tuple = (row, size) => Array.isArray(row) && row.length === size;

// Objects are reconstructed in a fixed order. Retries are idempotent even if
// the browser rebuilds the same save with a different field order.
function encode(save, rooms, directions) {
  if (!exact(save, ['seq','data']) || !integer(save.seq, Number.MAX_SAFE_INTEGER, 1)) return null;
  const d = save.data;
  if (!exact(d, fields) || d.v !== 1 || typeof d.scene !== 'string' || !Object.hasOwn(rooms, d.scene)) return null;
  const [width,height] = rooms[d.scene];
  if (!integer(d.x, width) || !integer(d.y, height) || !directions.has(d.facing) ||
      !boolean(d.started) || !boolean(d.won) || !integer(d.goals) || !boolean(d.cleanup) ||
      !(d.day === 'auto' || integer(d.day,5,1)) || !exact(d.completed, STATIONS) ||
      !STATIONS.every(key => boolean(d.completed[key]))) return null;
  const q = d.quiz;
  if (q !== null && (!exact(q, quizFields) || !STATIONS.includes(q.station) ||
      !integer(q.index,1) || !boolean(q.correct) || !boolean(q.awarded))) return null;
  if (!object(d.challenges) || !Object.keys(d.challenges).every(key => CHALLENGE_IDS.includes(key))) return null;
  const challenges = {};
  for (const key of CHALLENGE_IDS) {
    if (!Object.hasOwn(d.challenges,key)) continue;
    const row = d.challenges[key];
    if (!tuple(row,3) || !boolean(row[0]) || !integer(row[1],10000) || !integer(row[2],1000000)) return null;
    challenges[key] = row;
  }
  if (!tuple(d.pac,2) || !integer(d.pac[0]) || ![9,49].includes(d.pac[1]) ||
      !tuple(d.theater,4) || !integer(d.theater[0]) || !integer(d.theater[1]) ||
      !['easy','hard'].includes(d.theater[2]) || !integer(d.theater[3],250,-250)) return null;
  const payload = Object.fromEntries(fields.map(key => [key,d[key]]));
  payload.completed = Object.fromEntries(STATIONS.map(key => [key,d.completed[key]]));
  payload.quiz = q && Object.fromEntries(quizFields.map(key => [key,q[key]]));
  payload.challenges = challenges;
  return JSON.stringify(payload);
}

// This SELECT only runs on login and resume, in the same transaction as the
// session change. A new login starts at sequence zero with the same adventure.
export function profileQuery(db, hash) {
  return db.prepare(`SELECT COALESCE(s.points,0) AS points, COALESCE(p.rev,0) AS rev,
    CASE WHEN p.player_id = a.player_id THEN p.seq ELSE 0 END AS seq, p.payload
    FROM sala_sessions a LEFT JOIN sala_progress p ON p.member_hash = a.member_hash
    LEFT JOIN sala_game_scores s ON s.member_hash = a.member_hash WHERE a.token_hash = ?`).bind(hash);
}

export function cloudFrom(row) {
  return {rev:row.rev, seq:row.seq, data:row.payload ? JSON.parse(row.payload) : null};
}

// Only called inside the synchronous transaction that authenticates the token.
// Do not store tokens, raw identifiers or a history of the student's movements.
export function writeProgress(db, active, save, rooms, directions) {
  const payload = encode(save, rooms, directions);
  if (!payload) return {error:'invalid'};
  const previous = db.prepare('SELECT rev, player_id, seq, payload FROM sala_progress WHERE member_hash = ?')
    .bind(active.member_hash).first();
  const {seq} = save;
  if (previous?.player_id === active.player_id && seq <= previous.seq) {
    if (seq === previous.seq && previous.payload === payload) return {seq, rev:previous.rev};
    return {error:'stale', seq:previous.seq, rev:previous.rev};
  }
  // Keep a sequence watermark even for a newly numbered identical snapshot.
  // Otherwise a delayed, earlier save could replace it after hibernation.
  const rev = (previous?.rev || 0) + Number(previous?.payload !== payload);
  db.prepare(`INSERT INTO sala_progress(member_hash, player_id, seq, rev, payload)
    VALUES (?, ?, ?, ?, ?) ON CONFLICT(member_hash) DO UPDATE SET player_id=excluded.player_id,
    seq=excluded.seq, rev=excluded.rev, payload=excluded.payload`)
    .bind(active.member_hash, active.player_id, seq, rev, payload).run();
  return {seq, rev};
}
