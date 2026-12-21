import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { db } from '../db';
import { SUPABASE_KEY, SUPABASE_URL, syncConfigured } from './config';
import { fetchPhoto, installSyncHooks, queueEverything, syncOnce, type Remote } from './engine';
import { supabaseRemote } from './remote';

export interface SyncState {
  configured: boolean;
  email?: string;
  status: 'signed-out' | 'idle' | 'syncing' | 'error';
  lastSynced?: string;
  error?: string;
  pending: number;
}

const INTERVAL_MS = 60_000;

/** Runs sync in the background while someone is signed in. One per app. */
class SyncManager {
  client: SupabaseClient | null = syncConfigured ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;
  private remote: Remote | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private debounce: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> | null = null;
  private listeners = new Set<(s: SyncState) => void>();
  state: SyncState = { configured: syncConfigured, status: 'signed-out', pending: 0 };

  start() {
    installSyncHooks(db, () => this.schedule());
    if (!this.client) return;
    this.client.auth.getSession().then(({ data }) => this.onSession(data.session));
    this.client.auth.onAuthStateChange((_event, session) => this.onSession(session));
    window.addEventListener('online', () => this.syncNow());
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && this.syncNow());
  }

  subscribe(fn: (s: SyncState) => void) {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  private set(patch: Partial<SyncState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn(this.state);
  }

  private async onSession(session: Session | null) {
    if (!session || !this.client) {
      this.remote = null;
      clearInterval(this.timer);
      this.set({ status: 'signed-out', email: undefined });
      return;
    }
    if (this.remote && this.state.email === session.user.email) return;
    try {
      const { data: householdId, error } = await this.client.rpc('ensure_household');
      if (error) throw new Error(error.message);
      // First link on this device: send up everything already here.
      const linked = (await db.settings.get('syncHousehold'))?.value;
      if (linked !== householdId) {
        await db.settings.put({ key: 'syncHousehold', value: householdId });
        await db.settings.delete('syncCursor');
        await queueEverything(db);
      }
      this.remote = supabaseRemote(this.client, householdId as string);
      this.set({ email: session.user.email, status: 'idle', error: undefined });
      clearInterval(this.timer);
      this.timer = setInterval(() => this.syncNow(), INTERVAL_MS);
      await this.syncNow();
    } catch (e) {
      this.set({ email: session.user.email, status: 'error', error: (e as Error).message });
    }
  }

  /** Syncs soon after a local change, batching quick edits together. */
  schedule() {
    db.outbox.count().then((pending) => this.set({ pending }));
    clearTimeout(this.debounce);
    this.debounce = setTimeout(() => this.syncNow(), 2000);
  }

  syncNow(): Promise<void> {
    if (!this.remote || !navigator.onLine) return Promise.resolve();
    if (this.running) return this.running;
    const remote = this.remote;
    this.set({ status: 'syncing' });
    this.running = syncOnce(db, remote)
      .then(async () => this.set({ status: 'idle', lastSynced: new Date().toISOString(), error: undefined, pending: await db.outbox.count() }))
      .catch((e: Error) => this.set({ status: 'error', error: e.message }))
      .finally(() => {
        this.running = null;
      });
    return this.running;
  }

  async fetchPhoto(id: string): Promise<boolean> {
    if (!this.remote) return false;
    return fetchPhoto(db, this.remote, id).catch(() => false);
  }

  async signIn(email: string, password: string) {
    if (!this.client) throw new Error('Sync is not set up yet.');
    const { error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  }

  /** Creates an account. Supabase emails a confirmation link before the first sign-in. */
  async signUp(email: string, password: string): Promise<'confirm-email' | 'signed-in'> {
    if (!this.client) throw new Error('Sync is not set up yet.');
    const { data, error } = await this.client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    });
    if (error) throw new Error(error.message);
    return data.session ? 'signed-in' : 'confirm-email';
  }

  async signOut() {
    await this.client?.auth.signOut();
  }
}

export const sync = new SyncManager();
