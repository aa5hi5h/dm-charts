// shadcn-style semantic tokens. Brand teal is sampled from the DM Charts logo (#4DB8AA).
export const brand = { teal: '#4DB8AA', tealDeep: '#2F9486' };

export const light = {
  background: '#FFFFFF',
  foreground: '#0F1B1E',
  card: '#FFFFFF',
  muted: '#F2F5F5',
  mutedForeground: '#6B7C80',
  border: '#E4EAEB',
  primary: '#0F1B1E', // ink pill, like the sample app's selected chips
  primaryForeground: '#FFFFFF',
  accent: brand.teal,
  accentSoft: '#E4F4F1',
  accentForeground: '#0B3B35',
  up: '#089981',
  down: '#F23645',
  grid: '#EEF2F2',
  overlay: 'rgba(15,27,30,0.35)',
  isDark: false,
};

export const dark: typeof light = {
  background: '#0B1114',
  foreground: '#EAF2F2',
  card: '#111A1E',
  muted: '#18242A',
  mutedForeground: '#8AA0A5',
  border: '#22323A',
  primary: '#EAF2F2',
  primaryForeground: '#0B1114',
  accent: brand.teal,
  accentSoft: '#123530',
  accentForeground: '#BFEDE6',
  up: '#26C6A6',
  down: '#FF5C6A',
  grid: '#16222A',
  overlay: 'rgba(0,0,0,0.55)',
  isDark: true,
};

export type Theme = typeof light;
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 999 };
