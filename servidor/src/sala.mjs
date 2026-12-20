import { CHALLENGE_IDS, STATIONS, profileQuery, cloudFrom, writeProgress } from './progress.mjs';
import { tableSync } from './mesas.mjs';
import { handleCup, invitation } from './copa.mjs';
import { matchSync } from './partidas.mjs';
import { handlePinata, leavePinata, pinataInvites } from './pinata.mjs';
import { readWorld, spinGroup } from './world.mjs';

// Entry point for the shared school rooms. All sheet access is server-side.
const ORIGIN = 'https://user58381.github.io';
export const REPORT_ORIGIN = 'https://insurgentes-galeria-de-oro.angel1232.chatgpt.site';
export const REPORT_PATH = '/api/oro';
const GROUPS = ['3A', '6B'];
const ROOMS = { outside: [1215, 1295], classroom: [1280, 800], classroom6b: [1280, 800], juntas: [1280, 800], direccion: [1280, 800] };
const PHRASES = new Set(['hola','como','bien','jugar','cancha','pino','salon','vamos','luego','bravo','gracias','adios']);
const DIRECTIONS = new Set(['down', 'up', 'left', 'right']);
const AVATARS = new Set(['boy', 'girl']);
const AGES = { session: 8 * 3600000, presence: 35000, sheets: 300000, retry: 30000, offlineLogin: 72 * 3600000, greeting: 4500, limits: 300000 };
const MAX_FAILURES = 15;
const ID = /^ID[0-9A-F]{8}$/;
const GUEST_ID = /^INV-[0-9A-F]{8}$/;
const guestLifetime = 2 * 3600000;
const TEACHER_ID = /^DOC[0-9A-F]{24}$/;
const TEACHERS = {
  '3A': {displayName:'Maestro Ángel', characterId:'angel'},
  '6B': {displayName:'Maestro Emilio', characterId:'emilio'}
};
const workerCache = new WeakMap();
const errors = {
  invalid_id: [401, 'Revisa tu ID de acceso.'],
  teacher_only: [403, 'Esta función es para docentes.'],
  expired: [401, 'Tu sesión terminó. Vuelve a entrar con tu ID.'],
  unavailable: [503, 'La sala está temporalmente fuera de servicio.'],
  rate_limited: [429, 'Espera unos minutos antes de intentar de nuevo.'],
  invalid_request: [400, 'La solicitud no es válida.'],
  forbidden: [403, 'Este origen no está permitido.'],
  not_found: [404, 'Ruta desconocida.']
};

class RoomError extends Error {}
function fail(code) { throw new RoomError(code); }
function hex(value) { return Array.from(new Uint8Array(value), b => b.toString(16).padStart(2, '0')).join(''); }
function randomHex(bytes) { return hex(crypto.getRandomValues(new Uint8Array(bytes))); }
const bytes = new TextEncoder();
function cleanId(value) { return typeof value === 'string' ? value.trim().toUpperCase() : ''; }

