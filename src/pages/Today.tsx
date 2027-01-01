import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { db, newId, stamp } from '../db';
import { weatherAlerts } from '../domain/alerts';
import { careDue } from '../domain/care';
import { addDays, daysBetween, formatDate, parseISODate } from '../domain/dates';
import { getPlant, VEGETABLES } from '../domain/plants';
import { activeChecklists, prepCheckId } from '../domain/prep';
import { ACTION_LABEL, expectedHarvest, seasonTasks, type SeasonAction, type SeasonTask } from '../domain/season';
import type { CareTask } from '../domain/types';
import { seedlingDates, seedlingLabel } from '../domain/seedlings';
import { everyLabel, waterPlan } from '../domain/water';
import { useFavorites, useForecast, useToday } from '../hooks';
import { CARE_LABEL } from '../labels';

export function Today() {
  const today = useToday();
  const { forecast, error, refresh } = useForecast();
  const spots = useLiveQuery(() => db.spots.filter((s) => !s.archived).toArray(), []) ?? [];
  const plantings = useLiveQuery(() => db.plantings.where('status').equals('active').toArray(), []) ?? [];
  const events = useLiveQuery(() => db.events.toArray(), []) ?? [];
  const prepChecks = useLiveQuery(() => db.prepChecks.toArray(), []) ?? [];

  const seedlings = useLiveQuery(() => db.seedlings.where('status').equals('active').toArray(), []) ?? [];
  const favorites = useFavorites();

  const spotName = new Map(spots.map((s) => [s.id, s.name]));
  const plantingById = new Map(plantings.map((p) => [p.id, p]));
  const plantingLabel = (id: string) => {
    const p = plantingById.get(id);
    if (!p) return '';
    return `${getPlant(p.plantId)?.name ?? p.plantId}${p.variety ? ` (${p.variety})` : ''}`;
  };

  const alerts = forecast ? weatherAlerts(forecast.days.filter((d) => d.date >= today), plantings, spots) : [];
  const care = careDue(plantings, spots, events, today);
  const tasks = seasonTasks(VEGETABLES, today);
  const nowTasks = tasks.filter((t) => t.status === 'now');
  const soonTasks = tasks.filter((t) => t.status === 'soon');

  const harvestSoon = plantings
    .map((p) => {
      const plant = getPlant(p.plantId);
      const h = plant && expectedHarvest(plant, p.plantedOn);
      return h && h.from <= addDays(today, 7) ? { p, h } : null;
    })
    .filter((x) => x !== null)
    .sort((a, b) => a.h.from.localeCompare(b.h.from));

  const watering = spots
    .filter((s) => s.irrigation === 'drip')
    .map((s) => ({ s, plan: waterPlan(s, plantings, today, forecast?.days) }))
    .filter((x) => x.plan?.minutes)
    .sort((a, b) => a.s.name.localeCompare(b.s.name));
  const trayDue = seedlings
    .map((s) => ({ s, d: seedlingDates(s) }))
    .filter(({ d }) => d.hardenOff <= addDays(today, 7))
    .sort((a, b) => a.d.transplantOn.localeCompare(b.d.transplantOn));
  const favoriteTasks = tasks.filter((t) => favorites.includes(t.plantId));

  const year = parseISODate(today).getUTCFullYear();
  const done = new Set(prepChecks.map((c) => c.id));
  const checklists = activeChecklists(today);
  const prepSpots = spots.filter((s) => s.type === 'bed' || s.type === 'container');

  async function markDone(plantingId: string, spotId: string, task: CareTask) {
    await db.events.add({ id: newId(), plantingId, spotId, type: task, date: today, ...stamp() });
  }

  async function togglePrep(id: string) {
    if (done.has(id)) await db.prepChecks.delete(id);
    else await db.prepChecks.put({ id, doneOn: today });
  }

  return (
    <div className="page">
      <h1>This week</h1>
      <p className="muted">{formatDate(today)}</p>

      <section>
        <div className="section-head">
          <h2>Weather</h2>
          <button className="link" onClick={refresh}>
            Refresh
          </button>
        </div>
        {error && <p className="muted">{error}</p>}
        {forecast && (
          <div className="forecast">
            {forecast.days
              .filter((d) => d.date >= today)
              .slice(0, 7)
              .map((d) => (
                <div key={d.date} className="day">
                  <span className="muted">{parseISODate(d.date).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })}</span>
                  <strong>{Math.round(d.maxF)}°</strong>
                  <span className={d.minF <= 32 ? 'cold' : 'muted'}>{Math.round(d.minF)}°</span>
                </div>
              ))}
          </div>
        )}
        {alerts.length === 0 && forecast && <p className="muted">No frost, heat or wind alerts in the next 10 days.</p>}
        {alerts.map((a) => (
          <div key={a.kind} className={`card alert ${a.severity}`}>
            <strong>{a.title}</strong>
            <div className="muted">{a.dates.map(formatDate).join(', ')}</div>
            <p>{a.advice}</p>
            {a.plantingIds.length > 0 && (
              <p>
                <em>At risk:</em> {a.plantingIds.map(plantingLabel).join(', ')}
              </p>
            )}
          </div>
        ))}
        <p className="tiny muted">
          Weather data by <a href="https://open-meteo.com/">Open-Meteo.com</a>
        </p>
      </section>

      <section>
        <h2>Care due</h2>
        {care.length === 0 && <p className="muted">Nothing due in the next 3 days.</p>}
        <ul className="list">
          {care.map((c) => (
            <li key={`${c.plantingId}:${c.task}`}>
              <div>
                <strong>{CARE_LABEL[c.task]}</strong> {plantingLabel(c.plantingId)}
                <div className="muted">
                  {spotName.get(c.spotId)} ·{' '}
                  {c.overdueDays > 0 ? `${c.overdueDays} days overdue` : c.overdueDays === 0 ? 'today' : formatDate(c.dueOn)}
                </div>
              </div>
              <button onClick={() => markDone(c.plantingId, c.spotId, c.task)}>Done</button>
            </li>
          ))}
        </ul>
      </section>

      {watering.length > 0 && (
        <section>
          <h2>Timer settings this week</h2>
          <ul className="list">
            {watering.map(({ s, plan }) => (
              <li key={s.id}>
                <Link to={`/spot/${s.id}`}>
                  <strong>{s.name}</strong>
                  <div className="muted">
                    {plan!.minutes} min {everyLabel(plan!.everyDays)}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {trayDue.length > 0 && (
        <section>
          <h2>Seedlings</h2>
          <ul className="list">
            {trayDue.map(({ s, d }) => (
              <li key={s.id}>
                <Link to="/trays">
                  <strong>{seedlingLabel(s)}</strong>
                  <div className="muted">
                    {s.tray} ·{' '}
                    {d.transplantOn <= today
                      ? 'ready to transplant'
                      : d.hardenOff <= today
                        ? `harden off now, transplant ${formatDate(d.transplantOn)}`
                        : `start hardening off ${formatDate(d.hardenOff)}`}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {harvestSoon.length > 0 && (
        <section>
          <h2>Ready to harvest</h2>
          <ul className="list">
            {harvestSoon.map(({ p, h }) => (
              <li key={p.id}>
                <Link to={`/planting/${p.id}`}>
                  <strong>{plantingLabel(p.id)}</strong>
                  <div className="muted">
                    {spotName.get(p.spotId)} · expected {formatDate(h.from)} to {formatDate(h.to)}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Plant now</h2>
        {favoriteTasks.length > 0 && (
          <div className="card">
            <strong>★ Your favorites</strong>
            <ul className="plain">
              {favoriteTasks.map((t) => (
                <li key={`${t.plantId}:${t.action}`}>
                  <Link to={`/plants/${t.plantId}`}>{t.plantName}</Link>: {ACTION_LABEL[t.action].toLowerCase()}{' '}
                  {t.status === 'now' ? `until ${formatDate(t.end)}` : `from ${formatDate(t.start)}`}
                </li>
              ))}
            </ul>
            <Link to="/plan">See the 12-month plan</Link>
          </div>
        )}
        {nowTasks.length === 0 && <p className="muted">No planting windows are open this week.</p>}
        <TaskGroups tasks={nowTasks} today={today} />
        {soonTasks.length > 0 && (
          <>
            <h3>Opening in the next 3 weeks</h3>
            <TaskGroups tasks={soonTasks} today={today} />
          </>
        )}
      </section>

      {checklists.length > 0 && prepSpots.length > 0 && (
        <section>
          <h2>Bed preparation</h2>
          {checklists.map((c) =>
            prepSpots
              .filter((s) => c.spotTypes.includes(s.type))
              .map((s) => (
                <div key={`${c.id}:${s.id}`} className="card">
                  <strong>
                    {c.title}: {s.name}
                  </strong>
                  {c.items.map((item, i) => {
                    const id = prepCheckId(s.id, c.id, year, i);
                    return (
                      <label key={id} className="check">
                        <input type="checkbox" checked={done.has(id)} onChange={() => togglePrep(id)} />
                        <span className={done.has(id) ? 'struck' : ''}>{item}</span>
                      </label>
                    );
                  })}
                </div>
              )),
          )}
        </section>
      )}

      {spots.length === 0 && (
        <div className="card">
          <strong>Start by adding your yard.</strong>
          <p>
            Add your 5 beds, landscape areas and indoor rooms on the <Link to="/yard">Yard</Link> tab, then add what's growing in each.
          </p>
        </div>
      )}
    </div>
  );
}

const ACTION_ORDER: SeasonAction[] = ['start-indoors', 'transplant', 'sow', 'plant-sets'];

/** One card per action, listing crops as links; windows closing within 10 days are called out. */
function TaskGroups({ tasks, today }: { tasks: SeasonTask[]; today: string }) {
  return (
    <>
      {ACTION_ORDER.map((action) => {
        const group = tasks.filter((t) => t.action === action);
        if (group.length === 0) return null;
        return (
          <div key={action} className="card">
            <strong>
              {ACTION_LABEL[action]} ({group.length})
            </strong>
            <p className="crop-links">
              {group.map((t, i) => {
                const closing = t.status === 'now' && daysBetween(today, t.end) <= 10;
                return (
                  <span key={t.plantId}>
                    <Link to={`/plants/${t.plantId}`}>{t.plantName}</Link>
                    {closing && <span className="warn-inline"> until {formatDate(t.end)}</span>}
                    {t.status === 'soon' && <span className="muted"> from {formatDate(t.start)}</span>}
                    {i < group.length - 1 ? ', ' : ''}
                  </span>
                );
              })}
            </p>
          </div>
        );
      })}
    </>
  );
}
