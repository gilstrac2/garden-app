import Dexie, { type EntityTable } from 'dexie';
import type { GardenEvent, Location, Photo, Planting, PrepCheck, Seedling, Spot } from './domain/types';
import type { Forecast } from './domain/weather';

export interface Setting {
  key: string;
  value: unknown;
}

/** A local change waiting to be sent to the server. Keyed `${kind}:${id}`. */
export interface OutboxEntry {
  key: string;
  kind: SyncKind;
  id: string;
  queuedAt: number;
}

/** Tables that sync. Settings sync only the keys in SYNCED_SETTINGS. */
export const SYNC_KINDS = ['spots', 'plantings', 'events', 'photos', 'prepChecks', 'settings', 'seedlings'] as const;
export type SyncKind = (typeof SYNC_KINDS)[number];
export const SYNCED_SETTINGS = new Set(['location', 'favorites']);

/**
 * Local database in the browser (IndexedDB). Every record carries a household
 * and author so cloud sync and family sharing can be added without migrating.
 */
export class GardenDB extends Dexie {
  spots!: EntityTable<Spot, 'id'>;
  plantings!: EntityTable<Planting, 'id'>;
  events!: EntityTable<GardenEvent, 'id'>;
  photos!: EntityTable<Photo, 'id'>;
  prepChecks!: EntityTable<PrepCheck, 'id'>;
  seedlings!: EntityTable<Seedling, 'id'>;
  settings!: EntityTable<Setting, 'key'>;
  outbox!: EntityTable<OutboxEntry, 'key'>;

  constructor(name = 'garden') {
    super(name);
    this.version(1).stores({
      spots: 'id, type, archived',
      plantings: 'id, spotId, plantId, status, plantedOn',
      events: 'id, plantingId, spotId, type, date',
      photos: 'id',
      prepChecks: 'id',
      settings: 'key',
    });
    this.version(2).stores({
      outbox: 'key, queuedAt',
    });
    this.version(3).stores({
      seedlings: 'id, status, spotId',
    });
  }
}

export const db = new GardenDB();

/** Gilbert, AZ (ZIP 85234). Frost dates from the Tempe ASU station normals (1991 to 2020). */
export const DEFAULT_LOCATION: Location = {
  name: 'Gilbert, AZ 85234',
  latitude: 33.37,
  longitude: -111.74,
  timezone: 'America/Phoenix',
  lastFrost: '02-24',
  firstFrost: '11-29',
};

export const HOUSEHOLD_ID = 'home';
export const USER_ID = 'me';

export function newId(): string {
  return crypto.randomUUID();
}

export function stamp(): Pick<Spot, 'householdId' | 'createdBy' | 'createdAt' | 'updatedAt'> {
  const now = new Date().toISOString();
  return { householdId: HOUSEHOLD_ID, createdBy: USER_ID, createdAt: now, updatedAt: now };
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row ? (row.value as T) : fallback;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value });
}

/** Adds or removes a favorite plant. */
export async function toggleFavorite(plantId: string): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = await getSetting<string[]>('favorites', []);
    await setSetting('favorites', current.includes(plantId) ? current.filter((id) => id !== plantId) : [...current, plantId]);
  });
}

export async function getLocation(): Promise<Location> {
  return getSetting('location', DEFAULT_LOCATION);
}

export async function getCachedForecast(): Promise<Forecast | null> {
  return getSetting<Forecast | null>('forecast', null);
}

/** Shrinks a photo to at most 1600 px on its long side and stores it as JPEG. */
export async function savePhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode photo'))), 'image/jpeg', 0.82),
  );
  const id = newId();
  await db.photos.put({ id, blob, createdAt: new Date().toISOString() });
  return id;
}