function cache(env) {
  if (!workerCache.has(env.DB)) workerCache.set(env.DB, {});
  return workerCache.get(env.DB);
}
async function signingKey(env) {
  const local = cache(env);
  if (!local.key) {
    local.key = (async () => {
      let secret = env.SALA_SECRET;
      if (!secret) {
        const query = env.DB.prepare('SELECT value FROM sala_config WHERE name = ?').bind('identity_key');
        let stored = await query.first();
        if (!stored) {
          await env.DB.prepare('INSERT OR IGNORE INTO sala_config(name, value) VALUES (?, ?)').bind('identity_key', randomHex(32)).run();
          stored = await query.first();
        }
        secret = stored.value;
      }
      return crypto.subtle.importKey('raw', bytes.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    })().catch(error => { delete local.key; throw error; });
  }
  return local.key;
}
async function keyed(env, value) {
  return hex(await crypto.subtle.sign('HMAC', await signingKey(env), bytes.encode(value)));
}
async function tokenHash(token) {
  return hex(await crypto.subtle.digest('SHA-256', bytes.encode(token)));
}

function setting(value, fallback) {
  if (!value) return fallback;
  return typeof value === 'string' ? JSON.parse(value) : value;
}
// The private configuration contains pseudonymous membership tags, not raw IDs.
// Only a current sheet match permits login (or a verified cache during outages).
function configured(env) {
  if (!env.SCHOOL_CONFIG) return env;
  const local = cache(env);
  if (!local.config || local.config.TEACHER_ACCESS !== env.TEACHER_ACCESS ||
      local.config.GUEST_ACCESS !== env.GUEST_ACCESS || local.config.SIXTH_GIVEN_NAMES !== env.SIXTH_GIVEN_NAMES) {
    const c = setting(env.SCHOOL_CONFIG, null);
    if (!/^[a-f0-9]{64}$/i.test(c?.key) || !c?.sources || !c?.profiles) fail('unavailable');
    local.config = {...env, DB:env.DB, SALA_SECRET:c.key, SHEETS_JSON:c.sources,
      ROSTER_AS_OF:c.reviewed, PROFILES:c.profiles};
  }
  return local.config;
}
// Teacher credentials have a separate namespace and never go through Sheets.
// The optional secret is a per-group map of SHA-256 hashes. A partial setup
// can disable either login without affecting the students or the other teacher.
function teacherKeys(env) {
  const keys = {};
  try {
    const config = setting(env.TEACHER_ACCESS, null);
    for (const group of GROUPS) {
      const digest = config?.[group];
      if (typeof digest === 'string' && /^[0-9a-f]{64}$/i.test(digest)) keys[group] = digest.toLowerCase();
    }
  } catch { return {}; }
  return keys['3A'] === keys['6B'] ? {} : keys;
}
async function findTeacher(env, id, requestedGroup) {
  const keys = teacherKeys(env);
  const digest = await tokenHash(id);
  const group = GROUPS.find(g => keys[g] === digest);
  if (!group || (requestedGroup !== undefined && requestedGroup !== group)) return null;
  // The stable profile survives password rotation. Bind the session only to
  // the current credential revision, never the raw ID or its complete hash.
  const member = await keyed(env, 'teacher:' + group);
  return {group, member, teacherRevision:digest.slice(0,32)};
}
function guestDigest(env) {
  return typeof env.GUEST_ACCESS === 'string' && /^[0-9a-f]{64}$/i.test(env.GUEST_ACCESS)
    ? env.GUEST_ACCESS.toLowerCase() : '';
}
function checkRole(env, active) {
  if (!active) fail('expired');
  if (active.group_id === 'G') {
    const digest = guestDigest(env);
    if (!digest || !active.member_hash.startsWith('guest:' + digest.slice(0,32) + ':')) fail('expired');
    return false;
  }
  if (active.teacher_revision == null) return false;
  const revision = teacherKeys(env)[active.group_id]?.slice(0,32);
  if (!revision || active.teacher_revision !== revision) fail('expired');
  return true;
}

function characterKey(group, id) {
  if (typeof id !== 'string') return null;
  if (group==='6B') return /^s6b-\d{2}$/.test(id)?id:null;
  return /^[a-z0-9_-]{1,50}$/i.test(id) && !id.startsWith('s6b-') ? id : null;
}
// El pase de apoyo de Alex se emitió originalmente sin referencia gráfica.
// Solo se normaliza la identidad que confirmó el servidor.
function sessionCharacter(active) {
  return active.group_id==='P' && active.character_id==null ? 'alex' : active.character_id;
}
// Only successful joins and resumes receive these labels. Keep the two original
// fields first for old clients. Never forward the membership reference or ID.
function classmates(env) {
  const rows=(env.PROFILES?.['6B'] || [])
    .map(a=>[characterKey('6B',a[3]),a[2]===1?1:0,verifiedName({displayName:a[1]})])
    .filter(a=>a[0]);
  // Only reviewed second given names may disambiguate namesakes. Do not
  // infer a second name from a raw spreadsheet cell (it may be a surname).
  let extras;
  try { extras=setting(env.SIXTH_GIVEN_NAMES,null); } catch { return rows; }
  if(!extras)return rows;
  const byName=new Map();
  for(const row of rows){
    const key=row[2].toLocaleLowerCase('es');
    if(!key)continue;
    if(!byName.has(key))byName.set(key,[]);
    byName.get(key).push(row);
  }
  for(const [key,peers] of byName){
    if(peers.length<2)continue;
    const names=peers.map(([id])=>{
      const pair=extras[id];
      if(!Array.isArray(pair)||pair.length!==2||verifiedName({displayName:pair[0]}).toLocaleLowerCase('es')!==key)return '';
      return verifiedName({displayName:pair[1]});
    });
    if(names.every(Boolean)&&new Set(names.map(n=>n.toLocaleLowerCase('es'))).size===peers.length){
      peers.forEach((row,i)=>row.push(names[i]));
    }
  }
  return rows;
}
function profile(env, group, member) {
  const ref = env.PROFILES?.[group]?.find(a => a[0] === member.slice(0,32));
  return ref && {displayName:firstName(ref[1]), avatar:ref[2]===1?'girl':'boy',
    characterId:characterKey(group,ref[3])};
}
function sheetSources(env) {
  const config = setting(env.SHEETS_JSON, {});
  if (Array.isArray(config)) return Object.fromEntries(config.map(g => [g.classId, g]));
  return Object.fromEntries(Object.entries(config).map(([group, spreadsheetId]) => [group, { spreadsheetId, gid: '0' }]));
}
async function readLive(source, group) {
  if (!source || !/^[\w-]+$/.test(source.spreadsheetId) || !/^\d+$/.test(String(source.gid))) throw Error('sheet');
  const url = new URL('https://docs.google.com/spreadsheets/d/' + source.spreadsheetId + '/gviz/tq');
  url.search = new URLSearchParams({ gid: String(source.gid), headers: '1', tqx: 'out:json', tq: group === '6B' ? 'select A,B' : 'select B' });
  const result = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!result.ok) throw Error('sheet');
  const text = await result.text();
  const wrapped = /google\.visualization\.Query\.setResponse\(([\s\S]*)\);?\s*$/.exec(text);
  if (!wrapped) throw Error('sheet');
  const body = JSON.parse(wrapped[1]);
  if (body.status !== 'ok' || body.table?.cols?.length !== (group === '6B' ? 2 : 1) || !Array.isArray(body.table.rows)) throw Error('sheet');
  return body.table.rows.map(({ c }) => group === '6B' ? {id: c?.[1]?.v, displayName: firstName(c?.[0]?.v)} : {id: c?.[0]?.v});
}
function firstName(value) {
  if (typeof value !== 'string') return '';
  const token = value.trim().normalize('NFC').split(/\s+/u)[0];
  if (!/^[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)?$/u.test(token) || token.length > 32) return '';
  return token === token.toUpperCase() ? token[0] + token.slice(1).toLocaleLowerCase('es') : token;
}
function verifiedName(row) {
  // Only explicitly reviewed, single given names belong in the reference snapshot.
  return typeof row?.displayName === 'string' && !/\s/u.test(row.displayName.trim()) ? firstName(row.displayName) : '';
}
async function roster(env, group, rows, reference) {
  if (!Array.isArray(rows)) throw Error('roster');
  const names = new Map((reference?.rows ?? []).map(row => [cleanId(row?.id), verifiedName(row)]));
  const ids = new Map();
  for (const row of rows) {
    const rawId = typeof row === 'string' ? row : row?.id;
    if (rawId == null || rawId === '') continue;
    const id = cleanId(rawId);
    if (!ID.test(id) || ids.has(id)) throw Error('roster');
    ids.set(id, names.get(id) || verifiedName(row));
  }
  if (!ids.size) throw Error('empty roster');
  const members = await Promise.all(Array.from(ids, async ([id, name]) => [await keyed(env, 'member:' + group + ':' + id), name]));
  return { members: new Map(members) };
}
function storedRoster(row) {
  if (!row?.member_hashes) return null;
  const entries = setting(row.member_hashes, []);
  // Legacy entries were a flat list of HMACs. The student's own reviewed
  // reference supplies their name until the next successful membership refresh.
  return { members: new Map(entries.map(entry => Array.isArray(entry) ? entry : [entry, ''])), updatedAt: row.good_at };
}
async function loadGroup(env, group, source, snapshot, snapshotAt, row, now) {
  const saved = storedRoster(row);
  if (source && (!row || row.checked_at <= now)) {
    // Only one isolate fetches a given sheet at a time. A failed request keeps
    // the last complete roster and schedules an earlier retry.
    const owner = await env.DB.prepare(
      'INSERT INTO sala_groups(group_id, checked_at) VALUES (?, ?) ON CONFLICT(group_id) DO UPDATE SET checked_at = excluded.checked_at WHERE sala_groups.checked_at <= ? RETURNING group_id'
    ).bind(group, now + AGES.retry, now).first();
    if (owner) {
      try {
        const data = await roster(env, group, await readLive(source, group), snapshot);
        await env.DB.prepare('UPDATE sala_groups SET good_at = ?, checked_at = ?, member_hashes = ? WHERE group_id = ?')
          .bind(now, now + AGES.sheets, JSON.stringify([...data.members]), group).run();
        return { ...data, updatedAt: now };
      } catch { /* The last complete read remains authoritative during an outage. */ }
    }
  }
  if (saved) return saved;
  if (env.PROFILES?.[group]?.length && snapshotAt) {
    return {short:true, updatedAt:snapshotAt, members:new Map(env.PROFILES[group].map(row=>[row[0],firstName(row[1])]))};
  }
  if (!snapshot || !snapshotAt) return null;
  try { return { ...await roster(env, group, snapshot.rows, snapshot), updatedAt: snapshotAt }; } catch { return null; }
}
async function rosters(env) {
  const local = cache(env), now = Date.now();
  if (local.rosters && local.until > now) return local.rosters;
  if (!local.refreshing) {
    local.refreshing = (async () => {
      const sources = sheetSources(env);
      const snapshots = setting(env.ROSTER_JSON, []);
      const snapshotAt = Number(env.ROSTER_AS_OF) || Date.parse(env.ROSTER_AS_OF || '');
      const { results } = await env.DB.prepare('SELECT * FROM sala_groups').all();
      const entries = await Promise.all(GROUPS.map(async group => [
        group, await loadGroup(env, group, sources[group], snapshots.find(item => item.classId === group), snapshotAt, results.find(row => row.group_id === group), now)
      ]));
      local.rosters = Object.fromEntries(entries);
      local.until = now + AGES.retry;
      return local.rosters;
    })().finally(() => { delete local.refreshing; });
  }
  return local.refreshing;
}
// The membership cache and the game score ledger deliberately have independent schemas.
function totalQuery(env) {
  return env.DB.prepare('SELECT group_id, SUM(points) AS points, MAX(updated_at) AS updated_at FROM sala_game_scores GROUP BY group_id');
}
function personalQuery(env, hash) {
  return env.DB.prepare('SELECT COALESCE(s.points, 0) AS points FROM sala_sessions a LEFT JOIN sala_game_scores s ON s.member_hash = a.member_hash WHERE a.token_hash = ?').bind(hash);
}
function scoreboard(rows) {
  const totals = { '3A': 0, '6B': 0 }, updatedAt = { '3A': null, '6B': null };
  for (const row of rows) {
    if (!GROUPS.includes(row.group_id)) continue;
    totals[row.group_id] = row.points;
    updatedAt[row.group_id] = row.updated_at;
  }
  return { type: 'game', totals, updatedAt };
}
// A single school Durable Object owns presence. Only identities, sessions,
// checked-in adventures, the ball and rewards need durable storage. Never write each step.
function presence(env) { return cache(env).positions ??= new Map(); }
function remember(env, player, member, expires, now) {
  const positions = presence(env);
  const old = positions.get(member);
  if(old&&old.player.playerId!==player.playerId)leavePinata(cache(env),old.player.playerId);
  const keep = old?.player.playerId === player.playerId ? old.player : {room:null, greetedAt:0};
  positions.set(member, {player:{...keep,...player}, expires, seen:now});
}
function live(env, now) {
  const results = [];
  for (const [member, row] of presence(env)) {
    if (row.expires <= now || row.seen <= now - AGES.presence) presence(env).delete(member);
    else results.push(row.player);
  }
  return {results};
}
async function scores(env, now) {
  const local=cache(env);
  if (!local.board || local.board.until <= now) {
    // One Durable Object owns the board. Awards and goals invalidate it
    // immediately. The periodic refresh is just a fallback when nothing changes.
    const rows = env.DB.prepare('SELECT member_hash, group_id, points, updated_at FROM sala_game_scores').all().results;
    const personal = new Map(), groups = new Map();
    for (const row of rows) {
      personal.set(row.member_hash,row.points);
      const total = groups.get(row.group_id) || {group_id:row.group_id, points:0, updated_at:0};
      total.points += row.points;
      total.updated_at = Math.max(total.updated_at,row.updated_at);
      groups.set(row.group_id,total);
    }
    local.board={until:now+60000, personal, group:scoreboard([...groups.values()])};
  }
  return local.board;
}
// Guest sessions see moving peers, never their roster names, character
// references or stable school aliases. Pseudonyms change with each login.
function visiblePeers(rows, guest) {
  if (!guest) return rows;
  return rows.map(p => {
    if (p.group === 'G') return p;
    const alias = 'Jugador ' + p.playerId.slice(-4).toUpperCase();
    return {...p, alias, displayName:alias, characterId:null, role:undefined};
  });
}
function onlineList(rows) {
  const online = rows.map(({playerId, alias, displayName, group, room, joinedAt, characterId, role}) =>
    ({playerId, alias, displayName, group, room, joinedAt, characterId, ...(role ? {role} : {})}));
  return { online, onlineCount: online.length };
}
function sessionResponse(env, identity, peers, groupsScore, personal, guestPoints = 0, member) {
  const guest = identity.group === 'G';
  const holiday = member && GROUPS.includes(identity.group) && (!identity.role || identity.role === 'student')
    ? readHoliday(env.DB, member, identity.playerId) : undefined;
  const cupFilmSeen = member && GROUPS.includes(identity.group)
    ? !!env.DB.prepare('SELECT 1 AS viewed FROM sala_copa_estreno_2026 WHERE member_hash=?').bind(member).first()
    : undefined;
  return {
    goldCloud:1, holiday, cupFilmSeen, pinata:1,
    ...identity, copa:1, scoring:2, league:1, goldOutfit:1, goldRegistry:1, staffGold:1, recreo:1, cartasDiez:1, courtTree:1, ...courtView(env), transport:'ws', classmates:guest ? [] : classmates(env),
    personalPoints: guest ? guestPoints : personal.results[0].points, cloud:guest ? null : cloudFrom(personal.results[0]),
    ...onlineList(visiblePeers(peers.results, guest)),
    ...scoreboard(groupsScore.results)
  };
}

