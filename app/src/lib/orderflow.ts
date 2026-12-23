// Order-flow data shapes and the maths that turns them into something drawable. No React in here.

/** One resting-liquidity "wall": a price row that held large size from column c0 to c1 (inclusive). */
export type WallSeg = { price: number; rowH: number; c0: number; c1: number; sizes: number[]; peak: number; thr: number };
export type Walls = { t0: number; colMs: number; cols: number; segs: WallSeg[] };

/** [hour timestamp, price row index, buy volume, sell volume]. The row starts at index * row. */
export type ProfileCell = [ts: number, idx: number, buy: number, sell: number];
export type ProfileResp = { asset: string; source: string; tf: number; row: number; cells: ProfileCell[] };

/** Price rows summed over the whole window, lowest price first. */
export type Profile = { row: number; rows: { price: number; buy: number; sell: number }[] };

export function buildProfile(r: ProfileResp): Profile {
  const by = new Map<number, { buy: number; sell: number }>();
  for (const [, idx, buy, sell] of r.cells) {
    const cur = by.get(idx);
    if (cur) { cur.buy += buy; cur.sell += sell; } else by.set(idx, { buy, sell });
  }
  const rows = [...by.entries()].sort((a, b) => a[0] - b[0]).map(([idx, v]) => ({ price: idx * r.row, ...v }));
  return { row: r.row, rows };
}

/** Point of control, plus the 70% value area grown outwards from it. Prices are row lower edges. */
export function profileLevels(p: Profile, share = 0.7) {
  const { rows } = p;
  if (!rows.length) return null;
  const vol = (i: number) => (rows[i] ? rows[i].buy + rows[i].sell : 0);
  let poc = 0, total = 0;
  rows.forEach((_, i) => { total += vol(i); if (vol(i) > vol(poc)) poc = i; });
  let lo = poc, hi = poc, acc = vol(poc);
  while (acc < total * share && (lo > 0 || hi < rows.length - 1)) {
    if (hi < rows.length - 1 && (lo === 0 || vol(hi + 1) >= vol(lo - 1))) acc += vol(++hi);
    else acc += vol(--lo);
  }
  return { poc: rows[poc].price, val: rows[lo].price, vah: rows[hi].price + p.row };
}

/** A readable price-row size for any asset (BTC ≈ 10, matching the DM Charts default). */
export function rowFor(price: number) {
  const raw = price * 0.0002;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return +((n >= 7 ? 10 : n >= 3.5 ? 5 : n >= 1.5 ? 2 : 1) * mag).toPrecision(1);
}
