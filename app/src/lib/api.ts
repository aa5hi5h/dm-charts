import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type { Market } from './markets';
import type { ProfileResp, Walls } from './orderflow';

export type Bar = { ts: number; o: number; h: number; l: number; c: number; v: number; sell_v?: number };
export type Ticker = { s: string; c: number; t: number; v: number };

// The proxy (./server) sits in front of live.dmcharts.com + Coinbase because the upstream has CORS limits.
// On a device we derive the dev machine's LAN IP from Metro's hostUri, so there is nothing to configure.
function resolveBase(): string {
  const env = process.env.EXPO_PUBLIC_PROXY_URL;
  if (env) return env.replace(/\/$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `http://${window.location.hostname}:8787`;
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? (Platform.OS === 'android' ? '10.0.2.2' : 'localhost')}:8787`;
}
export const BASE = resolveBase();

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(BASE + path, { signal });
  if (!r.ok) throw new Error(`${r.status} ${path}`);
  return r.json() as Promise<T>;
}

type BarsResp = { rows: Record<string, { bars: Bar[] } | undefined> };

export async function fetchBars(m: Market, tf: number, limit: number, signal?: AbortSignal): Promise<Bar[]> {
  const j = await get<BarsResp>(`/api/orderflow/last-bars?tf=${tf}&limit=${limit}&rows=${encodeURIComponent(m.id)}`, signal);
  return j.rows?.[m.id]?.bars ?? [];
}

// One request for many markets; falls back to per-market requests if the API doesn't accept a list.
export async function fetchBarsMulti(ms: Market[], tf: number, limit: number): Promise<Record<string, Bar[]>> {
  const out: Record<string, Bar[]> = {};
  if (!ms.length) return out;
  try {
    const rows = encodeURIComponent(ms.map((m) => m.id).join(','));
    const j = await get<BarsResp>(`/api/orderflow/last-bars?tf=${tf}&limit=${limit}&rows=${rows}`);
    for (const m of ms) if (j.rows?.[m.id]?.bars) out[m.id] = j.rows[m.id]!.bars;
  } catch {}
  await Promise.all(
    ms.filter((m) => !out[m.id]).map((m) => fetchBars(m, tf, limit).then((b) => { if (b.length) out[m.id] = b; }).catch(() => {})),
  );
  return out;
}

export const fetchTickers = (scopes: string[]) =>
  get<{ rows: Ticker[] }>(`/live/tickers?scopes=${encodeURIComponent(scopes.join(','))}`).then((j) => j.rows ?? []);

export async function fetchForexSymbols(): Promise<string[]> {
  const j: any = await get('/forex/symbols');
  const arr: any[] = Array.isArray(j) ? j : j?.symbols ?? j?.rows ?? [];
  return arr.map((x) => (typeof x === 'string' ? x : x?.symbol ?? x?.s ?? x?.name)).filter(Boolean);
}

export type BookLevel = { price: number; size: number };
export async function fetchBook(product: string): Promise<{ bids: BookLevel[]; asks: BookLevel[] }> {
  const j = await get<{ bids: string[][]; asks: string[][] }>(`/coinbase/products/${product}/book?level=2`);
  const f = (a: string[][]) => a.map(([p, s]) => ({ price: +p, size: +s }));
  return { bids: f(j.bids), asks: f(j.asks) };
}

/* ---------- order flow ---------- */
export const fetchVolumeProfile = (asset: string, row: number, signal?: AbortSignal) =>
  get<ProfileResp>(`/api/orderflow/volume-profile?asset=${asset}&days=1&source=bybit&row=${row}`, signal);

// Liquidity walls aggregated across venues: 30-minute columns, 1440 of them (30 days).
const WALL_PARAMS = 'tf=1800&limit=1440&source=agg&venues=binance%2Cbybit%2Cokx&fmt=walls&strength=0.97&contrast=2.5&life_ms=7200000&gap_ms=3600000';
export const fetchWalls = (asset: string, signal?: AbortSignal) =>
  get<{ walls?: Walls }>(`/api/orderflow/hm-bars?asset=${asset}&${WALL_PARAMS}`, signal)
    .then((j): Walls => j.walls ?? { t0: 0, colMs: 1800000, cols: 0, segs: [] });
