import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BedMap } from '../components/BedMap';
import { EventForm } from '../components/EventForm';
import { PlantPicker } from '../components/PlantPicker';
import { WaterCard } from '../components/WaterCard';
import { db, newId, stamp } from '../db';
import { companionCheck } from '../domain/companions';
import { formatDate, parseISODate } from '../domain/dates';
import { bedSize, placementAdvice } from '../domain/layout';
import { getPlant } from '../domain/plants';
import { usualMethod } from '../domain/season';
import { FAMILY_LABEL, rotationWarnings } from '../domain/rotation';
import { plantsThatFit } from '../domain/seedMath';
import { sunNotes, sunWindowOn, windowHours, clockHours, formatHour } from '../domain/sun';
import type { Planting, PlantingMethod, Spot } from '../domain/types';
import { useToday } from '../hooks';
import { METHOD_LABEL, SPOT_TYPE_LABEL, SUN_LABEL } from '../labels';
import { SpotForm } from './Yard';

export function SpotPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const spot = useLiveQuery(() => db.spots.get(id), [id]);
  const plantings = useLiveQuery(() => db.plantings.where('spotId').equals(id).toArray(), [id]) ?? [];
  const today = useToday();
  const [mode, setMode] = useState<'none' | 'edit' | 'plant' | 'log'>('none');

  if (!spot) return <div className="page muted">Loading…</div>;

  const sun = sunWindowOn(spot, today);
  const active = plantings.filter((p) => p.status === 'active');
  const history = plantings.filter((p) => p.status === 'done').sort((a, b) => b.plantedOn.localeCompare(a.plantedOn));

  async function archive() {
    if (!spot) return;
    await db.spots.update(spot.id, { archived: true, updatedAt: new Date().toISOString() });
    navigate('/yard');
  }

  return (
    <div className="page">
      <Link to="/yard" className="back">
        ← Yard
      </Link>
      <h1>{spot.name}</h1>
      <p className="muted">
        {SPOT_TYPE_LABEL[spot.type]} · {SUN_LABEL[spot.sun]} · {spot.irrigation === 'drip' ? 'Drip' : 'Hand watered'}
        {spot.widthFt && spot.lengthFt ? ` · ${spot.widthFt} × ${spot.lengthFt} ft` : ''}
      </p>
      {sun && (
        <p>
          Direct sun now: {formatHour(clockHours(sun.from))} to {formatHour(clockHours(sun.to))} ({Math.round(windowHours(sun).total * 10) / 10} hours,{' '}
          {Math.round(windowHours(sun).afternoon * 10) / 10} of them after noon)
        </p>
      )}
      {spot.notes && <p>{spot.notes}</p>}

      <div className="actions">
        <button className="primary" onClick={() => setMode(mode === 'plant' ? 'none' : 'plant')}>
          Add a plant
        </button>
        <button onClick={() => setMode(mode === 'log' ? 'none' : 'log')}>Log for whole spot</button>
        <button onClick={() => setMode(mode === 'edit' ? 'none' : 'edit')}>Edit</button>
      </div>

      {mode === 'edit' && <SpotForm spotId={spot.id} onDone={() => setMode('none')} />}
      {mode === 'log' && <EventForm spotId={spot.id} onDone={() => setMode('none')} />}
      {mode === 'plant' && (
        <PlantingForm spot={spot} spotPlantings={plantings} onDone={() => setMode('none')} />
      )}

      {bedSize(spot) && spot.type !== 'indoor' && <BedMap spot={spot} plantings={active} />}
      {!bedSize(spot) && spot.type !== 'indoor' && (
        <p className="muted">Press Edit and add a width (up to 40 ft) and length (up to 60 ft) to get a map of this spot and place plants from a photo.</p>
      )}
      <WaterCard spot={spot} plantings={active} />

      <section>
        <h2>Growing now</h2>
        {active.length === 0 && <p className="muted">Nothing yet.</p>}
        <ul className="list">
          {active.map((p) => (
            <PlantingRow key={p.id} p={p} planned={p.plantedOn > today} />
          ))}
        </ul>
      </section>

      {history.length > 0 && (
        <section>
          <h2>Rotation history</h2>
          <ul className="list">
            {history.map((p) => (
              <PlantingRow key={p.id} p={p} showFamily />
            ))}
          </ul>
        </section>
      )}

      {mode === 'edit' && (
        <button className="danger" onClick={archive}>
          Remove this spot
        </button>
      )}
    </div>
  );
}

