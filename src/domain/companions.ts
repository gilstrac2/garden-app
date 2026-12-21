/**
 * Companion pairs from traditional gardening guidance. Evidence varies, so the
 * app shows these as suggestions, never as blockers.
 */
type Pair = [string, string, string];

const GOOD: Pair[] = [
  ['tomato', 'basil', 'Classic pairing; basil fits under tomato shade in spring.'],
  ['pepper', 'basil', 'Basil fills gaps between peppers.'],
  ['tomato', 'carrot', 'Carrots use the space between tomato plants.'],
  ['corn', 'bean-snap', 'Three Sisters: beans climb corn.'],
  ['corn', 'squash-winter', 'Three Sisters: squash shades the soil.'],
  ['corn', 'pumpkin', 'Three Sisters: pumpkin shades the soil.'],
  ['corn', 'melon', 'Corn gives melons some afternoon shade.'],
  ['carrot', 'onion-green', 'Onion scent confuses carrot pests.'],
  ['carrot', 'leek', 'Leeks and carrots deter each other\'s pests.'],
  ['beet', 'onion-bulb', 'Different root depths share a bed well.'],
  ['lettuce-leaf', 'radish', 'Radishes are harvested before lettuce needs the room.'],
  ['lettuce-head', 'radish', 'Radishes are harvested before lettuce needs the room.'],
  ['lettuce-leaf', 'carrot', 'Shallow and deep roots share a bed.'],
  ['spinach', 'pea', 'Peas shade spinach as days warm.'],
  ['cucumber', 'sunflower', 'Sunflowers give cucumbers a trellis and shade.'],
  ['cucumber', 'dill', 'Dill draws beneficial insects.'],
  ['broccoli', 'dill', 'Dill draws wasps that prey on cabbage worms.'],
  ['cabbage', 'dill', 'Dill draws wasps that prey on cabbage worms.'],
  ['kale', 'onion-green', 'Onion scent masks brassicas from pests.'],
  ['okra', 'blackeyed-pea', 'Both thrive in summer heat.'],
  ['okra', 'sweet-potato', 'Sweet potato vines shade the soil under okra.'],
  ['sunflower', 'squash-summer', 'Sunflowers draw pollinators.'],
  ['eggplant', 'bean-snap', 'Beans are said to deter some eggplant pests.'],
  ['citrus', 'rosemary', 'Rosemary under citrus draws pollinators and tolerates the same dry spells.'],
];

const BAD: Pair[] = [
  ['bean-snap', 'onion-bulb', 'Alliums can stunt beans.'],
  ['bean-snap', 'garlic', 'Alliums can stunt beans.'],
  ['pea', 'onion-bulb', 'Alliums can stunt peas.'],
  ['pea', 'garlic', 'Alliums can stunt peas.'],
  ['tomato', 'potato', 'Same family; they share blight and pests.'],
  ['tomato', 'corn', 'Both attract corn earworm (tomato fruitworm).'],
  ['tomato', 'dill', 'Mature dill can slow tomato growth.'],
  ['tomato', 'cabbage', 'Heavy feeders compete; often advised apart.'],
  ['potato', 'squash-summer', 'Both heavy feeders; squash can crowd potatoes.'],
  ['potato', 'cucumber', 'Cucumbers can raise potato blight risk.'],
  ['carrot', 'dill', 'Dill can cross-pollinate and stunt carrots.'],
  ['cucumber', 'basil', 'Often advised apart; basil prefers drier soil.'],
];

export interface CompanionNote {
  otherPlantId: string;
  kind: 'good' | 'bad';
  reason: string;
}

function lookup(pairs: Pair[], kind: 'good' | 'bad', plantId: string): CompanionNote[] {
  const out: CompanionNote[] = [];
  for (const [a, b, reason] of pairs) {
    if (a === plantId) out.push({ otherPlantId: b, kind, reason });
    else if (b === plantId) out.push({ otherPlantId: a, kind, reason });
  }
  return out;
}

export function companionsOf(plantId: string): CompanionNote[] {
  return [...lookup(GOOD, 'good', plantId), ...lookup(BAD, 'bad', plantId)];
}

/** Notes for a plant joining a spot that already holds `neighborIds`. */
export function companionCheck(plantId: string, neighborIds: string[]): CompanionNote[] {
  const neighbors = new Set(neighborIds);
  return companionsOf(plantId).filter((n) => neighbors.has(n.otherPlantId));
}
