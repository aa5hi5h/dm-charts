import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_WATCHLIST } from '@/lib/markets';

type Tool = 'cursor' | 'hline';
type State = {
  marketId: string;
  tf: number;
  watchlist: string[];
  recents: string[];
  showVolume: boolean;
  showDom: boolean;
  sma20: boolean;
  ema50: boolean;
  tool: Tool;
  hlines: Record<string, number[]>;
  focus: boolean;
  setMarket: (id: string) => void;
  setTf: (s: number) => void;
  toggleWatch: (id: string) => void;
  set: (p: Partial<State>) => void;
  addLine: (price: number) => void;
  undoLine: () => void;
  clearLines: () => void;
};

export const useApp = create<State>()(
  persist(
    (set, get) => ({
      marketId: 'btc:bybit', tf: 300, watchlist: DEFAULT_WATCHLIST, recents: [],
      showVolume: true, showDom: false, sma20: false, ema50: false, tool: 'cursor', hlines: {}, focus: false,
      setMarket: (id) => set((s) => ({ marketId: id, recents: [id, ...s.recents.filter((x) => x !== id)].slice(0, 5) })),
      setTf: (tf) => set({ tf }),
      toggleWatch: (id) => set((s) => ({ watchlist: s.watchlist.includes(id) ? s.watchlist.filter((x) => x !== id) : [...s.watchlist, id] })),
      set: (p) => set(p),
      addLine: (price) => { const { hlines, marketId } = get(); set({ hlines: { ...hlines, [marketId]: [...(hlines[marketId] ?? []), price] }, tool: 'cursor' }); },
      undoLine: () => { const { hlines, marketId } = get(); set({ hlines: { ...hlines, [marketId]: (hlines[marketId] ?? []).slice(0, -1) } }); },
      clearLines: () => { const { hlines, marketId } = get(); set({ hlines: { ...hlines, [marketId]: [] } }); },
    }),
    {
      name: 'dmcharts-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ marketId: s.marketId, tf: s.tf, watchlist: s.watchlist, recents: s.recents, showVolume: s.showVolume, showDom: s.showDom, sma20: s.sma20, ema50: s.ema50, hlines: s.hlines }),
    },
  ),
);
