import type { CareTask, EventType, PlantKind, PlantingMethod, SpotType, Sun } from './domain/types';

export const SPOT_TYPE_LABEL: Record<SpotType, string> = {
  bed: 'Vegetable bed',
  landscape: 'Landscape area',
  container: 'Containers',
  indoor: 'Indoor room',
};

export const SUN_LABEL: Record<Sun, string> = {
  full: 'Full sun',
  part: 'Part shade',
  shade: 'Shade',
};

export const KIND_LABEL: Record<PlantKind, string> = {
  vegetable: 'Vegetables',
  herb: 'Herbs',
  fruit: 'Fruit',
  landscape: 'Landscape',
  houseplant: 'House plants',
};

export const METHOD_LABEL: Record<PlantingMethod | 'existing', string> = {
  S: 'Seed',
  T: 'Transplant',
  X: 'Sets or cloves',
  existing: 'Already growing',
};

export const EVENT_LABEL: Record<EventType, string> = {
  water: 'Watered',
  feed: 'Fed',
  prune: 'Pruned',
  repot: 'Repotted',
  mulch: 'Mulched',
  check: 'Checked',
  harvest: 'Harvested',
  pest: 'Pest or problem',
  note: 'Note',
  sow: 'Sowed',
  transplant: 'Transplanted',
};

export const CARE_LABEL: Record<CareTask, string> = {
  water: 'Water',
  feed: 'Feed',
  prune: 'Prune',
  repot: 'Repot',
  mulch: 'Mulch',
  check: 'Check',
};
