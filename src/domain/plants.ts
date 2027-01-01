import type {
  CareRule,
  PlantFamily,
  PlantingMethod,
  PlantingWindow,
  PlantSpecies,
} from './types';
import { withTraits } from './traits';

/**
 * Planting windows for vegetables come from the University of Arizona
 * Cooperative Extension "Vegetable Planting Calendar for Maricopa County"
 * (AZ1005): https://extension.arizona.edu/pubs/vegetable-planting-calendar-maricopa-county
 *
 * Herb windows not on that calendar (cilantro, parsley, dill), spacing, days to
 * maturity, germination rates, companions and care intervals are general
 * guidance and starting points you can override per planting.
 */

function w(methods: string, from: string, to = from): PlantingWindow {
  return { methods: methods.split('/') as PlantingMethod[], from, to };
}

interface VegInput {
  id: string;
  name: string;
  family: PlantFamily;
  windows: PlantingWindow[];
  spacingIn: number;
  daysToMaturity: [number, number];
  germinationRate: number;
  frostTender?: boolean;
  heatSensitive?: boolean;
  startIndoorsWeeks?: number;
  kind?: 'vegetable' | 'herb' | 'fruit';
  annual?: boolean;
  tips?: string;
}

function veg(v: VegInput): PlantSpecies {
  return {
    kind: 'vegetable',
    annual: true,
    frostTender: false,
    heatSensitive: false,
    ...v,
  };
}

const VEGETABLE_WATER: CareRule = {
  task: 'water',
  everyDaysCool: 3,
  everyDaysHot: 1,
  note: 'Check soil 2 inches down; drip timers usually cover beds.',
};

