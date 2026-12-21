import type { Location } from './types';

export interface DailyForecast {
  date: string;
  minF: number;
  maxF: number;
  windMph: number;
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
    daily: 'temperature_2m_max,temperature_2m_min,wind_speed_10m_max',
    temperature_unit: 'fahrenheit',
    wind_speed_unit: 'mph',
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
    };
  };
  const d = json.daily;
  return {
    fetchedAt: new Date().toISOString(),
    days: d.time.map((date, i) => ({
      date,
      maxF: d.temperature_2m_max[i],
      minF: d.temperature_2m_min[i],
      windMph: d.wind_speed_10m_max[i],
    })),
  };
}
