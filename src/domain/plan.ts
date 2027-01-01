import { addDays, daysBetween, parseISODate } from './dates';
import { getPlant } from './plants';
import { ROTATION_YEARS } from './rotation';
import { bedFreeOn, windowRange } from './season';
import type { Planting, PlantingMethod, PlantSpecies } from './types';

const YEAR_DAYS = 365;
/** Small edge for more kinds of crop when two plans fill the bed equally well. */
const VARIETY_BONUS = 5;

interface OpenWindow {
  plant: PlantSpecies;
  method: PlantingMethod;
  start: string;
  end: string;
}

function windowsAhead(plant: PlantSpecies, today: string): OpenWindow[] {
  const horizon = addDays(today, YEAR_DAYS);
  const year = parseISODate(today).getUTCFullYear();
  return plant.windows
    .flatMap((win) =>
      [year - 1, year, year + 1].map((y) => {
        const r = windowRange(win, y);
        // Transplants save bed time, so prefer them where the calendar allows both.
        const method = win.methods.includes('T') ? ('T' as const) : win.methods[0];
        return { plant, method, start: r.start < today ? today : r.start, end: r.end };
      }),
    )
    .filter((w) => w.end >= today && w.start <= horizon)
    .sort((a, b) => a.start.localeCompare(b.start));
}

export interface CropRound {
  method: PlantingMethod;
  plantFrom: string;
  plantTo: string;
  /** Day to start seeds indoors for the first transplants, when the crop needs it. */
  startSeeds?: string;
  harvestFrom: string;
  harvestTo: string;
  /** Repeat sowing dates inside the window, for a steady harvest. */
  repeats: string[];
}

/** A crop's planting rounds over the next 12 months. Back-to-back windows are joined. */
export function cropRounds(plant: PlantSpecies, today: string): CropRound[] {
  if (!plant.daysToMaturity) return [];
  const joined: OpenWindow[] = [];
  for (const w of windowsAhead(plant, today)) {
    const prev = joined.at(-1);
    if (prev && w.start <= addDays(prev.end, 1)) {
      if (w.end > prev.end) prev.end = w.end;
      if (w.method === 'T') prev.method = 'T';
    } else joined.push({ ...w });
  }
  return joined.map((w) => {
    const repeats: string[] = [];
    if (plant.repeatWeeks) {
      for (let d = addDays(w.start, plant.repeatWeeks * 7); d <= w.end; d = addDays(d, plant.repeatWeeks * 7)) repeats.push(d);
    }
    return {
      method: w.method,
      plantFrom: w.start,
      plantTo: w.end,
      startSeeds: w.method === 'T' && plant.startIndoorsWeeks ? addDays(w.start, -7 * plant.startIndoorsWeeks) : undefined,
      harvestFrom: addDays(w.start, plant.daysToMaturity![0]),
      harvestTo: bedFreeOn(plant, w.end) ?? addDays(w.end, plant.daysToMaturity![1]),
      repeats,
    };
  });
}

export interface PlanStep {
  plantId: string;
  method: PlantingMethod;
  plantOn: string;
  startSeeds?: string;
  harvestFrom: string;
  freeOn: string;
}

export interface BedPlan {
  /** First day the bed is open. Later gaps before crops already planned are used too. */
  openFrom: string;
  steps: PlanStep[];
  /** Share of the 12 months from today that the bed is in use, 0 to 1. */
  inUse: number;
  /** Favorites left out because their family grew here within the rotation gap. */
  restingIds: string[];
}

/**
 * The run of crops that keeps a bed in use for most of the next 12 months,
 * using each plant family once and skipping families still in rotation here.
 */
export function bedPlan(favoriteIds: string[], bedPlantings: Planting[], today: string): BedPlan {
  const horizon = addDays(today, YEAR_DAYS);
  const taken: { from: string; to: string }[] = [];
  const usedFamilies = new Set<string>();
  for (const p of bedPlantings) {
    const plant = getPlant(p.plantId);
    if (!plant?.annual) continue;
    if (daysBetween(p.plantedOn, today) < ROTATION_YEARS * YEAR_DAYS && plant.family !== 'Other') usedFamilies.add(plant.family);
    const free = p.status === 'active' ? bedFreeOn(plant, p.plantedOn) : null;
    if (free && free >= today) taken.push({ from: p.plantedOn < today ? today : p.plantedOn, to: free });
  }
  taken.sort((a, b) => a.from.localeCompare(b.from));
  const openFrom = taken.reduce((open, t) => (t.from <= open && t.to >= open ? addDays(t.to, 1) : open), today);

  /** Earliest start on or after `from` that is clear of everything already in or planned for the bed. */
  function earliestStart(plant: PlantSpecies, from: string): string {
    return taken.reduce((start, t) => (start <= t.to && bedFreeOn(plant, start)! >= t.from ? addDays(t.to, 1) : start), from);
  }

  const crops = favoriteIds.map(getPlant).filter((p): p is PlantSpecies => !!p?.annual && !!p.daysToMaturity);
  const resting = crops.filter((p) => usedFamilies.has(p.family));
  const windows = crops.filter((p) => !usedFamilies.has(p.family)).flatMap((p) => windowsAhead(p, today));

  const memo = new Map<string, { score: number; steps: PlanStep[] }>();
  // Starting a crop as soon as its window and the bed are both open is never
  // worse than waiting, so each window gives one choice at each point.
  function best(from: string, families: string[]): { score: number; steps: PlanStep[] } {
    const key = `${from}|${families.join()}`;
    const known = memo.get(key);
    if (known) return known;
    let top: { score: number; steps: PlanStep[] } = { score: 0, steps: [] };
    for (const w of windows) {
      if (families.includes(w.plant.family)) continue;
      const plantOn = earliestStart(w.plant, w.start > from ? w.start : from);
      if (plantOn > w.end || plantOn > horizon) continue;
      const freeOn = bedFreeOn(w.plant, plantOn)!;
      const days = daysBetween(plantOn, freeOn < horizon ? freeOn : horizon);
      const rest = best(addDays(freeOn, 1), [...families, w.plant.family].sort());
      const score = days + VARIETY_BONUS + rest.score;
      if (score > top.score) {
        const step: PlanStep = {
          plantId: w.plant.id,
          method: w.method,
          plantOn,
          startSeeds: w.method === 'T' && w.plant.startIndoorsWeeks ? addDays(plantOn, -7 * w.plant.startIndoorsWeeks) : undefined,
          harvestFrom: addDays(plantOn, w.plant.daysToMaturity![0]),
          freeOn,
        };
        top = { score, steps: [step, ...rest.steps] };
      }
    }
    memo.set(key, top);
    return top;
  }

  const { steps } = best(openFrom, []);
  const spans = [...taken, ...steps.map((s) => ({ from: s.plantOn, to: s.freeOn }))].sort((a, b) => a.from.localeCompare(b.from));
  let busy = 0;
  let counted = today;
  for (const s of spans) {
    const from = s.from > counted ? s.from : counted;
    const to = s.to < horizon ? s.to : horizon;
    if (to <= from) continue;
    busy += daysBetween(from, to);
    counted = to;
  }
  return { openFrom, steps, inUse: Math.min(1, busy / YEAR_DAYS), restingIds: resting.map((p) => p.id) };
}
