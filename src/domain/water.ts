import { addDays, daysBetween, isHotSeason, parseISODate } from './dates';
import { getPlant } from './plants';
import type { Planting, Spot, WaterSystem } from './types';
import type { DailyForecast } from './weather';

/**
 * Average daily reference evapotranspiration in Phoenix, by month, in inches.
 * From the AZMET Phoenix Encanto monthly normals, 1988 to 2001:
 * https://cales.arizona.edu/AZMET/data/15mnor.pdf (monthly totals in mm).
 */
const ETO_MM = [61.8, 82.8, 135.4, 194.7, 234.4, 259.1, 241.1, 216.3, 181.4, 134.1, 79.0, 55.8];
const MONTH_DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const PHOENIX_ETO_IN = ETO_MM.map((mm, i) => mm / 25.4 / MONTH_DAYS[i]);

/**
 * Garden Grid output in gallons per minute by size, at "moderate" stream
 * strength: https://gardeninminutes.com/water-output-from-the-garden-grid
 */
const GARDEN_GRID_GPM: Record<string, [number, number]> = {
  '1x3': [0.2, 0.2], '1x4': [0.2, 0.3], '1x5': [0.3, 0.4], '1x6': [0.4, 0.5], '1x7': [0.4, 0.6], '1x8': [0.5, 0.6], '1x9': [0.6, 0.7], '1x10': [0.6, 0.8],
  '2x2': [0.2, 0.3], '2x3': [0.4, 0.5], '2x4': [0.5, 0.6], '2x5': [0.6, 0.8], '2x6': [0.8, 0.9], '2x7': [0.9, 1.0], '2x8': [1.0, 1.1], '2x9': [1.1, 1.3], '2x10': [1.2, 1.4],
  '3x3': [0.6, 0.7], '3x4': [0.8, 0.9], '3x5': [0.9, 1.1], '3x6': [1.1, 1.3], '3x7': [1.3, 1.5], '3x8': [1.5, 1.7],
  '4x4': [1.0, 1.1], '4x5': [1.2, 1.4], '4x6': [1.5, 1.7], '4x7': [1.8, 2.0], '4x8': [2.0, 2.25],
};
/** The table works out to about this much per square foot, used for sizes it does not list. */
const GARDEN_GRID_GPM_PER_SQFT = 0.066;

/** Drip Depot 5/8 in tape, 6 in spacing: 0.79 gallons per hour from each emitter. */
export const TAPE_DEFAULTS = { emitterIn: 6, emitterGph: 0.79, rollFt: 100 };

const GAL_PER_SQFT_INCH = 0.623;
/** Share of the water that reaches roots; the rest drains or evaporates. */
const EFFICIENCY = 0.75;
/** Inches a raised bed can dry out between waterings before vegetables feel it. */
const ALLOWED_DRYDOWN_IN = 0.5;

/** One tape line per foot of bed width. */
export function defaultTapeLines(widthFt: number): number {
  return Math.max(1, Math.round(widthFt));
}

/** Gallons per minute through the whole spot, or null when there isn't enough to go on. */
export function flowGpm(system: WaterSystem | undefined, widthFt?: number, lengthFt?: number): number | null {
  if (!system) return null;
  if (system.measuredGpm) return system.measuredGpm;
  if (system.kind === 'garden-grid') {
    if (!widthFt || !lengthFt) return null;
    const row = GARDEN_GRID_GPM[`${Math.min(widthFt, lengthFt)}x${Math.max(widthFt, lengthFt)}`];
    return row ? (row[0] + row[1]) / 2 : widthFt * lengthFt * GARDEN_GRID_GPM_PER_SQFT;
  }
  if (system.kind === 'drip-tape') {
    const { lines, lineFt, emitterIn, emitterGph } = system;
    if (!lines || !lineFt || !emitterIn || !emitterGph) return null;
    return (lines * lineFt * (12 / emitterIn) * emitterGph) / 60;
  }
  return null;
}

