import type { SupabaseClient } from '@supabase/supabase-js';
import type { Remote, RemoteRow } from './engine';

/** The sync engine's server, backed by the `records` table and `photos` bucket. */
export function supabaseRemote(client: SupabaseClient, householdId: string): Remote {
  const photoPath = (id: string) => `${householdId}/${id}.jpg`;
  return {
    async push(rows: RemoteRow[]) {
      const { error } = await client
        .from('records')
        .upsert(rows.map((r) => ({ household_id: householdId, kind: r.kind, id: r.id, data: r.data, deleted: r.deleted })));
      if (error) throw new Error(`Sync upload failed: ${error.message}`);
    },
    async pull(since, limit) {
      let q = client
        .from('records')
        .select('kind,id,data,deleted,updated_at')
        .eq('household_id', householdId)
        .order('updated_at', { ascending: true })
        .limit(limit);
      if (since) q = q.gt('updated_at', since);
      const { data, error } = await q;
      if (error) throw new Error(`Sync download failed: ${error.message}`);
      return (data ?? []) as RemoteRow[];
    },
    async uploadPhoto(id, blob) {
      const { error } = await client.storage.from('photos').upload(photoPath(id), blob, { contentType: 'image/jpeg', upsert: true });
      if (error) throw new Error(`Photo upload failed: ${error.message}`);
    },
    async downloadPhoto(id) {
      const { data, error } = await client.storage.from('photos').download(photoPath(id));
      if (error) return null;
      return data;
    },
  };
}