export const VEGETABLES: PlantSpecies[] = [
  veg({ id: 'artichoke', name: 'Artichoke, globe', family: 'Asteraceae', annual: false, windows: [w('T', '01-15', '03-15'), w('S', '11-01', '12-15')], spacingIn: 48, daysToMaturity: [150, 180], germinationRate: 0.7, heatSensitive: true }),
  veg({ id: 'asparagus', name: 'Asparagus', family: 'Asparagaceae', annual: false, windows: [w('T', '01-01', '02-01'), w('T', '11-01', '12-15')], spacingIn: 18, daysToMaturity: [730, 1095], germinationRate: 0.7, tips: 'Perennial: harvest lightly from year 2.' }),
  veg({ id: 'basil', name: 'Basil', kind: 'herb', family: 'Lamiaceae', windows: [w('S', '02-15'), w('T/S', '03-01', '05-15')], spacingIn: 12, daysToMaturity: [50, 75], germinationRate: 0.8, frostTender: true, startIndoorsWeeks: 6 }),
  veg({ id: 'bean-lima', name: 'Beans, lima', family: 'Fabaceae', windows: [w('S', '03-15', '04-01')], spacingIn: 6, daysToMaturity: [65, 80], germinationRate: 0.75, frostTender: true }),
  veg({ id: 'bean-pinto', name: 'Beans, pinto', family: 'Fabaceae', windows: [w('S', '07-01')], spacingIn: 4, daysToMaturity: [85, 100], germinationRate: 0.8, frostTender: true }),
  veg({ id: 'bean-snap', name: 'Beans, snap', family: 'Fabaceae', windows: [w('S', '03-15', '04-15'), w('S', '07-15', '09-01')], spacingIn: 4, daysToMaturity: [50, 60], germinationRate: 0.8, frostTender: true }),
  veg({ id: 'bean-yardlong', name: 'Beans, yardlong', family: 'Fabaceae', windows: [w('S', '03-15', '04-15'), w('S', '05-15', '07-01')], spacingIn: 6, daysToMaturity: [60, 80], germinationRate: 0.8, frostTender: true }),
  veg({ id: 'beet', name: 'Beets', family: 'Amaranthaceae', windows: [w('S', '01-01', '03-01'), w('S', '09-01', '12-15')], spacingIn: 3, daysToMaturity: [50, 70], germinationRate: 0.75, heatSensitive: true, tips: 'Each seed is a cluster; thin to one seedling.' }),
  veg({ id: 'blackeyed-pea', name: 'Black-eyed peas', family: 'Fabaceae', windows: [w('S', '04-01', '08-15')], spacingIn: 4, daysToMaturity: [60, 90], germinationRate: 0.8, frostTender: true, tips: 'One of the few crops that thrives in summer heat.' }),
  veg({ id: 'bok-choy', name: 'Bok choy', family: 'Brassicaceae', windows: [w('S', '01-01', '02-15'), w('S', '08-15', '12-15')], spacingIn: 8, daysToMaturity: [45, 60], germinationRate: 0.85, heatSensitive: true }),
  veg({ id: 'broccoli', name: 'Broccoli', family: 'Brassicaceae', windows: [w('T/S', '01-01'), w('T', '01-15'), w('S', '08-15', '09-01'), w('T/S', '09-15', '12-15')], spacingIn: 18, daysToMaturity: [60, 90], germinationRate: 0.85, heatSensitive: true, startIndoorsWeeks: 6 }),
  veg({ id: 'brussels-sprouts', name: 'Brussels sprouts', family: 'Brassicaceae', windows: [w('S', '08-15'), w('T/S', '09-01', '11-01')], spacingIn: 24, daysToMaturity: [90, 110], germinationRate: 0.85, heatSensitive: true, startIndoorsWeeks: 6 }),
  veg({ id: 'cabbage', name: 'Cabbage', family: 'Brassicaceae', windows: [w('T/S', '01-01'), w('T', '01-15'), w('S', '08-15', '09-01'), w('T/S', '09-15', '12-15')], spacingIn: 18, daysToMaturity: [70, 100], germinationRate: 0.85, heatSensitive: true, startIndoorsWeeks: 6 }),
  veg({ id: 'cabbage-chinese', name: 'Cabbage, Chinese', family: 'Brassicaceae', windows: [w('T/S', '01-01'), w('T', '01-15'), w('S', '08-15', '09-01'), w('T/S', '09-15', '12-15')], spacingIn: 12, daysToMaturity: [50, 80], germinationRate: 0.85, heatSensitive: true, startIndoorsWeeks: 5 }),
  veg({ id: 'carrot', name: 'Carrots', family: 'Apiaceae', windows: [w('S', '01-01', '04-15'), w('S', '08-01', '12-15')], spacingIn: 2, daysToMaturity: [60, 80], germinationRate: 0.6, heatSensitive: true, tips: 'Keep the surface moist until sprouts appear (1 to 3 weeks).' }),
  veg({ id: 'cauliflower', name: 'Cauliflower', family: 'Brassicaceae', windows: [w('T/S', '01-01'), w('T', '01-15'), w('S', '08-15'), w('T/S', '09-01', '12-15')], spacingIn: 18, daysToMaturity: [60, 90], germinationRate: 0.8, heatSensitive: true, startIndoorsWeeks: 6 }),
  veg({ id: 'celery', name: 'Celery', family: 'Apiaceae', windows: [w('S', '08-15', '09-01'), w('T/S', '09-15', '12-15')], spacingIn: 8, daysToMaturity: [100, 130], germinationRate: 0.6, heatSensitive: true, startIndoorsWeeks: 10 }),
  veg({ id: 'chard', name: 'Chard', family: 'Amaranthaceae', windows: [w('T/S', '01-01', '01-15'), w('S', '08-15', '09-01'), w('T/S', '09-15', '12-15')], spacingIn: 12, daysToMaturity: [50, 60], germinationRate: 0.75, startIndoorsWeeks: 4 }),
  veg({ id: 'collards', name: 'Collard greens', family: 'Brassicaceae', windows: [w('S', '01-01', '02-15'), w('S', '08-15'), w('S', '09-15', '12-15')], spacingIn: 18, daysToMaturity: [60, 80], germinationRate: 0.85 }),
  veg({ id: 'corn', name: 'Corn, sweet', family: 'Poaceae', windows: [w('S', '02-15', '04-01'), w('S', '07-15', '08-15')], spacingIn: 12, daysToMaturity: [70, 90], germinationRate: 0.8, frostTender: true, tips: 'Plant in blocks of at least 4 rows for pollination.' }),
  veg({ id: 'cucumber', name: 'Cucumbers', family: 'Cucurbitaceae', windows: [w('S', '02-15', '04-15'), w('S', '08-15', '10-01')], spacingIn: 12, daysToMaturity: [50, 70], germinationRate: 0.85, frostTender: true }),
  veg({ id: 'cucumber-armenian', name: 'Cucumbers, Armenian', family: 'Cucurbitaceae', windows: [w('S', '02-15', '07-01')], spacingIn: 18, daysToMaturity: [55, 70], germinationRate: 0.85, frostTender: true, tips: 'Handles heat far better than standard cucumbers.' }),
  veg({ id: 'eggplant', name: 'Eggplant', family: 'Solanaceae', windows: [w('T', '03-01', '03-15')], spacingIn: 24, daysToMaturity: [70, 85], germinationRate: 0.7, frostTender: true, startIndoorsWeeks: 8 }),
  veg({ id: 'endive', name: 'Endive', family: 'Asteraceae', windows: [w('S', '01-01', '01-15'), w('S', '09-01', '12-15')], spacingIn: 10, daysToMaturity: [80, 100], germinationRate: 0.8, heatSensitive: true }),
  veg({ id: 'garlic', name: 'Garlic', family: 'Amaryllidaceae', windows: [w('X', '10-01', '10-15')], spacingIn: 6, daysToMaturity: [210, 240], germinationRate: 0.9, tips: 'Plant cloves pointy end up, 2 inches deep. Harvest in May when lower leaves brown.' }),
  veg({ id: 'kale', name: 'Kale', family: 'Brassicaceae', windows: [w('S', '08-15', '12-15')], spacingIn: 15, daysToMaturity: [55, 75], germinationRate: 0.85, heatSensitive: true }),
  veg({ id: 'kohlrabi', name: 'Kohlrabi', family: 'Brassicaceae', windows: [w('T', '01-01', '02-01'), w('S', '08-15', '10-01'), w('T/S', '11-01', '12-01'), w('T', '12-01', '12-15')], spacingIn: 6, daysToMaturity: [45, 60], germinationRate: 0.85, heatSensitive: true, startIndoorsWeeks: 5 }),
  veg({ id: 'leek', name: 'Leeks', family: 'Amaryllidaceae', windows: [w('S', '01-01', '01-15'), w('S', '08-15', '10-01')], spacingIn: 6, daysToMaturity: [100, 130], germinationRate: 0.7 }),
  veg({ id: 'lettuce-head', name: 'Lettuce, head', family: 'Asteraceae', windows: [w('T/S', '01-01', '01-15'), w('T', '02-01'), w('S', '08-15', '09-01'), w('T/S', '09-15', '12-15')], spacingIn: 12, daysToMaturity: [65, 85], germinationRate: 0.8, heatSensitive: true, startIndoorsWeeks: 4 }),
  veg({ id: 'lettuce-leaf', name: 'Lettuce, leaf', family: 'Asteraceae', windows: [w('T/S', '01-01', '02-01'), w('T', '02-15'), w('S', '08-15', '09-01'), w('T/S', '09-15', '12-15')], spacingIn: 8, daysToMaturity: [40, 55], germinationRate: 0.8, heatSensitive: true, startIndoorsWeeks: 4, tips: 'Bolts and turns bitter once days pass 85°F.' }),
  veg({ id: 'melon', name: 'Melons, cantaloupe and honeydew', family: 'Cucurbitaceae', windows: [w('S', '02-15', '07-01')], spacingIn: 24, daysToMaturity: [75, 95], germinationRate: 0.8, frostTender: true }),
  veg({ id: 'watermelon', name: 'Watermelon', family: 'Cucurbitaceae', windows: [w('S', '02-15', '03-15')], spacingIn: 36, daysToMaturity: [80, 100], germinationRate: 0.8, frostTender: true }),
  veg({ id: 'mustard', name: 'Mustard greens', family: 'Brassicaceae', windows: [w('S', '01-01', '02-15'), w('S', '08-15', '12-15')], spacingIn: 6, daysToMaturity: [30, 50], germinationRate: 0.85, heatSensitive: true }),
  veg({ id: 'okra', name: 'Okra', family: 'Malvaceae', windows: [w('S', '02-15', '04-15')], spacingIn: 15, daysToMaturity: [55, 65], germinationRate: 0.7, frostTender: true, tips: 'Thrives in summer heat; soak seed overnight before sowing.' }),
  veg({ id: 'onion-bulb', name: 'Onions, bulb', family: 'Amaryllidaceae', windows: [w('X', '01-01', '02-01'), w('S', '10-01', '11-15'), w('X', '12-01', '12-15')], spacingIn: 4, daysToMaturity: [100, 150], germinationRate: 0.7, tips: 'Choose short-day varieties for the low desert.' }),
  veg({ id: 'onion-green', name: 'Onions, green', family: 'Amaryllidaceae', windows: [w('S', '01-01', '04-15'), w('S', '08-01', '12-15')], spacingIn: 2, daysToMaturity: [50, 70], germinationRate: 0.7 }),
  veg({ id: 'shallot', name: 'Shallots', family: 'Amaryllidaceae', windows: [w('X', '07-01', '07-15')], spacingIn: 6, daysToMaturity: [90, 120], germinationRate: 0.9 }),
  veg({ id: 'parsnip', name: 'Parsnips', family: 'Apiaceae', windows: [w('S', '09-01', '11-15')], spacingIn: 4, daysToMaturity: [100, 130], germinationRate: 0.5, heatSensitive: true }),
  veg({ id: 'peanut', name: 'Peanuts', family: 'Fabaceae', windows: [w('S', '03-15', '04-15')], spacingIn: 8, daysToMaturity: [110, 140], germinationRate: 0.75, frostTender: true }),
  veg({ id: 'pea', name: 'Peas', family: 'Fabaceae', windows: [w('S', '01-01', '02-15'), w('S', '09-15', '12-01')], spacingIn: 3, daysToMaturity: [55, 70], germinationRate: 0.8, heatSensitive: true }),
  veg({ id: 'pepper', name: 'Peppers', family: 'Solanaceae', windows: [w('T', '02-15', '03-15'), w('T', '07-01', '07-15')], spacingIn: 18, daysToMaturity: [60, 90], germinationRate: 0.7, frostTender: true, startIndoorsWeeks: 8, tips: 'Afternoon shade cloth in summer prevents sunscald.' }),
  veg({ id: 'potato', name: 'Potatoes', family: 'Solanaceae', windows: [w('S', '01-01', '03-01')], spacingIn: 12, daysToMaturity: [90, 120], germinationRate: 0.9, frostTender: true, tips: 'Plant seed potato pieces; harvest before June heat.' }),
  veg({ id: 'sweet-potato', name: 'Sweet potatoes', family: 'Convolvulaceae', windows: [w('T', '03-01', '06-15')], spacingIn: 15, daysToMaturity: [100, 150], germinationRate: 0.9, frostTender: true, tips: 'Plant slips; loves summer heat.' }),
  veg({ id: 'pumpkin', name: 'Pumpkin', family: 'Cucurbitaceae', windows: [w('S', '03-01', '03-15'), w('S', '07-01', '08-01')], spacingIn: 48, daysToMaturity: [90, 120], germinationRate: 0.8, frostTender: true }),
  veg({ id: 'radish', name: 'Radishes', family: 'Brassicaceae', windows: [w('S', '01-01', '04-15'), w('S', '09-01', '12-15')], spacingIn: 2, daysToMaturity: [22, 35], germinationRate: 0.85, heatSensitive: true }),
  veg({ id: 'rutabaga', name: 'Rutabagas', family: 'Brassicaceae', windows: [w('S', '01-01', '01-15'), w('S', '09-01', '12-15')], spacingIn: 6, daysToMaturity: [80, 100], germinationRate: 0.8, heatSensitive: true }),
  veg({ id: 'spinach', name: 'Spinach', family: 'Amaranthaceae', windows: [w('S', '01-01', '02-15'), w('S', '09-01', '12-15')], spacingIn: 4, daysToMaturity: [40, 50], germinationRate: 0.7, heatSensitive: true }),
  veg({ id: 'squash-summer', name: 'Squash, summer', family: 'Cucurbitaceae', windows: [w('S', '02-15', '04-01'), w('S', '08-15', '09-01')], spacingIn: 24, daysToMaturity: [45, 60], germinationRate: 0.85, frostTender: true }),
  veg({ id: 'squash-winter', name: 'Squash, winter', family: 'Cucurbitaceae', windows: [w('S', '03-01', '03-15'), w('S', '07-01', '08-01')], spacingIn: 36, daysToMaturity: [80, 110], germinationRate: 0.85, frostTender: true }),
  veg({ id: 'sunflower', name: 'Sunflower', family: 'Asteraceae', windows: [w('S', '02-01', '07-15')], spacingIn: 18, daysToMaturity: [70, 100], germinationRate: 0.85, frostTender: true }),
  veg({ id: 'tomato', name: 'Tomatoes', family: 'Solanaceae', windows: [w('T', '02-15', '03-15'), w('T', '07-15', '08-01')], spacingIn: 24, daysToMaturity: [60, 85], germinationRate: 0.8, frostTender: true, heatSensitive: true, startIndoorsWeeks: 7, tips: 'Fruit stops setting above about 95°F; pick early varieties for spring.' }),
  veg({ id: 'turnip', name: 'Turnips', family: 'Brassicaceae', windows: [w('S', '01-01', '02-15'), w('S', '08-15', '12-15')], spacingIn: 4, daysToMaturity: [40, 60], germinationRate: 0.85, heatSensitive: true }),
  // Herbs not on the extension calendar: cool-season general guidance.
  veg({ id: 'cilantro', name: 'Cilantro', kind: 'herb', family: 'Apiaceae', windows: [w('S', '09-15', '02-15')], spacingIn: 6, daysToMaturity: [45, 70], germinationRate: 0.7, heatSensitive: true, tips: 'Bolts fast in heat; sow every 3 weeks.' }),
  veg({ id: 'parsley', name: 'Parsley', kind: 'herb', family: 'Apiaceae', windows: [w('S', '09-15', '02-15')], spacingIn: 8, daysToMaturity: [70, 90], germinationRate: 0.6, heatSensitive: true }),
  veg({ id: 'dill', name: 'Dill', kind: 'herb', family: 'Apiaceae', windows: [w('S', '09-15', '02-15')], spacingIn: 10, daysToMaturity: [40, 60], germinationRate: 0.65, heatSensitive: true }),
].map((p) => withTraits({ ...p, care: p.care ?? [VEGETABLE_WATER] }));

