/** Month and day as "MM-DD", with no year. */
export type MonthDay = string;

export type PlantKind = 'vegetable' | 'herb' | 'fruit' | 'landscape' | 'houseplant';

export type PlantFamily =
  | 'Solanaceae'
  | 'Brassicaceae'
  | 'Cucurbitaceae'
  | 'Fabaceae'
  | 'Amaryllidaceae'
  | 'Apiaceae'
  | 'Amaranthaceae'
  | 'Asteraceae'
  | 'Malvaceae'
  | 'Poaceae'
  | 'Convolvulaceae'
  | 'Lamiaceae'
  | 'Asparagaceae'
  | 'Other';

/**
 * How a crop goes in the ground, using the extension calendar's codes:
 * S = direct-sown seed, T = transplant, X = sets or cloves.
 */
export type PlantingMethod = 'S' | 'T' | 'X';

/**
 * One planting window. `from` and `to` are the half-month columns of the
 * University of Arizona Maricopa County calendar: "01-01" means the first half
 * of January, "01-15" the second half. A window runs from the start of `from`
 * to the end of the half-month that `to` names.
 */
export interface PlantingWindow {
  methods: PlantingMethod[];
  from: MonthDay;
  to: MonthDay;
}

/** A care task that repeats, either every N days or on set calendar dates. */
export interface CareRule {
  task: CareTask;
  /** Days between tasks in the cool season (October to April). */
  everyDaysCool?: number;
  /** Days between tasks in the hot season (May to September). */
  everyDaysHot?: number;
  /** Fixed dates each year, such as citrus feeding. */
  onDates?: MonthDay[];
  note?: string;
}

export type CareTask = 'water' | 'feed' | 'prune' | 'repot' | 'mulch' | 'check';

export interface PlantSpecies {
  id: string;
  name: string;
  kind: PlantKind;
  family: PlantFamily;
  /** Annual crops take part in rotation; perennials do not. */
  annual: boolean;
  /** Low-desert planting windows. Empty for landscape and house plants. */
  windows: PlantingWindow[];
  /** Weeks to grow transplants indoors before they go out. */
  startIndoorsWeeks?: number;
  /** In-row spacing in inches. */
  spacingIn?: number;
  /** Days from sowing (or transplanting, for T crops) to first harvest. */
  daysToMaturity?: [number, number];
  /** Typical germination rate, 0 to 1. */
  germinationRate?: number;
  /** Damaged at or below 32°F. */
  frostTender: boolean;
  /** Struggles at or above 100°F. */
  heatSensitive: boolean;
  care?: CareRule[];
  tips?: string;
}

export type SpotType = 'bed' | 'landscape' | 'container' | 'indoor';
export type Sun = 'full' | 'part' | 'shade';

/** Fields every stored record carries, so family sharing can be added later. */
export interface Owned {
  householdId: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Spot extends Owned {
  id: string;
  name: string;
  type: SpotType;
  sun: Sun;
  /** Drip-irrigated spots get no watering reminders. */
  irrigation: 'drip' | 'hand';
  widthFt?: number;
  lengthFt?: number;
  notes?: string;
  archived?: boolean;
}

export type PlantingStatus = 'active' | 'done';

export interface Planting extends Owned {
  id: string;
  spotId: string;
  plantId: string;
  variety?: string;
  count: number;
  /** ISO date (YYYY-MM-DD). */
  plantedOn: string;
  method: PlantingMethod | 'existing';
  status: PlantingStatus;
  endedOn?: string;
  /** Overrides the library watering interval, in days. */
  waterEveryDays?: number;
  notes?: string;
}

export type EventType =
  | 'water'
  | 'feed'
  | 'prune'
  | 'repot'
  | 'mulch'
  | 'check'
  | 'harvest'
  | 'pest'
  | 'note'
  | 'sow'
  | 'transplant';

export interface GardenEvent extends Owned {
  id: string;
  plantingId?: string;
  spotId?: string;
  type: EventType;
  /** ISO date (YYYY-MM-DD). */
  date: string;
  quantity?: number;
  unit?: string;
  notes?: string;
  photoIds?: string[];
}

export interface Photo {
  id: string;
  blob: Blob;
  createdAt: string;
}

export interface PrepCheck {
  /** `${spotId}:${checklistId}:${year}:${itemIndex}` */
  id: string;
  doneOn: string;
}

export interface Location {
  name: string;
  latitude: number;
  longitude: number;
  timezone: string;
  /** Average last spring frost. */
  lastFrost: MonthDay;
  /** Average first fall frost. */
  firstFrost: MonthDay;
}
