import { ALL_PLANTS, getPlant } from '../domain/plants';
import type { PlantKind } from '../domain/types';
import { useFavorites } from '../hooks';
import { KIND_LABEL } from '../labels';

const KINDS: PlantKind[] = ['vegetable', 'herb', 'fruit', 'landscape', 'houseplant'];

export function PlantPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const favorites = useFavorites()
    .map(getPlant)
    .filter((p) => p !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <label>
      Plant
      <select value={value} onChange={(e) => onChange(e.target.value)} required>
        <option value="">Choose a plant…</option>
        {favorites.length > 0 && (
          <optgroup label="Favorites">
            {favorites.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </optgroup>
        )}
        {KINDS.map((kind) => (
          <optgroup key={kind} label={KIND_LABEL[kind]}>
            {ALL_PLANTS.filter((p) => p.kind === kind && !favorites.includes(p))
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
