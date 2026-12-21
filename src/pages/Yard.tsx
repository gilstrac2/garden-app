import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { db, newId, stamp } from '../db';
import type { SpotType, Sun } from '../domain/types';
import { SPOT_TYPE_LABEL, SUN_LABEL } from '../labels';

const TYPES: SpotType[] = ['bed', 'landscape', 'container', 'indoor'];

export function Yard() {
  const spots = useLiveQuery(() => db.spots.filter((s) => !s.archived).toArray(), []) ?? [];
  const plantings = useLiveQuery(() => db.plantings.where('status').equals('active').toArray(), []) ?? [];
  const [adding, setAdding] = useState(false);

  const counts = new Map<string, number>();
  for (const p of plantings) counts.set(p.spotId, (counts.get(p.spotId) ?? 0) + 1);

  return (
    <div className="page">
      <div className="section-head">
        <h1>Yard</h1>
        <button className="primary" onClick={() => setAdding((a) => !a)}>
          {adding ? 'Cancel' : 'Add a spot'}
        </button>
      </div>
      {adding && <SpotForm onDone={() => setAdding(false)} />}
      {TYPES.map((type) => {
        const group = spots.filter((s) => s.type === type).sort((a, b) => a.name.localeCompare(b.name));
        if (group.length === 0) return null;
        return (
          <section key={type}>
            <h2>{SPOT_TYPE_LABEL[type]}</h2>
            <ul className="list">
              {group.map((s) => (
                <li key={s.id}>
                  <Link to={`/spot/${s.id}`}>
                    <strong>{s.name}</strong>
                    <div className="muted">
                      {counts.get(s.id) ?? 0} plantings · {SUN_LABEL[s.sun]}
                      {s.widthFt && s.lengthFt ? ` · ${s.widthFt} × ${s.lengthFt} ft` : ''}
                      {s.irrigation === 'drip' ? ' · drip' : ''}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {spots.length === 0 && !adding && (
        <p className="muted">
          A spot is anywhere plants grow: a raised bed, a strip of landscape, a group of pots, or a room inside. Edibles can go in any of them.
        </p>
      )}
    </div>
  );
}

export function SpotForm({ spotId, onDone }: { spotId?: string; onDone: () => void }) {
  const existing = useLiveQuery(() => (spotId ? db.spots.get(spotId) : undefined), [spotId]);
  const [form, setForm] = useState<{
    name: string;
    type: SpotType;
    sun: Sun;
    irrigation: 'drip' | 'hand';
    widthFt: string;
    lengthFt: string;
    notes: string;
  } | null>(null);

  const value =
    form ??
    (existing
      ? {
          name: existing.name,
          type: existing.type,
          sun: existing.sun,
          irrigation: existing.irrigation,
          widthFt: existing.widthFt?.toString() ?? '',
          lengthFt: existing.lengthFt?.toString() ?? '',
          notes: existing.notes ?? '',
        }
      : { name: '', type: 'bed' as SpotType, sun: 'full' as Sun, irrigation: 'drip' as const, widthFt: '4', lengthFt: '8', notes: '' });

  const set = (patch: Partial<typeof value>) => setForm({ ...value, ...patch });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!value.name.trim()) return;
    const fields = {
      name: value.name.trim(),
      type: value.type,
      sun: value.sun,
      irrigation: value.irrigation,
      widthFt: value.widthFt ? Number(value.widthFt) : undefined,
      lengthFt: value.lengthFt ? Number(value.lengthFt) : undefined,
      notes: value.notes.trim() || undefined,
    };
    if (existing) {
      await db.spots.update(existing.id, { ...fields, updatedAt: new Date().toISOString() });
    } else {
      await db.spots.add({ id: newId(), ...fields, ...stamp() });
    }
    onDone();
  }

  return (
    <form className="card form" onSubmit={save}>
      <label>
        Name
        <input value={value.name} placeholder="Bed 1, Front yard, Kitchen window" onChange={(e) => set({ name: e.target.value })} required />
      </label>
      <div className="row">
        <label>
          Type
          <select
            value={value.type}
            onChange={(e) => {
              const type = e.target.value as SpotType;
              set({ type, irrigation: type === 'bed' ? 'drip' : 'hand' });
            }}
          >
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {SPOT_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Light
          <select value={value.sun} onChange={(e) => set({ sun: e.target.value as Sun })}>
            {(['full', 'part', 'shade'] as Sun[]).map((s) => (
              <option key={s} value={s}>
                {SUN_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="row">
        <label>
          Watering
          <select value={value.irrigation} onChange={(e) => set({ irrigation: e.target.value as 'drip' | 'hand' })}>
            <option value="drip">Drip on a timer (no reminders)</option>
            <option value="hand">By hand (remind me)</option>
          </select>
        </label>
      </div>
      {value.type !== 'indoor' && (
        <div className="row">
          <label>
            Width (ft)
            <input type="number" inputMode="decimal" min="0" step="any" value={value.widthFt} onChange={(e) => set({ widthFt: e.target.value })} />
          </label>
          <label>
            Length (ft)
            <input type="number" inputMode="decimal" min="0" step="any" value={value.lengthFt} onChange={(e) => set({ lengthFt: e.target.value })} />
          </label>
        </div>
      )}
      <label>
        Notes
        <textarea rows={2} value={value.notes} placeholder="Afternoon shade from the wall, reflected heat…" onChange={(e) => set({ notes: e.target.value })} />
      </label>
      <button className="primary">Save</button>
    </form>
  );
}
