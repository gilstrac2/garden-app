import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { db, newId, stamp } from '../db';
import { clockHours } from '../domain/sun';
import type { SpotType, Sun, SunWindow, WaterSystem } from '../domain/types';
import { defaultTapeLines, TAPE_DEFAULTS } from '../domain/water';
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

const NO_SUN: SunWindow = { from: '', to: '' };
const NEW_DETAILS = {
  sunCool: NO_SUN,
  sunHot: NO_SUN,
  system: '' as const,
  lines: '',
  lineFt: '',
  emitterIn: String(TAPE_DEFAULTS.emitterIn),
  emitterGph: String(TAPE_DEFAULTS.emitterGph),
  measuredGpm: '',
};

const positive = (s: string) => (Number(s) > 0 ? Number(s) : undefined);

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
    sunCool: SunWindow;
    sunHot: SunWindow;
    system: WaterSystem['kind'] | '';
    lines: string;
    lineFt: string;
    emitterIn: string;
    emitterGph: string;
    measuredGpm: string;
  } | null>(null);
  const [error, setError] = useState('');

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
          sunCool: existing.sunCool ?? NO_SUN,
          sunHot: existing.sunHot ?? NO_SUN,
          system: existing.water?.kind ?? ('' as const),
          lines: existing.water?.lines?.toString() ?? '',
          lineFt: existing.water?.lineFt?.toString() ?? '',
          emitterIn: (existing.water?.emitterIn ?? TAPE_DEFAULTS.emitterIn).toString(),
          emitterGph: (existing.water?.emitterGph ?? TAPE_DEFAULTS.emitterGph).toString(),
          measuredGpm: existing.water?.measuredGpm?.toString() ?? '',
        }
      : { name: '', type: 'bed' as SpotType, sun: 'full' as Sun, irrigation: 'drip' as const, widthFt: '4', lengthFt: '8', notes: '', ...NEW_DETAILS });

  const set = (patch: Partial<typeof value>) => setForm({ ...value, ...patch });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!value.name.trim()) return;
    const outdoor = value.type !== 'indoor';
    for (const w of [value.sunCool, value.sunHot]) {
      if (outdoor && (!w.from !== !w.to || (w.from && clockHours(w.to) <= clockHours(w.from)))) {
        setError('Direct sun needs a start time and a later end time. Clear both if you are not sure.');
        return;
      }
    }
    const width = positive(value.widthFt);
    const tape = value.system === 'drip-tape';
    const water: WaterSystem | undefined =
      outdoor && value.irrigation === 'drip' && value.system
        ? {
            kind: value.system,
            lines: tape ? (positive(value.lines) ?? (width && defaultTapeLines(width))) : undefined,
            lineFt: tape ? (positive(value.lineFt) ?? positive(value.lengthFt)) : undefined,
            emitterIn: tape ? positive(value.emitterIn) : undefined,
            emitterGph: tape ? positive(value.emitterGph) : undefined,
            measuredGpm: positive(value.measuredGpm),
          }
        : undefined;
    const fields = {
      name: value.name.trim(),
      type: value.type,
      sun: value.sun,
      irrigation: value.irrigation,
      widthFt: value.widthFt ? Number(value.widthFt) : undefined,
      lengthFt: value.lengthFt ? Number(value.lengthFt) : undefined,
      notes: value.notes.trim() || undefined,
      sunCool: outdoor && value.sunCool.from ? value.sunCool : undefined,
      sunHot: outdoor && value.sunHot.from ? value.sunHot : undefined,
      water,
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
      {value.type !== 'indoor' && value.irrigation === 'drip' && (
        <>
          <label>
            Watering system
            <select value={value.system} onChange={(e) => set({ system: e.target.value as WaterSystem['kind'] | '' })}>
              <option value="">Choose to get run times…</option>
              <option value="garden-grid">Garden Grid</option>
              <option value="drip-tape">Drip tape</option>
              <option value="other">Other drip</option>
            </select>
          </label>
          {value.system === 'drip-tape' && (
            <>
              <div className="row">
                <label>
                  Number of lines
                  <input type="number" inputMode="numeric" min="1" step="1" placeholder={value.widthFt ? String(defaultTapeLines(Number(value.widthFt))) : ''} value={value.lines} onChange={(e) => set({ lines: e.target.value })} />
                </label>
                <label>
                  Each line (ft)
                  <input type="number" inputMode="decimal" min="0" step="any" placeholder={value.lengthFt} value={value.lineFt} onChange={(e) => set({ lineFt: e.target.value })} />
                </label>
              </div>
              <div className="row">
                <label>
                  Emitter spacing (in)
                  <input type="number" inputMode="decimal" min="1" step="any" value={value.emitterIn} onChange={(e) => set({ emitterIn: e.target.value })} />
                </label>
                <label>
                  Flow per emitter (GPH)
                  <input type="number" inputMode="decimal" min="0" step="any" value={value.emitterGph} onChange={(e) => set({ emitterGph: e.target.value })} />
                </label>
              </div>
            </>
          )}
          {value.system && (
            <label>
              Measured flow (gallons per minute){value.system === 'other' ? '' : ', optional'}
              <input type="number" inputMode="decimal" min="0" step="any" value={value.measuredGpm} onChange={(e) => set({ measuredGpm: e.target.value })} />
            </label>
          )}
        </>
      )}
      {value.type !== 'indoor' &&
        (
          [
            ['sunCool', 'October to April'],
            ['sunHot', 'May to September'],
          ] as const
        ).map(([key, season]) => (
          <div className="row" key={key}>
            <label>
              Direct sun from, {season}
              <input type="time" value={value[key].from} onChange={(e) => set({ [key]: { ...value[key], from: e.target.value } })} />
            </label>
            <label>
              Until
              <input type="time" value={value[key].to} onChange={(e) => set({ [key]: { ...value[key], to: e.target.value } })} />
            </label>
          </div>
        ))}
      <label>
        Notes
        <textarea rows={2} value={value.notes} placeholder="Afternoon shade from the wall, reflected heat…" onChange={(e) => set({ notes: e.target.value })} />
      </label>
      {error && <p className="warn">{error}</p>}
      <button className="primary">Save</button>
    </form>
  );
}
