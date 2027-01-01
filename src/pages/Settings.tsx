import { useState } from 'react';
import { db, DEFAULT_LOCATION, setSetting, SYNCED_SETTINGS } from '../db';
import { SyncCard } from './SyncCard';
import { toCsv } from '../domain/csv';
import { getPlant } from '../domain/plants';
import type { Location } from '../domain/types';
import { useGardenLocation } from '../hooks';

function download(name: string, text: string, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Settings() {
  const loc = useGardenLocation();
  const [form, setForm] = useState<Location | null>(null);
  const [message, setMessage] = useState('');
  const value = form ?? loc;

  async function saveLocation(e: React.FormEvent) {
    e.preventDefault();
    await setSetting('location', value);
    await db.settings.delete('forecast');
    setForm(null);
    setMessage('Location saved.');
  }

  async function exportCsv() {
    const [spots, plantings, events] = await Promise.all([db.spots.toArray(), db.plantings.toArray(), db.events.toArray()]);
    const spotName = new Map(spots.map((s) => [s.id, s.name]));
    const plantingName = new Map(plantings.map((p) => [p.id, getPlant(p.plantId)?.name ?? p.plantId]));
    download(
      'plantings.csv',
      toCsv(
        plantings.map((p) => ({ ...p, spot: spotName.get(p.spotId), plant: getPlant(p.plantId)?.name ?? p.plantId })),
        ['spot', 'plant', 'variety', 'count', 'method', 'plantedOn', 'status', 'endedOn', 'notes'],
      ),
    );
    download(
      'journal.csv',
      toCsv(
        events.map((e) => ({
          ...e,
          spot: e.spotId ? spotName.get(e.spotId) : '',
          plant: e.plantingId ? plantingName.get(e.plantingId) : '',
          photos: e.photoIds?.length ?? 0,
        })),
        ['date', 'type', 'spot', 'plant', 'quantity', 'unit', 'notes', 'photos'],
      ),
    );
  }

  async function exportBackup() {
    const data = {
      version: 1,
      exportedAt: new Date().toISOString(),
      spots: await db.spots.toArray(),
      plantings: await db.plantings.toArray(),
      events: await db.events.toArray(),
      prepChecks: await db.prepChecks.toArray(),
      seedlings: await db.seedlings.toArray(),
      settings: (await db.settings.toArray()).filter((s) => SYNCED_SETTINGS.has(s.key)),
    };
    download(`garden-backup-${data.exportedAt.slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');
  }

  async function importBackup(file: File) {
    const data = JSON.parse(await file.text());
    if (data.version !== 1) {
      setMessage('That file is not a garden backup.');
      return;
    }
    await db.transaction('rw', [db.spots, db.plantings, db.events, db.prepChecks, db.seedlings, db.settings], async () => {
      await db.spots.bulkPut(data.spots ?? []);
      await db.plantings.bulkPut(data.plantings ?? []);
      await db.events.bulkPut(data.events ?? []);
      await db.prepChecks.bulkPut(data.prepChecks ?? []);
      await db.seedlings.bulkPut(data.seedlings ?? []);
      await db.settings.bulkPut(data.settings ?? []);
    });
    setMessage(`Imported ${data.spots?.length ?? 0} spots, ${data.plantings?.length ?? 0} plantings and ${data.events?.length ?? 0} entries. Photos are not included in backups.`);
  }

  const num = (k: 'latitude' | 'longitude') => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...value, [k]: Number(e.target.value) });

  return (
    <div className="page">
      <h1>Settings</h1>
      {message && <p className="good">{message}</p>}

      <form className="card form" onSubmit={saveLocation}>
        <h2>Location</h2>
        <label>
          Name
          <input value={value.name} onChange={(e) => setForm({ ...value, name: e.target.value })} />
        </label>
        <div className="row">
          <label>
            Latitude
            <input type="number" step="any" value={value.latitude} onChange={num('latitude')} />
          </label>
          <label>
            Longitude
            <input type="number" step="any" value={value.longitude} onChange={num('longitude')} />
          </label>
        </div>
        <div className="row">
          <label>
            Average last frost (MM-DD)
            <input pattern="\d{2}-\d{2}" value={value.lastFrost} onChange={(e) => setForm({ ...value, lastFrost: e.target.value })} />
          </label>
          <label>
            Average first frost (MM-DD)
            <input pattern="\d{2}-\d{2}" value={value.firstFrost} onChange={(e) => setForm({ ...value, firstFrost: e.target.value })} />
          </label>
        </div>
        <div className="actions">
          <button className="primary">Save location</button>
          <button type="button" onClick={() => setForm(DEFAULT_LOCATION)}>
            Reset to Gilbert
          </button>
        </div>
        <p className="tiny muted">
          Planting windows follow the Maricopa County calendar. Frost dates are the Tempe ASU station averages (1991 to 2020).
        </p>
      </form>

      <SyncCard />

      <section className="card">
        <h2>Your data</h2>
        <div className="actions">
          <button onClick={exportCsv}>Export CSV</button>
          <button onClick={exportBackup}>Download backup</button>
          <label className="button">
            Restore backup
            <input type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importBackup(e.target.files[0])} />
          </label>
        </div>
      </section>
    </div>
  );
}
