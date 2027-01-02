import { describe, expect, it } from 'vitest';
import { bedSize, placementAdvice, plantsInSquares, sideFacing, squaresFor, trellisCells } from './layout';
import { bedPlan, cropRounds } from './plan';
import { ALL_PLANTS, getPlant } from './plants';
import { seedlingDates } from './seedlings';
import { cornersValid, squareToPhoto, type Point } from './rectify';
import { heightOn, shadedCells, shadeNotes, sunNotes, sunPosition, windowHours } from './sun';
import type { Location, Planting, Spot } from './types';
import { flowGpm, PHOENIX_ETO_IN, TAPE_DEFAULTS, waterPlan } from './water';
import { fetchForecast } from './weather';

const owned = { householdId: 'h', createdBy: 'u', createdAt: '', updatedAt: '' };
const loc: Location = { name: '', latitude: 33.37, longitude: -111.74, timezone: 'America/Phoenix', lastFrost: '02-24', firstFrost: '11-29' };
const bed: Spot = { id: 'b', name: 'Bed', type: 'bed', sun: 'full', irrigation: 'drip', widthFt: 4, lengthFt: 8, topFacing: 0, ...owned };
const planting = (p: Partial<Planting> & { id: string; plantId: string; plantedOn: string }): Planting => ({
  spotId: 'b', count: 1, method: 'S', status: 'active', ...owned, ...p,
});

describe('watering', () => {
  it('works out drip tape flow from emitters', () => {
    // 4 lines x 8 ft x 2 emitters per ft = 64 emitters at 0.79 GPH = 50.56 GPH.
    const gpm = flowGpm({ kind: 'drip-tape', lines: 4, lineFt: 8, ...TAPE_DEFAULTS }, 4, 8);
    expect(gpm).toBeCloseTo(50.56 / 60, 5);
  });

  it('uses the Garden Grid table either way round, and a measured flow over both', () => {
    expect(flowGpm({ kind: 'garden-grid' }, 4, 8)).toBeCloseTo(2.125);
    expect(flowGpm({ kind: 'garden-grid' }, 8, 4)).toBeCloseTo(2.125);
    expect(flowGpm({ kind: 'garden-grid' }, 5, 10)).toBeCloseTo(3.3);
    expect(flowGpm({ kind: 'garden-grid', measuredGpm: 1.5 }, 4, 8)).toBe(1.5);
    expect(flowGpm({ kind: 'other' }, 4, 8)).toBeNull();
  });

  it('gives a run time that delivers the gallons it says', () => {
    const spot: Spot = { ...bed, water: { kind: 'drip-tape', lines: 4, lineFt: 8, ...TAPE_DEFAULTS } };
    const grown = [planting({ id: 't', plantId: 'okra', plantedOn: '2027-03-01' })];
    const june = waterPlan(spot, grown, '2027-06-15')!;
    expect(june.source).toBe('average');
    expect(june.everyDays).toBe(1);
    // 0.34 in x 1.05 x 32 sq ft x 0.623 / 0.75
    expect(june.gallons).toBeCloseTo(PHOENIX_ETO_IN[5] * 1.05 * 32 * 0.623 / 0.75, 5);
    expect(june.minutes).toBe(Math.round(june.gallons / june.gpm!));
    expect(waterPlan(spot, [], '2027-01-15')!.everyDays).toBe(4);
  });

  it('uses the forecast when it has water-use figures, and waters sprouting seeds daily', () => {
    const days = Array.from({ length: 7 }, (_, i) => ({ date: `2027-01-1${i}`, minF: 40, maxF: 65, windMph: 5, et0In: 0.1 }));
    const plan = waterPlan(bed, [planting({ id: 'c', plantId: 'carrot', plantedOn: '2027-01-08' })], '2027-01-10', days)!;
    expect(plan).toMatchObject({ source: 'forecast', everyDays: 1, seedlings: true, minutes: null });
    expect(plan.inchesPerDay).toBeCloseTo(0.06);
  });

  it('reads water use in inches whichever unit the forecast sends', async () => {
    const reply = (unit: string, v: number) =>
      (async () =>
        new Response(
          JSON.stringify({
            daily_units: { et0_fao_evapotranspiration: unit },
            daily: { time: ['2027-01-01'], temperature_2m_max: [60], temperature_2m_min: [40], wind_speed_10m_max: [5], et0_fao_evapotranspiration: [v] },
          }),
        )) as unknown as typeof fetch;
    expect((await fetchForecast(loc, reply('mm', 2.54))).days[0].et0In).toBeCloseTo(0.1);
    expect((await fetchForecast(loc, reply('inch', 0.1))).days[0].et0In).toBeCloseTo(0.1);
  });
});