// A short reference in an availability error identifies the failing operation
// without logging identifiers, tokens, names, IP addresses or source URLs.
async function joinStage(reference, operation) {
  try { return await operation(); }
  catch (cause) {
    if (cause instanceof RoomError) throw cause;
    const error = new RoomError('unavailable');
    error.reference = reference;
    throw error;
  }
}
async function findMember(env, id, requestedGroup, now) {
  // Staff use a separate group. Keep the original profile key across role and avatar updates.
  if (/^IX[0-9A-F]{24}$/.test(id)) {
    if ((requestedGroup !== undefined && requestedGroup !== 'P') ||
        await tokenHash(id) !== '16310a750aa6623b1d03d13338b742b486c9e3dcd97d4fcd389fcb387997ea82') return null;
    return {group:'P', member:await keyed(env,'game-student:alex'), displayName:'Alex'};
  }
  if (!ID.test(id) || (requestedGroup !== undefined && !GROUPS.includes(requestedGroup))) return null;
  const groups = await joinStage('J03', () => rosters(env));
  const candidates = requestedGroup === undefined ? GROUPS : [requestedGroup];
  const ranked = await Promise.all(candidates.map(async group => {
    const roster = groups[group];
    if (!roster || !Number.isFinite(roster.updatedAt) || roster.updatedAt < now - AGES.offlineLogin) {
      const error = new RoomError('unavailable'); error.reference = 'J04'; throw error;
    }
    const member = await joinStage('J05', () => keyed(env, 'member:' + group + ':' + id));
    const ref = roster.short ? member.slice(0,32) : member;
    return roster.members.has(ref) ? { group, member, displayName: roster.members.get(ref) } : null;
  }));
  const matches = ranked.filter(Boolean);
  return matches.length === 1 ? matches[0] : null;
}
async function playerAlias(env, member) {
  const animals = ['Colibrí', 'Jaguar', 'Mapache', 'Zorro', 'Conejo', 'Águila', 'Venado', 'Tortuga'];
  const pseudonym = await keyed(env, 'alias:' + member);
  return animals[parseInt(pseudonym.slice(0, 2), 16) % animals.length] + ' ' + pseudonym.slice(2, 6).toUpperCase();
}
async function join(request, env, input) {
  const now = Date.now(), id = cleanId(input.studentId);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (id.startsWith('INV-')) return joinGuest(env, input, id, ip, now);
  const bucket = await joinStage('J01', () => keyed(env, 'login:' + Math.floor(now / AGES.limits) + ':' + ip));
  const limit = await joinStage('J02', () => env.DB.prepare('SELECT failures FROM sala_login_limits WHERE bucket = ?').bind(bucket).first());
  if (limit?.failures >= MAX_FAILURES) fail('rate_limited');
  const match = TEACHER_ID.test(id)
    ? await findTeacher(env, id, input.group)
    : await findMember(env, id, input.group, now);
  if (!match) {
    await joinStage('J06', () => env.DB.batch([
      env.DB.prepare('DELETE FROM sala_login_limits WHERE resets_at <= ?').bind(now),
      env.DB.prepare('INSERT INTO sala_login_limits(bucket, failures, resets_at) VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET failures = failures + 1')
        .bind(bucket, (Math.floor(now / AGES.limits) + 1) * AGES.limits)
    ]));
    fail('invalid_id');
  }
  const { group, member, teacherRevision = null } = match;
  const teacher = teacherRevision && TEACHERS[group];
  const role = teacher ? {role:'teacher'} : group==='P' ? {role:'staff'} : {};
  const reviewed = !teacher && group!=='P' && (profile(env, group, member) ||
    setting(env.ROSTER_JSON, []).find(item => item.classId === group)?.rows?.find(row=>cleanId(row?.id)===id));
  const characterId = group==='P' ? 'alex' : teacher?.characterId || characterKey(group,reviewed?.characterId);
  const avatar = reviewed?.avatar==='girl'?'girl':'boy';
  const displayName = teacher?.displayName || verifiedName(reviewed) || match.displayName || (group === '3A' ? 'Jugador de 3.º A' : 'Jugador de 6.º B');
  const token = randomHex(32), playerId = randomHex(12), expiresAt = now + AGES.session;
  const alias = await playerAlias(env, member);
  const profileKey = await keyed(env, 'profile:' + member);
  const hash = await tokenHash(token);
  // The primary key gives one presence per student, including simultaneous joins.
  const [, , groupsScore, personal] = await joinStage('J07', () => env.DB.batch([
    env.DB.prepare('DELETE FROM sala_sessions WHERE expires_at <= ?').bind(now),
    env.DB.prepare('INSERT INTO sala_sessions(member_hash, token_hash, player_id, alias, display_name, group_id, expires_at, joined_at, seen_at, character_id, base_avatar, teacher_revision) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(member_hash) DO UPDATE SET token_hash = excluded.token_hash, player_id = excluded.player_id, alias = excluded.alias, display_name = excluded.display_name, group_id = excluded.group_id, expires_at = excluded.expires_at, joined_at = excluded.joined_at, room = NULL, avatar = NULL, character_id = excluded.character_id, base_avatar = excluded.base_avatar, teacher_revision = excluded.teacher_revision, seen_at = excluded.seen_at, greeted_at = 0')
      .bind(member, hash, playerId, alias, displayName, group, expiresAt, now, now, characterId, avatar, teacherRevision),
    totalQuery(env), profileQuery(env.DB, hash)
  ]));
  const actor = {...role, token, playerId, alias, displayName, profileKey, group, expiresAt, characterId, avatar};
  remember(env, {...role, playerId, alias, displayName, group, joinedAt:now, room:null, avatar, characterId}, member, expiresAt, now);
  return sessionResponse(env,actor, live(env, now), groupsScore, personal, 0, member);
}

