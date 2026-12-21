import { useState } from 'react';
import { db, getLocation, newId, savePhoto, stamp } from '../db';
import { todayIn } from '../domain/dates';
import type { EventType } from '../domain/types';
import { EVENT_LABEL } from '../labels';

const TYPES: EventType[] = ['water', 'feed', 'harvest', 'prune', 'pest', 'note', 'repot', 'mulch', 'check', 'sow', 'transplant'];

/** Logs an event for a planting, or for a whole spot when no planting is given. */
export function EventForm({
  plantingId,
  spotId,
  onDone,
}: {
  plantingId?: string;
  spotId: string;
  onDone?: () => void;
}) {
  const [type, setType] = useState<EventType>(plantingId ? 'harvest' : 'water');
  const [date, setDate] = useState(() => todayIn('America/Phoenix'));
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('lb');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const loc = await getLocation();
      const photoIds = await Promise.all(files.map(savePhoto));
      await db.events.add({
        id: newId(),
        plantingId,
        spotId,
        type,
        date: date || todayIn(loc.timezone),
        quantity: type === 'harvest' && quantity ? Number(quantity) : undefined,
        unit: type === 'harvest' && quantity ? unit : undefined,
        notes: notes.trim() || undefined,
        photoIds: photoIds.length ? photoIds : undefined,
        ...stamp(),
      });
      setQuantity('');
      setNotes('');
      setFiles([]);
      onDone?.();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <div className="row">
        <label>
          What
          <select value={type} onChange={(e) => setType(e.target.value as EventType)}>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {EVENT_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      {type === 'harvest' && (
        <div className="row">
          <label>
            Amount
            <input type="number" inputMode="decimal" min="0" step="any" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </label>
          <label>
            Unit
            <select value={unit} onChange={(e) => setUnit(e.target.value)}>
              {['lb', 'oz', 'count', 'bunch'].map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      <label>
        Notes
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      <label>
        Photos
        <input type="file" accept="image/*" capture="environment" multiple onChange={(e) => setFiles([...(e.target.files ?? [])])} />
      </label>
      <button className="primary" disabled={saving}>
        {saving ? 'Saving…' : 'Save'}
      </button>
    </form>
  );
}
