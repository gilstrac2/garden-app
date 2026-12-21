import { getPlant } from './plants';
import type { Planting, Spot } from './types';
import type { DailyForecast } from './weather';

export const THRESHOLDS = {
  hardFreezeF: 28,
  frostF: 32,
  frostPossibleF: 36,
  heatF: 100,
  extremeHeatF: 110,
  windMph: 30,
};

export type AlertKind = 'hard-freeze' | 'frost' | 'frost-possible' | 'extreme-heat' | 'heat' | 'wind';

export interface WeatherAlert {
  kind: AlertKind;
  severity: 'high' | 'medium' | 'low';
  title: string;
  advice: string;
  dates: string[];
  /** The extreme value across those dates (°F, or mph for wind). */
  peak: number;
  plantingIds: string[];
}

interface Rule {
  kind: AlertKind;
  severity: WeatherAlert['severity'];
  hits: (d: DailyForecast) => boolean;
  peak: (d: DailyForecast) => number;
  pickMax: boolean;
  affects: (p: Planting) => boolean;
  title: (peak: number) => string;
  advice: string;
}

function species(p: Planting) {
  return getPlant(p.plantId);
}

const RULES: Rule[] = [
  {
    kind: 'hard-freeze',
    severity: 'high',
    hits: (d) => d.minF <= THRESHOLDS.hardFreezeF,
    peak: (d) => d.minF,
    pickMax: false,
    affects: (p) => !!species(p)?.frostTender || species(p)?.id === 'citrus',
    title: (v) => `Hard freeze: low of ${Math.round(v)}°F`,
    advice: 'Cover frost-tender plants and citrus with frost cloth to the ground before sunset. Water the day before; moist soil holds heat. Bring potted plants inside.',
  },
  {
    kind: 'frost',
    severity: 'high',
    hits: (d) => d.minF <= THRESHOLDS.frostF && d.minF > THRESHOLDS.hardFreezeF,
    peak: (d) => d.minF,
    pickMax: false,
    affects: (p) => !!species(p)?.frostTender,
    title: (v) => `Frost: low of ${Math.round(v)}°F`,
    advice: 'Cover frost-tender plants with frost cloth before sunset and remove it in the morning. Move pots against the house.',
  },
  {
    kind: 'frost-possible',
    severity: 'low',
    hits: (d) => d.minF <= THRESHOLDS.frostPossibleF && d.minF > THRESHOLDS.frostF,
    peak: (d) => d.minF,
    pickMax: false,
    affects: (p) => !!species(p)?.frostTender,
    title: (v) => `Frost possible in low spots: low of ${Math.round(v)}°F`,
    advice: 'Clear, still nights can frost open ground even above 32°F. Keep frost cloth handy for tender seedlings.',
  },
  {
    kind: 'extreme-heat',
    severity: 'high',
    hits: (d) => d.maxF >= THRESHOLDS.extremeHeatF,
    peak: (d) => d.maxF,
    pickMax: true,
    affects: (p) => species(p)?.kind !== 'houseplant',
    title: (v) => `Extreme heat: high of ${Math.round(v)}°F`,
    advice: 'Water early in the morning, put up 30 to 50% shade cloth, and hold off on transplanting or pruning. Check drip lines for clogs.',
  },
  {
    kind: 'heat',
    severity: 'medium',
    hits: (d) => d.maxF >= THRESHOLDS.heatF && d.maxF < THRESHOLDS.extremeHeatF,
    peak: (d) => d.maxF,
    pickMax: true,
    affects: (p) => !!species(p)?.heatSensitive,
    title: (v) => `Heat: high of ${Math.round(v)}°F`,
    advice: 'Cool-season crops will bolt; harvest what is ready. Water deeply in the morning and shade seedlings.',
  },
  {
    kind: 'wind',
    severity: 'medium',
    hits: (d) => d.windMph >= THRESHOLDS.windMph,
    peak: (d) => d.windMph,
    pickMax: true,
    affects: (p) => species(p)?.kind !== 'houseplant',
    title: (v) => `Wind: gusts near ${Math.round(v)} mph`,
    advice: 'Stake tall plants, secure shade cloth and frost cloth, and move light pots to shelter.',
  },
];

/** Turns a forecast into alerts naming the outdoor plantings at risk. Indoor spots are skipped. */
export function weatherAlerts(
  forecast: DailyForecast[],
  plantings: Planting[],
  spots: Spot[],
): WeatherAlert[] {
  const indoor = new Set(spots.filter((s) => s.type === 'indoor').map((s) => s.id));
  // Plantings dated in the future are plans, not plants in the ground yet.
  const lastDay = forecast.at(-1)?.date;
  const outdoor = plantings.filter(
    (p) => p.status === 'active' && !indoor.has(p.spotId) && (!lastDay || p.plantedOn <= lastDay),
  );
  const alerts: WeatherAlert[] = [];
  for (const rule of RULES) {
    const days = forecast.filter(rule.hits);
    if (days.length === 0) continue;
    const values = days.map(rule.peak);
    const peak = rule.pickMax ? Math.max(...values) : Math.min(...values);
    alerts.push({
      kind: rule.kind,
      severity: rule.severity,
      title: rule.title(peak),
      advice: rule.advice,
      dates: days.map((d) => d.date),
      peak,
      plantingIds: outdoor.filter(rule.affects).map((p) => p.id),
    });
  }
  return alerts;
}
