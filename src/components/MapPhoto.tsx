import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { db, newId, savePhoto, stamp } from '../db';
import type { BedSize } from '../domain/layout';
import { getPlant } from '../domain/plants';
import { cornersValid, squareToPhoto, type Point } from '../domain/rectify';
import { usualMethod } from '../domain/season';
import type { MapPhoto, Spot } from '../domain/types';
import { useToday } from '../hooks';
import { sync } from '../sync/manager';
import { PlantPicker } from './PlantPicker';

const CORNER_NAMES = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];
const START: Point[] = [
  [0.1, 0.1],
  [0.9, 0.1],
  [0.9, 0.9],
  [0.1, 0.9],
];

/** The stored photo, downloaded from sync when it was taken on another device. */
function usePhoto(id?: string): { blob?: Blob; missing: boolean } {
  const photo = useLiveQuery(async () => (id ? ((await db.photos.get(id)) ?? null) : undefined), [id]);
  useEffect(() => {
    if (id && photo === null) sync.fetchPhoto(id);
  }, [photo, id]);
  return { blob: photo?.blob, missing: photo === null };
}

/** Cuts the bed out of the photo and flattens it to the shape of the map. */
async function flatten(blob: Blob, corners: Point[], size: BedSize): Promise<Blob | null> {
  const bitmap = await createImageBitmap(blob);
  const src = document.createElement('canvas');
  src.width = bitmap.width;
  src.height = bitmap.height;
  const from = src.getContext('2d', { willReadFrequently: true })!;
  from.drawImage(bitmap, 0, 0);
  const input = new Uint32Array(from.getImageData(0, 0, src.width, src.height).data.buffer);

  const perFoot = Math.min(96, Math.floor(1200 / Math.max(size.cols, size.rows)));
  const out = document.createElement('canvas');
  out.width = size.cols * perFoot;
  out.height = size.rows * perFoot;
  const to = out.getContext('2d')!;
  const image = to.createImageData(out.width, out.height);
  const pixels = new Uint32Array(image.data.buffer);
  const map = squareToPhoto(corners);
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const [u, v] = map((x + 0.5) / out.width, (y + 0.5) / out.height);
      const px = Math.min(src.width - 1, Math.max(0, Math.floor(u * src.width)));
      const py = Math.min(src.height - 1, Math.max(0, Math.floor(v * src.height)));
      pixels[y * out.width + x] = input[py * src.width + px];
    }
  }
  to.putImageData(image, 0, 0);
  return new Promise((resolve) => out.toBlob(resolve, 'image/jpeg', 0.85));
}

/** Address of the flattened photo once it is ready, and whether the photo is missing from this device. */
export function useMapPhoto(mapPhoto: MapPhoto | undefined, size: BedSize): { url?: string; missing: boolean } {
  const { blob, missing } = usePhoto(mapPhoto?.photoId);
  const [url, setUrl] = useState<string>();
  const corners = JSON.stringify(mapPhoto?.corners ?? null);
  const { cols, rows } = size;
  useEffect(() => {
    const points = JSON.parse(corners) as Point[] | null;
    if (!blob || !points) return;
    let current: string | undefined;
    let cancelled = false;
    flatten(blob, points, { cols, rows })
      .then((flat) => {
        if (!flat || cancelled) return;
        current = URL.createObjectURL(flat);
        setUrl(current);
      })
      .catch((e) => console.error('Could not flatten the bed photo', e));
    return () => {
      cancelled = true;
      if (current) URL.revokeObjectURL(current);
      setUrl(undefined);
    };
  }, [blob, corners, cols, rows]);
  return { url, missing };
}

