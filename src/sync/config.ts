/**
 * Supabase project for sync. The publishable (anon) key is meant to ship in
 * the app: row level security in supabase/schema.sql keeps each household's
 * data private. Build-time env vars override these.
 */
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? '';

export const syncConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);
