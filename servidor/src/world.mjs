// Each kick defines one trajectory. Clients animate its segments against the
// server clock, including bounces, without sending ball positions frame by frame.
const DRAG = 0.95;
const INITIAL_SPEED = 600;
const VECTORS = {left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1]};
const CENTER = {x: 605, y: 285};
const resting = {kickedAt: 0, goalAt: 0, segments: [{t: 0, ...CENTER, vx: 0, vy: 0}]};
const forecastCache = new WeakMap();
// Exactly half of the 256 possible values correspond to each team.
export function spinGroup() {
  return crypto.getRandomValues(new Uint8Array(1))[0] < 128 ? '3A' : '6B';
}
const forecastURL = 'https://api.open-meteo.com/v1/forecast?latitude=27.4763&longitude=-99.5164&current=temperature_2m,apparent_temperature,weather_code,precipitation,cloud_cover,is_day&temperature_unit=celsius&timezone=America%2FMatamoros&forecast_days=1';

function pathFrom(x, y, dir, now) {
  const horizontal = dir === 'left' || dir === 'right';
  let [vx, vy] = VECTORS[dir].map(v => v * INITIAL_SPEED);
  let t = 0, goalAt = 0;
  const segments = [];
  // One drag-limited kick has at most two wall bounces on this field.
  while (t < 7) {
    segments.push({t, x, y, vx, vy});
    const velocity = horizontal ? vx : vy;
    const goalLane = horizontal && y > 239 && y < 339;
    const target = horizontal ? (velocity < 0 ? (goalLane ? 194 : 205) : (goalLane ? 1020 : 1000))
                              : (velocity < 0 ? 92 : 487);
    const distance = target - (horizontal ? x : y);
    const fraction = DRAG * distance / velocity;
    if (fraction < 0 || fraction >= 1) break;
    const duration = -Math.log1p(-fraction) / DRAG;
    t += duration;
    if (goalLane) { goalAt = now + Math.ceil(1000 * t); break; }
    const bounce = -0.65 * (1 - fraction);
    if (horizontal) { x = target; vx *= bounce; } else { y = target; vy *= bounce; }
  }
  return {kickedAt: now, goalAt, segments};
}

function position(path, now) {
  if (path.goalAt && now >= path.goalAt) return CENTER;
  const elapsed = Math.max(0, Math.min(7, (now - path.kickedAt) / 1000));
  let segment = path.segments[0];
  for (const next of path.segments) if (next.t <= elapsed) segment = next;
  const travel = -Math.expm1(-DRAG * (elapsed - segment.t)) / DRAG;
  return {x: segment.x + segment.vx * travel, y: segment.y + segment.vy * travel};
}