export function MapPhotoEditor({ spot, onDone }: { spot: Spot; onDone: () => void }) {
  const [photoId, setPhotoId] = useState(spot.mapPhoto?.photoId);
  const [corners, setCorners] = useState<Point[]>(spot.mapPhoto?.corners ?? START);
  const [message, setMessage] = useState('');
  const { blob } = usePhoto(photoId);
  const [url, setUrl] = useState<string>();
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);

  async function pick(file: File) {
    setMessage('');
    try {
      const id = await savePhoto(file);
      // A photo picked and replaced before saving is not used anywhere.
      if (photoId && photoId !== spot.mapPhoto?.photoId) await db.photos.delete(photoId);
      setPhotoId(id);
      setCorners(START);
    } catch {
      setMessage('This browser could not open that picture. Try a JPEG or PNG, or a screenshot of it.');
    }
  }

  const move = (i: number, p: Point) =>
    setCorners((c) => c.map((old, j) => (j === i ? ([Math.min(1, Math.max(0, p[0])), Math.min(1, Math.max(0, p[1]))] as Point) : old)));

  function drag(i: number, e: React.PointerEvent) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = frame.current!.getBoundingClientRect();
    move(i, [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]);
  }

  function nudge(i: number, e: React.KeyboardEvent) {
    const step: Record<string, Point> = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] };
    const d = step[e.key];
    if (!d) return;
    e.preventDefault();
    move(i, [corners[i][0] + d[0], corners[i][1] + d[1]]);
  }

  async function store(mapPhoto: MapPhoto | undefined) {
    const old = spot.mapPhoto?.photoId;
    await db.transaction('rw', db.spots, db.photos, async () => {
      await db.spots.update(spot.id, { mapPhoto, updatedAt: new Date().toISOString() });
      if (old && old !== mapPhoto?.photoId) await db.photos.delete(old);
    });
    onDone();
  }

  const valid = cornersValid(corners);
  return (
    <div className="card form">
      <p>
        Add a photo or a sketch of this bed, then drag the four dots to the corners of the bed. It appears under the map so you can tap in what grows
        where.
      </p>
      <label>
        {photoId ? 'Use a different picture' : 'Picture'}
        <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />
      </label>
      {message && <p className="warn">{message}</p>}
      {url && photoId && (
        <>
          <div className="corner-frame" ref={frame}>
            <img src={url} alt="Your bed" draggable={false} />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <polygon points={corners.map(([x, y]) => `${x * 100},${y * 100}`).join(' ')} vectorEffect="non-scaling-stroke" />
            </svg>
            {corners.map(([x, y], i) => (
              <button
                key={CORNER_NAMES[i]}
                type="button"
                className="corner"
                style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
                aria-label={`${CORNER_NAMES[i]} corner of the bed map`}
                onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
                onPointerMove={(e) => drag(i, e)}
                onKeyDown={(e) => nudge(i, e)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p className="muted">
            Dot 1 is the top left of the map, then clockwise. Dots 1 to 2 are the {spot.widthFt} ft side.
            {spot.topFacing === undefined ? ' Set which way the top faces under Edit bed map.' : ''}
          </p>
          {!valid && <p className="warn">Keep the dots in order, clockwise from 1, so the lines don't cross.</p>}
        </>
      )}
      <div className="actions">
        {photoId && (
          <button type="button" className="primary" disabled={!valid || !url} onClick={() => store({ photoId, corners })}>
            Save photo
          </button>
        )}
        {spot.mapPhoto && (
          <button type="button" onClick={() => store(undefined)}>
            Remove photo
          </button>
        )}
      </div>
    </div>
  );
}

/** Adds a plant seen in the photo and selects it, ready to tap into place. */
export function QuickAdd({ spot, onAdded }: { spot: Spot; onAdded: (plantingId: string) => void }) {
  const today = useToday();
  const [open, setOpen] = useState(false);
  const [plantId, setPlantId] = useState('');
  const [plantedOn, setPlantedOn] = useState(today);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const plant = getPlant(plantId);
    if (!plant) return;
    const id = newId();
    await db.plantings.add({ id, spotId: spot.id, plantId, count: 1, plantedOn, method: usualMethod(plant), status: 'active', ...stamp() });
    onAdded(id);
    setPlantId('');
    setOpen(false);
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}>
        Add a plant from the photo
      </button>
    );
  }
  return (
    <form className="card form" onSubmit={add}>
      <PlantPicker value={plantId} onChange={setPlantId} />
      <label>
        Planted (a guess is fine)
        <input type="date" value={plantedOn} onChange={(e) => setPlantedOn(e.target.value)} required />
      </label>
      <div className="actions">
        <button className="primary">Add and place it</button>
        <button type="button" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
