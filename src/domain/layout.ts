import type { PlantSpecies, Spot, Trellis } from './types';

/** Largest area drawn as one-foot squares. */
export const MAX_COLS = 40;
export const MAX_ROWS = 60;

export interface BedSize {
  cols: number;
  rows: number;
}

/** One-foot squares on the bed map, or null when the spot has no size or is too big to draw. */
export function bedSize(spot: Pick<Spot, 'widthFt' | 'lengthFt'>): BedSize | null {
  if (!spot.widthFt || !spot.lengthFt) return null;
  const cols = Math.ceil(spot.widthFt);
  const rows = Math.ceil(spot.lengthFt);
  return cols <= MAX_COLS && rows <= MAX_ROWS ? { cols, rows } : null;
}

export const cellKey = (col: number, row: number) => `${col},${row}`;

export function parseCell(key: string): [number, number] {
  const [c, r] = key.split(',').map(Number);
  return [c, r];
}

/** How many plants fit in a number of one-foot squares at the plant's spacing. */
export function plantsInSquares(squares: number, spacingIn: number): number {
  return spacingIn > 0 ? Math.floor((squares * 144) / (spacingIn * spacingIn) + 1e-9) : 0;
}

/** Squares needed for `count` plants at the plant's spacing. */
export function squaresFor(count: number, spacingIn: number): number {
  return Math.max(1, Math.ceil((count * spacingIn * spacingIn) / 144 - 1e-9));
}

/** The squares next to a trellis, where climbers should go. */
export function trellisCells(t: Trellis, { cols, rows }: BedSize): string[] {
  const row = (r: number) => Array.from({ length: cols }, (_, c) => cellKey(c, r));
  const col = (c: number) => Array.from({ length: rows }, (_, r) => cellKey(c, r));
  const at = (t.at ?? 1) - 1;
  switch (t.line) {
    case 'top':
      return row(0);
    case 'bottom':
      return row(rows - 1);
    case 'left':
      return col(0);
    case 'right':
      return col(cols - 1);
    case 'across':
      return at >= 0 && at < rows ? row(at) : [];
    case 'down':
      return at >= 0 && at < cols ? col(at) : [];
  }
}

/** Tallest trellis reaching each square, in feet. */
export function trellisHeights(trellises: Trellis[] | undefined, size: BedSize): Map<string, number> {
  const out = new Map<string, number>();
  for (const t of trellises ?? []) {
    for (const key of trellisCells(t, size)) out.set(key, Math.max(out.get(key) ?? 0, t.heightFt));
  }
  return out;
}

const COMPASS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];

export function compassName(degrees: number): string {
  return COMPASS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8];
}

export type Side = 'top' | 'right' | 'bottom' | 'left';
const SIDES: Side[] = ['top', 'right', 'bottom', 'left'];

/** Map side closest to a compass bearing. A tie on a diagonal bed goes to the clockwise side. */
export function sideFacing(bearing: number, topFacing: number): Side {
  return SIDES[Math.round((((bearing - topFacing) % 360) + 360) % 360 / 90) % 4];
}

/** Where a tall or climbing plant should go so it doesn't shade the rest of the bed. */
export function placementAdvice(plant: PlantSpecies, spot: Spot): string | null {
  const tall = (plant.heightFt ?? 0) >= 4;
  if (!tall && !plant.climbs) return null;
  const parts: string[] = [];
  if (plant.climbs) {
    parts.push(
      spot.trellises?.length
        ? `Climbs: put it along a trellis (${spot.trellises.map((t) => trellisLabel(t, spot.topFacing)).join('; ')}).`
        : 'Climbs: give it a support, and mark it under Edit bed map.',
    );
  }
  const top = spot.topFacing;
  if (top === undefined) {
    parts.push('It will cast shade. The north side of a bed keeps shade off other crops in winter; the west side gives afternoon shade in summer.');
  } else {
    parts.push(
      `It will cast shade. The ${sideFacing(0, top)} (north) side of this bed keeps shade off other crops in winter; the ${sideFacing(270, top)} (west) side gives afternoon shade in summer.`,
    );
  }
  return parts.join(' ');
}

export function trellisLabel(t: Trellis, topFacing?: number): string {
  const ft = `${t.heightFt} ft tall`;
  if (t.line === 'across') return `across, row ${t.at ?? 1}, ${ft}`;
  if (t.line === 'down') return `lengthwise, column ${t.at ?? 1}, ${ft}`;
  const facing = topFacing === undefined ? '' : ` (${compassName(topFacing + SIDES.indexOf(t.line) * 90)})`;
  return `${t.line} side${facing}, ${ft}`;
}
