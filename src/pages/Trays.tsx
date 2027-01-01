import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PlanTabs } from '../components/PlanTabs';
import { PlantPicker } from '../components/PlantPicker';
import { db, newId, stamp } from '../db';
import { addDays, formatDate, parseISODate } from '../domain/dates';
import { getPlant } from '../domain/plants';
import { rotationWarnings } from '../domain/rotation';
import { seedlingDates, seedlingLabel } from '../domain/seedlings';
import { defaultBuffer, seedsToStart } from '../domain/seedMath';
import type { Seedling, Spot } from '../domain/types';
import { useToday } from '../hooks';

export function Trays() {
  const all = useLiveQuery(() => db.seedlings.toArray(), []) ?? [];
  const spots = (useLiveQuery(() => db.spots.filter((s) => !s.archived).toArray(), []) ?? []).sort((a, b) => a.name.localeCompare(b.name));
  const [adding, setAdding] = useState(false);
  const active = all.filter((s) => s.status === 'active').sort((a, b) => a.sownOn.localeCompare(b.sownOn));
  const done = all.filter((s) => s.status === 'done').sort((a, b) => (b.endedOn ?? '').localeCompare(a.endedOn ?? ''));
  const trays = [...new Set(active.map((s) => s.tray))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  return (
    <div className="page">
      <PlanTabs />
      <div className="section-head">
        <h1>Seedling trays</h1>
        <button className="primary" onClick={() => setAdding((a) => !a)}>
          {adding ? 'Cancel' : 'Start seeds'}
        </button>
      </div>
      {adding && <SowForm spots={spots} trays={trays} onDone={() => setAdding(false)} />}
      {active.length === 0 && !adding && <p className="muted">No seeds started. Add a batch to get its hardening off and transplant dates.</p>}
      {trays.map((tray) => (
        <section key={tray}>
          <h2>{tray}</h2>
          {active
            .filter((s) => s.tray === tray)
            .map((s) => (
              <Batch key={s.id} s={s} spots={spots} />
            ))}
        </section>
      ))}
      {done.length > 0 && (
        <section>
          <h2>Finished</h2>
          <ul className="list">
            {done.map((s) => (
              <li key={s.id}>
                <div>
                  <strong>{seedlingLabel(s)}</strong>
                  <div className="muted">
                    Sown {formatDate(s.sownOn)} {parseISODate(s.sownOn).getUTCFullYear()} · {s.transplanted} plants from {s.seeds} seeds (
                    {Math.round((s.transplanted / s.seeds) * 100)}%)
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SowForm({ spots, trays, onDone }: { spots: Spot[]; trays: string[]; onDone: () => void }) {
  const today = useToday();
  const [plantId, setPlantId] = useState('');
  const [variety, setVariety] = useState('');
  const [tray, setTray] = useState(trays[0] ?? 'Tray 1');
  const [sownOn, setSownOn] = useState(today);
  const [wanted, setWanted] = useState('6');
  const [seeds, setSeeds] = useState('');
  const [spotId, setSpotId] = useState('');
  const plant = getPlant(plantId);
  const suggested = seedsToStart({
    transplantsNeeded: Number(wanted) || 0,
    germinationRate: plant?.germinationRate ?? 0.75,
    seedlingLoss: 0.1,
    buffer: defaultBuffer(parseISODate(sownOn || today).getUTCMonth() + 1),
  });
  const dates = plant && sownOn ? seedlingDates({ plantId, sownOn }) : null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!plant) return;
    await db.seedlings.add({
      id: newId(),
      tray: tray.trim() || 'Tray 1',
      plantId,
      variety: variety.trim() || undefined,
      sownOn,
      seeds: Math.max(1, Math.round(Number(seeds)) || suggested),
      transplanted: 0,
      spotId: spotId || undefined,
      status: 'active',
      ...stamp(),
    });
    onDone();
  }

  return (
    <form className="card form" onSubmit={save}>
      <PlantPicker value={plantId} onChange={setPlantId} />
      <div className="row">
        <label>
          Variety
          <input value={variety} placeholder="Optional" onChange={(e) => setVariety(e.target.value)} />
        </label>
        <label>
          Tray
          <input value={tray} onChange={(e) => setTray(e.target.value)} required />
        </label>
      </div>
      <div className="row">
        <label>
          Sown
          <input type="date" value={sownOn} onChange={(e) => setSownOn(e.target.value)} required />
        </label>
        <label>
          For bed
          <select value={spotId} onChange={(e) => setSpotId(e.target.value)}>
            <option value="">Decide later</option>
            {spots.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="row">
        <label>
          Plants wanted
          <input type="number" inputMode="numeric" min="1" value={wanted} onChange={(e) => setWanted(e.target.value)} />
        </label>
        <label>
          Seeds to sow
          <input type="number" inputMode="numeric" min="1" placeholder={`${suggested} suggested`} value={seeds} onChange={(e) => setSeeds(e.target.value)} />
        </label>
      </div>
      {dates && (
        <p className={dates.waitDays > 21 ? 'warn' : 'muted'}>
          {dates.waitDays > 21
            ? `These would be ready ${formatDate(dates.readyOn)}, ${dates.waitDays} days before the next transplant window opens on ${formatDate(dates.transplantOn)}. Sowing around ${formatDate(addDays(sownOn, dates.waitDays))} fits better.`
            : `Transplant around ${formatDate(dates.transplantOn)}. Start hardening off ${formatDate(dates.hardenOff)}.`}
          {!dates.windowEnds && ' The local calendar has no transplant window for this crop; it is usually sown in place.'}
        </p>
      )}
      <button className="primary">Add to tray</button>
    </form>
  );
}

function Batch({ s, spots }: { s: Seedling; spots: Spot[] }) {
  const today = useToday();
  const d = seedlingDates(s);
  const [moving, setMoving] = useState(false);
  const left = s.alive ?? s.seeds;
  const stage =
    d.transplantOn <= today ? 'Ready to transplant' : d.hardenOff <= today ? 'Harden off now' : s.alive === undefined ? 'Waiting for sprouts' : 'Growing';

  const save = (patch: Partial<Seedling>) => db.seedlings.update(s.id, { ...patch, updatedAt: new Date().toISOString() });

  return (
    <div className="card form">
      <div className="section-head">
        <strong>{seedlingLabel(s)}</strong>
        <span className={d.hardenOff <= today ? 'warn-inline' : 'muted'}>{stage}</span>
      </div>
      <p className="muted">
        {s.seeds} seeds sown {formatDate(s.sownOn)}
        {s.spotId ? ` · for ${spots.find((x) => x.id === s.spotId)?.name ?? 'a removed spot'}` : ''}
        {s.transplanted ? ` · ${s.transplanted} already moved` : ''}
      </p>
      <ul className="plain">
        <li>Harden off from {formatDate(d.hardenOff)}</li>
        <li>
          Transplant {formatDate(d.transplantOn)}
          {d.windowEnds ? ` to ${formatDate(d.windowEnds)}` : ''}
          {d.waitDays > 0 ? ` (ready ${formatDate(d.readyOn)}, then hold for the window)` : ''}
        </li>
      </ul>
      <div className="row">
        <label>
          Alive now
          <input
            key={s.alive}
            type="number"
            inputMode="numeric"
            min="0"
            defaultValue={s.alive ?? ''}
            placeholder="Count sprouts"
            onBlur={(e) => e.target.value !== '' && Number(e.target.value) !== s.alive && save({ alive: Math.max(0, Math.round(Number(e.target.value))) })}
          />
        </label>
      </div>
      <div className="actions">
        <button className={d.transplantOn <= today ? 'primary' : ''} onClick={() => setMoving((m) => !m)}>
          {moving ? 'Cancel' : 'Transplant'}
        </button>
        <button onClick={() => save({ status: 'done', endedOn: today })}>Finish batch</button>
      </div>
      {moving && <TransplantForm s={s} spots={spots} left={left} onDone={() => setMoving(false)} />}
    </div>
  );
}

function TransplantForm({ s, spots, left, onDone }: { s: Seedling; spots: Spot[]; left: number; onDone: () => void }) {
  const today = useToday();
  const [spotId, setSpotId] = useState(s.spotId && spots.some((x) => x.id === s.spotId) ? s.spotId : '');
  const [count, setCount] = useState(String(left));
  const [date, setDate] = useState(today);
  const history = useLiveQuery(() => db.plantings.where('spotId').equals(spotId).toArray(), [spotId]) ?? [];
  const plant = getPlant(s.plantId);
  const d = seedlingDates(s);
  const rotation = plant && date ? rotationWarnings(plant, date, history) : [];

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const moved = Math.min(left, Math.max(1, Math.round(Number(count)) || 1));
    await db.transaction('rw', db.plantings, db.seedlings, async () => {
      await db.plantings.add({
        id: newId(),
        spotId,
        plantId: s.plantId,
        variety: s.variety,
        count: moved,
        plantedOn: date,
        method: 'T',
        status: 'active',
        ...stamp(),
      });
      const rest = left - moved;
      await db.seedlings.update(s.id, {
        alive: rest,
        transplanted: s.transplanted + moved,
        ...(rest === 0 ? { status: 'done' as const, endedOn: date } : {}),
        updatedAt: new Date().toISOString(),
      });
    });
    onDone();
  }

  if (spots.length === 0) {
    return (
      <p>
        Add a bed on the <Link to="/yard">Yard</Link> tab first.
      </p>
    );
  }
  if (left === 0) return <p>No seedlings left to move.</p>;
  return (
    <form onSubmit={save}>
      <div className="row">
        <label>
          Into
          <select value={spotId} onChange={(e) => setSpotId(e.target.value)} required>
            <option value="">Choose a bed…</option>
            {spots.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="row">
        <label>
          How many
          <input type="number" inputMode="numeric" min="1" max={left} value={count} onChange={(e) => setCount(e.target.value)} />
        </label>
        <label>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
      </div>
      {date < d.transplantOn && (
        <p className="warn">
          That is early: {d.readyOn > date ? `seedlings should be big enough ${formatDate(d.readyOn)}` : 'they are big enough'}, and the plan is to transplant{' '}
          {formatDate(d.transplantOn)}.
        </p>
      )}
      {rotation[0] && (
        <p className="warn">
          Rotation: {getPlant(rotation[0].previousPlantId)?.name} (same family) grew here in {rotation[0].previousYear}.
        </p>
      )}
      <button className="primary">Move to bed</button>
    </form>
  );
}
