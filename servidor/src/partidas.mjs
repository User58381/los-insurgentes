// A single optional school-wide competition. No roster names, raw school IDs,
// progress or score ledger entries are kept here. Losing the object simply
// closes this competition. Normal play and the courtyard ball are independent.
const GAMES = new Set([
  'rope','football','tomatodo','memoangel','memoemilio','criss','cesia','diana',
  'ingles','uniforme','puntualidad','romina','dibujo','theater','trompo','pacman','saltos'
]);
const LIMIT = 60;
const LOBBY = 25000, INTRO = 3000, RESULT = 10000;
const period = n => Math.max(580, 1700 - 45 * (n - 1));
const bound = (n, max) => Math.max(0, Math.min(n, max));

function invite(game, now) {
  return {
    id:crypto.randomUUID(), game, phase:'lobby', host:null, players:new Map(),
    score:[0,0], startAt:0, endAt:now + LOBBY, winner:null,
    ball:[360,210,0,0], turn:1
  };
}
function join(m, id, now) {
  if (m.players.size >= (m.game === 'tomatodo' ? 6 : LIMIT) || m.players.has(id)) return;
  m.players.set(id, {
    id, team:0, points:0, alive:true, done:false, seen:now,
    x:0, y:0, dx:0, dy:0, moveAt:0, kickUntil:0, jumpAt:0
  });
  balance(m);
}
function balance(m) {
  let i = 0;
  for (const player of m.players.values()) player.team = i++ % 2;
  m.host = m.players.keys().next().value || null;
}
function start(m, now) {
  m.phase = 'play';
  m.startAt = now + INTRO;
  m.endAt = m.startAt + (m.game === 'rope' ? 8 * 3600000 : m.game === 'football' ? 180000 : 120000);
  m.hitAt = m.startAt + period(1);
  m.tick = m.startAt;
  if (m.game === 'football') kickoff(m, m.startAt);
  if (m.game === 'memoangel' || m.game === 'memoemilio') m.endAt = null;
  if (m.game === 'tomatodo') {
    m.endAt = null;
    m.toma = tomaNew([...m.players.keys()], m.startAt);
  }
}
function finish(m, now, winner) {
  m.phase = 'end';
  m.endAt = now + RESULT;
  m.winner = winner ?? (m.score[0] === m.score[1] ? -1 : Number(m.score[1] > m.score[0]));
}
function jump(m, p, cmd, now) {
  // Accept only the next jump, with a small allowance for network delay.
  // An overlap at top speed can put the previous turn in its grace period.
  if (!p.alive || !Number.isSafeInteger(cmd.turn) || cmd.turn !== p.points + 1 ||
      !Number.isFinite(cmd.at) || cmd.at < now - 1050 || cmd.at > now + 100 ||
      cmd.turn < m.turn || cmd.turn > m.turn + 1) return;
  const duration = period(cmd.turn);
  const hit = m.hitAt + (cmd.turn === m.turn ? 0 : duration);
  if (now > hit + 650) return;
  if (cmd.at < hit - Math.min(360, Math.floor(duration * 0.46)) || cmd.at > hit + 75) {
    p.alive = false;
    return;
  }
  p.points = cmd.turn;
  p.jumpAt = Math.round(cmd.at);
}
function rope(m, now, player, cmd) {
  while (now > m.hitAt + 650) {
    for (const p of m.players.values()) if (p.points < m.turn) p.alive = false;
    m.hitAt += period(++m.turn);
    if (![...m.players.values()].some(p => p.alive)) break;
  }
  if (player && cmd?.cmd === 'jump') jump(m, player, cmd, now);
  const alive = [...m.players.values()].filter(p => p.alive);
  if (!alive.length) finish(m, now, -1);
  else if (alive.length === 1) finish(m, now, alive[0].id);
  else if (now >= m.endAt) finish(m, now, -1);
}

