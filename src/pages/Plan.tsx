import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PlanTabs } from '../components/PlanTabs';
import { db, newId, stamp } from '../db';
import { addDays, daysBetween, formatDate, parseISODate } from '../domain/dates';
import { bedPlan, cropRounds, type CropRound, type PlanStep } from '../domain/plan';
import { getPlant } from '../domain/plants';
import { plantsThatFit } from '../domain/seedMath';
import type { PlantSpecies, Spot } from '../domain/types';
import { useFavorites, useToday } from '../hooks';
import { METHOD_LABEL } from '../labels';

const DAYS = 365;

function when(iso: string, today: string): string {
  const y = parseISODate(iso).getUTCFullYear();
  return y === parseISODate(today).getUTCFullYear() ? formatDate(iso) : `${formatDate(iso)} ${y}`;
}

export function Plan() {
  const today = useToday();
  const favorites = useFavorites();
  const spots = useLiveQuery(() => db.spots.filter((s) => !s.archived && s.type !== 'indoor').toArray(), []) ?? [];
  const beds = spots.sort((a, b) => Number(b.type === 'bed') - Number(a.type === 'bed') || a.name.localeCompare(b.name));
  const crops = favorites
    .map(getPlant)
    .filter((p) => p !== undefined)
    .map((plant) => ({ plant, rounds: cropRounds(plant, today) }))
    .filter((c) => c.rounds.length > 0)
    .sort((a, b) => a.rounds[0].plantFrom.localeCompare(b.rounds[0].plantFrom));

  return (
    <div className="page">
      <PlanTabs />
      <h1>Crop plan</h1>
      {crops.length === 0 ? (
        <p>
          Star the crops you like to grow on the <Link to="/plants">Plants</Link> tab. This page then shows when to plant each one over the next 12
          months, and how to keep each bed full.
        </p>
      ) : (
        <>
          <BedPlanner beds={beds} favorites={favorites} today={today} />
          <h2>Your favorites, next 12 months</h2>
          <div className="legend tiny muted">
            <span className="key plant" /> plant <span className="key harvest" /> harvest
          </div>
          <div className="card">
            {crops.map(({ plant, rounds }) => (
              <CropTimeline key={plant.id} plant={plant} rounds={rounds} today={today} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function CropTimeline({ plant, rounds, today }: { plant: PlantSpecies; rounds: CropRound[]; today: string }) {
  const at = (iso: string) => Math.max(0, Math.min(100, (daysBetween(today, iso) / DAYS) * 100));
  const bar = (from: string, to: string) => ({ left: `${at(from)}%`, width: `${Math.max(1, at(to) - at(from))}%` });
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = parseISODate(today);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i + 1, 1)).toISOString().slice(0, 10);
  });
  return (
    <div className="crop">
      <Link to={`/plants/${plant.id}`}>{plant.name}</Link>
      <div className="track" aria-hidden="true">
        {months.map((m) => (
          <span key={m} className="tick" style={{ left: `${at(m)}%` }}>
            {parseISODate(m).toLocaleDateString('en-US', { month: 'narrow', timeZone: 'UTC' })}
          </span>
        ))}
        {rounds.map((r) => (
          <span key={r.plantFrom}>
            <span className="bar plant" style={bar(r.plantFrom, r.plantTo)} />
            {at(r.harvestFrom) < 100 && <span className="bar harvest" style={bar(r.harvestFrom, r.harvestTo)} />}
          </span>
        ))}
      </div>
      {rounds.map((r) => (
        <div key={r.plantFrom} className="muted">
          {METHOD_LABEL[r.method]} {when(r.plantFrom, today)} to {when(r.plantTo, today)}, harvest from {when(r.harvestFrom, today)}.
          {r.startSeeds && (r.startSeeds >= today ? ` Start seeds indoors ${when(r.startSeeds, today)}.` : ' Too late to start seeds for the first ones; buy transplants.')}
          {r.repeats.length > 0 && ` Sow every ${plant.repeatWeeks} weeks for a steady harvest.`}
        </div>
      ))}
    </div>
  );
}

function BedPlanner({ beds, favorites, today }: { beds: Spot[]; favorites: string[]; today: string }) {
  const [chosen, setChosen] = useState('');
  const bed = beds.find((b) => b.id === chosen) ?? beds[0];
  const plantings = useLiveQuery(() => (bed ? db.plantings.where('spotId').equals(bed.id).toArray() : []), [bed?.id]);
  if (!bed) {
    return (
      <p className="muted">
        Add a bed on the <Link to="/yard">Yard</Link> tab to plan what follows what in it.
      </p>
    );
  }
  if (!plantings) return null;
  const plan = bedPlan(favorites, plantings, today);

  async function add(step: PlanStep) {
    const plant = getPlant(step.plantId)!;
    const fit = bed.widthFt && bed.lengthFt && plant.spacingIn ? plantsThatFit(bed.widthFt, bed.lengthFt, plant.spacingIn) : 1;
    await db.plantings.add({
      id: newId(),
      spotId: bed.id,
      plantId: step.plantId,
      count: Math.max(1, fit),
      plantedOn: step.plantOn,
      method: step.method,
      status: 'active',
      ...stamp(),
    });
  }

  return (
    <section className="card form">
      <h2>Keep a bed full</h2>
      <label>
        Bed
        <select value={bed.id} onChange={(e) => setChosen(e.target.value)}>
          {beds.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      {plan.openFrom > today && <p className="muted">What's there now should be finished about {when(addDays(plan.openFrom, -1), today)}.</p>}
      {plan.steps.length === 0 ? (
        <p>None of your favorites fit this bed in the next 12 months. Star more crops, from different families.</p>
      ) : (
        <>
          <p>
            This order keeps the bed in use about {Math.round(plan.inUse * 100)}% of the next 12 months, with no plant family repeated.
          </p>
          <ol className="steps">
            {plan.steps.map((s, i) => (
              <li key={s.plantId}>
                <div>
                  <strong>{getPlant(s.plantId)?.name}</strong>
                  <div className="muted">
                    {METHOD_LABEL[s.method]} {when(s.plantOn, today)}, harvest from {when(s.harvestFrom, today)}, done about {when(s.freeOn, today)}.
                    {s.startSeeds && (s.startSeeds >= today ? ` Start seeds ${when(s.startSeeds, today)}.` : ' Buy transplants.')}
                  </div>
                </div>
                {i === 0 && (
                  <button type="button" onClick={() => add(s)}>
                    Add to bed
                  </button>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
      {plan.restingIds.length > 0 && (
        <p className="muted">Left out because the same family is growing here or grew here in the last 3 years: {plan.restingIds.map((id) => getPlant(id)?.name).join('; ')}.</p>
      )}
      <p className="tiny muted">Dates assume the slow end of each crop's range. Small crops can share a bed, so treat this as the main crop.</p>
    </section>
  );
}
