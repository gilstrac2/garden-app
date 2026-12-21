import { addDays, daysBetween, isHotSeason, onYear, parseISODate } from './dates';
import { getPlant } from './plants';
import type { CareRule, CareTask, GardenEvent, Planting, Spot } from './types';

export interface CareDue {
  plantingId: string;
  spotId: string;
  task: CareTask;
  dueOn: string;
  /** Negative when the task is still ahead. */
  overdueDays: number;
  note?: string;
}

/** Most recent event of a task type for a planting, counting spot-wide events too. */
function lastDone(task: CareTask, planting: Planting, events: GardenEvent[]): string | undefined {
  let latest: string | undefined;
  for (const e of events) {
    if (e.type !== task) continue;
    const applies = e.plantingId === planting.id || (!e.plantingId && e.spotId === planting.spotId);
    if (applies && (!latest || e.date > latest)) latest = e.date;
  }
  return latest;
}

function intervalDue(rule: CareRule, planting: Planting, today: string, last?: string): string | null {
  const hot = isHotSeason(today);
  const every =
    rule.task === 'water' && planting.waterEveryDays
      ? planting.waterEveryDays
      : hot
        ? rule.everyDaysHot
        : rule.everyDaysCool;
  if (!every) return null;
  if (last) return addDays(last, every);
  // Never logged: due one interval after planting, but no earlier than today.
  const first = addDays(planting.plantedOn, every);
  return first < today ? today : first;
}

/** The most recent fixed date on or before `today`, or the next one if none has passed this year. */
function datedDue(rule: CareRule, today: string, last?: string): string | null {
  if (!rule.onDates?.length) return null;
  const year = parseISODate(today).getUTCFullYear();
  const candidates = [year - 1, year, year + 1]
    .flatMap((y) => rule.onDates!.map((md) => onYear(md, y)))
    .sort();
  const passed = candidates.filter((d) => d <= today);
  const latestPassed = passed[passed.length - 1];
  // A passed date counts until it is done, but only for 30 days.
  if (latestPassed && (!last || last < latestPassed) && daysBetween(latestPassed, today) <= 30) {
    return latestPassed;
  }
  return candidates.find((d) => d > today) ?? null;
}

/**
 * Care tasks due within `lookaheadDays` (or overdue) for active plantings.
 * Watering is skipped in drip-irrigated spots.
 */
export function careDue(
  plantings: Planting[],
  spots: Spot[],
  events: GardenEvent[],
  today: string,
  lookaheadDays = 3,
): CareDue[] {
  const spotById = new Map(spots.map((s) => [s.id, s]));
  const horizon = addDays(today, lookaheadDays);
  const out: CareDue[] = [];
  for (const planting of plantings) {
    if (planting.status !== 'active' || planting.plantedOn > today) continue;
    const spot = spotById.get(planting.spotId);
    const plant = getPlant(planting.plantId);
    if (!spot || !plant?.care) continue;
    for (const rule of plant.care) {
      if (rule.task === 'water' && spot.irrigation === 'drip') continue;
      const last = lastDone(rule.task, planting, events);
      const due = rule.onDates ? datedDue(rule, today, last) : intervalDue(rule, planting, today, last);
      if (!due || due > horizon) continue;
      out.push({
        plantingId: planting.id,
        spotId: planting.spotId,
        task: rule.task,
        dueOn: due,
        overdueDays: daysBetween(due, today),
        note: rule.note,
      });
    }
  }
  return out.sort((a, b) => a.dueOn.localeCompare(b.dueOn));
}