function kickoff(m, now) {
  m.ball = [360,210,0,0];
  m.lastShot = null;
  m.lockUntil = now;
  for (const team of [0,1]) {
    const members = [...m.players.values()].filter(p => p.team === team);
    // Up to five columns of six, mirrored around the halfway line.
    const rows = Math.min(6, Math.ceil(Math.sqrt(members.length * 1.4)));
    const cols = Math.ceil(members.length / rows);
    members.forEach((p, i) => {
      const column = Math.floor(i / rows);
      const inColumn = Math.min(rows, members.length - column * rows);
      const x = 292 - column * 244 / Math.max(1, cols-1);
      p.x = team ? 720 - x : x;
      p.y = (i % rows + 1) * 420 / (inColumn + 1);
      p.dx = p.dy = p.moveAt = p.kickUntil = 0;
    });
  }
}
function move(p, cmd, now) {
  if (!Number.isFinite(cmd.dx) || !Number.isFinite(cmd.dy) ||
      Math.abs(cmd.dx) > 1 || Math.abs(cmd.dy) > 1) return;
  const mag = Math.max(1, Math.hypot(cmd.dx,cmd.dy));
  p.dx = cmd.dx / mag;
  p.dy = cmd.dy / mag;
  p.moveAt = now;
  if (cmd.kick === true) p.kickUntil = now + 230;
}
function touchBall(m, p, t, dist2) {
  if (p.kickUntil > t && t >= m.lockUntil && dist2 <= 48 * 48) {
    // A kick from rest aims for the far goal. Movement overrides auto aim.
    const b = m.ball;
    const [dx,dy] = p.dx || p.dy ? [p.dx,p.dy] : [(p.team ? 0 : 720) - b[0], 210 - b[1]];
    const scale = 430 / (Math.hypot(dx,dy) || 1);
    b[2] = dx * scale;
    b[3] = dy * scale;
    p.kickUntil = 0;
    m.lastShot = p;
    m.lockUntil = t + 230;
    return true;
  }
  return false;
}
function football(m, now) {
  // Move in short steps to avoid shooting through the boundary or another
  // player. A long silence never replays minutes of old input on the Worker.
  const until = Math.min(now, m.endAt);
  m.tick = Math.max(m.tick, until - 2000);
  while (m.tick < until) {
    const dt = Math.min(25, until - m.tick) / 1000;
    const t = m.tick += dt * 1000;
    const b = m.ball;
    let near = null, nearest = 22 * 22;
    for (const p of m.players.values()) {
      if (p.moveAt + 650 < t) p.dx = p.dy = 0;
      p.x = 12 + bound(p.x + p.dx * 156 * dt - 12, 696);
      p.y = 12 + bound(p.y + p.dy * 156 * dt - 12, 396);
      const dist2 = (p.x-b[0]) ** 2 + (p.y-b[1]) ** 2;
      if (touchBall(m, p, t, dist2)) near = null;
      if (dist2 < nearest && t >= m.lockUntil) { near = p; nearest = dist2; }
    }
    if (near) {
      // A field player can intercept or dribble, even without pressing kick.
      b[2] = near.dx * 163;
      b[3] = near.dy * 163;
      if (near.dx || near.dy) m.lastShot = near;
    }
    const drag = Math.exp(-1.05 * dt);
    b[0] += b[2] * dt;
    b[1] += b[3] * dt;
    b[2] *= drag;
    b[3] *= drag;
    if (b[1] < 0 || b[1] > 420) { b[1] = bound(b[1],420); b[3] *= -0.78; }
    if (b[0] <= 0 || b[0] >= 720) {
      if (b[1] >= 145 && b[1] <= 275) {
        const team = Number(b[0] <= 0);
        if (m.lastShot?.team === team) m.lastShot.points++;
        m.score[team]++;
        kickoff(m, t);
        if (m.score[team] >= 5) break;
      } else {
        b[0] = bound(b[0],720);
        b[2] *= -0.78;
      }
    }
  }
  if (until >= m.endAt || Math.max(...m.score) >= 5) finish(m, now);
}
// BEGIN TOMATODO
// Seats never move, even on disconnect. An absent player's chips go to
// the pot. All quantities are integers, never money or persistent points.
function tomaNew(ids, now) {
  if (ids.length < 2 || ids.length > 6 || new Set(ids).size !== ids.length)
    throw new RangeError('Se necesitan de 2 a 6 jugadores distintos.');
  return {
    ids:[...ids], chips:ids.map(() => 9), pot:ids.length,
    active:0, turn:1, max:ids.length * 5, readyAt:now, auto:true, last:null, winners:null
  };
}
function tomaNext(s, contenders) {
  const alive = s.chips.filter(n => n > 0).length;
  if (alive < 2 || s.turn > s.max) {
    const best = Math.max(...s.chips);
    // If everyone put in their very last chip together, those players tie.
    s.winners = contenders.filter(id => s.chips[s.ids.indexOf(id)] === best);
    return;
  }
  do { s.active = (s.active + 1) % s.ids.length; } while (!s.chips[s.active]);
}
function tomaSpin(s, id, turn, face, now) {
  if (s.winners || s.readyAt > now || turn !== s.turn || id !== s.ids[s.active] ||
      !Number.isInteger(face) || face < 0 || face > 5) return false;
  const seat = s.active;
  const contenders = s.ids.filter((_, i) => s.chips[i] > 0);
  s.last = {id, face, turn, at:now, chips:[...s.chips], pot:s.pot};
  const give = (i, n) => {
    const amount = Math.min(n, s.chips[i]);
    s.chips[i] -= amount;
    s.pot += amount;
  };
  if (face <= 2) {
    const amount = face === 2 ? s.pot : Math.min(s.pot, face + 1);
    s.chips[seat] += amount;
    s.pot -= amount;
  } else if (face < 5) give(seat, face - 2);
  if (face === 5 || !s.pot) s.chips.forEach((_, i) => give(i, 1));
  s.turn++;
  s.readyAt = now + 4600;
  tomaNext(s, contenders);
  return true;
}
function tomaAdvance(s, now, onlineIds = s.ids) {
  if (s.winners) return;
  const online = new Set(onlineIds);
  for (let i = 0; i < s.ids.length; i++) {
    if (online.has(s.ids[i])) continue;
    s.pot += s.chips[i];
    s.chips[i] = 0;
  }
  const alive = s.ids.filter((_, i) => s.chips[i] > 0);
  if (!s.chips[s.active] || alive.length < 2) {
    if (!s.chips[s.active]) s.readyAt = Math.max(s.readyAt, now);
    tomaNext(s, alive);
  }
  if (!s.winners && s.auto && now >= s.readyAt + 20000)
    tomaSpin(s, s.ids[s.active], s.turn, Math.floor(Math.random() * 6), now);
}
// END TOMATODO

