import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FavoriteStar } from '../components/FavoriteStar';
import { companionsOf } from '../domain/companions';
import { formatDate, parseISODate } from '../domain/dates';
import { ALL_PLANTS, getPlant } from '../domain/plants';
import { FAMILY_LABEL } from '../domain/rotation';
import { windowRange } from '../domain/season';
import { defaultBuffer, seedsToStart } from '../domain/seedMath';
import type { PlantKind } from '../domain/types';
import { useFavorites, useToday } from '../hooks';
import { CARE_LABEL, KIND_LABEL, METHOD_LABEL } from '../labels';

const KINDS: PlantKind[] = ['vegetable', 'herb', 'fruit', 'landscape', 'houseplant'];

export function Plants() {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<PlantKind | 'all' | 'favorites'>('all');
  const favorites = useFavorites();
  const list = ALL_PLANTS.filter(
    (p) => (kind === 'all' || (kind === 'favorites' ? favorites.includes(p.id) : p.kind === kind)) && p.name.toLowerCase().includes(q.trim().toLowerCase()),
  ).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="page">
      <h1>Plants</h1>
      <input className="search" type="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips">
        {(['all', 'favorites', ...KINDS] as const).map((k) => (
          <button key={k} className={kind === k ? 'chip on' : 'chip'} onClick={() => setKind(k)}>
            {k === 'all' ? 'All' : k === 'favorites' ? '★ Favorites' : KIND_LABEL[k]}
          </button>
        ))}
      </div>
      {kind === 'favorites' && favorites.length === 0 && <p className="muted">No favorites yet. Tap the star beside a plant to add it.</p>}
      <ul className="list">
        {list.map((p) => (
          <li key={p.id}>
            <Link to={`/plants/${p.id}`}>
              <strong>{p.name}</strong>
              <div className="muted">
                {KIND_LABEL[p.kind]}
                {p.daysToMaturity && p.annual ? ` · ${p.daysToMaturity[0]} to ${p.daysToMaturity[1]} days` : ''}
              </div>
            </Link>
            <FavoriteStar plantId={p.id} name={p.name} />
          </li>
        ))}
      </ul>
      <p className="tiny muted">
        Vegetable planting windows: University of Arizona Cooperative Extension,{' '}
        <a href="https://extension.arizona.edu/pubs/vegetable-planting-calendar-maricopa-county">Vegetable Planting Calendar for Maricopa County</a>.
        Care intervals and companions are general starting points.
      </p>
    </div>
  );
}

