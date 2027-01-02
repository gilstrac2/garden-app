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
  /** Full-grown height in feet, off a trellis. */
  heightFt?: number;
  /** Climbs, or crops better when trained up a support. */
  climbs?: boolean;
  /** Hours of direct sun a day for a good crop. */
  sunHours?: number;
  /** Weeks of picking after the first harvest, before the space frees up. */
  harvestWeeks?: number;
  /** Weeks between repeat sowings, for crops worth sowing in rounds. */
  repeatWeeks?: number;
}

export type SpotType = 'bed' | 'landscape' | 'container' | 'indoor';
export type Sun = 'full' | 'part' | 'shade';

/** Clock times as "HH:MM", 24-hour. */
export interface SunWindow {
  from: string;
  to: string;
}

/** How a drip-irrigated spot is plumbed, used to work out run times. */
export interface WaterSystem {
  kind: 'garden-grid' | 'drip-tape' | 'other';
  /** Drip tape: number of parallel lines and the length of each. */
  lines?: number;
  lineFt?: number;
  emitterIn?: number;
  /** Gallons per hour from one emitter. */
  emitterGph?: number;
  /** Flow of the whole spot measured at the tap; replaces the calculated flow. */
  measuredGpm?: number;
}

/** Bed corners in the photo as shares of its width and height: top left, top right, bottom right, bottom left. */
export interface MapPhoto {
  photoId: string;
  corners: [number, number][];
}

/** A climbing support on a bed edge, or a line inside the bed. */
export interface Trellis {
  id: string;
  /** `across` runs left to right and `down` top to bottom, in square number `at` (from 1). */
  line: 'top' | 'bottom' | 'left' | 'right' | 'across' | 'down';
  at?: number;
  heightFt: number;
}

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
  /** Direct sun in the cool season (October to April) and hot season (May to September). */
  sunCool?: SunWindow;
  sunHot?: SunWindow;
  /** Compass direction the top of the bed map points to, in degrees from north. */
  topFacing?: number;
  water?: WaterSystem;
  trellises?: Trellis[];
  /** Photo or sketch shown under the bed map. */
  mapPhoto?: MapPhoto;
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
  /** One-foot squares it fills on the bed map, as "column,row" from 0. */
  cells?: string[];
  notes?: string;
}

/** Seeds of one crop started together in a tray, tracked until they go in a bed. */
export interface Seedling extends Owned {
  id: string;
  /** Tray label; batches with the same label are shown together. */
  tray: string;
  plantId: string;
  variety?: string;
  sownOn: string;
  seeds: number;
  /** Seedlings alive now. Unset until the first count. */
  alive?: number;
  /** Plants already moved to beds. */
  transplanted: number;
  /** Bed it is meant for. */
  spotId?: string;
  status: PlantingStatus;
  endedOn?: string;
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
