import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EventForm } from '../components/EventForm';
import { PhotoThumb } from '../components/PhotoThumb';
import { db } from '../db';
import { formatDate, parseISODate } from '../domain/dates';
import { getPlant } from '../domain/plants';
import { expectedHarvest } from '../domain/season';
import { useToday } from '../hooks';
import { CARE_LABEL, EVENT_LABEL, METHOD_LABEL } from '../labels';

export function PlantingPage() {
  const { id = '' } = useParams();
  const today = useToday();
  const planting = useLiveQuery(() => db.plantings.get(id), [id]);
  const spot = useLiveQuery(() => (planting ? db.spots.get(planting.spotId) : undefined), [planting?.spotId]);
  const events =
    useLiveQuery(
      async () =>
        planting
          ? (await db.events.where('plantingId').equals(planting.id).toArray()).sort((a, b) => b.date.localeCompare(a.date))
          : [],
      [planting?.id],
    ) ?? [];
  const [logging, setLogging] = useState(false);

  if (!planting) return <div className="page muted">Loading…</div>;
  const plant = getPlant(planting.plantId);
  const harvest = plant ? expectedHarvest(plant, planting.plantedOn) : null;
  const harvested = events.filter((e) => e.type === 'harvest' && e.quantity);
  const totals = new Map<string, number>();
  for (const e of harvested) totals.set(e.unit ?? '', (totals.get(e.unit ?? '') ?? 0) + (e.quantity ?? 0));

  async function finish() {
    await db.plantings.update(id, { status: 'done', endedOn: today, updatedAt: new Date().toISOString() });
  }
  async function reopen() {
    await db.plantings.update(id, { status: 'active', endedOn: undefined, updatedAt: new Date().toISOString() });
  }
  async function setWater(days: string) {
    await db.plantings.update(id, { waterEveryDays: days ? Number(days) : undefined, updatedAt: new Date().toISOString() });
  }

  return (
    <div className="page">
      {spot && (
        <Link to={`/spot/${spot.id}`} className="back">
          ← {spot.name}
        </Link>
      )}
      <h1>
        {plant?.name ?? planting.plantId}
        {planting.variety ? ` (${planting.variety})` : ''}
      </h1>
      <p className="muted">
        {planting.count > 1 ? `${planting.count} plants · ` : ''}
        {METHOD_LABEL[planting.method]} {formatDate(planting.plantedOn)} {parseISODate(planting.plantedOn).getUTCFullYear()}
        {planting.status === 'done' && planting.endedOn ? ` · finished ${formatDate(planting.endedOn)}` : ''}
      </p>

      {harvest && planting.status === 'active' && (
        <p>
          Expected first harvest: <strong>{formatDate(harvest.from)}</strong> to {formatDate(harvest.to)}
        </p>
      )}
      {totals.size > 0 && (
        <p>
          Harvested so far:{' '}
          {[...totals].map(([unit, q]) => `${Math.round(q * 100) / 100} ${unit}`).join(', ')}
        </p>
      )}

      {plant?.care && (
        <div className="card">
          <strong>Care</strong>
          <ul className="plain">
            {plant.care.map((c) => (
              <li key={c.task}>
                {CARE_LABEL[c.task]}:{' '}
                {c.onDates
                  ? c.onDates.map((d) => formatDate(`2000-${d}`)).join(', ')
                  : `every ${c.everyDaysHot} days in summer, ${c.everyDaysCool} in the cool season`}
                {c.note ? `. ${c.note}` : ''}
              </li>
            ))}
          </ul>
          {spot?.irrigation === 'hand' && (
            <label>
              Water every (days), overrides the default
              <input
                type="number"
                min="1"
                inputMode="numeric"
                defaultValue={planting.waterEveryDays ?? ''}
                onBlur={(e) => setWater(e.target.value)}
              />
            </label>
          )}
        </div>
      )}

      <div className="actions">
        <button className="primary" onClick={() => setLogging((l) => !l)}>
          {logging ? 'Cancel' : 'Log something'}
        </button>
        {planting.status === 'active' ? (
          <button onClick={finish}>Mark finished</button>
        ) : (
          <button onClick={reopen}>Mark still growing</button>
        )}
        <Link to={`/plants/${planting.plantId}`} className="button">
          About this plant
        </Link>
      </div>
      {logging && <EventForm plantingId={planting.id} spotId={planting.spotId} onDone={() => setLogging(false)} />}

      <section>
        <h2>History</h2>
        {events.length === 0 && <p className="muted">No entries yet.</p>}
        <ul className="list">
          {events.map((e) => (
            <li key={e.id} className="event">
              <div>
                <strong>{EVENT_LABEL[e.type]}</strong>
                {e.quantity ? ` ${e.quantity} ${e.unit ?? ''}` : ''}
                <span className="muted"> · {formatDate(e.date)}</span>
                {e.notes && <div>{e.notes}</div>}
                {e.photoIds && (
                  <div className="thumbs">
                    {e.photoIds.map((pid) => (
                      <PhotoThumb key={pid} id={pid} />
                    ))}
                  </div>
                )}
              </div>
              <button className="link" onClick={() => db.events.delete(e.id)} aria-label="Delete entry">
                Delete
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
