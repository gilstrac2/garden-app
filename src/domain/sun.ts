import { addDays, daysBetween, isHotSeason, parseISODate } from './dates';
import { cellKey, parseCell, trellisHeights, type BedSize } from './layout';
import { getPlant } from './plants';
import { bedFreeOn } from './season';
import type { Location, Planting, PlantSpecies, Spot, SunWindow } from './types';

const RAD = Math.PI / 180;

export interface SunPosition {
  /** Degrees above the horizon. */
  elevation: number;
  /** Degrees clockwise from north. */
  azimuth: number;
}

/** Minutes the zone is ahead of UTC on a date, daylight saving included. */
function zoneOffsetMinutes(timezone: string, iso: string): number {
  const noon = new Date(parseISODate(iso).getTime() + 12 * 3_600_000);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(noon);
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return (Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute')) - noon.getTime()) / 60_000;
}

/** Sun position at a clock hour (14.5 = 2:30 pm). Good to about a degree, which is plenty for shade. */
export function sunPosition(loc: Pick<Location, 'latitude' | 'longitude' | 'timezone'>, iso: string, hour: number): SunPosition {
  const date = parseISODate(iso);
  const dayOfYear = daysBetween(`${date.getUTCFullYear()}-01-01`, iso) + 1;
  const b = (2 * Math.PI * (dayOfYear - 81)) / 364;
  const equationOfTime = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const solarHour = hour + (4 * loc.longitude - zoneOffsetMinutes(loc.timezone, iso) + equationOfTime) / 60;
  const decl = -23.44 * RAD * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365);
  const lat = loc.latitude * RAD;
  const h = (solarHour - 12) * 15 * RAD;
  const sinEl = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(h);
  const azFromSouth = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat));
  return { elevation: Math.asin(sinEl) / RAD, azimuth: (azFromSouth / RAD + 180 + 360) % 360 };
}

export function clockHours(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h + m / 60;
}