const CITRUS_CARE: CareRule[] = [
  { task: 'feed', onDates: ['02-14', '05-25', '09-01'], note: 'Arizona citrus rule: feed around Valentine\'s Day, Memorial Day and Labor Day.' },
  { task: 'water', everyDaysCool: 21, everyDaysHot: 10, note: 'Deep water to 3 feet; adjust for tree age.' },
];

function perennial(
  id: string,
  name: string,
  kind: 'landscape' | 'fruit',
  family: PlantFamily,
  opts: Partial<PlantSpecies> = {},
): PlantSpecies {
  return {
    id,
    name,
    kind,
    family,
    annual: false,
    windows: [],
    frostTender: false,
    heatSensitive: false,
    care: [{ task: 'water', everyDaysCool: 21, everyDaysHot: 7 }],
    ...opts,
  };
}

export const LANDSCAPE: PlantSpecies[] = [
  perennial('citrus', 'Citrus (orange, lemon, grapefruit)', 'fruit', 'Other', { frostTender: true, care: CITRUS_CARE, tips: 'Cover young trees and lemons and limes below 30°F.' }),
  perennial('fig', 'Fig', 'fruit', 'Other', { care: [{ task: 'water', everyDaysCool: 21, everyDaysHot: 7 }, { task: 'prune', onDates: ['01-15'] }] }),
  perennial('pomegranate', 'Pomegranate', 'fruit', 'Other', { care: [{ task: 'water', everyDaysCool: 21, everyDaysHot: 10 }, { task: 'prune', onDates: ['01-15'] }] }),
  perennial('stone-fruit', 'Low-chill stone fruit (peach, plum, apricot)', 'fruit', 'Other', { care: [{ task: 'water', everyDaysCool: 14, everyDaysHot: 7 }, { task: 'prune', onDates: ['01-10'] }, { task: 'feed', onDates: ['02-15'] }] }),
  perennial('grape', 'Grape', 'fruit', 'Other', { care: [{ task: 'water', everyDaysCool: 21, everyDaysHot: 7 }, { task: 'prune', onDates: ['01-15'] }] }),
  perennial('rosemary', 'Rosemary', 'landscape', 'Lamiaceae', { kind: 'herb', care: [{ task: 'water', everyDaysCool: 30, everyDaysHot: 10 }] }),
  perennial('oregano', 'Oregano', 'landscape', 'Lamiaceae', { kind: 'herb', care: [{ task: 'water', everyDaysCool: 14, everyDaysHot: 4 }] }),
  perennial('thyme', 'Thyme', 'landscape', 'Lamiaceae', { kind: 'herb', care: [{ task: 'water', everyDaysCool: 14, everyDaysHot: 4 }] }),
  perennial('mint', 'Mint', 'landscape', 'Lamiaceae', { kind: 'herb', care: [{ task: 'water', everyDaysCool: 4, everyDaysHot: 1 }], tips: 'Grow in a pot; it spreads aggressively.' }),
  perennial('texas-sage', 'Texas sage', 'landscape', 'Other', { care: [{ task: 'water', everyDaysCool: 30, everyDaysHot: 14 }] }),
  perennial('red-yucca', 'Red yucca', 'landscape', 'Asparagaceae', { care: [{ task: 'water', everyDaysCool: 45, everyDaysHot: 21 }] }),
  perennial('agave', 'Agave', 'landscape', 'Asparagaceae', { care: [{ task: 'water', everyDaysCool: 60, everyDaysHot: 21 }] }),
  perennial('aloe', 'Aloe', 'landscape', 'Other', { frostTender: true, care: [{ task: 'water', everyDaysCool: 30, everyDaysHot: 14 }] }),
  perennial('bougainvillea', 'Bougainvillea', 'landscape', 'Other', { frostTender: true, care: [{ task: 'water', everyDaysCool: 21, everyDaysHot: 7 }, { task: 'prune', onDates: ['03-15'] }] }),
  perennial('lantana', 'Lantana', 'landscape', 'Other', { frostTender: true, care: [{ task: 'water', everyDaysCool: 21, everyDaysHot: 7 }, { task: 'prune', onDates: ['03-01'] }] }),
  perennial('desert-marigold', 'Desert marigold', 'landscape', 'Asteraceae', { care: [{ task: 'water', everyDaysCool: 30, everyDaysHot: 14 }] }),
  perennial('penstemon', 'Penstemon', 'landscape', 'Other', { care: [{ task: 'water', everyDaysCool: 30, everyDaysHot: 10 }] }),
  perennial('palo-verde', 'Palo verde', 'landscape', 'Fabaceae', { care: [{ task: 'water', everyDaysCool: 45, everyDaysHot: 21 }] }),
  perennial('mesquite', 'Mesquite', 'landscape', 'Fabaceae', { care: [{ task: 'water', everyDaysCool: 45, everyDaysHot: 21 }] }),
  perennial('desert-willow', 'Desert willow', 'landscape', 'Other', { care: [{ task: 'water', everyDaysCool: 30, everyDaysHot: 14 }] }),
  perennial('rose', 'Rose', 'landscape', 'Other', { care: [{ task: 'water', everyDaysCool: 7, everyDaysHot: 3 }, { task: 'prune', onDates: ['01-15'] }, { task: 'feed', onDates: ['02-15', '09-15'] }] }),
  perennial('cactus', 'Cactus (other)', 'landscape', 'Other', { care: [{ task: 'water', everyDaysCool: 60, everyDaysHot: 21 }] }),
  perennial('landscape-other', 'Other landscape plant', 'landscape', 'Other'),
].map(withTraits);