function play(m, now, player, cmd) {
  if (m.game === 'tomatodo') {
    const s = m.toma;
    tomaAdvance(s, now, m.players.keys());
    if (player && cmd?.cmd === 'spin')
      tomaSpin(s, player.id, cmd.turn, Math.floor(Math.random() * 6), now);
    if (s.winners && now >= s.readyAt) finish(m, now, s.winners.length === 1 ? s.winners[0] : -1);
    return;
  }
  if (m.game === 'rope') {
    rope(m, now, player, cmd);
    return;
  }
  const players = [...m.players.values()];
  if (!players.some(p => p.team === 0) || !players.some(p => p.team === 1)) {
    finish(m, now, players[0]?.team ?? -1);
    return;
  }
  if (m.game === 'football') {
    football(m, now);
    if (player && cmd?.cmd === 'move' && m.phase === 'play') move(player, cmd, now);
    return;
  }
  // Session-local results only. This number never enters school points, a
  // progress snapshot, the awards ledger or a guest spin.
  if ((m.endAt === null || now <= m.endAt) && player && !player.done && cmd?.cmd === 'score' &&
      Number.isInteger(cmd.points) && cmd.points >= player.points && cmd.points <= 100) {
    m.score[player.team] += cmd.points - player.points;
    player.points = cmd.points;
    player.done = cmd.done === true;
  }
  if ((m.endAt !== null && now >= m.endAt) || players.every(p => p.done)) finish(m, now);
}

function snapshot(m, now, actor) {
  const {id,game,phase,host,startAt,endAt,score,winner} = m;
  const visible = phase === 'lobby' || m.players.has(actor);
  return {
    id,game,phase,host,now,startAt,endAt,score:[...score],winner,count:m.players.size,
    ...(visible && m.toma ? {toma:structuredClone(m.toma)} : {}),
    roster:visible ? Array.from(m.players.values(), p => [
      p.id, p.team, Number(p.alive), p.points, Math.round(p.x), Math.round(p.y),
      p.jumpAt, Math.round(p.dx*100), Math.round(p.dy*100)
    ]) : [],
    ball:m.ball.map(Math.round)
  };
}

// "actor" is the session's ephemeral playerId from authenticated(), never
// supplied by a client. Reject unknown commands without breaking normal sync.
export function matchSync(cache, request, actor, online, now) {
  let m = cache.match;
  if (m && m.phase === 'end' && now >= m.endAt) m = cache.match = null;
  if (!m && request?.cmd === 'create' && GAMES.has(request.game) && !(cache.nextInvite > now)) {
    cache.nextInvite = now + 8000;
    m = cache.match = invite(request.game, now);
    join(m, actor, now);
  }
  if (!m) return null;
  if (m.phase === 'end') return snapshot(m, now, actor);
  const cmd = request?.id === m.id ? request : null;
  const onlineIds = new Set(online.map(p => p.playerId));
  const player = m.players.get(actor);
  if (player) player.seen = now;
  const before = m.players.size;
  for (const p of m.players.values()) {
    if (!onlineIds.has(p.id) || p.seen < now - 35000 || (p.id === actor && cmd?.cmd === 'leave')) {
      m.players.delete(p.id);
    }
  }
  if (!m.players.size) return cache.match = null;
  if (m.phase === 'lobby') {
    if (before !== m.players.size) balance(m);
    if (now < m.endAt && cmd?.cmd === 'join') join(m, actor, now);
    if (now >= m.endAt && m.players.size < 2) return cache.match = null;
    if (m.players.size >= 2 && (now >= m.endAt || (cmd?.cmd === 'start' && actor === m.host))) start(m, now);
  } else if (now >= m.startAt) {
    play(m, now, m.players.get(actor), cmd);
  }
  return snapshot(m, now, actor);
}