export function formatHour(hour: number): string {
  const total = Math.round(hour * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h % 24 < 12 ? 'am' : 'pm'}`;
}

/** Hours of direct sun, split at noon. */
export function windowHours(w: SunWindow): { total: number; morning: number; afternoon: number } {
  const from = clockHours(w.from);
  const to = Math.max(from, clockHours(w.to));
  const morning = Math.max(0, Math.min(to, 12) - from);
  const afternoon = Math.max(0, to - Math.max(from, 12));
  return { total: to - from, morning, afternoon };
}

export function sunWindowOn(spot: Pick<Spot, 'sunCool' | 'sunHot'>, iso: string): SunWindow | undefined {
  return isHotSeason(iso) ? spot.sunHot : spot.sunCool;
}

const hours = (n: number) => `${Math.round(n * 10) / 10} hour${n === 1 ? '' : 's'}`;

/** Compares a spot's recorded sun with what a plant needs over its time in the ground. */
export function sunNotes(plant: PlantSpecies, spot: Spot, plantedOn: string): string[] {
  if (!plant.sunHours || spot.type === 'indoor') return [];
  const end = bedFreeOn(plant, plantedOn) ?? addDays(plantedOn, 364);
  const notes: string[] = [];
  const seen = new Set<boolean>();
  for (let d = plantedOn; d <= end; d = addDays(d, 14)) {
    const hot = isHotSeason(d);
    if (seen.has(hot)) continue;
    seen.add(hot);
    const w = sunWindowOn(spot, d);
    if (!w) continue;
    const got = windowHours(w);
    const season = hot ? 'May to September' : 'October to April';
    if (got.total < plant.sunHours) {
      notes.push(`Sun: wants about ${hours(plant.sunHours)} a day, and this spot gets ${hours(got.total)} from ${season}.`);
    }
    if (hot && plant.heatSensitive && clockHours(w.to) > 14) {
      notes.push(`Heat: this spot has sun until ${formatHour(clockHours(w.to))} in summer. Plan on shade cloth or a taller plant to its west.`);
    }
  }
  return notes;
}

/** Height on a date: grows evenly to full size by first harvest. Perennials and existing plants count as grown. */
export function heightOn(planting: Planting, iso: string, trellisFt = 0): number {
  const plant = getPlant(planting.plantId);
  if (!plant || planting.plantedOn > iso) return 0;
  const grown = plant.climbs && trellisFt ? trellisFt : (plant.heightFt ?? 1);
  if (planting.method === 'existing' || !plant.annual || !plant.daysToMaturity) return grown;
  const freeOn = bedFreeOn(plant, planting.plantedOn);
  // Looking ahead, assume it comes out once its picking season ends.
  if (freeOn && iso > freeOn) return 0;
  return grown * Math.min(1, daysBetween(planting.plantedOn, iso) / plant.daysToMaturity[0]);
}

export interface ShadeInput {
  plantings: Planting[];
  spot: Spot;
  size: BedSize;
  loc: Location;
  date: string;
  hour: number;
}

interface CellPlant {
  id: string;
  height: number;
}

function cellPlants({ plantings, spot, size, date }: Omit<ShadeInput, 'hour' | 'loc'>): Map<string, CellPlant[]> {
  const trellis = trellisHeights(spot.trellises, size);
  const out = new Map<string, CellPlant[]>();
  for (const p of plantings) {
    if (p.status !== 'active') continue;
    for (const key of p.cells ?? []) {
      const [c, r] = parseCell(key);
      if (c >= size.cols || r >= size.rows) continue;
      const height = heightOn(p, date, trellis.get(key));
      if (height > 0) out.set(key, [...(out.get(key) ?? []), { id: p.id, height }]);
    }
  }
  return out;
}

/** Ids of plantings that stand between a square and the sun, at the height of `plantHeight`. */
function blockers(
  key: string,
  ownId: string | undefined,
  plantHeight: number,
  grid: Map<string, CellPlant[]>,
  sun: SunPosition,
  size: BedSize,
  topFacing: number,
): Set<string> {
  const found = new Set<string>();
  const slope = Math.tan(sun.elevation * RAD);
  const rel = (sun.azimuth - topFacing) * RAD;
  const dx = Math.sin(rel);
  const dy = -Math.cos(rel);
  const [c, r] = parseCell(key);
  for (let d = 0.5; ; d += 0.5) {
    const col = Math.floor(c + 0.5 + dx * d);
    const row = Math.floor(r + 0.5 + dy * d);
    if (col < 0 || row < 0 || col >= size.cols || row >= size.rows) return found;
    const at = cellKey(col, row);
    if (at === key) continue;
    for (const p of grid.get(at) ?? []) {
      if (p.id !== ownId && p.height > plantHeight + d * slope) found.add(p.id);
    }
  }
}

/** Squares in the shade of plants elsewhere in the bed at one moment. Null when the sun is down. */
export function shadedCells(input: ShadeInput): Set<string> | null {
  const sun = sunPosition(input.loc, input.date, input.hour);
  if (sun.elevation <= 0) return null;
  const grid = cellPlants(input);
  const out = new Set<string>();
  for (let c = 0; c < input.size.cols; c++) {
    for (let r = 0; r < input.size.rows; r++) {
      const key = cellKey(c, r);
      const own = Math.max(0, ...(grid.get(key) ?? []).map((p) => p.height));
      if (blockers(key, undefined, own, grid, sun, input.size, input.spot.topFacing ?? 0).size) out.add(key);
    }
  }
  return out;
}

export interface ShadeNote {
  plantingId: string;
  byId: string;
  /** Mid-month dates when it happens. */
  dates: string[];
  /** Average hours a day, at the worst month. */
  hours: number;
  when: 'morning' | 'afternoon' | 'all day';
  kind: 'good' | 'bad';
}

/**
 * Which plantings shade which over the next months, as they grow. Afternoon
 * shade from May to September counts as a help. Other shade is reported only
 * when it leaves the crop short of the sun it needs.
 */
export function shadeNotes(input: Omit<ShadeInput, 'date' | 'hour'> & { today: string; months?: number }): ShadeNote[] {
  const { plantings, spot, size, loc, today, months = 9 } = input;
  if (spot.topFacing === undefined) return [];
  const byPair = new Map<string, ShadeNote>();
  const first = parseISODate(today);
  for (let m = 0; m < months; m++) {
    const mid = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + m, 15)).toISOString().slice(0, 10);
    const date = mid < today ? today : mid;
    const grid = cellPlants({ plantings, spot, size, date });
    const window = sunWindowOn(spot, date);
    const open = window ? [clockHours(window.from), clockHours(window.to)] : [0, 24];
    const hoursOfDay = Array.from({ length: 24 }, (_, h) => h + 0.5)
      .filter((h) => h > open[0] && h < open[1])
      .map((h) => ({ h, sun: sunPosition(loc, date, h) }))
      .filter((x) => x.sun.elevation > 5);
    for (const p of plantings) {
      const cells = (p.cells ?? []).filter((k) => grid.get(k)?.some((x) => x.id === p.id));
      if (cells.length === 0) continue;
      const need = getPlant(p.plantId)?.sunHours ?? 6;
      let lost = 0;
      const byBlocker = new Map<string, { morning: number; afternoon: number }>();
      for (const { h, sun } of hoursOfDay) {
        for (const key of cells) {
          const own = grid.get(key)!.find((x) => x.id === p.id)!.height;
          const found = blockers(key, p.id, own, grid, sun, size, spot.topFacing);
          if (found.size) lost += 1 / cells.length;
          for (const id of found) {
            const entry = byBlocker.get(id) ?? { morning: 0, afternoon: 0 };
            entry[h < 12 ? 'morning' : 'afternoon'] += 1 / cells.length;
            byBlocker.set(id, entry);
          }
        }
      }
      const short = hoursOfDay.length - lost < need;
      for (const [byId, s] of byBlocker) {
        const total = s.morning + s.afternoon;
        if (total < 1) continue;
        const when = s.afternoon > 2 * s.morning ? 'afternoon' : s.morning > 2 * s.afternoon ? 'morning' : 'all day';
        const kind = short ? 'bad' : isHotSeason(date) && when === 'afternoon' ? 'good' : null;
        if (!kind) continue;
        const key = `${p.id}:${byId}:${kind}`;
        const prev = byPair.get(key);
        if (!prev) byPair.set(key, { plantingId: p.id, byId, dates: [date], hours: total, when, kind });
        else {
          prev.dates.push(date);
          if (total > prev.hours) Object.assign(prev, { hours: total, when });
        }
      }
    }
  }
  return [...byPair.values()].sort((a, b) => a.kind.localeCompare(b.kind) || b.hours - a.hours);
}
