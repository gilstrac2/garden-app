import type { Location } from './types';

export interface DailyForecast {
  date: string;
  minF: number;
  maxF: number;
  windMph: number;
  /** Reference evapotranspiration in inches; missing from forecasts saved by older versions. */
  et0In?: number;
}

export interface Forecast {
  fetchedAt: string;
  days: DailyForecast[];
}

/** Forecast from Open-Meteo (https://open-meteo.com), free for non-commercial use. */
export async function fetchForecast(loc: Location, fetchImpl: typeof fetch = fetch): Promise<Forecast> {
  const params = new URLSearchParams({
    latitude: String(loc.latitude),
    longitude: String(loc.longitude),
    daily: 'temperature_2m_max,temperature_2m_min,wind_speed_10m_max,et0_fao_evapotranspiration',
    temperature_unit: 'fahrenheit',
    wind_speed_unit: 'mph',
    precipitation_unit: 'inch',
    timezone: loc.timezone,
    forecast_days: '10',
  });
  const res = await fetchImpl(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!res.ok) throw new Error(`Forecast request failed (${res.status})`);
  const json = (await res.json()) as {
    daily: {
      time: string[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      wind_speed_10m_max: number[];
      et0_fao_evapotranspiration?: number[];
    };
    daily_units?: {
      et0_fao_evapotranspiration?: string;
    };
  };
  const d = json.daily;
  const toInches = json.daily_units?.et0_fao_evapotranspiration === 'inch' ? 1 : 1 / 25.4;
  return {
    fetchedAt: new Date().toISOString(),
    days: d.time.map((date, i) => ({
      date,
      maxF: d.temperature_2m_max[i],
      minF: d.temperature_2m_min[i],
      windMph: d.wind_speed_10m_max[i],
      et0In: d.et0_fao_evapotranspiration && d.et0_fao_evapotranspiration[i] * toInches,
    })),
  };
}
