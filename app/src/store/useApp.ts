import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Drawing } from '@/lib/drawings';
import { DEFAULT_PINNED, DEFAULT_WATCHLIST } from '@/lib/markets';

type Tool = 'cursor' | 'hline' | 'trend' | 'rect' | 'ruler';
export type Alert = { id: string; marketId: string; price: number; above: boolean };
export type ChartType = 'candles' | 'heikin' | 'line' | 'area';
type State = {
  marketId: string;
  tf: number;
  watchlist: string[];
  recents: string[];
  showVolume: boolean;
  showDom: boolean;
  sma20: boolean;
  ema50: boolean;
  heatmap: boolean;
  vprofile: boolean;
  tool: Tool;
  hlines: Record<string, Drawing[]>;
  focus: boolean;
  magnet: boolean;
  pinnedTf: number[];
  toggleTf: (s: number) => void;
  toolPos: { x: number; y: number }; // draw rail: distance from the chart's left and bottom edges
  alerts: Alert[];
  addAlert: (a: Omit<Alert, 'id'>) => string;
  removeAlert: (id: string) => void;
  chartType: ChartType;
  redo: Record<string, Drawing[]>;
  setMarket: (id: string) => void;
  setTf: (s: number) => void;
  toggleWatch: (id: string) => void;
  set: (p: Partial<State>) => void;
  addLine: (d: Drawing) => void;
  undoLine: () => void;
  redoLine: () => void;
  clearLines: () => void;
};

export const useApp = create<State>()(
  persist(
    (set, get) => ({
      marketId: 'btc:bybit', tf: 300, watchlist: DEFAULT_WATCHLIST, recents: [],
      showVolume: true, showDom: false, sma20: false, ema50: false, heatmap: false, vprofile: false, tool: 'cursor', hlines: {}, focus: false, magnet: false, alerts: [],
      pinnedTf: DEFAULT_PINNED, toolPos: { x: 8, y: 110 },
      toggleTf: (sec) => set((s) => ({ pinnedTf: s.pinnedTf.includes(sec) ? s.pinnedTf.filter((x) => x !== sec) : [...s.pinnedTf, sec].sort((a, b) => a - b) })),
      addAlert: (a) => { const id = `${Date.now()}`; set({ alerts: [...get().alerts, { ...a, id }] }); return id; },
      removeAlert: (id) => set((s) => ({ alerts: s.alerts.filter((x) => x.id !== id) })), chartType: 'candles', redo: {},
      setMarket: (id) => set((s) => ({ marketId: id, recents: [id, ...s.recents.filter((x) => x !== id)].slice(0, 5) })),
      setTf: (tf) => set({ tf }),
      toggleWatch: (id) => set((s) => ({ watchlist: s.watchlist.includes(id) ? s.watchlist.filter((x) => x !== id) : [...s.watchlist, id] })),
      set: (p) => set(p),
      addLine: (d) => { const { hlines, redo, marketId: id } = get(); set({ hlines: { ...hlines, [id]: [...(hlines[id] ?? []), d] }, redo: { ...redo, [id]: [] }, tool: 'cursor' }); },
      undoLine: () => {
        const { hlines, redo, marketId: id } = get(); const lines = hlines[id] ?? [];
        if (lines.length) set({ hlines: { ...hlines, [id]: lines.slice(0, -1) }, redo: { ...redo, [id]: [...(redo[id] ?? []), lines[lines.length - 1]] } });
      },
      redoLine: () => {
        const { hlines, redo, marketId: id } = get(); const stack = redo[id] ?? [];
        if (stack.length) set({ hlines: { ...hlines, [id]: [...(hlines[id] ?? []), stack[stack.length - 1]] }, redo: { ...redo, [id]: stack.slice(0, -1) } });
      },
      clearLines: () => {
        const { hlines, redo, marketId: id } = get();
        set({ hlines: { ...hlines, [id]: [] }, redo: { ...redo, [id]: [...(redo[id] ?? []), ...[...(hlines[id] ?? [])].reverse()] } });
      },
    }),
    {
      name: 'dmcharts-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ marketId: s.marketId, tf: s.tf, watchlist: s.watchlist, recents: s.recents, showVolume: s.showVolume, showDom: s.showDom, sma20: s.sma20, ema50: s.ema50, heatmap: s.heatmap, vprofile: s.vprofile, chartType: s.chartType, magnet: s.magnet, alerts: s.alerts, pinnedTf: s.pinnedTf, toolPos: s.toolPos, hlines: s.hlines }),
    },
  ),
);
