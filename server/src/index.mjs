// DM Charts data proxy
//  - REST: forwards /api/*, /live/*, /forex/* to live.dmcharts.com and /coinbase/* to Coinbase Exchange,
//          adds CORS, and caches briefly (Redis if REDIS_URL is set, in-memory otherwise).
//  - WS:   /ws  — clients subscribe to ticker scopes; one poller per scope-union publishes to a Redis channel
//          and every instance fans it out to its sockets (in-process EventEmitter when Redis is absent).
import express from 'express';
import { createServer } from 'node:http';
import { EventEmitter } from 'node:events';
import Redis from 'ioredis';
import { WebSocketServer } from 'ws';

const PORT = +(process.env.PORT ?? 8787);
const UPSTREAM = process.env.DM_UPSTREAM ?? 'https://live.dmcharts.com';
const COINBASE = process.env.COINBASE_UPSTREAM ?? 'https://api.exchange.coinbase.com';
const POLL_MS = +(process.env.POLL_MS ?? 1000);
const UA = 'dm-charts-mobile-proxy/0.1';

/* ---------- cache + pub/sub (Redis, with in-memory fallback) ---------- */
let redis = null, sub = null;
const bus = new EventEmitter();
const mem = new Map();
if (process.env.REDIS_URL) {
  redis = new Redis(process.env.REDIS_URL, { lazyConnect: false, maxRetriesPerRequest: 2 });
  sub = redis.duplicate();
  redis.on('error', (e) => console.warn('[redis]', e.message));
  sub.on('error', () => {});
  sub.subscribe('ticks').catch(() => {});
  sub.on('message', (_c, msg) => bus.emit('ticks', msg));
  console.log('[proxy] redis cache + pub/sub:', process.env.REDIS_URL);
} else console.log('[proxy] REDIS_URL not set → in-memory cache + in-process pub/sub');

const cacheGet = async (k) => {
  if (redis) { try { return await redis.get(k); } catch { return null; } }
  const e = mem.get(k); return e && e.exp > Date.now() ? e.v : null;
};
const cacheSet = async (k, v, ttlMs) => {
  if (redis) { try { await redis.set(k, v, 'PX', ttlMs); } catch {} return; }
  mem.set(k, { v, exp: Date.now() + ttlMs });
  if (mem.size > 500) for (const [kk, e] of mem) if (e.exp < Date.now()) mem.delete(kk);
};
const publish = (msg) => (redis ? redis.publish('ticks', msg).catch(() => {}) : bus.emit('ticks', msg));

const ttlFor = (path) =>
  path.startsWith('/live/tickers') ? 800 :
  path.startsWith('/api/orderflow/last-bars') ? 2000 :
  path.startsWith('/forex/symbols') ? 300_000 :
  path.startsWith('/api/orderflow/hm-bars') ? 30_000 :   // large payload, 30-minute columns
  path.startsWith('/api/orderflow/volume-profile') ? 15_000 :
  path.startsWith('/coinbase/') ? 1000 : 5000;

async function upstreamFetch(url, timeoutMs = 10_000) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
  return { status: r.status, body: await r.text(), type: r.headers.get('content-type') ?? 'application/json' };
}

/* ---------- HTTP ---------- */
const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({ 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,OPTIONS' });
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.get('/health', (_req, res) => res.json({ ok: true, redis: !!redis, clients: wss.clients.size, scopes: scopeCounts.size }));

app.get(/^\/(api|live|forex|coinbase)(\/.*)?$/, async (req, res) => {
  const isCb = req.path.startsWith('/coinbase/');
  const target = (isCb ? COINBASE : UPSTREAM) + (isCb ? req.originalUrl.replace(/^\/coinbase/, '') : req.originalUrl);
  const key = 'p:' + req.originalUrl;
  try {
    const hit = await cacheGet(key);
    if (hit) return res.set({ 'content-type': 'application/json', 'x-cache': 'HIT' }).send(hit);
    const u = await upstreamFetch(target, req.path.startsWith('/api/orderflow/hm-bars') ? 25_000 : 10_000);
    if (u.status === 200) await cacheSet(key, u.body, ttlFor(req.path));
    res.status(u.status).set({ 'content-type': u.type, 'x-cache': 'MISS' }).send(u.body);
  } catch (e) {
    res.status(502).json({ error: 'upstream_unreachable', message: String(e?.message ?? e), target });
  }
});

/* ---------- WebSocket fan-out ---------- */
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const scopeCounts = new Map(); // scope -> subscribers on this instance
const subs = new Map(); // ws -> Set<scope>
let timer = null;

function recount() {
  scopeCounts.clear();
  for (const s of subs.values()) for (const sc of s) scopeCounts.set(sc, (scopeCounts.get(sc) ?? 0) + 1);
  if (scopeCounts.size && !timer) timer = setInterval(poll, POLL_MS);
  if (!scopeCounts.size && timer) { clearInterval(timer); timer = null; }
}
async function poll() {
  const scopes = [...scopeCounts.keys()];
  if (!scopes.length) return;
  try {
    const u = await upstreamFetch(`${UPSTREAM}/live/tickers?scopes=${encodeURIComponent(scopes.join(','))}`);
    if (u.status !== 200) return;
    const j = JSON.parse(u.body);
    publish(JSON.stringify({ type: 'tickers', ts: j.ts ?? Date.now(), rows: j.rows ?? [] }));
  } catch (e) { console.warn('[poll]', e.message); }
}
// Rows use the compact scope key `s` (e.g. "btc", "hype@hyperliquid"), which is exactly what clients subscribe with.
bus.on('ticks', (raw) => {
  let msg; try { msg = JSON.parse(raw); } catch { return; }
  for (const [ws, scopes] of subs) {
    if (ws.readyState !== 1) continue;
    const rows = msg.rows.filter((r) => scopes.has(r.s));
    if (rows.length) ws.send(JSON.stringify({ type: 'tickers', ts: msg.ts, rows }));
  }
});
wss.on('connection', (ws) => {
  subs.set(ws, new Set());
  ws.on('message', (d) => {
    try {
      const m = JSON.parse(String(d));
      if (m.type === 'subscribe' && Array.isArray(m.scopes)) { subs.set(ws, new Set(m.scopes.slice(0, 64).map(String))); recount(); poll(); }
    } catch {}
  });
  ws.on('close', () => { subs.delete(ws); recount(); });
});

server.listen(PORT, '0.0.0.0', () => console.log(`[proxy] listening on :${PORT}  upstream=${UPSTREAM}`));
