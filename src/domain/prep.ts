import { parseISODate } from './dates';
import type { SpotType } from './types';

export interface PrepChecklist {
  id: 'fall' | 'spring' | 'summer-rest';
  title: string;
  /** Months (1 to 12) when the checklist shows on the Today screen. */
  months: number[];
  spotTypes: SpotType[];
  items: string[];
}

/** Low-desert bed preparation, based on common University of Arizona Extension guidance. */
export const PREP_CHECKLISTS: PrepChecklist[] = [
  {
    id: 'fall',
    title: 'Prepare for fall planting',
    months: [8, 9],
    spotTypes: ['bed', 'container'],
    items: [
      'Pull spent summer crops; compost healthy plants only',
      'Mix 2 to 3 inches of compost into the top 6 to 8 inches',
      'Add phosphorus (desert soils are often low) per a soil test or the bag rate',
      'Flush salts with one long, deep watering',
      'Check drip emitters for clogs and set timers for cooler weather',
      'Take down summer shade cloth once highs stay under 100°F',
    ],
  },
  {
    id: 'spring',
    title: 'Prepare for spring planting',
    months: [1, 2],
    spotTypes: ['bed', 'container'],
    items: [
      'Clear finished winter crops and weeds',
      'Mix 2 inches of compost into the top 6 inches',
      'Plan this bed\'s crop family against its rotation history',
      'Check drip lines and add emitters for new transplants',
      'Have frost cloth ready until late February',
      'Line up 30 to 50% shade cloth to install by early May',
    ],
  },
  {
    id: 'summer-rest',
    title: 'Rest and solarize empty beds',
    months: [6, 7],
    spotTypes: ['bed'],
    items: [
      'Water the empty bed deeply',
      'Cover with clear plastic, edges buried, for 4 to 6 weeks',
      'Or plant a heat-loving cover crop such as black-eyed peas',
      'Mulch around landscape plants to keep roots cool',
    ],
  },
];

export function activeChecklists(today: string): PrepChecklist[] {
  const month = parseISODate(today).getUTCMonth() + 1;
  return PREP_CHECKLISTS.filter((c) => c.months.includes(month));
}

export function prepCheckId(spotId: string, checklistId: string, year: number, index: number): string {
  return `${spotId}:${checklistId}:${year}:${index}`;
}
