import { addDays, parseISODate } from './dates';
import { getPlant } from './plants';
import { windowRange } from './season';
import type { Seedling } from './types';

/** Weeks indoors when the library has no figure for the crop. */
const DEFAULT_WEEKS = 6;
const HARDEN_DAYS = 7;

export interface SeedlingDates {
  /** Seedlings are big enough to move. */
  readyOn: string;
  /** Start of a week of short, growing spells outside. */
  hardenOff: string;
  /** Ready and inside a planting window. */
  transplantOn: string;
  /** Last day of that window; missing when the crop has no transplant window. */
  windowEnds?: string;
  /** Extra days to hold seedlings in pots while waiting for the window. */
  waitDays: number;
}

/** Key dates for a batch, from its sowing date and the low-desert transplant windows. */
export function seedlingDates(s: Pick<Seedling, 'plantId' | 'sownOn'>): SeedlingDates {
  const plant = getPlant(s.plantId);
  const readyOn = addDays(s.sownOn, 7 * (plant?.startIndoorsWeeks ?? DEFAULT_WEEKS));
  const year = parseISODate(readyOn).getUTCFullYear();
  const next = (plant?.windows ?? [])
    .filter((w) => w.methods.includes('T'))
    .flatMap((w) => [year - 1, year, year + 1].map((y) => windowRange(w, y)))
    .filter((r) => r.end >= readyOn)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  const transplantOn = next && next.start > readyOn ? next.start : readyOn;
  return {
    readyOn,
    hardenOff: addDays(transplantOn, -HARDEN_DAYS),
    transplantOn,
    windowEnds: next?.end,
    waitDays: Math.round((parseISODate(transplantOn).getTime() - parseISODate(readyOn).getTime()) / 86_400_000),
  };
}

export function seedlingLabel(s: Pick<Seedling, 'plantId' | 'variety'>): string {
  return `${getPlant(s.plantId)?.name ?? s.plantId}${s.variety ? ` (${s.variety})` : ''}`;
}