/** Water use against the reference crop, by age for annuals (general FAO-style stages). */
function cropFactor(p: Planting, today: string): number {
  const plant = getPlant(p.plantId);
  if (!plant) return 1;
  if (!plant.annual && plant.kind === 'landscape') return 0.4;
  if (!plant.annual && plant.kind !== 'vegetable') return 0.7;
  const age = p.method === 'existing' ? Infinity : daysBetween(p.plantedOn, today);
  return age < 21 ? 0.6 : age < 45 ? 0.85 : 1.05;
}

export interface WaterPlan {
  gpm: number | null;
  /** Run time each watering; null when the flow isn't known. */
  minutes: number | null;
  everyDays: number;
  gallons: number;
  /** Inches of water the spot uses each day. */
  inchesPerDay: number;
  source: 'forecast' | 'average';
  /** False when nothing is planted yet, so the figures are for a full-grown spot. */
  planted: boolean;
  /** True when seeds are sprouting and need the surface kept moist. */
  seedlings: boolean;
}

/** Run time and frequency for an outdoor spot with a known size. */
export function waterPlan(spot: Spot, plantings: Planting[], today: string, forecast?: DailyForecast[]): WaterPlan | null {
  if (spot.type === 'indoor' || !spot.widthFt || !spot.lengthFt) return null;
  const growing = plantings.filter((p) => p.spotId === spot.id && p.status === 'active' && p.plantedOn <= today);
  const coming = (forecast ?? [])
    .filter((d) => d.date >= today && d.date < addDays(today, 7) && d.et0In !== undefined)
    .map((d) => d.et0In!);
  const live = coming.length >= 3;
  const eto = live
    ? coming.reduce((a, b) => a + b, 0) / coming.length
    : PHOENIX_ETO_IN[parseISODate(today).getUTCMonth()];

  // One valve waters the whole spot, so size it for the thirstiest planting.
  const factor = growing.length ? Math.max(...growing.map((p) => cropFactor(p, today))) : spot.type === 'landscape' ? 0.4 : 1.05;
  const inchesPerDay = eto * factor;
  const seedlings = growing.some((p) => p.method === 'S' && daysBetween(p.plantedOn, today) < 14);

  const plants = growing.map((p) => getPlant(p.plantId)).filter((p) => p !== undefined);
  const deepRooted = plants.length ? plants.every((p) => !p.annual && p.kind !== 'vegetable') : spot.type === 'landscape';
  let everyDays: number;
  if (seedlings) everyDays = 1;
  else if (deepRooted) {
    const hot = isHotSeason(today);
    const intervals = plants
      .flatMap((p) => p.care ?? [])
      .filter((c) => c.task === 'water')
      .map((c) => (hot ? c.everyDaysHot : c.everyDaysCool) ?? 7);
    everyDays = intervals.length ? Math.min(...intervals) : hot ? 7 : 21;
  } else everyDays = Math.min(4, Math.max(1, Math.floor(ALLOWED_DRYDOWN_IN / inchesPerDay)));

  const gallons = (inchesPerDay * everyDays * spot.widthFt * spot.lengthFt * GAL_PER_SQFT_INCH) / EFFICIENCY;
  const gpm = spot.irrigation === 'drip' ? flowGpm(spot.water, spot.widthFt, spot.lengthFt) : null;
  return {
    gpm,
    minutes: gpm ? Math.max(1, Math.round(gallons / gpm)) : null,
    everyDays,
    gallons,
    inchesPerDay,
    source: live ? 'forecast' : 'average',
    planted: growing.length > 0,
    seedlings,
  };
}

/** What Garden In Minutes suggests for the time of year, shown beside the calculated time. */
export function gardenGridMakerAdvice(iso: string): string {
  const month = parseISODate(iso).getUTCMonth() + 1;
  if (month >= 6 && month <= 8) return '10 to 20 minutes, possibly daily';
  if (month >= 4 && month <= 9) return '10 to 15 minutes every 2 to 3 days';
  return '8 to 12 minutes every 3 to 4 days';
}

export function everyLabel(days: number): string {
  return days === 1 ? 'every day' : `every ${days} days`;
}
