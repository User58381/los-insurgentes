import api from './sala.mjs';
import { openDatabase } from './sqlite.mjs';

const origin = 'https://user58381.github.io';
const path = '/api/sala';
const maxBytes = 2048;
const isSocket = request => request.headers.get('Upgrade')?.toLowerCase() === 'websocket';

function failure(status, code) {
  const headers = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'};
  if (status !== 403) headers['Access-Control-Allow-Origin'] = origin;
  return Response.json({ok: false, code}, {status, headers});
}

async function boundedBody(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > maxBytes) return null;
  const reader = request.body.getReader();
  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  while (true) {
    const {done, value} = await reader.read();
    if (done) return bytes.subarray(0, size);
    if (size + value.length > maxBytes) {
      await reader.cancel();
      return null;
    }
    bytes.set(value, size);
    size += value.length;
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.search || url.hash) return failure(400, 'invalid_request');
    if (url.pathname === '/' && request.method === 'GET' && !isSocket(request)) {
      return api.fetch(request, env, ctx);
    }
    // An aggregate-only read signed by the private Site. Its browser origin
    // is allowed for this route only. Never forward a caller-selected action.
    if (url.pathname === '/api/participacion') {
      const panelOrigin='https://participacion-insurgentes-3a-6b.angel1232.chatgpt.site';
      const requestOrigin=request.headers.get('Origin');
      if (request.method !== 'POST' || (requestOrigin!==null && requestOrigin!==panelOrigin) ||
          isSocket(request)) return failure(403,'forbidden');
      const panelHeaders={'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store',
        'X-Content-Type-Options':'nosniff','Vary':'Origin'};
      if (requestOrigin===panelOrigin) panelHeaders['Access-Control-Allow-Origin']=panelOrigin;
      const rejectPanel=status=>Response.json({ok:false},{status,headers:panelHeaders});
      let fields;
      try {
        const buffer = await boundedBody(request);
        if (!buffer) return rejectPanel(403);
        fields = JSON.parse(new TextDecoder().decode(buffer));
      } catch { return rejectPanel(403); }
      const {at,signature} = fields || {};
      if (!Number.isSafeInteger(at) || Math.abs(Date.now()-at)>30000 ||
          typeof signature !== 'string' || !/^[a-f0-9]{128}$/.test(signature)) return rejectPanel(403);
      try {
        const school = env.SALA.get(env.SALA.idFromName('los-insurgentes'));
        const summary = await school.fetch(url.origin + path,{method:'POST',headers:{Origin:origin},
          body:JSON.stringify({action:'panelReport',at,signature})});
        return new Response(summary.body,{status:summary.status,headers:panelHeaders});
      } catch { return rejectPanel(503); }
    }
    if (url.pathname !== path) return failure(404, 'not_found');
    if (request.headers.get('Origin') !== origin) return failure(403, 'forbidden');
    if (request.method === 'OPTIONS') return api.fetch(request, env, ctx);
    const websocket = isSocket(request) && request.method === 'GET';
    if (!websocket && request.method !== 'POST') return failure(405, 'invalid_request');
    try {
      const body = websocket ? null : await boundedBody(request);
      if (!websocket && !body) return failure(400, 'invalid_request');
      const sala = env.SALA.get(env.SALA.idFromName('los-insurgentes'));
      if (websocket) return await sala.fetch(request);
      // Copy only the edge-provided IP, never a caller-supplied forwarding chain.
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      return await sala.fetch(url.href, {method: 'POST', body, headers: {Origin: origin, 'X-Sala-IP': ip}});
    } catch {
      return failure(503, 'unavailable');
    }
  }
};

function end(socket, code, reason = 1008) {
  try {
    socket.send(JSON.stringify({ok: false, code}));
    socket.close(reason);
  } catch { /* The tab already disconnected. */ }
}

async function fingerprint(token) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

export class SalaEscolar {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = {...env, DB: openDatabase(ctx.storage)};
    this.connections = new WeakMap();
  }

  fetch(request) {
    if (request.headers.get('Origin') !== origin) return failure(403, 'forbidden');
    if (!isSocket(request)) {
      const ip = request.headers.get('X-Sala-IP') || 'unknown';
      const input = new Request(request, {headers: {Origin: origin, 'CF-Connecting-IP': ip}});
      return api.fetch(input, this.env, this.ctx);
    }

    const sockets = this.ctx.getWebSockets();
    if (sockets.length >= 128) {
      const now = Date.now();
      let active = 0;
      for (const socket of sockets) {
        const data = socket.deserializeAttachment();
        if (!data || now - data.at > (data.digest ? 60000 : 10000)) socket.close(1008);
        else active++;
      }
      if (active >= 128) return failure(429, 'rate_limited');
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({at: Date.now()});
    return new Response(null, {status: 101, webSocket: client});
  }

  async webSocketMessage(socket, message) {
    // Opening a socket conveys no identity. Only a valid in-band sync may see the room.
    if (typeof message !== 'string' || message.length > maxBytes) return end(socket, 'invalid_request');
    let input;
    try { input = JSON.parse(message); } catch { return end(socket, 'invalid_request'); }
    if (input?.action !== 'sync') return end(socket, 'invalid_request');
    if (typeof input.token !== 'string' || !/^[0-9a-f]{64}$/.test(input.token)) return end(socket, 'expired');

    const now = Date.now();
    let state = this.connections.get(socket);
    if (!state) {
      state = {credits: 8, last: now, busy: false, attachment: socket.deserializeAttachment()};
      this.connections.set(socket, state);
    }
    state.credits = Math.min(8, state.credits + Math.max(0, now - state.last) * 0.006);
    state.last = now;
    if (state.busy || state.credits < 1) return end(socket, 'rate_limited');
    state.credits--;
    state.busy = true;
    try {
      // A hibernation attachment holds only a digest. Check the live session on every sync.
      if (!state.token) {
        const digest = await fingerprint(input.token);
        if (state.attachment?.digest && state.attachment.digest !== digest) return end(socket, 'expired');
        state.token = input.token;
        state.digest = digest;
      }
      if (state.token !== input.token) return end(socket, 'expired');
      const request = new Request(origin + path, {method: 'POST', headers: {Origin: origin}, body: message});
      const result = await api.fetch(request, this.env, this.ctx);
      if (result.ok && (!state.attachment?.digest || now - state.attachment.at >= 10000)) {
        state.attachment = {at: now, digest: state.digest};
        socket.serializeAttachment(state.attachment);
      }
      if (result.ok && input.compact===1) {
        const data = await result.json();
        // The reliable ordered socket only needs names when the roster changes.
        // Always send a full roster after hibernation or a reconnect.
        const roster = JSON.stringify(data.online);
        const index = new Map(data.online.map((p,i)=>[p.playerId,i]));
        data.moves = data.players.map(p=>[index.get(p.playerId),p.x,p.y,p.dir,p.avatar,p.greetedAt]);
        delete data.players;
        if (state.roster===roster) delete data.online;
        else state.roster=roster;
        socket.send(JSON.stringify(data));
      } else socket.send(await result.text());
      if (!result.ok) socket.close(result.status >= 500 ? 1011 : 1008);
    } catch {
      end(socket, 'unavailable', 1011);
    } finally {
      state.busy = false;
    }
  }

  webSocketClose(socket, code) {
    this.connections.delete(socket);
    if (socket.readyState < 3) socket.close(code === 1000 ? 1000 : 1001);
  }

  webSocketError(socket) {
    this.connections.delete(socket);
    if (socket.readyState < 2) socket.close(1011);
  }
}
