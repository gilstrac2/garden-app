import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db, DEFAULT_LOCATION, setSetting } from './db';
import { todayIn } from './domain/dates';
import type { Location } from './domain/types';
import { fetchForecast, type Forecast } from './domain/weather';

export function useGardenLocation(): Location {
  const row = useLiveQuery(() => db.settings.get('location'), []);
  return (row?.value as Location | undefined) ?? DEFAULT_LOCATION;
}

const NONE: string[] = [];

export function useFavorites(): string[] {
  const row = useLiveQuery(() => db.settings.get('favorites'), []);
  return (row?.value as string[] | undefined) ?? NONE;
}

export function useToday(): string {
  const loc = useGardenLocation();
  return todayIn(loc.timezone);
}

const REFRESH_MS = 3 * 60 * 60 * 1000;

/** Cached forecast, refreshed when older than 3 hours and the device is online. */
export function useForecast(): { forecast: Forecast | null; error?: string; refresh: () => void } {
  const loc = useGardenLocation();
  const cached = useLiveQuery(
    async () => ((await db.settings.get('forecast'))?.value as Forecast | undefined) ?? null,
    [],
    'loading' as const,
  );
  const forecast = cached === 'loading' ? null : cached;
  const loading = cached === 'loading';
  const fetchedAt = forecast?.fetchedAt;
  const [error, setError] = useState<string>();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (loading) return;
    const stale = !fetchedAt || Date.now() - new Date(fetchedAt).getTime() > REFRESH_MS;
    if (!stale && tick === 0) return;
    if (!navigator.onLine) {
      setError('Offline: showing the last saved forecast.');
      return;
    }
    let cancelled = false;
    fetchForecast(loc)
      .then((f) => {
        if (cancelled) return;
        setError(undefined);
        return setSetting('forecast', f);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
    // fetchedAt is left out on purpose: a new forecast should not trigger another fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, loc.latitude, loc.longitude, loc.timezone, tick]);

  return { forecast, error, refresh: () => setTick((t) => t + 1) };
}
