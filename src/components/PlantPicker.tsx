import { ALL_PLANTS } from '../domain/plants';
import type { PlantKind } from '../domain/types';
import { KIND_LABEL } from '../labels';

const KINDS: PlantKind[] = ['vegetable', 'herb', 'fruit', 'landscape', 'houseplant'];

export function PlantPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <label>
      Plant
      <select value={value} onChange={(e) => onChange(e.target.value)} required>
        <option value="">Choose a plant…</option>
        {KINDS.map((kind) => (
          <optgroup key={kind} label={KIND_LABEL[kind]}>
            {ALL_PLANTS.filter((p) => p.kind === kind)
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
