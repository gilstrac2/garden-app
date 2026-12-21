import type { Table, Transaction } from 'dexie';
import { SYNC_KINDS, SYNCED_SETTINGS, type GardenDB, type SyncKind } from '../db';

/** A record as stored on the server. */
export interface RemoteRow {
  kind: SyncKind;
  id: string;
  data: Record<string, unknown> | null;
  deleted: boolean;
  updated_at?: string;
}

/** What the sync engine needs from the server; the Supabase version lives in remote.ts. */
export interface Remote {
  push(rows: RemoteRow[]): Promise<void>;
  /** Rows changed after `since` (exclusive), oldest first, at most `limit`. */
  pull(since: string | null, limit: number): Promise<RemoteRow[]>;
  uploadPhoto(id: string, blob: Blob): Promise<void>;
  downloadPhoto(id: string): Promise<Blob | null>;
}

const REMOTE_FLAG = '__fromRemote';
const CURSOR_KEY = 'syncCursor';
const PAGE = 500;

function isRemote(trans: Transaction | undefined): boolean {
  return !!trans && (trans as unknown as Record<string, unknown>)[REMOTE_FLAG] === true;
}

function keyOf(kind: SyncKind, id: string) {
  return `${kind}:${id}`;
}

function tableFor(db: GardenDB, kind: SyncKind): Table<Record<string, unknown>, string> {
  return db.table(kind);
}

function shouldSync(kind: SyncKind, id: string): boolean {
  return kind !== 'settings' || SYNCED_SETTINGS.has(id);
}

/**
 * Queues every local create, update and delete in the outbox, except writes
 * made while applying server changes. `onChange` runs after the change commits.
 */
export function installSyncHooks(db: GardenDB, onChange: () => void = () => {}) {
  for (const kind of SYNC_KINDS) {
    const table = tableFor(db, kind);
    const queue = (id: unknown, trans: Transaction) => {
      if (isRemote(trans) || typeof id !== 'string' || !shouldSync(kind, id)) return;
      trans.on('complete', () => {
        db.outbox
          .put({ key: keyOf(kind, id), kind, id, queuedAt: Date.now() })
          .then(onChange)
          .catch((e) => console.error('Could not queue change for sync', e));
      });
    };
    table.hook('creating', function (primKey, obj, trans) {
      const id = (primKey ?? (obj as Record<string, unknown>).id ?? (obj as Record<string, unknown>).key) as string;
      queue(id, trans);
    });
    table.hook('updating', function (_mods, primKey, _obj, trans) {
      queue(primKey, trans);
    });
    table.hook('deleting', function (primKey, _obj, trans) {
      queue(primKey, trans);
    });
  }
}

/** Queues every synced local record, used the first time a device links to a household. */
export async function queueEverything(db: GardenDB) {
  const now = Date.now();
  for (const kind of SYNC_KINDS) {
    const keys = (await tableFor(db, kind).toCollection().primaryKeys()) as string[];
    await db.outbox.bulkPut(
      keys.filter((id) => shouldSync(kind, id)).map((id) => ({ key: keyOf(kind, id), kind, id, queuedAt: now })),
    );
  }
}

/** Sends queued local changes. Photos upload their image before their record. */
export async function push(db: GardenDB, remote: Remote): Promise<number> {
  const entries = await db.outbox.orderBy('queuedAt').toArray();
  if (entries.length === 0) return 0;
  const rows: RemoteRow[] = [];
  for (const e of entries) {
    const local = await tableFor(db, e.kind).get(e.id);
    if (!local) {
      rows.push({ kind: e.kind, id: e.id, data: null, deleted: true });
    } else if (e.kind === 'photos') {
      await remote.uploadPhoto(e.id, local.blob as Blob);
      rows.push({ kind: e.kind, id: e.id, data: { id: e.id, createdAt: local.createdAt }, deleted: false });
    } else {
      rows.push({ kind: e.kind, id: e.id, data: local, deleted: false });
    }
  }
  for (let i = 0; i < rows.length; i += PAGE) await remote.push(rows.slice(i, i + PAGE));
  // Clear only entries that were not queued again while pushing.
  await db.transaction('rw', db.outbox, async () => {
    for (const e of entries) {
      const current = await db.outbox.get(e.key);
      if (current && current.queuedAt === e.queuedAt) await db.outbox.delete(e.key);
    }
  });
  return rows.length;
}

/**
 * Applies server changes since the last pull. A record with a local change
 * still waiting in the outbox is skipped: the local version goes up next.
 * Photo records are skipped too; images download when first shown.
 */
export async function pull(db: GardenDB, remote: Remote): Promise<number> {
  let cursor = ((await db.settings.get(CURSOR_KEY))?.value as string | undefined) ?? null;
  let applied = 0;
  for (;;) {
    const rows = await remote.pull(cursor, PAGE);
    if (rows.length === 0) break;
    const tables = SYNC_KINDS.map((k) => tableFor(db, k));
    await db.transaction('rw', [...tables, db.outbox, db.settings], async (tx) => {
      (tx as unknown as Record<string, unknown>)[REMOTE_FLAG] = true;
      for (const row of rows) {
        if (row.kind === 'photos' || !SYNC_KINDS.includes(row.kind) || !shouldSync(row.kind, row.id)) continue;
        if (await db.outbox.get(keyOf(row.kind, row.id))) continue;
        const table = tableFor(db, row.kind);
        if (row.deleted || !row.data) await table.delete(row.id);
        else await table.put(row.data);
        applied++;
      }
      cursor = rows[rows.length - 1].updated_at ?? cursor;
      await db.settings.put({ key: CURSOR_KEY, value: cursor });
    });
    if (rows.length < PAGE) break;
  }
  return applied;
}

/** Fetches a photo from the server into the local database, if it exists there. */
export async function fetchPhoto(db: GardenDB, remote: Remote, id: string): Promise<boolean> {
  const blob = await remote.downloadPhoto(id);
  if (!blob) return false;
  await db.transaction('rw', db.photos, async (tx) => {
    (tx as unknown as Record<string, unknown>)[REMOTE_FLAG] = true;
    await db.photos.put({ id, blob, createdAt: new Date().toISOString() });
  });
  return true;
}

export async function syncOnce(db: GardenDB, remote: Remote): Promise<{ pushed: number; pulled: number }> {
  const pushed = await push(db, remote);
  const pulled = await pull(db, remote);
  return { pushed, pulled };
}