async function joinGuest(env, input, id, ip, now) {
  // A shared pass is not a shared player. Bound both successes and guesses
  // independently of student access, even when the family shares an IP.
  const period = Math.floor(now / AGES.limits);
  const bucket = await keyed(env, 'guest-login:' + period + ':' + ip);
  const [, attempts] = env.DB.batch([
    env.DB.prepare('DELETE FROM sala_login_limits WHERE resets_at <= ?').bind(now),
    env.DB.prepare(`INSERT INTO sala_login_limits(bucket, failures, resets_at) VALUES (?, 1, ?)
       ON CONFLICT(bucket) DO UPDATE SET failures = failures + 1 RETURNING failures`)
      .bind(bucket, (period + 1) * AGES.limits)
  ]);
  if (attempts.results[0].failures > MAX_FAILURES) fail('rate_limited');
  const digest = guestDigest(env);
  if (!digest || !GUEST_ID.test(id) || await tokenHash(id) !== digest ||
      (input.group !== undefined && input.group !== 'G')) fail('invalid_id');
  const avatar = input.avatar;
  if (!AVATARS.has(avatar)) fail('invalid_request');
  const member = 'guest:' + digest.slice(0,32) + ':' + randomHex(16);
  const token = randomHex(32), playerId = randomHex(12), expiresAt = now + guestLifetime;
  const profileKey = await keyed(env, 'profile:' + member);
  const hash = await tokenHash(token);
  const guests = live(env, now).results.filter(p => p.group === 'G');
  if (guests.length >= 60) fail('rate_limited');
  let number = parseInt(playerId.slice(0,8),16) % 9000 + 1000;
  while (guests.some(p => p.displayName.endsWith(String(number)))) number = number === 9999 ? 1000 : number + 1;
  const displayName = (avatar === 'girl' ? 'Invitada' : 'Invitado') + ' ⭐ ' + number;
  const guest = {role:'guest', group:'G', avatar, playerId, alias:displayName, displayName, characterId:null};
  const [, , , board] = env.DB.batch([
    env.DB.prepare('DELETE FROM sala_sessions WHERE expires_at <= ?').bind(now),
    env.DB.prepare('DELETE FROM sala_guest_awards WHERE earned_at < ?').bind(now - guestLifetime),
    env.DB.prepare(`INSERT INTO sala_sessions(member_hash, token_hash, player_id, alias, display_name, group_id,
       expires_at, joined_at, seen_at, base_avatar) VALUES (?, ?, ?, ?, ?, 'G', ?, ?, ?, ?)`)
      .bind(member, hash, playerId, displayName, displayName, expiresAt, now, now, avatar),
    totalQuery(env)
  ]);
  remember(env, {...guest, joinedAt:now, room:null}, member, expiresAt, now);
  return sessionResponse(env,{...guest, token, profileKey, expiresAt}, live(env, now), board);
}

async function sessionHash(token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) fail('expired');
  return tokenHash(token);
}
async function resume(env, token) {
  const hash = await sessionHash(token);
  const now = Date.now();
  // A version change is a heartbeat. Keep the original expiry, room and join time.
  const [update, groupsScore, personal] = await env.DB.batch([
    env.DB.prepare(`UPDATE sala_sessions SET seen_at = ?
      WHERE token_hash = ? AND expires_at > ?
      RETURNING member_hash, player_id, alias, display_name, group_id, expires_at, character_id, base_avatar, joined_at, teacher_revision, guest_points`)
      .bind(now, hash, now),
    totalQuery(env), profileQuery(env.DB, hash)
  ]);
  const active = update.results[0];
  const role = checkRole(env, active) ? {role:'teacher'} : active.group_id === 'G' ? {role:'guest'} : active.group_id==='P' ? {role:'staff'} : {};
  const characterId = sessionCharacter(active);
  const profileKey = await keyed(env, 'profile:' + active.member_hash);
  remember(env, {...role, playerId:active.player_id, alias:active.alias, displayName:active.display_name,
    group:active.group_id, joinedAt:active.joined_at, avatar:active.base_avatar, characterId}, active.member_hash, active.expires_at, now);
  return sessionResponse(env,{
    ...role, characterId, avatar:active.base_avatar,
    token, profileKey, playerId: active.player_id, alias: active.alias,
    displayName: active.display_name, group: active.group_id, expiresAt: active.expires_at
  }, live(env, now), groupsScore, personal, active.guest_points, active.member_hash);
}
// Never await between checking the current token and committing a save or
// closing the session. A replacement login must revoke the old device's writes.
function authenticated(env, hash, now, save, close = false, holiday) {
  const db = env.DB;
  const read = db.prepare(`SELECT player_id, member_hash, group_id, display_name, alias,
    base_avatar, character_id, joined_at, expires_at, teacher_revision, guest_points FROM sala_sessions WHERE token_hash = ? AND expires_at > ?`).bind(hash, now);
  const run = () => {
    const active = read.first();
    const teacher = checkRole(env, active);
    const receipt = holiday === undefined ? undefined : saveHoliday(db, active, teacher, holiday, now);
    const saved = save === undefined ? undefined : active.group_id === 'G'
      ? {error:'guest'} : writeProgress(db, active, save, ROOMS, DIRECTIONS);
    if (close) db.prepare('DELETE FROM sala_sessions WHERE token_hash = ?').bind(hash).run();
    return {active, teacher, saved, holiday:receipt};
  };
  // The usual sync does one indexed authentication and never reads progress.
  return save === undefined && holiday === undefined && !close ? run() : db.transaction(run);
}