function houseplant(id: string, name: string, waterCool: number, waterHot: number, tips?: string): PlantSpecies {
  return {
    id,
    name,
    kind: 'houseplant',
    family: 'Other',
    annual: false,
    windows: [],
    frostTender: true,
    heatSensitive: false,
    care: [
      { task: 'water', everyDaysCool: waterCool, everyDaysHot: waterHot, note: 'Water when the top inch of soil is dry.' },
      { task: 'feed', everyDaysCool: 60, everyDaysHot: 30 },
      { task: 'repot', everyDaysCool: 730, everyDaysHot: 730 },
    ],
    tips,
  };
}

export const HOUSEPLANTS: PlantSpecies[] = [
  houseplant('pothos', 'Pothos', 10, 7),
  houseplant('snake-plant', 'Snake plant', 28, 14, 'Overwatering is the main risk.'),
  houseplant('zz-plant', 'ZZ plant', 28, 14),
  houseplant('monstera', 'Monstera', 10, 7),
  houseplant('philodendron', 'Philodendron', 10, 7),
  houseplant('peace-lily', 'Peace lily', 7, 5, 'Droops when thirsty and recovers fast.'),
  houseplant('spider-plant', 'Spider plant', 10, 7),
  houseplant('fiddle-leaf-fig', 'Fiddle leaf fig', 10, 7, 'Hates being moved; keep in bright, steady light.'),
  houseplant('rubber-plant', 'Rubber plant', 10, 7),
  houseplant('succulent-indoor', 'Succulents (indoor)', 21, 14),
  houseplant('orchid', 'Orchid', 10, 7),
  houseplant('houseplant-other', 'Other house plant', 10, 7),
];

export const ALL_PLANTS: PlantSpecies[] = [...VEGETABLES, ...LANDSCAPE, ...HOUSEPLANTS];

const BY_ID = new Map(ALL_PLANTS.map((p) => [p.id, p]));

export function getPlant(id: string): PlantSpecies | undefined {
  return BY_ID.get(id);
}
