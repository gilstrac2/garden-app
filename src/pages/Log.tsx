import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { PhotoThumb } from '../components/PhotoThumb';
import { db } from '../db';
import { formatDate } from '../domain/dates';
import { getPlant } from '../domain/plants';
import { EVENT_LABEL } from '../labels';

export function Log() {
  const events = useLiveQuery(() => db.events.orderBy('date').reverse().limit(200).toArray(), []) ?? [];
  const plantings = useLiveQuery(() => db.plantings.toArray(), []) ?? [];
  const spots = useLiveQuery(() => db.spots.toArray(), []) ?? [];
  const plantingById = new Map(plantings.map((p) => [p.id, p]));
  const spotById = new Map(spots.map((s) => [s.id, s]));

  return (
    <div className="page">
      <h1>Journal</h1>
      {events.length === 0 && <p className="muted">Entries you log on a plant or spot show up here.</p>}
      <ul className="list">
        {events.map((e) => {
          const p = e.plantingId ? plantingById.get(e.plantingId) : undefined;
          const s = e.spotId ? spotById.get(e.spotId) : undefined;
          const subject = p ? getPlant(p.plantId)?.name : s ? `All of ${s.name}` : '';
          const href = p ? `/planting/${p.id}` : s ? `/spot/${s.id}` : '/';
          return (
            <li key={e.id} className="event">
              <Link to={href}>
                <strong>{EVENT_LABEL[e.type]}</strong> {subject}
                {e.quantity ? ` · ${e.quantity} ${e.unit ?? ''}` : ''}
                <div className="muted">
                  {formatDate(e.date)}
                  {p && s ? ` · ${s.name}` : ''}
                </div>
                {e.notes && <div>{e.notes}</div>}
              </Link>
              {e.photoIds && (
                <div className="thumbs">
                  {e.photoIds.map((pid) => (
                    <PhotoThumb key={pid} id={pid} />
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
