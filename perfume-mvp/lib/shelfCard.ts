/** Layout of the saveable shelf picture. It is always one phone screen (2:3), however many perfumes there are. */
export const CARD = { w: 1080, h: 1620, head: 150, foot: 110 } as const;
export const MAX_ON_CARD = 12;

// Columns chosen so no row is lopsided: 4 sits in 2x2, 5 and 6 in 3 columns, 9 in 3x3.
const COLS = [0, 1, 2, 3, 2, 3, 3, 4, 4, 3, 4, 4, 4];

// Inside a row, top to bottom: headroom, the bottle, the plank it stands on, then the name band.
export const ROW = { headroom: 30, plank: 18, label: 88, sidePad: 36 } as const;

export type Grid = { cols: number; rows: number; rowH: number; cellW: number; bottleW: number; bottleH: number; shown: number; more: number };

export function gridFor(total: number): Grid {
  const shown = Math.min(Math.max(total, 0), MAX_ON_CARD);
  const cols = COLS[shown] || 1;
  const rows = Math.max(1, Math.ceil(shown / cols));
  const body = CARD.h - CARD.head - CARD.foot;
  const rowH = Math.min(Math.floor(body / rows), rows <= 2 ? 560 : 470);
  const cellW = Math.floor(CARD.w / cols);
  return { cols, rows, rowH, cellW, bottleW: Math.min(cellW - ROW.sidePad * 2, 330), bottleH: rowH - ROW.headroom - ROW.plank - ROW.label, shown, more: Math.max(0, total - shown) };
}