// Los nombres adicionales ya validados de sexto llegan de la misma fuente que el patio.
// En tercero solo se admiten segundos nombres que ya figuran en los personajes del juego.
const thirdGiven=new Map([['alejandro','Alejandro'],['valeria','Valeria'],['sofia','Sofía'],['alexis','Alexis']]);
function boardLabels(entries,group,env){
  const extras=new Map();
  if(group==='6B'){
    for(const [id,,first,second] of classmates(env)){
      if(second)extras.set(id,[first,second]);
    }
  }
  const labels=new Map(),peers=new Map();
  for(const [ref,given,,id] of entries){
    const name=verifiedName({displayName:given});
    if(!name)continue;
    const key=name.toLocaleLowerCase('es');
    if(!peers.has(key))peers.set(key,[]);
    peers.get(key).push({ref,name,id});
  }
  for(const [key,list] of peers){
    const used=new Map();
    for(const {ref,name,id} of list){
      let second='';
      if(list.length>1 && typeof id==='string'){
        if(group==='6B'){
          const pair=extras.get(id);
          if(pair?.[0].toLocaleLowerCase('es')===key)second=pair[1];
        }else{
          const prefix=key.normalize('NFD').replace(/\p{M}/gu,'')+'_';
          if(id.startsWith(prefix))second=thirdGiven.get(id.slice(prefix.length))||'';
        }
      }
      const label=second?name+' '+second:name;
      const k=label.toLocaleLowerCase('es');
      if(!used.has(k))used.set(k,[]);
      used.get(k).push(ref);
      labels.set(ref,label);
    }
    // Si falta una pareja revisada, usar distintivos, nunca apellidos ni IDs.
    for(const refs of used.values()){
      if(refs.length<2)continue;
      const marks=['★','◆','♥','☀','♣','▲'];
      refs.forEach((ref,i)=>labels.set(ref,labels.get(ref)+' '+marks[i%marks.length].repeat(1+Math.floor(i/marks.length))));
    }
  }
  return labels;
}
async function boardNames(env,group){
  let entries=env.PROFILES?.[group]||[];
  if(!entries.length){
    const list=setting(env.ROSTER_JSON,[]).find(g=>g.classId===group)?.rows||[];
    entries=await Promise.all(list.filter(row=>row.id&&verifiedName(row)).map(async row=>{
      const member=await keyed(env,'member:'+group+':'+cleanId(row.id));
      return [member.slice(0,32),row.displayName,null,characterKey(group,row.characterId)];
    }));
  }
  return boardLabels(entries,group,env);
}
// Un solo corte de puntos para los dos pizarrones. Los clientes antiguos continúan
// recibiendo solo su grupo. Ninguna fila incluye credenciales ni referencias de perfil.
async function classBoard(env,input) {
  const hash=await sessionHash(input.token);
  const {active}=authenticated(env,hash,Date.now());
  const group=active.group_id;
  if(!GROUPS.includes(group))fail('forbidden');
  const both=input.both===1;
  const groups=both?GROUPS:[group];
  const lists=await Promise.all(groups.map(g=>boardNames(env,g)));
  const {personal,group:summary}=await scores(env,Date.now());
  const {active:owner,teacher}=authenticated(env,hash,Date.now());
  const points=new Map();
  for(const [member,n] of personal)points.set(member.slice(0,32),n);
  const boards={};
  groups.forEach((g,i)=>{
    const names=lists[i],me=!teacher&&g===group?owner.member_hash.slice(0,32):null;
    if(me&&!names.has(me))names.set(me,verifiedName({displayName:owner.display_name})||'Tú');
    const rows=[];
    for(const [ref,name] of names){
      const score=points.get(ref)||0;
      if(score>0||ref===me)rows.push({name,points:score,me:ref===me});
    }
    rows.sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name,'es'));
    boards[g]={total:summary.totals[g],rows};
  });
  return both?{group,boards}:{group,rows:boards[group].rows};
}
// Existe un solo pino en la cancha de la escuela. El pino de cada perfil sigue aparte.
// Cada rama tiene su propia revisión. Un reintento nunca pisa el cambio de otro alumno.
const initialCourtTree=[1,9,2,17,6,12,25,4,26,8,3,19,5,18,7,1,1,1];
function courtState(env){
  const local=cache(env);
  if(!local.courtTree){
    const row=env.DB.prepare('SELECT rev, pieces, stamps FROM sala_court_tree WHERE slot=1').first();
    local.courtTree=row?{rev:row.rev,pieces:JSON.parse(row.pieces),stamps:JSON.parse(row.stamps)}:
      {rev:0,pieces:initialCourtTree.slice(),stamps:initialCourtTree.map(()=>0)};
  }
  return local.courtTree;
}
function courtView(env,seen){
  const {rev,pieces}=courtState(env);
  return rev===seen?{}:{court:{rev,pieces}};
}
async function editCourtTree(env,input){
  const hash=await sessionHash(input.token);
  const {active}=authenticated(env,hash,Date.now());
  if(!GROUPS.includes(active.group_id)&&active.group_id!=='P')fail('forbidden');
  const list=input.changes;
  if(!Array.isArray(list)||list.length<1||list.length>18)fail('invalid_request');
  const before=courtState(env),used=new Set();
  for(const change of list){
    if(!Array.isArray(change)||change.length!==3||!change.every(Number.isSafeInteger))fail('invalid_request');
    const [slot,piece,base]=change;
    if(slot<0||slot>=18||used.has(slot)||base<0||base>before.rev||
      (slot<15?(piece<0||piece>40):(piece<1||piece>6)))fail('invalid_request');
    used.add(slot);
  }
  const pieces=before.pieces.slice(),stamps=before.stamps.slice(),conflicts=[];
  let changed=false;
  for(const [slot,piece,base] of list){
    if(pieces[slot]===piece)continue;
    if(stamps[slot]>base){conflicts.push(slot);continue;}
    pieces[slot]=piece;stamps[slot]=before.rev+1;changed=true;
  }
  if(changed){
    const rev=before.rev+1;
    // Lectura, validación y escritura sin await sobre el único Durable Object escolar.
    env.DB.prepare('INSERT INTO sala_court_tree(slot,rev,pieces,stamps) VALUES(1,?,?,?) ON CONFLICT(slot) DO UPDATE SET rev=excluded.rev,pieces=excluded.pieces,stamps=excluded.stamps')
      .bind(rev,JSON.stringify(pieces),JSON.stringify(stamps)).run();
    cache(env).courtTree={rev,pieces,stamps};
  }
  return {...courtView(env),conflicts};
}
async function pine(env,input){
  const hash=await sessionHash(input.token);
  const {active,teacher}=authenticated(env,hash,Date.now());
  if(teacher||!GROUPS.includes(active.group_id))fail('forbidden');
  if(input.design!==undefined){
    // Ocho adornos y la estrella. Solo se comparten diseños completos con el propio perfil.
    if(typeof input.design!=='string'||!/^[1-5]{8}[1-3]$/.test(input.design))fail('invalid_request');
    env.DB.prepare('INSERT INTO sala_pine_2026(member_hash, design) VALUES(?,?) ON CONFLICT(member_hash) DO UPDATE SET design=excluded.design')
      .bind(active.member_hash,input.design).run();
    return {design:input.design};
  }
  return {design:env.DB.prepare('SELECT design FROM sala_pine_2026 WHERE member_hash=?').bind(active.member_hash).first()?.design??null};
}
async function editor(env, token) {
  const hash = await sessionHash(token);
  const {active, teacher} = authenticated(env, hash, Date.now());
  if (!teacher) fail('teacher_only');
  return {role:'teacher', group:active.group_id, characterId:active.character_id};
}

