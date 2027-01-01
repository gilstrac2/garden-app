import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { GardenDB } from '../db';
import type { Spot } from '../domain/types';
import { fetchPhoto, installSyncHooks, pull, push, queueEverything, syncOnce, type Remote, type RemoteRow } from './engine';

/** In-memory server with the same rules as supabase/schema.sql: it stamps updated_at on every write. */
class FakeServer {
  rows = new Map<string, RemoteRow>();
  photos = new Map<string, Blob>();
  private clock = 0;
  remote(): Remote {
    return {
      push: async (rows) => {
        for (const r of rows) {
          this.clock++;
          this.rows.set(`${r.kind}:${r.id}`, { ...structuredClone(r), updated_at: `t${String(this.clock).padStart(6, '0')}` });
        }
      },
      pull: async (since, limit) =>
        [...this.rows.values()]
          .filter((r) => !since || r.updated_at! > since)
          .sort((a, b) => a.updated_at!.localeCompare(b.updated_at!))
          .slice(0, limit)
          .map((r) => structuredClone(r)),
      uploadPhoto: async (id, blob) => void this.photos.set(id, blob),
      downloadPhoto: async (id) => this.photos.get(id) ?? null,
    };
  }
}

const owned = { householdId: 'h', createdBy: 'u', createdAt: '', updatedAt: '' };
const spot = (id: string, name: string): Spot => ({ id, name, type: 'bed', sun: 'full', irrigation: 'drip', ...owned });

let n = 0;
const dbs: GardenDB[] = [];
function device() {
  const db = new GardenDB(`test-${n++}`);
  installSyncHooks(db);
  dbs.push(db);
  return db;
}
/** Hooks queue after commit, asynchronously; give them a moment. */
const settle = () => new Promise((r) => setTimeout(r, 20));

afterEach(async () => {
  for (const db of dbs.splice(0)) await db.delete();
});

describe('sync engine', () => {
  it('copies a new spot from one device to another', async () => {
    const server = new FakeServer();
    const phone = device();
    const laptop = device();
    await phone.spots.add(spot('s1', 'Bed 1'));
    await settle();
    expect(await phone.outbox.count()).toBe(1);
    await syncOnce(phone, server.remote());
    expect(await phone.outbox.count()).toBe(0);
    await syncOnce(laptop, server.remote());
    expect((await laptop.spots.get('s1'))?.name).toBe('Bed 1');
    // Applying server changes must not queue them to go back up.
    await settle();
    expect(await laptop.outbox.count()).toBe(0);
  });

  it('carries edits and deletes across', async () => {
    const server = new FakeServer();
    const a = device();
    const b = device();
    await a.spots.add(spot('s1', 'Bed 1'));
    await a.spots.add(spot('s2', 'Bed 2'));
    await settle();
    await syncOnce(a, server.remote());
    await syncOnce(b, server.remote());
    await b.spots.update('s1', { name: 'North bed' });
    await b.spots.delete('s2');
    await settle();
    await syncOnce(b, server.remote());
    await syncOnce(a, server.remote());
    expect((await a.spots.get('s1'))?.name).toBe('North bed');
    expect(await a.spots.get('s2')).toBeUndefined();
  });

  it('keeps a local change that has not been pushed yet', async () => {
    const server = new FakeServer();
    const a = device();
    const b = device();
    await a.spots.add(spot('s1', 'Bed 1'));
    await settle();
    await syncOnce(a, server.remote());
    await syncOnce(b, server.remote());
    await a.spots.update('s1', { name: 'From A' });
    await settle();
    await push(a, server.remote());
    await b.spots.update('s1', { name: 'From B' });
    await settle();
    await pull(b, server.remote());
    expect((await b.spots.get('s1'))?.name).toBe('From B');
    await syncOnce(b, server.remote());
    await syncOnce(a, server.remote());
    expect((await a.spots.get('s1'))?.name).toBe('From B');
  });

  it('syncs the location setting but not the cached forecast', async () => {
    const server = new FakeServer();
    const a = device();
    await a.settings.put({ key: 'location', value: { name: 'Gilbert' } });
    await a.settings.put({ key: 'forecast', value: { days: [] } });
    await settle();
    await syncOnce(a, server.remote());
    expect([...server.rows.keys()]).toEqual(['settings:location']);
  });

  it('uploads photos and downloads them on demand', async () => {
    const server = new FakeServer();
    const a = device();
    const b = device();
    await a.photos.add({ id: 'p1', blob: new Blob(['jpeg']), createdAt: '2027-01-01' });
    await settle();
    await syncOnce(a, server.remote());
    expect(server.photos.has('p1')).toBe(true);
    await syncOnce(b, server.remote());
    expect(await b.photos.get('p1')).toBeUndefined();
    expect(await fetchPhoto(b, server.remote(), 'p1')).toBe(true);
    expect(await b.photos.get('p1')).toBeDefined();
    await settle();
    expect(await b.outbox.count()).toBe(0);
  });

  it('queues existing local data when a device first links', async () => {
    const server = new FakeServer();
    const db = new GardenDB(`test-${n++}`);
    dbs.push(db);
    await db.spots.add(spot('s1', 'Bed 1'));
    await db.settings.put({ key: 'syncCursor', value: 'x' });
    installSyncHooks(db);
    await queueEverything(db);
    expect((await db.outbox.toArray()).map((e) => e.key)).toEqual(['spots:s1']);
    await push(db, server.remote());
    expect(server.rows.has('spots:s1')).toBe(true);
  });

  it('syncs seedling trays and favorites', async () => {
    const server = new FakeServer();
    const phone = device();
    const laptop = device();
    await phone.seedlings.add({ id: 'x', tray: 'Tray 1', plantId: 'tomato', sownOn: '2027-01-01', seeds: 12, transplanted: 0, status: 'active', ...owned });
    await phone.settings.put({ key: 'favorites', value: ['tomato'] });
    await settle();
    await syncOnce(phone, server.remote());
    await syncOnce(laptop, server.remote());
    expect((await laptop.seedlings.get('x'))?.seeds).toBe(12);
    expect((await laptop.settings.get('favorites'))?.value).toEqual(['tomato']);
  });
});
