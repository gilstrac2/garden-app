import { parseISODate } from './dates';
import { getPlant } from './plants';
import type { Planting, PlantSpecies } from './types';

export const ROTATION_YEARS = 3;

export const FAMILY_LABEL: Record<string, string> = {
  Solanaceae: 'Nightshades (tomato, pepper, eggplant, potato)',
  Brassicaceae: 'Brassicas (cabbage, broccoli, kale, radish)',
  Cucurbitaceae: 'Cucurbits (squash, melon, cucumber)',
  Fabaceae: 'Legumes (beans, peas)',
  Amaryllidaceae: 'Alliums (onion, garlic, leek)',
  Apiaceae: 'Carrot family (carrot, celery, parsley, dill)',
  Amaranthaceae: 'Beet family (beet, chard, spinach)',
  Asteraceae: 'Daisy family (lettuce, endive, sunflower)',
  Malvaceae: 'Mallows (okra)',
  Poaceae: 'Grasses (corn)',
  Convolvulaceae: 'Morning glories (sweet potato)',
  Lamiaceae: 'Mints (basil and other herbs)',
  Asparagaceae: 'Asparagus family',
  Other: 'Other',
};

export interface RotationWarning {
  family: string;
  previousPlantId: string;
  previousYear: number;
  yearsAgo: number;
}

/**
 * Warns when an annual crop goes into a spot that grew the same plant family
 * within the last three years. Perennials and current plantings of the same
 * crop are ignored.
 */
export function rotationWarnings(
  plant: PlantSpecies,
  plantingDate: string,
  spotHistory: Planting[],
): RotationWarning[] {
  if (!plant.annual || plant.family === 'Other') return [];
  const year = parseISODate(plantingDate).getUTCFullYear();
  const warnings: RotationWarning[] = [];
  for (const past of spotHistory) {
    const pastPlant = getPlant(past.plantId);
    if (!pastPlant || !pastPlant.annual || pastPlant.family !== plant.family) continue;
    const pastYear = parseISODate(past.plantedOn).getUTCFullYear();
    const yearsAgo = year - pastYear;
    // Same-season plantings (yearsAgo 0) are succession, not rotation.
    if (yearsAgo >= 1 && yearsAgo < ROTATION_YEARS) {
      warnings.push({ family: plant.family, previousPlantId: past.plantId, previousYear: pastYear, yearsAgo });
    }
  }
  return warnings.sort((a, b) => a.yearsAgo - b.yearsAgo);
}