function PlantingRow({ p, showFamily, planned }: { p: Planting; showFamily?: boolean; planned?: boolean }) {
  const plant = getPlant(p.plantId);
  return (
    <li>
      <Link to={`/planting/${p.id}`}>
        <strong>
          {plant?.name ?? p.plantId}
          {p.variety ? ` (${p.variety})` : ''}
        </strong>
        {p.count > 1 ? ` × ${p.count}` : ''}
        <div className="muted">
          {METHOD_LABEL[p.method]} {formatDate(p.plantedOn)} {parseISODate(p.plantedOn).getUTCFullYear()}
          {planned ? ' · planned' : ''}
          {showFamily && plant ? ` · ${FAMILY_LABEL[plant.family]}` : ''}
        </div>
      </Link>
    </li>
  );
}

function PlantingForm({ spot, spotPlantings, onDone }: { spot: Spot; spotPlantings: Planting[]; onDone: () => void }) {
  const { widthFt, lengthFt } = spot;
  const today = useToday();
  const [plantId, setPlantId] = useState('');
  const [variety, setVariety] = useState('');
  const [count, setCount] = useState('1');
  const [plantedOn, setPlantedOn] = useState(today);
  const [method, setMethod] = useState<PlantingMethod | 'existing'>('S');
  const plant = plantId ? getPlant(plantId) : undefined;

  const rotation = plant ? rotationWarnings(plant, plantedOn, spotPlantings) : [];
  const neighbors = spotPlantings.filter((p) => p.status === 'active').map((p) => p.plantId);
  const companions = plant ? companionCheck(plant.id, neighbors) : [];
  const fit = plant?.spacingIn && widthFt && lengthFt ? plantsThatFit(widthFt, lengthFt, plant.spacingIn) : null;

  function choose(id: string) {
    setPlantId(id);
    const p = getPlant(id);
    if (!p) return;
    setMethod(usualMethod(p));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!plant) return;
    await db.plantings.add({
      id: newId(),
      spotId: spot.id,
      plantId: plant.id,
      variety: variety.trim() || undefined,
      count: Math.max(1, Number(count) || 1),
      plantedOn,
      method,
      status: 'active',
      ...stamp(),
    });
    onDone();
  }

  return (
    <form className="card form" onSubmit={save}>
      <PlantPicker value={plantId} onChange={choose} />
      {plant && (
        <>
          <div className="row">
            <label>
              Variety
              <input value={variety} placeholder="Optional" onChange={(e) => setVariety(e.target.value)} />
            </label>
            <label>
              How many
              <input type="number" inputMode="numeric" min="1" value={count} onChange={(e) => setCount(e.target.value)} />
            </label>
          </div>
          <div className="row">
            <label>
              Planted
              <input type="date" value={plantedOn} onChange={(e) => setPlantedOn(e.target.value)} />
            </label>
            <label>
              How
              <select value={method} onChange={(e) => setMethod(e.target.value as PlantingMethod | 'existing')}>
                {(['S', 'T', 'X', 'existing'] as const).map((m) => (
                  <option key={m} value={m}>
                    {METHOD_LABEL[m]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {fit !== null && (
            <p className="muted">
              At {plant.spacingIn} in spacing, about {fit} fit in this {widthFt} × {lengthFt} ft spot.
            </p>
          )}
          {spot.type !== 'indoor' && placementAdvice(plant, spot) && <p className="muted">{placementAdvice(plant, spot)}</p>}
          {sunNotes(plant, spot, plantedOn).map((n) => (
            <p key={n} className="warn">
              {n}
            </p>
          ))}
          {rotation.map((r) => (
            <p key={r.previousPlantId + r.previousYear} className="warn">
              Rotation: {getPlant(r.previousPlantId)?.name} (same family) grew here in {r.previousYear}. Wait 3 years between{' '}
              {FAMILY_LABEL[r.family].split(' (')[0].toLowerCase()} in the same spot if you can.
            </p>
          ))}
          {companions.map((c) => (
            <p key={c.otherPlantId} className={c.kind === 'good' ? 'good' : 'warn'}>
              {c.kind === 'good' ? 'Good neighbor' : 'Poor neighbor'}: {getPlant(c.otherPlantId)?.name}. {c.reason}
            </p>
          ))}
          <button className="primary">Add to spot</button>
        </>
      )}
    </form>
  );
}
