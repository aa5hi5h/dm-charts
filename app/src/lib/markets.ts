export type Market = {
  id: string; // "btc:bybit" — also the `rows` key used by last-bars
  asset: string;
  venue: string;
  name: string;
  quote: string;
  kind: 'perp' | 'spot';
  scope: string; // key used by /live/tickers ("btc", "hype@hyperliquid", ...)
  cb?: string; // Coinbase product id, used for the order book (DOM)
  verified: boolean; // true = seen in the DM Charts sample responses
};

const m = (
  asset: string, name: string, venue = 'bybit', verified = false,
  kind: Market['kind'] = venue.endsWith('_spot') ? 'spot' : 'perp', cb?: string,
): Market => ({
  id: `${asset}:${venue}`, asset, venue, name, quote: kind === 'spot' ? 'USD' : 'USDT', kind,
  scope: venue === 'bybit' ? asset : `${asset}@${venue}`, cb, verified,
});

export const MARKETS: Market[] = [
  m('btc', 'Bitcoin', 'bybit', true, 'perp', 'BTC-USD'),
  m('eth', 'Ethereum', 'bybit', true, 'perp', 'ETH-USD'),
  m('sol', 'Solana', 'bybit', true, 'perp', 'SOL-USD'),
  m('xrp', 'XRP', 'bybit', true, 'perp', 'XRP-USD'),
  m('hype', 'Hyperliquid', 'hyperliquid', true),
  m('btc', 'Bitcoin Spot', 'bybit_spot', true, 'spot', 'BTC-USD'),
  m('eth', 'Ethereum Spot', 'coinbase_spot', true, 'spot', 'ETH-USD'),
  // Seen in the sample screenshots, not yet confirmed against the live API:
  m('bnb', 'BNB'), m('doge', 'Dogecoin'), m('ada', 'Cardano'), m('link', 'Chainlink'),
  m('avax', 'Avalanche'), m('sui', 'Sui'), m('ltc', 'Litecoin'), m('trx', 'TRON'),
  m('aave', 'Aave'), m('ton', 'Toncoin'), m('zec', 'Zcash'),
];

export const DEFAULT_WATCHLIST = MARKETS.slice(0, 7).map((x) => x.id);
export const byId = (id: string) => MARKETS.find((x) => x.id === id) ?? MARKETS[0];
export const venueLabel = (v: string) =>
  ({ bybit: 'Bybit', bybit_spot: 'Bybit Spot', coinbase_spot: 'Coinbase', hyperliquid: 'Hyperliquid' } as Record<string, string>)[v] ?? v;

export const COIN_COLORS: Record<string, string> = {
  btc: '#F7931A', eth: '#627EEA', sol: '#14F195', xrp: '#23292F', hype: '#4DB8AA', bnb: '#F3BA2F',
  doge: '#C2A633', ada: '#0033AD', link: '#2A5ADA', avax: '#E84142', sui: '#4DA2FF', ltc: '#345D9D',
  trx: '#EF0027', aave: '#B6509E', ton: '#0098EA', zec: '#ECB244',
};

export type Tf = { label: string; sec: number };
const min = (n: number): Tf => ({ label: `${n}m`, sec: n * 60 });
const hr = (n: number): Tf => ({ label: `${n}h`, sec: n * 3600 });
const day = (n: number, label = `${n}D`): Tf => ({ label, sec: n * 86400 });
export const TIMEFRAMES: Tf[] = [
  ...[1, 2, 3, 5, 10, 15, 30].map(min), ...[1, 2, 4, 6, 8, 12].map(hr), day(1), day(3), day(7, '1W'),
];
export const DEFAULT_PINNED = [60, 300, 900, 1800, 3600, 14400, 86400];
