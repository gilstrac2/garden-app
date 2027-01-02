import { useState } from 'react';
import { MapPhotoEditor, QuickAdd, useMapPhoto } from './MapPhoto';
import { db, newId } from '../db';
import { companionCheck } from '../domain/companions';
import { bedSize, cellKey, compassName, parseCell, plantsInSquares, squaresFor, trellisHeights, trellisLabel } from '../domain/layout';
import { getPlant } from '../domain/plants';
import { parseISODate } from '../domain/dates';
import { formatHour, heightOn, shadedCells, shadeNotes, type ShadeNote } from '../domain/sun';
import type { Planting, Spot, Trellis } from '../domain/types';
import { useGardenLocation, useToday } from '../hooks';

const COLORS = ['#2f6b3a', '#a1502a', '#2a5fa1', '#8a3f7a', '#7a6a12', '#1f7a78', '#a12a2a', '#5a4fa8'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FACINGS = [0, 45, 90, 135, 180, 225, 270, 315];

const nameOf = (p?: Planting) => (p ? `${getPlant(p.plantId)?.name ?? p.plantId}${p.variety ? ` (${p.variety})` : ''}` : '');

function monthRange(dates: string[]): string {
  const m = (d: string) => MONTHS[parseISODate(d).getUTCMonth()];
  const a = m(dates[0]);
  const b = m(dates[dates.length - 1]);
  return a === b ? a : `${a} to ${b}`;
}

function shadeText(n: ShadeNote, plantings: Planting[]): string {
  const hours = Math.round(n.hours);
  const time = n.when === 'all day' ? '' : `${n.when} `;
  const by = nameOf(plantings.find((p) => p.id === n.byId));
  const of = nameOf(plantings.find((p) => p.id === n.plantingId));
  const head = `${by} gives ${of} up to ${hours} hour${hours === 1 ? '' : 's'} of ${time}shade, ${monthRange(n.dates)}.`;
  return n.kind === 'good' ? `${head} That helps in the heat.` : `${head} That leaves it short of sun.`;
}

export function BedMap({ spot, plantings }: { spot: Spot; plantings: Planting[] }) {
  const today = useToday();
  const loc = useGardenLocation();
  const [selected, setSelected] = useState('');
  const [editing, setEditing] = useState(false);
  const [shade, setShade] = useState(false);
  const [month, setMonth] = useState(parseISODate(today).getUTCMonth());
  const [hour, setHour] = useState(15);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [showPhoto, setShowPhoto] = useState(true);
  const size = bedSize(spot)!;
  const { url: flat, missing } = useMapPhoto(spot.mapPhoto, size);
  const underlay = showPhoto && !photoOpen ? flat : undefined;

  const ordered = [...plantings].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const color = new Map(ordered.map((p, i) => [p.id, COLORS[i % COLORS.length]]));
  const byCell = new Map<string, Planting[]>();
  for (const p of ordered) for (const c of p.cells ?? []) byCell.set(c, [...(byCell.get(c) ?? []), p]);
  const current = plantings.find((p) => p.id === selected);
  const trellis = trellisHeights(spot.trellises, size);

  const [ty, tm] = [parseISODate(today).getUTCFullYear(), parseISODate(today).getUTCMonth()];
  // The chosen month means its next occurrence, so plants are drawn at the size they will be.
  const shadeDate = month === tm ? today : `${month < tm ? ty + 1 : ty}-${String(month + 1).padStart(2, '0')}-15`;
  const oriented = spot.topFacing !== undefined;
  const shaded = shade && oriented ? shadedCells({ plantings, spot, size, loc, date: shadeDate, hour }) : undefined;
  const notes = shadeNotes({ plantings, spot, size, loc, today });

  async function toggleCell(key: string) {
    if (!current) {
      const here = byCell.get(key);
      if (here?.length) setSelected(here[0].id);
      return;
    }
    await db.transaction('rw', db.plantings, async () => {
      const latest = await db.plantings.get(current.id);
      if (!latest) return;
      const cells = latest.cells ?? [];
      await db.plantings.update(current.id, {
        cells: cells.includes(key) ? cells.filter((c) => c !== key) : [...cells, key],
        updatedAt: new Date().toISOString(),
      });
    });
  }

  const label = (key: string) => {
    const [c, r] = parseCell(key);
    const here = (byCell.get(key) ?? []).map(nameOf).join(' and ') || 'empty';
    return `Row ${r + 1}, column ${c + 1}: ${here}${trellis.has(key) ? ', on trellis' : ''}${shaded?.has(key) ? ', shaded' : ''}`;
  };

  return (
    <section>
      <div className="section-head">
        <h2>Bed map</h2>
        <div>
          <button className="link" onClick={() => setPhotoOpen((o) => !o)}>
            {photoOpen ? 'Close photo' : spot.mapPhoto ? 'Photo' : 'Add from photo'}
          </button>{' '}
          <button className="link" onClick={() => setEditing((e) => !e)}>
            {editing ? 'Done' : 'Edit bed map'}
          </button>
        </div>
      </div>
      {photoOpen && <MapPhotoEditor spot={spot} onDone={() => setPhotoOpen(false)} />}
      {spot.mapPhoto && !photoOpen && (
        <>
          <label className="check">
            <input type="checkbox" checked={showPhoto} onChange={(e) => setShowPhoto(e.target.checked)} />
            Show the photo under the map
          </label>
          {showPhoto && missing && <p className="muted">The photo isn't on this device yet. Sign in to sync to download it, or add it again.</p>}
          {showPhoto && <QuickAdd spot={spot} onAdded={setSelected} />}
        </>
      )}
      {editing && <MapSettings spot={spot} />}

      {plantings.length > 0 && (
        <>
          <div className="chips" role="group" aria-label="Plant to place">
            {ordered.map((p) => (
              <button key={p.id} className={selected === p.id ? 'chip on' : 'chip'} aria-pressed={selected === p.id} onClick={() => setSelected(selected === p.id ? '' : p.id)}>
                <span className="swatch" style={{ background: color.get(p.id) }} />
                {nameOf(p)}
              </button>
            ))}
          </div>
          <p className="muted">{current ? <Placement planting={current} byCell={byCell} /> : 'Pick a plant, then tap the squares it fills. Each square is 1 foot.'}</p>
        </>
      )}

      <div className="map-wrap">
        <div className="map-side">{oriented ? `↑ ${compassName(spot.topFacing!)}` : 'top'}</div>
        <div
          className={underlay ? 'map photo' : 'map'}
          style={{ gridTemplateColumns: `repeat(${size.cols}, minmax(28px, 56px))`, backgroundImage: underlay && `url(${underlay})` }}
        >
          {Array.from({ length: size.rows * size.cols }, (_, i) => {
            const key = cellKey(i % size.cols, Math.floor(i / size.cols));
            const here = byCell.get(key) ?? [];
            const classes = ['cell'];
            if (trellis.has(key)) classes.push('trellis');
            if (shaded?.has(key)) classes.push('shaded');
            if (current && here.includes(current)) classes.push('on');
            const fill = here.map((p) => color.get(p.id)! + (underlay ? '99' : ''));
            return (
              <button
                key={key}
                className={classes.join(' ')}
                aria-label={label(key)}
                data-filled={fill.length ? '' : undefined}
                title={label(key)}
                style={fill.length ? { background: fill.length === 1 ? fill[0] : `linear-gradient(135deg, ${fill[0]} 50%, ${fill[1]} 50%)` } : undefined}
                onClick={() => toggleCell(key)}
              >
                {here.map((p) => nameOf(p).slice(0, 2)).slice(0, 2).join('/')}
              </button>
            );
          })}
        </div>
      </div>
      {(spot.trellises ?? []).length > 0 && (
        <p className="tiny muted">
          Dashed squares are climbing spots: {spot.trellises!.map((t) => trellisLabel(t, spot.topFacing)).join('; ')}.
        </p>
      )}

      {oriented ? (
        <>
          <label className="check">
            <input type="checkbox" checked={shade} onChange={(e) => setShade(e.target.checked)} />
            Show shade from taller plants
          </label>
          {shade && (
            <div className="form">
              <div className="row">
                <label>
                  Month
                  <select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                    {MONTHS.map((m, i) => (
                      <option key={m} value={i}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Time: {formatHour(hour)}
                  <input type="range" min="6" max="19" step="0.5" value={hour} onChange={(e) => setHour(Number(e.target.value))} />
                </label>
              </div>
              <p className="muted">
                {shaded === null
                  ? 'The sun is down at this time.'
                  : shaded!.size === 0
                    ? 'No squares are shaded by plants in this bed at this time.'
                    : `${shaded!.size} squares are in shade. Plants are drawn at the height they should reach by then.`}
              </p>
            </div>
          )}
        </>
      ) : (
        <p className="muted">Press Edit bed map and set which way the top faces to see shade from taller plants.</p>
      )}
      {notes.map((n) => (
        <p key={n.plantingId + n.byId + n.kind} className={n.kind === 'good' ? 'good' : 'warn'}>
          {shadeText(n, plantings)}
        </p>
      ))}
      {current && heightOn(current, today) > 0 && (getPlant(current.plantId)?.climbs ?? false) && (current.cells ?? []).length > 0 && !(current.cells ?? []).some((c) => trellis.has(c)) && (
        <p className="warn">{nameOf(current)} climbs, but none of its squares are on a trellis.</p>
      )}
    </section>
  );
}

function Placement({ planting, byCell }: { planting: Planting; byCell: Map<string, Planting[]> }) {
  const plant = getPlant(planting.plantId);
  const cells = planting.cells ?? [];
  const neighbors = new Set<string>();
  for (const key of cells) {
    const [c, r] = parseCell(key);
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        for (const p of byCell.get(cellKey(c + dc, r + dr)) ?? []) if (p.id !== planting.id) neighbors.add(p.plantId);
      }
    }
  }
  const poor = companionCheck(planting.plantId, [...neighbors]).filter((n) => n.kind === 'bad');
  const spacing = plant?.spacingIn;
  return (
    <>
      Tap squares to place {nameOf(planting)}.{' '}
      {spacing
        ? `${planting.count} plant${planting.count === 1 ? '' : 's'} at ${spacing} in need ${squaresFor(planting.count, spacing)} squares. ${cells.length} picked, room for ${plantsInSquares(cells.length, spacing)}.`
        : `${cells.length} picked.`}
      {spacing && plantsInSquares(cells.length, spacing) > planting.count && (
        <button
          className="link"
          onClick={() => db.plantings.update(planting.id, { count: plantsInSquares(cells.length, spacing), updatedAt: new Date().toISOString() })}
        >
          Set to {plantsInSquares(cells.length, spacing)} plants
        </button>
      )}
      {poor.map((n) => (
        <span key={n.otherPlantId} className="warn-inline">
          {' '}
          Next to {getPlant(n.otherPlantId)?.name}: {n.reason}
        </span>
      ))}
    </>
  );
}

const LINES: [Trellis['line'], string][] = [
  ['top', 'Top side'],
  ['bottom', 'Bottom side'],
  ['left', 'Left side'],
  ['right', 'Right side'],
  ['across', 'Across the bed, in row'],
  ['down', 'Lengthwise, in column'],
];

function MapSettings({ spot }: { spot: Spot }) {
  const size = bedSize(spot)!;
  const [line, setLine] = useState<Trellis['line']>('top');
  const [at, setAt] = useState('1');
  const [height, setHeight] = useState('6');
  const inside = line === 'across' || line === 'down';
  const trellises = spot.trellises ?? [];

  const save = (patch: Partial<Spot>) => db.spots.update(spot.id, { ...patch, updatedAt: new Date().toISOString() });

  function add() {
    const limit = line === 'across' ? size.rows : size.cols;
    save({
      trellises: [
        ...trellises,
        { id: newId(), line, at: inside ? Math.min(limit, Math.max(1, Math.round(Number(at)) || 1)) : undefined, heightFt: Math.max(1, Number(height) || 6) },
      ],
    });
  }

  return (
    <div className="card form">
      <label>
        Top of the map faces
        <select value={spot.topFacing ?? ''} onChange={(e) => save({ topFacing: e.target.value === '' ? undefined : Number(e.target.value) })}>
          <option value="">Not set</option>
          {FACINGS.map((d) => (
            <option key={d} value={d}>
              {compassName(d)}
            </option>
          ))}
        </select>
      </label>
      <strong>Climbing supports</strong>
      {trellises.length > 0 && (
        <ul className="plain">
          {trellises.map((t) => (
            <li key={t.id}>
              {trellisLabel(t, spot.topFacing)}{' '}
              <button className="link" onClick={() => save({ trellises: trellises.filter((x) => x.id !== t.id) })}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="row">
        <label>
          Where
          <select value={line} onChange={(e) => setLine(e.target.value as Trellis['line'])}>
            {LINES.map(([k, text]) => (
              <option key={k} value={k}>
                {text}
              </option>
            ))}
          </select>
        </label>
        {inside && (
          <label>
            {line === 'across' ? 'Row' : 'Column'}
            <input type="number" inputMode="numeric" min="1" max={line === 'across' ? size.rows : size.cols} value={at} onChange={(e) => setAt(e.target.value)} />
          </label>
        )}
        <label>
          Height (ft)
          <input type="number" inputMode="decimal" min="1" step="any" value={height} onChange={(e) => setHeight(e.target.value)} />
        </label>
      </div>
      <button type="button" onClick={add}>
        Add support
      </button>
    </div>
  );
}