async function readBall(db, auth, input, now) {
  const get = db.prepare('SELECT * FROM sala_ball WHERE slot = 1');
  let row = await get.first();
  if (row?.goal_at && row.goal_at <= now) {
    // The row can change between reads. Both SQL statements test the very
    // same revision. A goal and its credit are committed together, once.
    const guest = row.kicker_group === 'G';
    const ledger = guest ? 'sala_guest_awards' : 'sala_awards';
    await db.batch([
      db.prepare(`INSERT OR IGNORE INTO ${ledger}
        (member_hash, event_id, group_id, reward_key, once_only, points, earned_at)
        SELECT kicker_member, 'world-goal:' || revision, ?, 'goal', 0, 20, goal_at
          FROM sala_ball WHERE slot = 1 AND revision = ? AND goal_at > 0 AND goal_at <= ? AND kicker_member IS NOT NULL`)
        .bind(guest ? spinGroup() : row.kicker_group, row.revision, now),
      db.prepare(`UPDATE sala_ball SET revision = revision + 1, trajectory = ?, last_goal_at = goal_at,
        last_goal_player = kicker_player, goal_at = 0, kicker_member = NULL, kicker_player = NULL, kicker_group = NULL
        WHERE slot = 1 AND revision = ? AND goal_at > 0 AND goal_at <= ?`)
        .bind(JSON.stringify(resting), row.revision, now)
    ]);
    row = await get.first();
  }

  const kick = input.ballKick;
  if (input.room === 'outside' && kick && kick.revision === (row?.revision ?? 0) &&
      Object.hasOwn(VECTORS, kick.dir) && kick.dir === input.dir && now - (row ? JSON.parse(row.trajectory).kickedAt : 0) >= 200) {
    const from = position(row ? JSON.parse(row.trajectory) : resting, now);
    if (Math.hypot(input.x - from.x, input.y - from.y) <= 56) {
      const path = pathFrom(from.x, from.y, kick.dir, now);
      await db.prepare(`INSERT INTO sala_ball
        (slot, revision, trajectory, goal_at, kicker_member, kicker_group, kicker_player)
        VALUES (1, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(slot) DO UPDATE SET revision=excluded.revision, trajectory=excluded.trajectory,
          goal_at=excluded.goal_at, kicker_member=excluded.kicker_member, kicker_group=excluded.kicker_group,
          kicker_player=excluded.kicker_player WHERE sala_ball.revision=?`)
        .bind(kick.revision + 1, JSON.stringify(path), path.goalAt, auth.memberHash, auth.group, auth.playerId, kick.revision).run();
      row = await get.first();
    }
  }
  const lastGoal = row?.last_goal_at ? {at: row.last_goal_at, by: row.last_goal_player} : null;
  // Even a different player's sync can settle this kick. Only the scorer
  // receives its persistent receipt and the same ID on later syncs.
  if (auth.group === 'G' && lastGoal?.by === auth.playerId) {
    const spin = db.prepare(`SELECT event_id AS id, group_id AS "group", points
      FROM sala_guest_awards WHERE member_hash=? AND reward_key='goal' AND earned_at=?`)
      .bind(auth.memberHash, lastGoal.at).first();
    if (spin) lastGoal.spin = spin;
  }
  return {
    ball: {revision: row?.revision ?? 0, ...(row ? JSON.parse(row.trajectory) : resting)},
    lastGoal
  };
}

async function refreshForecast(db, entry, now) {
  const lease = await db.prepare(`INSERT INTO sala_shared_weather(slot,next_check) VALUES (1,?)
    ON CONFLICT(slot) DO UPDATE SET next_check = excluded.next_check WHERE next_check <= ? RETURNING slot`)
    .bind(now + 60000, now).first();
  if (!lease) return;
  const res = await fetch(forecastURL, {signal: AbortSignal.timeout(5000)});
  if (!res.ok) return;
  const raw = (await res.json())?.current;
  if (!Number.isFinite(raw?.temperature_2m) || !Number.isInteger(raw.weather_code)) return;
  const data = {temperature: raw.temperature_2m, feelsLike: raw.apparent_temperature ?? null, code: raw.weather_code,
    precipitation: Math.max(0, raw.precipitation || 0), cloud: raw.cloud_cover || 0, isDay: raw.is_day !== 0,
    observation: String(raw.time || ''), receivedAt: now};
  await db.prepare('UPDATE sala_shared_weather SET observation=?, next_check=? WHERE slot=1')
    .bind(JSON.stringify(data), now + 900000).run();
  entry.data = data;
}

async function sharedForecast(env, ctx, now) {
  if (env.WORLD_WEATHER !== '1') return null;
  let entry = forecastCache.get(env.DB);
  if (!entry) { entry = {data: null, nextRead: 0}; forecastCache.set(env.DB, entry); }
  if (now >= entry.nextRead) {
    entry.nextRead = now + 15000;
    try {
      const row = await env.DB.prepare('SELECT * FROM sala_shared_weather WHERE slot=1').first();
      if (row?.observation) entry.data = JSON.parse(row.observation);
      if (ctx?.waitUntil && (!row || now >= row.next_check)) {
        ctx.waitUntil(refreshForecast(env.DB, entry, now).catch(() => {}));
      }
    } catch { entry.nextRead = now + 5000; }
  }
  return entry.data;
}

export async function readWorld(env, auth, input, now, ctx) {
  const [state, weather] = await Promise.all([readBall(env.DB, auth, input, now), sharedForecast(env, ctx, now)]);
  return {serverTime: now, ...state, weather};
}