// Only the authenticated student sees this record. Pre-existing gold receipts
// are proof of a full set even when the old browser is no longer available.
const ALL_STARS = 4095;
function readHoliday(db, member, playerId) {
  const row = db.prepare('SELECT stars, gold, rev, player_id, seq FROM sala_holiday_2026 WHERE member_hash=?')
    .bind(member).first();
  const complete = row?.stars === ALL_STARS;
  const legacy = !complete && db.prepare('SELECT 1 AS won FROM sala_gold_2026 WHERE member_hash=?').bind(member).first();
  return {
    stars: legacy ? ALL_STARS : row?.stars || 0,
    gold: complete ? row.gold === 1 : !!legacy,
    rev: row?.rev || 0, seq: row?.player_id === playerId ? row.seq : 0
  };
}
function registerAward(db, active, now) {
  db.prepare(`INSERT INTO sala_gold_2026 (member_hash, group_id, reported_at, avatar)
    VALUES (?, ?, ?, ?) ON CONFLICT(member_hash) DO NOTHING`)
    .bind(active.member_hash, active.group_id, now, active.base_avatar === 'girl' ? 'girl' : 'boy').run();
}
// Called in the same transaction as session validation, including on exit.
// A mask only adds stars. Only an explicit, ordered outfit choice changes
// the uniform. A retry never rewrites the date or awards school points.
function saveHoliday(db, active, teacher, patch, now) {
  if (teacher || !GROUPS.includes(active.group_id)) fail('forbidden');
  if (!patch || typeof patch !== 'object' || Array.isArray(patch) ||
      !Number.isInteger(patch.stars) || patch.stars < 1 || patch.stars > ALL_STARS) fail('invalid_request');
  const outfit = Object.hasOwn(patch,'gold');
  if (Object.keys(patch).length !== (outfit ? 3 : 1) || (outfit &&
      (patch.stars !== ALL_STARS || typeof patch.gold !== 'boolean' ||
       !Number.isSafeInteger(patch.seq) || patch.seq < 1 || patch.seq > 2147483647))) fail('invalid_request');
  const old = readHoliday(db, active.member_hash, active.player_id);
  const stars = old.stars | patch.stars;
  const change = outfit && patch.seq > old.seq;
  if (stars === old.stars && !change) return old;
  const gold = change ? patch.gold : old.stars === ALL_STARS ? old.gold : stars === ALL_STARS;
  const rev = old.rev + Number(change), seq = change ? patch.seq : old.seq;
  db.prepare(`INSERT INTO sala_holiday_2026 (member_hash, stars, gold, rev, player_id, seq)
    VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(member_hash) DO UPDATE SET
    stars=excluded.stars, gold=excluded.gold, rev=excluded.rev, player_id=excluded.player_id, seq=excluded.seq`)
    .bind(active.member_hash, stars, Number(gold), rev, active.player_id, seq).run();
  if (stars === ALL_STARS) registerAward(db, active, now);
  return {stars,gold,rev,seq};
}
// Compatibility with clients that only announce all twelve stars.
async function goldClaim(env, input) {
  if (input.stars !== 4095 || Object.keys(input).length !== 3) fail('invalid_request');
  const hash = await sessionHash(input.token);
  const now = Date.now();
  const {active, teacher} = authenticated(env, hash, now);
  if (teacher || !GROUPS.includes(active.group_id)) fail('forbidden');
  registerAward(env.DB, active, now);
  return {registered:true};
}

async function reportScope(request, env, input) {
  if (input.action !== 'goldReport' || Object.keys(input).length !== 2 ||
      typeof input.teacherId !== 'string') fail('invalid_request');
  // Use a separate failure bucket so opening the gallery cannot block the
  // game's login on the school's shared network. No teacher session is created.
  const period = Math.floor(Date.now() / AGES.limits);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const bucket = await keyed(env, 'gold-report:' + period + ':' + ip);
  const id = cleanId(input.teacherId);
  const teacher = TEACHER_ID.test(id) && await findTeacher(env, id);
  const now = Date.now();
  const limit = env.DB.prepare('SELECT failures FROM sala_login_limits WHERE bucket = ?').bind(bucket).first();
  if (limit?.failures >= MAX_FAILURES) fail('rate_limited');
  if (!teacher) {
    env.DB.batch([
      env.DB.prepare('DELETE FROM sala_login_limits WHERE resets_at <= ?').bind(now),
      env.DB.prepare(`INSERT INTO sala_login_limits(bucket, failures, resets_at) VALUES (?, 1, ?)
        ON CONFLICT(bucket) DO UPDATE SET failures = failures + 1`).bind(bucket, (period+1)*AGES.limits)
    ]);
    fail('invalid_id');
  }
  return teacher.group === '3A' ? GROUPS : [teacher.group];
}

async function localRoster(env, group) {
  const cached = cache(env).rosters?.[group];
  if (cached) return cached;
  // Reuse the last authorized roster. A gallery refresh never requests
  // a spreadsheet, and a missing snapshot must not hide a student's report.
  const row = env.DB.prepare('SELECT * FROM sala_groups WHERE group_id=?').bind(group).first();
  const snapshot = setting(env.ROSTER_JSON, []).find(item => item.classId === group);
  return loadGroup(env, group, null, snapshot, env.ROSTER_AS_OF, row, Date.now());
}

async function goldReport(request, env, input) {
  const scope = await reportScope(request, env, input);
  const asOf = Date.now();
  // Take a consistent snapshot before awaiting any roster lookup. No need
  // to change zones, impersonate a player or query a movement endpoint.
  live(env, asOf);
  const records = new Map();
  for (const group of scope) {
    const rows = env.DB.prepare('SELECT member_hash, avatar, reported_at FROM sala_gold_2026 WHERE group_id=?')
      .bind(group).all().results;
    for (const row of rows) records.set(row.member_hash, {
      group, avatar:row.avatar, reportedAt:row.reported_at, online:false, wearing:false
    });
  }
  for (const [member, {player}] of presence(env)) {
    if (!scope.includes(player.group) || player.role) continue;
    const record = records.get(member);
    if (record) {
      record.online = true;
      record.wearing = player.gold === true;
    } else if (player.gold === true) {
      // An older client can show a costume without a 12-star report.
      records.set(member, {group:player.group, avatar:player.avatar === 'girl' ? 'girl' : 'boy',
        reportedAt:null, online:true, wearing:true});
    }
  }
  const lists = new Map(), counts = new Map();
  const names = await Promise.all([...records].map(async ([member, record]) => {
    const reviewed = profile(env, record.group, member);
    let name = verifiedName(reviewed);
    if (!name) {
      if (!lists.has(record.group)) lists.set(record.group, localRoster(env, record.group).catch(() => null));
      const list = await lists.get(record.group);
      name = verifiedName({displayName:list?.members.get(list.short ? member.slice(0,32) : member)});
    }
    const label = record.group + ':' + name.toLocaleLowerCase('es');
    counts.set(label, 1 + (counts.get(label) || 0));
    return {member, record, name, label};
  }));
  const rows = await Promise.all(names.map(async ({member, record, name, label}) => {
    if (!name) name = await playerAlias(env, member);
    else if (counts.get(label) > 1) name += ' · ' + await playerAlias(env, member);
    return {name, ...record};
  }));
  return {asOf, scope, rows};
}

// El token, el perfil y el grado se resuelven exactamente como en el patio.
// El cliente solo envía una intención o una entrada numerada al canal rápido.
async function copa(env,input){
  const hash=await sessionHash(input.token),now=Date.now();
  const {active,teacher}=authenticated(env,hash,now);
  const group=active.group_id,characterId=sessionCharacter(active);
  const role=teacher?'teacher':group==='G'?'guest':group==='P'?'staff':'student';
  const courtesy=teacher?TEACHERS[group].characterId===characterId:group==='P'&&characterId==='alex';
  const earned=()=>courtesy||role==='student'&&GROUPS.includes(group)&&
    readHoliday(env.DB,active.member_hash,active.player_id).stars===ALL_STARS;
  const actor={key:active.member_hash,session:active.player_id,alias:active.alias,role,
    group,characterId,girl:active.base_avatar==='girl',earned};
  return {copa:1,cup:handleCup(cache(env),env.DB,actor,input,now)};
}

