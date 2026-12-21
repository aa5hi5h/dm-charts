import { useEffect } from 'react';
import { create } from 'zustand';
import { BASE, fetchTickers, type Ticker } from './api';

// WebSocket fan-out from the proxy (Redis pub/sub behind it), with REST polling as the fallback.
type LiveState = { ticks: Record<string, Ticker>; online: boolean; merge: (rows: Ticker[]) => void };
export const useLive = create<LiveState>((set) => ({
  ticks: {}, online: false,
  merge: (rows) => set((s) => { const t = { ...s.ticks }; rows.forEach((r) => (t[r.s] = r)); return { ticks: t }; }),
}));

const refs = new Map<string, number>();
let ws: WebSocket | null = null;
let poll: ReturnType<typeof setInterval> | null = null;
let retry: ReturnType<typeof setTimeout> | null = null;

const scopes = () => [...refs.keys()];
const sendSub = () => { if (ws?.readyState === 1) ws.send(JSON.stringify({ type: 'subscribe', scopes: scopes() })); };

function startPoll() {
  if (poll) return;
  const tick = () => scopes().length && fetchTickers(scopes()).then(useLive.getState().merge).catch(() => {});
  tick();
  poll = setInterval(tick, 3000);
}
function stopPoll() { if (poll) clearInterval(poll); poll = null; }

function connect() {
  if (ws || !scopes().length) return;
  try {
    ws = new WebSocket(BASE.replace(/^http/, 'ws') + '/ws');
  } catch { startPoll(); return; }
  ws.onopen = () => { useLive.setState({ online: true }); stopPoll(); sendSub(); };
  ws.onmessage = (e) => {
    try { const m = JSON.parse(String(e.data)); if (m.type === 'tickers') useLive.getState().merge(m.rows); } catch {}
  };
  const lost = () => {
    ws = null; useLive.setState({ online: false });
    if (scopes().length) { startPoll(); retry = setTimeout(connect, 4000); }
  };
  ws.onclose = lost;
  ws.onerror = () => ws?.close();
}

export function useLiveScopes(list: string[]) {
  const key = list.join('|');
  useEffect(() => {
    list.forEach((s) => refs.set(s, (refs.get(s) ?? 0) + 1));
    connect(); sendSub();
    if (!ws || ws.readyState !== 1) startPoll();
    return () => {
      list.forEach((s) => { const n = (refs.get(s) ?? 1) - 1; n <= 0 ? refs.delete(s) : refs.set(s, n); });
      sendSub();
      if (!refs.size) { stopPoll(); if (retry) clearTimeout(retry); ws?.close(); ws = null; }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
