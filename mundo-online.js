(function (root) {
  'use strict';
  // The server supplies the starting position and time of each straight
  // segment, including rebounds. Everyone samples the same trajectory.
  function position(ball, now) {
    if (ball.goalAt && now >= ball.goalAt) return {x: 605, y: 285};
    const elapsed = Math.max(0, Math.min(7, (now - ball.kickedAt) / 1000));
    let part = ball.segments[0];
    for (const next of ball.segments) if (next.t <= elapsed) part = next;
    const travel = -Math.expm1(-0.95 * (elapsed - part.t)) / 0.95;
    return {x: part.x + part.vx * travel, y: part.y + part.vy * travel};
  }

  function moveClassmates(actors, seconds, canStand, stops) {
    const time = seconds % 60;
    for (let index = 0; index < actors.length; index++) {
      const actor = actors[index];
      const wait = 1.5 + index % 3, speed = 18 + index % 4 * 2;
      const travel = 28 / speed, cycle = 2 * (wait + travel);
      const tick = (seconds + index * 1.67) % cycle;
      const right = tick < wait + travel, phase = right ? tick : tick - wait - travel;
      const offset = right ? -14 : 14;
      const x = actor.homeX + offset + (right ? 1 : -1) * speed * Math.max(0, phase - wait);
      // The courtyard has fixed obstacles. While a pupil waits at a turn,
      // the same point need not be tested against every wall on every frame.
      const waiting = phase <= wait && stops;
      const stop = waiting && stops.get(actor);
      const reuse = stop && stop.x === x && stop.y === actor.y && stop.check === canStand;
      const clear = reuse ? stop.clear : canStand('outside', x, actor.y);
      if (waiting && !reuse) stops.set(actor, {x, y: actor.y, check: canStand, clear});
      actor.x = clear ? x : actor.homeX;
      actor.walking = clear && phase > wait;
      actor.facing = actor.walking ? (right ? 'right' : 'left') : 'down';
      actor.time = time;
    }
  }

  function create(clock, wake, shareWeather) {
    const stops = new WeakMap();
    let ball = null, offset = 0, pending = null, lastGoal = 0, goal = null;
    function reset() {
      ball = null; offset = 0; pending = null; goal = null; lastGoal = 0;
      shareWeather(null, false);
    }
    function receive(world, self, sent, request) {
      if (!world?.ball || !Number.isFinite(world.serverTime) || !world.ball.segments?.length) return;
      if (ball && world.ball.revision < ball.revision) return;
      const first = !ball, now = clock();
      const latency = Number.isFinite(sent) ? Math.min(600, Math.max(0, (now - sent) / 2)) : 0;
      const sampleOffset = world.serverTime + latency - now;
      offset = first || Math.abs(sampleOffset - offset) > 1200 ? sampleOffset : offset * 0.8 + sampleOffset * 0.2;
      ball = world.ball;
      if (pending && (pending.revision !== ball.revision || request?.ballKick === pending)) pending = null;
      shareWeather(world.weather, true);
      const latest = world.lastGoal;
      if (latest && latest.at > lastGoal) {
        if (!first && world.serverTime - latest.at < 6500) goal = {own: latest.by === self};
        lastGoal = latest.at;
      }
    }
    function kick(dir) {
      if (!ball || pending) return false;
      pending = {revision: ball.revision, dir};
      wake();
      return true;
    }
    function apply(state, canStand) {
      if (!ball) return;
      const now = clock() + offset;
      if (state.scene === 'outside') {
        Object.assign(state.ball, position(ball, now), {vx: 0, vy: 0});
        moveClassmates(state.classmates, now / 1000, canStand, stops);
      }
      if (goal) {
        if (goal.own) state.goals++;
        if (state.scene === 'outside' || goal.own) {
          state.events.push({type: 'goal', text: goal.own ? '¡Gooool! +20 puntos para tu grupo' : '¡Gol en la cancha!'});
        }
        goal = null;
      }
    }
    return {reset, receive, kick, apply, request: () => pending ? {ballKick: pending} : {},
      time: () => ball ? (clock() + offset) / 1000 : null,
      moving: () => Boolean(ball?.kickedAt && clock() + offset - ball.kickedAt < 6000)};
  }
  if (typeof module === 'object' && module.exports) module.exports = {create, position, moveClassmates};
  else root.SchoolWorld = create(() => performance.now(), () => root.SchoolSala?.wake?.(),
    (weather, active) => root.SchoolWeather?.setShared?.(weather, active));
})(typeof window === 'object' ? window : globalThis);
