import { addDays, daysBetween, halfMonthEnd, onYear, parseISODate } from './dates';
import type { PlantingMethod, PlantingWindow, PlantSpecies } from './types';

export type SeasonAction = 'start-indoors' | 'sow' | 'transplant' | 'plant-sets';

export interface SeasonTask {
  plantId: string;
  plantName: string;
  action: SeasonAction;
  /** First and last day of the window, ISO. */
  start: string;
  end: string;
  /** `now`: open today. `soon`: opens within the lookahead. */
  status: 'now' | 'soon';
  /** Days left in an open window, or days until a coming one opens. */
  days: number;
}

export const ACTION_LABEL: Record<SeasonAction, string> = {
  'start-indoors': 'Start seeds indoors',
  sow: 'Direct sow',
  transplant: 'Transplant',
  'plant-sets': 'Plant sets or cloves',
};

/** The window's dates when it starts in `year`. Windows that cross New Year end the next year. */
export function windowRange(win: PlantingWindow, year: number): { start: string; end: string } {
  const start = onYear(win.from, year);
  const wraps = win.to < win.from;
  const end = halfMonthEnd(win.to, wraps ? year + 1 : year);
  return { start, end };
}

function actionsFor(win: PlantingWindow): SeasonAction[] {
  return win.methods.map((m) => (m === 'S' ? 'sow' : m === 'T' ? 'transplant' : 'plant-sets'));
}

/**
 * Planting tasks that are open on `today` or open within `lookaheadDays`.
 * Transplant windows also produce a "start seeds indoors" window, shifted
 * earlier by the crop's indoor growing time.
 */
export function seasonTasks(
  plants: PlantSpecies[],
  today: string,
  lookaheadDays = 21,
): SeasonTask[] {
  const year = parseISODate(today).getUTCFullYear();
  const horizon = addDays(today, lookaheadDays);
  const best = new Map<string, SeasonTask>();

  for (const plant of plants) {
    for (const win of plant.windows) {
      for (const y of [year - 1, year, year + 1]) {
        const range = windowRange(win, y);
        const candidates: { action: SeasonAction; start: string; end: string }[] = actionsFor(win).map(
          (action) => ({ action, ...range }),
        );
        if (win.methods.includes('T') && plant.startIndoorsWeeks) {
          const shift = -plant.startIndoorsWeeks * 7;
          candidates.push({
            action: 'start-indoors',
            start: addDays(range.start, shift),
            end: addDays(range.end, shift),
          });
        }
        for (const c of candidates) {
          let status: SeasonTask['status'] | null = null;
          let days = 0;
          if (c.start <= today && today <= c.end) {
            status = 'now';
            days = daysBetween(today, c.end);
          } else if (c.start > today && c.start <= horizon) {
            status = 'soon';
            days = daysBetween(today, c.start);
          }
          if (!status) continue;
          const key = `${plant.id}:${c.action}`;
          const task: SeasonTask = { plantId: plant.id, plantName: plant.name, action: c.action, start: c.start, end: c.end, status, days };
          const prev = best.get(key);
          // Prefer an open window; among coming ones, the soonest.
          if (!prev || (status === 'now' && prev.status === 'soon') || (status === prev.status && c.start < prev.start)) {
            best.set(key, task);
          }
        }
      }
    }
  }

  const order: Record<SeasonAction, number> = { 'start-indoors': 0, transplant: 1, sow: 2, 'plant-sets': 3 };
  return [...best.values()].sort(
    (a, b) =>
      (a.status === b.status ? 0 : a.status === 'now' ? -1 : 1) ||
      order[a.action] - order[b.action] ||
      a.plantName.localeCompare(b.plantName),
  );
}

/** Expected first-harvest range for a planting, from its date and the crop's days to maturity. */
export function expectedHarvest(
  plant: PlantSpecies,
  plantedOn: string,
): { from: string; to: string } | null {
  if (!plant.daysToMaturity || !plant.annual) return null;
  const [min, max] = plant.daysToMaturity;
  return { from: addDays(plantedOn, min), to: addDays(plantedOn, max) };
}

/** When the space frees up: the latest first harvest plus the picking season. Null for perennials. */
export function bedFreeOn(plant: PlantSpecies, plantedOn: string): string | null {
  const h = expectedHarvest(plant, plantedOn);
  return h && addDays(h.to, (plant.harvestWeeks ?? 1) * 7);
}

/** The usual way to plant a crop: seed when the calendar allows it. Perennials default to already growing. */
export function usualMethod(plant: PlantSpecies): PlantingMethod | 'existing' {
  if (!plant.annual) return 'existing';
  const methods = plant.windows.flatMap((w) => w.methods);
  if (methods.includes('S')) return 'S';
  return methods.includes('T') ? 'T' : methods.includes('X') ? 'X' : 'S';
}