describe('bed layout', () => {
  it('counts plants by square', () => {
    expect(bedSize(bed)).toEqual({ cols: 4, rows: 8 });
    expect(plantsInSquares(1, 4)).toBe(9);
    expect(plantsInSquares(4, 24)).toBe(1);
    expect(squaresFor(2, 24)).toBe(8);
  });

  it('finds trellis squares on sides and inside the bed', () => {
    const size = { cols: 2, rows: 3 };
    expect(trellisCells({ id: '', line: 'right', heightFt: 6 }, size)).toEqual(['1,0', '1,1', '1,2']);
    expect(trellisCells({ id: '', line: 'across', at: 2, heightFt: 6 }, size)).toEqual(['0,1', '1,1']);
  });

  it('puts tall crops on the side that faces north', () => {
    expect(sideFacing(0, 90)).toBe('left');
    expect(sideFacing(270, 0)).toBe('left');
    expect(placementAdvice(getPlant('okra')!, { ...bed, topFacing: 180 })).toContain('bottom (north)');
    expect(placementAdvice(getPlant('radish')!, bed)).toBeNull();
  });
});

describe('sun and shade', () => {
  it('matches known sun angles for Gilbert', () => {
    // Solar noon elevation = 90 - latitude +/- 23.44; clock time is about 12:30 in Arizona.
    const june = sunPosition(loc, '2027-06-21', 12.5);
    expect(june.elevation).toBeCloseTo(80.1, 0);
    const dec = sunPosition(loc, '2027-12-21', 12.42);
    expect(dec.elevation).toBeCloseTo(33.2, 0);
    expect(Math.abs(dec.azimuth - 180)).toBeLessThan(2);
    expect(sunPosition(loc, '2027-06-21', 17).azimuth).toBeGreaterThan(270);
  });

  it('splits sun hours at noon', () => {
    expect(windowHours({ from: '07:30', to: '14:00' })).toEqual({ total: 6.5, morning: 4.5, afternoon: 2 });
  });

  it('warns when a spot is short of sun in the crop\'s season', () => {
    const shady: Spot = { ...bed, sunCool: { from: '09:00', to: '13:00' }, sunHot: { from: '07:00', to: '18:00' } };
    const notes = sunNotes(getPlant('tomato')!, shady, '2027-02-20');
    expect(notes[0]).toContain('gets 4 hours from October to April');
    expect(notes[1]).toContain('sun until 6 pm');
  });

  const okra = planting({ id: 'o', plantId: 'okra', plantedOn: '2027-03-01', cells: ['0,0', '0,1', '0,2', '0,3'] });
  const size = { cols: 4, rows: 8 };

  it('grows plants to full height by first harvest', () => {
    expect(heightOn(okra, '2027-02-01')).toBe(0);
    expect(heightOn(okra, '2027-03-28')).toBeCloseTo((6 * 27) / 55);
    expect(heightOn(okra, '2027-06-15')).toBe(6);
  });

  it('casts shade away from the sun, longer late in the day', () => {
    const at = (hour: number) => shadedCells({ plantings: [okra], spot: bed, size, loc, date: '2027-06-21', hour })!;
    expect(at(9).has('1,1')).toBe(false); // morning sun is in the east; okra on the west edge shades nothing
    expect(at(17).has('1,1')).toBe(true);
    expect(at(17).size).toBeGreaterThan(at(14).size);
    expect(shadedCells({ plantings: [okra], spot: bed, size, loc, date: '2027-06-21', hour: 22 })).toBeNull();
  });

  it('calls summer afternoon shade a help and winter shade a problem', () => {
    const pepper = planting({ id: 'p', plantId: 'pepper', plantedOn: '2027-03-01', method: 'T', cells: ['1,1', '1,2'] });
    const good = shadeNotes({ plantings: [okra, pepper], spot: bed, size, loc, today: '2027-06-01', months: 3 });
    expect(good).toEqual([expect.objectContaining({ plantingId: 'p', byId: 'o', kind: 'good', when: 'afternoon' })]);

    const peas = planting({ id: 's', plantId: 'pea', plantedOn: '2026-10-01', cells: ['0,4', '1,4', '2,4', '3,4'] });
    const beds: Spot = { ...bed, trellises: [{ id: 't', line: 'across', at: 5, heightFt: 6 }] };
    const broccoli = planting({ id: 'g', plantId: 'broccoli', plantedOn: '2026-10-01', cells: ['1,3', '2,3'] });
    const bad = shadeNotes({ plantings: [peas, broccoli], spot: beds, size, loc, today: '2026-12-01', months: 1 });
    expect(bad).toEqual([expect.objectContaining({ plantingId: 'g', byId: 's', kind: 'bad' })]);
  });
});