export function PlantDetail() {
  const { id = '' } = useParams();
  const plant = getPlant(id);
  const today = useToday();
  if (!plant) return <div className="page">Plant not found.</div>;
  const year = parseISODate(today).getUTCFullYear();
  const companions = companionsOf(plant.id);

  return (
    <div className="page">
      <Link to="/plants" className="back">
        ← Plants
      </Link>
      <div className="section-head">
        <h1>{plant.name}</h1>
        <FavoriteStar plantId={plant.id} name={plant.name} />
      </div>
      <p className="muted">
        {KIND_LABEL[plant.kind]} · {FAMILY_LABEL[plant.family]}
      </p>
      {plant.tips && <p>{plant.tips}</p>}

      <dl className="facts">
        {plant.spacingIn && (
          <>
            <dt>Spacing</dt>
            <dd>{plant.spacingIn} in</dd>
          </>
        )}
        {plant.daysToMaturity && plant.annual && (
          <>
            <dt>Days to harvest</dt>
            <dd>
              {plant.daysToMaturity[0]} to {plant.daysToMaturity[1]}
            </dd>
          </>
        )}
        {plant.startIndoorsWeeks && (
          <>
            <dt>Start indoors</dt>
            <dd>{plant.startIndoorsWeeks} weeks before transplanting</dd>
          </>
        )}
        {plant.heightFt && (
          <>
            <dt>Height</dt>
            <dd>
              About {plant.heightFt} ft{plant.climbs ? ', climbs' : ''}
            </dd>
          </>
        )}
        {plant.sunHours && (
          <>
            <dt>Sun</dt>
            <dd>{plant.sunHours} or more hours a day</dd>
          </>
        )}
        {plant.repeatWeeks && (
          <>
            <dt>Sow again</dt>
            <dd>every {plant.repeatWeeks} weeks for a steady harvest</dd>
          </>
        )}
        <dt>Frost</dt>
        <dd>{plant.frostTender ? 'Tender: cover below 32°F' : 'Tolerates light frost'}</dd>
        <dt>Heat</dt>
        <dd>{plant.heatSensitive ? 'Struggles above 100°F' : 'Handles heat'}</dd>
      </dl>

      {plant.windows.length > 0 && (
        <section>
          <h2>When to plant in the Phoenix area</h2>
          <ul className="plain">
            {plant.windows.map((w, i) => {
              const r = windowRange(w, year);
              return (
                <li key={i}>
                  {w.methods.map((m) => METHOD_LABEL[m]).join(' or ')}: {formatDate(r.start)} to {formatDate(r.end)}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {plant.care && !plant.annual && (
        <section>
          <h2>Care</h2>
          <ul className="plain">
            {plant.care.map((c) => (
              <li key={c.task}>
                {CARE_LABEL[c.task]}:{' '}
                {c.onDates
                  ? c.onDates.map((d) => formatDate(`2000-${d}`)).join(', ')
                  : `every ${c.everyDaysHot} days May to September, ${c.everyDaysCool} October to April`}
                {c.note ? `. ${c.note}` : ''}
              </li>
            ))}
          </ul>
        </section>
      )}

      {plant.germinationRate && plant.annual && <SeedCalculator germination={plant.germinationRate} today={today} />}

      {companions.length > 0 && (
        <section>
          <h2>Companions</h2>
          <ul className="plain">
            {companions.map((c) => (
              <li key={c.otherPlantId} className={c.kind === 'good' ? 'good' : 'warn'}>
                {c.kind === 'good' ? 'Good with' : 'Keep away from'}{' '}
                <Link to={`/plants/${c.otherPlantId}`}>{getPlant(c.otherPlantId)?.name}</Link>. {c.reason}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SeedCalculator({ germination, today }: { germination: number; today: string }) {
  const month = parseISODate(today).getUTCMonth() + 1;
  const [target, setTarget] = useState('12');
  const [germ, setGerm] = useState(String(Math.round(germination * 100)));
  const [loss, setLoss] = useState('10');
  const [buffer, setBuffer] = useState(String(Math.round(defaultBuffer(month) * 100)));

  let seeds: number | string;
  try {
    seeds = seedsToStart({
      transplantsNeeded: Number(target) || 0,
      germinationRate: (Number(germ) || 0) / 100,
      seedlingLoss: (Number(loss) || 0) / 100,
      buffer: (Number(buffer) || 0) / 100,
    });
  } catch (e) {
    seeds = (e as Error).message;
  }

  return (
    <section className="card form">
      <h2>How many seeds?</h2>
      <div className="row">
        <label>
          Plants wanted
          <input type="number" min="0" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} />
        </label>
        <label>
          Germination %
          <input type="number" min="1" max="100" inputMode="numeric" value={germ} onChange={(e) => setGerm(e.target.value)} />
        </label>
      </div>
      <div className="row">
        <label>
          Seedling loss %
          <input type="number" min="0" max="99" inputMode="numeric" value={loss} onChange={(e) => setLoss(e.target.value)} />
        </label>
        <label>
          Extra margin %
          <input type="number" min="0" inputMode="numeric" value={buffer} onChange={(e) => setBuffer(e.target.value)} />
        </label>
      </div>
      <p className="big">{typeof seeds === 'number' ? `Start ${seeds} seeds` : seeds}</p>
      <p className="tiny muted">Margin defaults to 25% for June to September sowing into hot soil, 15% otherwise.</p>
    </section>
  );
}