// El personaje y el grupo proceden de la sala. Un invitado nunca recibe las
// claves privadas de personaje ni los nombres del padrón de sexto.
async function pinata(env,input){
  const hash=await sessionHash(input.token),now=Date.now();
  const {active,teacher}=authenticated(env,hash,now);
  const group=active.group_id,local=cache(env);
  const here=presence(env).get(active.member_hash)?.player;
  const actor={id:active.player_id,group,characterId:sessionCharacter(active),
    role:teacher?'teacher':group==='G'?'guest':group==='P'?'staff':'student',
    girl:active.base_avatar==='girl',gold:here?.gold===true};
  function kids(level,people){
    const occupied=new Set(people.map(p=>p.characterId));
    const pool=(env.PROFILES?.[level]||[]).map(row=>({
      group:level,characterId:characterKey(level,row[3]),girl:row[2]===1
    })).filter(p=>p.characterId&&!occupied.has(p.characterId));
    for(let i=pool.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    // Las salas de prueba sin directorio usan los modelos del juego.
    while(pool.length<6)pool.push({group:level,girl:pool.length%2===0});
    return pool;
  }
  const award=eventId=>{
    try{
      return env.DB.transaction(()=>grantScore(env,hash,active,teacher,
        'play:pinata-suma',eventId,{points:10,once:0},now));
    }catch(error){
      if(error instanceof RoomError&&error.message==='rate_limited')return {limited:true,added:0};
      throw error;
    }
  };
  return {pinata:1,party:handlePinata(local,actor,input,now,kids,award)};
}

async function leave(env, input) {
  const hash = await sessionHash(input.token);
  if (input.save !== undefined || input.holiday !== undefined) {
    const {active, saved, holiday} = authenticated(env, hash, Date.now(), input.save, true, input.holiday);
    leavePinata(cache(env),active.player_id);
    presence(env).delete(active.member_hash);
    return {saved,holiday};
  }
  const gone = env.DB.prepare('DELETE FROM sala_sessions WHERE token_hash = ? RETURNING member_hash,player_id').bind(hash).first();
  if (gone) {
    presence(env).delete(gone.member_hash);
    leavePinata(cache(env),gone.player_id);
  }
  return {};
}

async function sync(env, input, ctx) {
  const hash = await sessionHash(input.token);
  const { x, y, dir, room, greeting, avatar } = input;
  const bounds = Object.hasOwn(ROOMS, room) && ROOMS[room];
  if (!bounds || !Number.isInteger(x) || x < 0 || x > bounds[0] || !Number.isInteger(y) || y < 0 || y > bounds[1] ||
      !DIRECTIONS.has(dir) || (avatar != null && !AVATARS.has(avatar)) || (greeting != null && !PHRASES.has(greeting))) fail('invalid_request');
  const now = Date.now();
  const {active, teacher, saved} = authenticated(env, hash, now, input.save);
  // A student who was already playing at rollout can attach the cloud copy
  // without signing in again. Never place the receipt in a peer or the roster.
  const recovery = input.wantHoliday === 1 && !teacher && GROUPS.includes(active.group_id)
    ? {goldCloud:1, holiday:readHoliday(env.DB,active.member_hash,active.player_id)} : {};
  const playerId = active.player_id;
  const old = presence(env).get(active.member_hash)?.player;
  const last = old?.playerId===playerId ? old.greetedAt : 0;
  const speak = PHRASES.has(greeting) && last<=now-AGES.greeting;
  const said = speak ? greeting : old?.playerId===playerId && old.room===room ? old.greeting : null;
  const guest = active.group_id === 'G';
  const characterId = sessionCharacter(active);
  // La cortesía solo depende de la sesión verificada. Los clientes anteriores
  // omiten el campo, y los nuevos pueden enviar false para usar el uniforme.
  const courtesy = teacher ? TEACHERS[active.group_id].characterId===characterId
    : active.group_id==='P' && characterId==='alex';
  const gold = courtesy ? input.gold!==false
    : !teacher && GROUPS.includes(active.group_id) && input.gold===true;
  remember(env,{...(teacher ? {role:'teacher'} : guest ? {role:'guest'} : active.group_id==='P' ? {role:'staff'} : {}), playerId, alias:active.alias, displayName:active.display_name, group:active.group_id,
    joinedAt:active.joined_at, room, x, y, dir, avatar:active.base_avatar, characterId,
    gold:gold || undefined,
    greeting:said, greetedAt:speak ? now : last}, active.member_hash,active.expires_at,now);
  // A practice kick can move the shared ball, but carries no scorer.
  const scorer = teacher || active.group_id==='P' ? {memberHash:null,group:null,playerId:null} :
    {memberHash:active.member_hash, group:active.group_id, playerId};
  const world = await readWorld(env, scorer, input, now, ctx);
  const local = cache(env);
  if (world.lastGoal && world.lastGoal.at !== local.goalTime) {
    local.goalTime=world.lastGoal.at;
    local.board=null;
  }
  const board=await scores(env, now);
  const peers = visiblePeers(live(env, now).results, guest);
  const players = peers.filter(p => p.room === room && p.playerId !== playerId).map(p => ({
    ...p,
    greeting: p.greeting && p.greetedAt > now - AGES.greeting ? p.greeting : null,
    greetedAt: p.greeting && p.greetedAt > now - AGES.greeting ? p.greetedAt : 0
  }));
  const personalPoints = guest ? (world.lastGoal?.spin
    ? env.DB.prepare('SELECT guest_points FROM sala_sessions WHERE member_hash=?').bind(active.member_hash).first()?.guest_points
    : active.guest_points) : board.personal.get(active.member_hash);
  const competition = input.match?.v === 1 && peers.some(p => p.playerId === playerId)
    ? {match:matchSync(local, input.match, playerId, peers, Date.now())} : {};
  const table=input.table?.v===1 ? tableSync(local,input.table,playerId,peers,Date.now()) : null;
  const cup=input.copa===1?{copa:1,invite:invitation(local,active.member_hash,now)}:{};
  const fiesta=input.pinata===1?{pinata:1,pinataInvites:pinataInvites(local,playerId,now)}:{};
  return {...fiesta,...cup,league:1, recreo:1, cartasDiez:1, courtTree:1, ...(Number.isSafeInteger(input.courtRev)?courtView(env,input.courtRev):{}), ...(table?{table}:{}), ...(greeting?{spoken:speak}:{}), ...recovery, ...competition, world, players, saved, personalPoints:personalPoints || 0, ...onlineList(peers), ...board.group};
}

// The cabinet and browser replay the same UUID after a timeout. A new
// attempt uses a new UUID, but old milestone keys still earn only once.
const repeat = (key, points) => ['play:' + key, {points, once:0}];
const achievements = new Map([
  ...STATIONS.flatMap(station => [0,1].map(i => repeat('quiz:' + station + ':' + i, 10))),
  ...CHALLENGE_IDS.flatMap(id => [repeat('step:' + id, 5), repeat('challenge:' + id, 80)]),
  repeat('pacman-dots', 5), repeat('pacman-sum', 10), repeat('theater-notes', 5),
  repeat('theater-50', 10), repeat('theater-75', 20), repeat('theater-90', 30),
  ...STATIONS.flatMap(station => [0, 1].map(index => ['quiz:' + station + ':' + index, { points: 10, once: 1 }])),
  ...['memoangel','memoemilio'].flatMap(id => Array.from({length:6},
    (_, i) => ['pair:' + id + ':' + i, { points: 5, once: 1 }])),
  ...CHALLENGE_IDS
    .map(id => ['challenge:' + id, { points: 80, once: 1 }]),
  ...['pacman:1', 'pacman:3', 'pacman:5', 'pacman:10', 'theater:50', 'theater:75', 'theater:90'].map(key => [key, { points: 10, once: 1 }]),
  ['trompo-win', { points: 20, once: 0 }]
]);
const eventPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function score(env, input) {
  const hash = await sessionHash(input.token);
  const reward = achievements.get(input.key);
  if (!reward || typeof input.eventId !== 'string' || !eventPattern.test(input.eventId)) fail('invalid_request');
  const now = Date.now(), eventId = input.eventId.toLowerCase();
  // Verify the session, pick a team and commit its points without yielding.
  const db = env.DB;
  return db.transaction(() => {
    const {active, teacher} = authenticated(env, hash, now);
    return grantScore(env,hash,active,teacher,input.key,eventId,reward,now);
  });
}

function grantScore(env,hash,active,teacher,key,eventId,reward,now){
    const db=env.DB;
    const guest = active.group_id === 'G', member = active.member_hash;
    const ledger = guest ? 'sala_guest_awards' : 'sala_awards';
    // Keep the two checks indexed even with several years of school rewards.
    const duplicate = db.prepare(`SELECT 1 FROM ${ledger} WHERE member_hash = ? AND event_id = ?
      UNION ALL SELECT 1 FROM ${ledger} WHERE member_hash = ? AND once_only = 1 AND reward_key = ? LIMIT 1`)
      .bind(member, eventId, member, key).first();
    let added = 0, spin;
    if (!teacher && active.group_id!=='P' && !duplicate) {
      let points = reward.points;
      if (guest && key.startsWith('theater:')) {
        // One performance earns all new thresholds in a single spin.
        const earned = db.prepare(`SELECT COALESCE(SUM(points),0) AS points FROM sala_guest_awards
          WHERE member_hash=? AND reward_key LIKE 'theater:%'`).bind(member).first().points;
        points = {'theater:50':10, 'theater:75':20, 'theater:90':30}[key] - earned;
      }
      if (points > 0) {
        // Quick actions like jumping rope should not exhaust a guest's
        // allowance for a completed challenge. Keep the overall rate bounded.
        const recent = db.prepare(`SELECT COUNT(*) AS n, COUNT(CASE WHEN points > 5 THEN 1 END) AS major
          FROM ${ledger} WHERE member_hash = ? AND earned_at > ?`)
          .bind(member, now - 60000).first();
        if (recent.n >= 80 || (guest && points > 5 && recent.major >= 24)) fail('rate_limited');
        const group = guest ? spinGroup() : active.group_id;
        db.prepare(`INSERT INTO ${ledger}(member_hash,event_id,group_id,reward_key,once_only,points,earned_at)
          VALUES (?,?,?,?,?,?,?)`).bind(member,eventId,group,key,reward.once,points,now).run();
        added = points;
        if (guest) spin = {id:eventId, group, points};
        cache(env).board=null;
      }
    } else if (guest && duplicate) {
      // A lost HTTP reply can be replayed, but the receipt's team is final.
      spin = db.prepare(`SELECT event_id AS id, group_id AS "group", points FROM sala_guest_awards
        WHERE member_hash=? AND event_id=? AND reward_key=?`).bind(member,eventId,key).first();
    }
    const personalPoints = guest ? active.guest_points + added : personalQuery(env,hash).first().points;
    return {added, personalPoints, ...(spin ? {spin} : {}), ...scoreboard(totalQuery(env).all().results)};
}

function response(request, data, status) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff' };
  const allowed = new URL(request.url).pathname === REPORT_PATH ? REPORT_ORIGIN : ORIGIN;
  if (request.headers.get('Origin') === allowed) {
    headers['Access-Control-Allow-Origin'] = allowed;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Max-Age'] = '600';
  }
  return new Response(data === null ? null : JSON.stringify(data), { status, headers });
}
export default {
  async fetch(request, env, ctx) {
    try {
      const origin = request.headers.get('Origin');
      const url = new URL(request.url), path = url.pathname;
      const report = path === REPORT_PATH;
      if (report ? origin !== REPORT_ORIGIN : origin && origin !== ORIGIN) fail('forbidden');
      if (report && (url.search || url.hash || request.headers.has('Upgrade'))) fail('invalid_request');
      if (!report && !['/', '/api/sala'].includes(path)) fail('not_found');
      if (request.method === 'OPTIONS') return response(request, null, 204);
      if (request.method === 'GET' && path === '/') return response(request, { ok: true, servicio: 'Sala Los Insurgentes', pinata:1, copa:1, cupFilm:1, schoolBoard:1, scoring:2, league:1, goldOutfit:1, goldRegistry:1, goldCloud:1, staffGold:1, recreo:1, cartasDiez:1, courtTree:1 }, 200);
      if (request.method !== 'POST') fail('invalid_request');
      if (Number(request.headers.get('Content-Length')) > 2048) fail('invalid_request');
      const text = await request.text();
      if (text.length > 2048) fail('invalid_request');
      let input;
      try { input = JSON.parse(text); } catch { fail('invalid_request'); }
      if (!input || typeof input !== 'object') fail('invalid_request');
      env = configured(env);
      if (report) return response(request, {ok:true, ...await goldReport(request, env, input)}, 200);
      if (input.holiday !== undefined && (path !== '/api/sala' || origin !== ORIGIN ||
          !['save','leave'].includes(input.action))) fail('forbidden');
      if (input.wantHoliday !== undefined && (path !== '/api/sala' || origin !== ORIGIN ||
          input.action !== 'sync' || input.wantHoliday !== 1)) fail('forbidden');
      let result;
      switch (input.action) {
        case 'pinata':
          if(path!=='/api/sala'||origin!==ORIGIN)fail('forbidden');
          result=await pinata(env,input);
          break;
        case 'copa':
          if(path!=='/api/sala'||origin!==ORIGIN)fail('forbidden');
          result=await copa(env,input);
          break;
        case 'cupFilm': {
          if(path!=='/api/sala'||origin!==ORIGIN)fail('forbidden');
          if(Object.keys(input).some(k=>k!=='action'&&k!=='token'))fail('invalid_request');
          const {active}=authenticated(env,await sessionHash(input.token),Date.now());
          if(!GROUPS.includes(active.group_id))fail('forbidden');
          env.DB.prepare('INSERT OR IGNORE INTO sala_copa_estreno_2026(member_hash) VALUES (?)')
            .bind(active.member_hash).run();
          result={cupFilmSeen:true};
          break;
        }
        case 'courtTree':
          if(path!=='/api/sala'||origin!==ORIGIN)fail('forbidden');
          result=await editCourtTree(env,input);
          break;
        case 'classBoard':
        case 'pine':
          if(path!=='/api/sala'||origin!==ORIGIN)fail('forbidden');
          result=input.action==='classBoard'?await classBoard(env,input):await pine(env,input);
          break;
        case 'goldClaim':
          if (path !== '/api/sala' || origin !== ORIGIN) fail('forbidden');
          result = await goldClaim(env, input);
          break;
        case 'join': result = await join(request, env, input); break;
        case 'resume': result = await resume(env, input.token); break;
        case 'sync': result = await sync(env, input, ctx); break;
        case 'honor': {
          const {active} = authenticated(env, await sessionHash(input.token), Date.now());
          if (!GROUPS.includes(active.group_id) && active.group_id!=='P') fail('forbidden');
          if (!/^[a-f0-9]{64}$/.test(env.HONOR_KEY || '')) fail('unavailable');
          result = {key:env.HONOR_KEY};
          break;
        }
        case 'editor': result = await editor(env, input.token); break;
        case 'score': result = await score(env, input); break;
        case 'save': {
          const hash = await sessionHash(input.token);
          const copy = input.save === undefined && input.holiday !== undefined ? undefined : input.save ?? null;
          const {saved, holiday} = authenticated(env, hash, Date.now(), copy, false, input.holiday);
          result = { saved, holiday };
          break;
        }
        case 'leave': result = await leave(env, input); break;
        case 'totals': result = scoreboard((await totalQuery(env).all()).results); break;
        default: fail('invalid_request');
      }
      return response(request, { ok: true, ...result }, 200);
    } catch (error) {
      const code = error instanceof RoomError && Object.hasOwn(errors, error.message) ? error.message : 'unavailable';
      const [status, message] = errors[code];
      return response(request, { ok: false, code, error: message, ...(error instanceof RoomError && error.reference ? {reference:error.reference} : {}) }, status);
    }
  }
};