describe('crop plan', () => {
  it('has a size and sun need for every vegetable and landscape plant', () => {
    for (const p of ALL_PLANTS.filter((x) => x.kind !== 'houseplant' && !['cactus', 'landscape-other'].includes(x.id))) {
      expect(p.heightFt, p.id).toBeGreaterThan(0);
      expect(p.sunHours, p.id).toBeGreaterThan(0);
    }
  });

  it('joins back-to-back windows and lists repeat sowings', () => {
    const [round] = cropRounds(getPlant('lettuce-leaf')!, '2027-08-20');
    expect(round).toMatchObject({ plantFrom: '2027-08-20', plantTo: '2028-02-29' });
    expect(round.repeats[0]).toBe('2027-09-10');
  });

  it('chains crops without overlap or repeating a family', () => {
    const plan = bedPlan(['tomato', 'pepper', 'okra', 'carrot', 'lettuce-leaf', 'broccoli', 'bean-snap'], [], '2027-01-01');
    expect(plan.steps.length).toBeGreaterThanOrEqual(3);
    const families = plan.steps.map((s) => getPlant(s.plantId)!.family);
    expect(new Set(families).size).toBe(families.length);
    for (let i = 1; i < plan.steps.length; i++) expect(plan.steps[i].plantOn > plan.steps[i - 1].freeOn).toBe(true);
    expect(plan.inUse).toBeGreaterThan(0.7);
    expect(plan.inUse).toBeLessThanOrEqual(1);
  });

  it('waits for the current crop and rests families in rotation', () => {
    const plan = bedPlan(
      ['tomato', 'carrot', 'bean-snap'],
      [
        planting({ id: 'a', plantId: 'pepper', plantedOn: '2025-03-01', status: 'done' }),
        planting({ id: 'b', plantId: 'radish', plantedOn: '2026-12-20' }),
      ],
      '2027-01-01',
    );
    expect(plan.openFrom).toBe('2027-02-01'); // Dec 20 + 35 days + 1 week of picking + 1
    expect(plan.restingIds).toEqual(['tomato']);
    expect(plan.steps.every((s) => s.plantOn >= plan.openFrom)).toBe(true);
  });
});

describe('crop plan around planned crops', () => {
  it('fills the gap before a crop already planned for the bed', () => {
    const planned = planting({ id: 'p', plantId: 'okra', plantedOn: '2027-04-01' });
    const plan = bedPlan(['radish', 'carrot'], [planned], '2027-01-01');
    expect(plan.openFrom).toBe('2027-01-01');
    expect(plan.steps[0].plantOn).toBe('2027-01-01');
    for (const s of plan.steps) expect(s.freeOn < '2027-04-01' || s.plantOn > '2027-08-28').toBe(true);
    expect(plan.inUse).toBeLessThanOrEqual(1);
  });
});

describe('seedling trays', () => {
  it('times tomatoes for the spring window', () => {
    expect(seedlingDates({ plantId: 'tomato', sownOn: '2027-01-01' })).toEqual({
      readyOn: '2027-02-19', hardenOff: '2027-02-12', transplantOn: '2027-02-19', windowEnds: '2027-03-31', waitDays: 0,
    });
  });

  it('holds seedlings until the window opens', () => {
    expect(seedlingDates({ plantId: 'tomato', sownOn: '2026-12-18' })).toMatchObject({ readyOn: '2027-02-05', transplantOn: '2027-02-15', waitDays: 10 });
    expect(seedlingDates({ plantId: 'eggplant', sownOn: '2027-04-01' }).waitDays).toBeGreaterThan(200);
  });

  it('handles crops with no transplant window', () => {
    expect(seedlingDates({ plantId: 'carrot', sownOn: '2027-01-01' })).toMatchObject({ transplantOn: '2027-02-12', windowEnds: undefined });
  });
});

describe('bed photo', () => {
  const angled: Point[] = [[0.3, 0.2], [0.7, 0.2], [0.95, 0.9], [0.05, 0.9]];

  it('sends map corners to the corners picked in the photo', () => {
    const map = squareToPhoto(angled);
    const at: Point[] = [[0, 0], [1, 0], [1, 1], [0, 1]];
    at.forEach(([u, v], i) => {
      expect(map(u, v)[0]).toBeCloseTo(angled[i][0]);
      expect(map(u, v)[1]).toBeCloseTo(angled[i][1]);
    });
    // The middle of the bed is where the photo's diagonals cross, nearer the far edge.
    const [x, y] = map(0.5, 0.5);
    expect(x).toBeCloseTo(0.5);
    expect(y).toBeCloseTo(0.2 + 0.7 * (0.4 / (0.4 + 0.9)));
  });

  it('rejects crossed or reversed corners', () => {
    expect(cornersValid(angled)).toBe(true);
    expect(cornersValid([angled[1], angled[0], angled[2], angled[3]])).toBe(false);
    expect(cornersValid([...angled].reverse())).toBe(false);
  });
});
