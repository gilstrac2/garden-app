import { describe, expect, it } from 'vitest';
import { weatherAlerts } from './alerts';
import { careDue } from './care';
import { companionCheck } from './companions';
import { toCsv } from './csv';
import { halfMonthEnd } from './dates';
import { ALL_PLANTS, getPlant, VEGETABLES } from './plants';
import { activeChecklists } from './prep';
import { rotationWarnings } from './rotation';
import { expectedHarvest, seasonTasks, windowRange } from './season';
import { defaultBuffer, plantsThatFit, seedsToStart } from './seedMath';
import type { GardenEvent, Planting, Spot } from './types';

const owned = { householdId: 'h', createdBy: 'u', createdAt: '', updatedAt: '' };

function planting(p: Partial<Planting> & { id: string; plantId: string; plantedOn: string }): Planting {
  return { spotId: 'bed1', count: 1, method: 'S', status: 'active', ...owned, ...p };
}

const bed: Spot = { id: 'bed1', name: 'Bed 1', type: 'bed', sun: 'full', irrigation: 'drip', ...owned };
const pot: Spot = { id: 'pot1', name: 'Patio pots', type: 'container', sun: 'part', irrigation: 'hand', ...owned };
const den: Spot = { id: 'den', name: 'Den', type: 'indoor', sun: 'part', irrigation: 'hand', ...owned };

describe('plant library', () => {
  it('has unique ids and about 60 vegetables and herbs', () => {
    const ids = ALL_PLANTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(VEGETABLES.length).toBeGreaterThanOrEqual(50);
  });

  it('gives every annual crop at least one planting window', () => {
    for (const p of VEGETABLES.filter((v) => v.annual)) expect(p.windows.length, p.id).toBeGreaterThan(0);
  });
});

describe('dates', () => {
  it('ends half-month columns on the 14th or the last day', () => {
    expect(halfMonthEnd('03-01', 2027)).toBe('2027-03-14');
    expect(halfMonthEnd('02-15', 2027)).toBe('2027-02-28');
    expect(halfMonthEnd('02-15', 2028)).toBe('2028-02-29');
  });
});

describe('season engine', () => {
  it('treats a window that crosses New Year as one range', () => {
    const cilantro = getPlant('cilantro')!;
    expect(windowRange(cilantro.windows[0], 2026)).toEqual({ start: '2026-09-15', end: '2027-02-28' });
  });

  it('lists spring tomato transplanting as open on Mar 1', () => {
    const tasks = seasonTasks([getPlant('tomato')!], '2027-03-01');
    const t = tasks.find((x) => x.action === 'transplant');
    expect(t).toMatchObject({ status: 'now', start: '2027-02-15', end: '2027-03-31' });
  });

  it('shifts indoor seed starting earlier by the crop\'s weeks indoors', () => {
    const tasks = seasonTasks([getPlant('tomato')!], '2026-12-28');
    const start = tasks.find((x) => x.action === 'start-indoors');
    // Transplant opens Feb 15; 7 weeks earlier is Dec 28.
    expect(start).toMatchObject({ status: 'now', start: '2026-12-28' });
  });

  it('shows windows opening within the lookahead as coming soon', () => {
    const tasks = seasonTasks([getPlant('lettuce-leaf')!], '2026-12-20');
    expect(tasks.find((x) => x.action === 'sow')?.status).toBe('now'); // fall window runs to Dec 31
    const later = seasonTasks([getPlant('okra')!], '2027-02-01');
    expect(later[0]).toMatchObject({ action: 'sow', status: 'soon', days: 14 });
  });

  it('prefers an open window over a coming one for the same task', () => {
    const tasks = seasonTasks([getPlant('broccoli')!], '2027-01-10');
    const tp = tasks.filter((x) => x.action === 'transplant');
    expect(tp).toHaveLength(1);
    expect(tp[0].status).toBe('now');
  });

  it('estimates harvest from days to maturity', () => {
    expect(expectedHarvest(getPlant('radish')!, '2027-01-01')).toEqual({ from: '2027-01-23', to: '2027-02-05' });
    expect(expectedHarvest(getPlant('citrus')!, '2027-01-01')).toBeNull();
  });
});

describe('seed math', () => {
  it('matches the worked example in the plan', () => {
    expect(seedsToStart({ transplantsNeeded: 12, germinationRate: 0.85, seedlingLoss: 0.1, buffer: 0.15 })).toBe(19);
  });

  it('returns exact counts without rounding noise', () => {
    expect(seedsToStart({ transplantsNeeded: 10, germinationRate: 1, seedlingLoss: 0, buffer: 0 })).toBe(10);
    expect(seedsToStart({ transplantsNeeded: 0, germinationRate: 0.5, seedlingLoss: 0, buffer: 0 })).toBe(0);
  });

  it('uses a bigger buffer for summer sowing', () => {
    expect(defaultBuffer(7)).toBe(0.25);
    expect(defaultBuffer(1)).toBe(0.15);
  });

  it('counts plants that fit in a bed', () => {
    expect(plantsThatFit(4, 8, 12)).toBe(32);
    expect(plantsThatFit(4, 8, 18)).toBe(10);
  });
});

describe('rotation', () => {
  const tomato = getPlant('tomato')!;
  it('warns about the same family within three years', () => {
    const history = [
      planting({ id: 'a', plantId: 'pepper', plantedOn: '2025-03-01' }),
      planting({ id: 'b', plantId: 'potato', plantedOn: '2023-01-15' }),
      planting({ id: 'c', plantId: 'eggplant', plantedOn: '2027-03-01' }),
    ];
    const w = rotationWarnings(tomato, '2027-02-20', history);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ previousPlantId: 'pepper', yearsAgo: 2 });
  });

  it('ignores perennials', () => {
    const history = [planting({ id: 'a', plantId: 'tomato', plantedOn: '2026-03-01' })];
    expect(rotationWarnings(getPlant('citrus')!, '2027-01-01', history)).toEqual([]);
  });
});

describe('companions', () => {
  it('flags good and bad neighbors', () => {
    const notes = companionCheck('tomato', ['basil', 'potato', 'okra']);
    expect(notes.map((n) => [n.otherPlantId, n.kind])).toEqual([
      ['basil', 'good'],
      ['potato', 'bad'],
    ]);
  });
});

describe('weather alerts', () => {
  const plantings = [
    planting({ id: 't', plantId: 'tomato', plantedOn: '2026-12-01' }),
    planting({ id: 'k', plantId: 'kale', plantedOn: '2026-10-01' }),
    planting({ id: 'c', plantId: 'citrus', plantedOn: '2020-01-01', spotId: 'pot1' }),
    planting({ id: 'h', plantId: 'pothos', plantedOn: '2024-01-01', spotId: 'den' }),
  ];
  const spots = [bed, pot, den];

  it('names frost-tender outdoor plants on a frost night and skips indoor ones', () => {
    const alerts = weatherAlerts(
      [
        { date: '2027-01-05', minF: 31, maxF: 60, windMph: 5 },
        { date: '2027-01-06', minF: 30, maxF: 62, windMph: 5 },
      ],
      plantings,
      spots,
    );
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ kind: 'frost', peak: 30, dates: ['2027-01-05', '2027-01-06'] });
    expect(alerts[0].plantingIds.sort()).toEqual(['c', 't']);
  });

  it('leaves out plantings planned after the forecast ends', () => {
    const later = [planting({ id: 'f', plantId: 'tomato', plantedOn: '2027-02-20' })];
    const alerts = weatherAlerts([{ date: '2027-01-05', minF: 30, maxF: 60, windMph: 5 }], later, spots);
    expect(alerts[0].plantingIds).toEqual([]);
  });

  it('includes citrus in a hard freeze and heat-sensitive crops in heat', () => {
    const alerts = weatherAlerts(
      [
        { date: '2027-01-05', minF: 27, maxF: 55, windMph: 5 },
        { date: '2027-05-01', minF: 70, maxF: 102, windMph: 35 },
      ],
      plantings,
      spots,
    );
    const kinds = alerts.map((a) => a.kind);
    expect(kinds).toEqual(['hard-freeze', 'heat', 'wind']);
    expect(alerts[0].plantingIds).toContain('c');
    expect(alerts[1].plantingIds).toEqual(['t', 'k']);
  });
});

describe('care reminders', () => {
  it('skips watering in drip beds but reminds for hand-watered spots', () => {
    const plantings = [
      planting({ id: 't', plantId: 'tomato', plantedOn: '2027-02-20' }),
      planting({ id: 'p', plantId: 'pothos', plantedOn: '2027-01-01', spotId: 'den', method: 'existing' }),
    ];
    const events: GardenEvent[] = [{ id: 'e', plantingId: 'p', type: 'water', date: '2027-03-01', ...owned }];
    const due = careDue(plantings, [bed, den], events, '2027-03-10');
    expect(due.filter((d) => d.task === 'water').map((d) => d.plantingId)).toEqual(['p']);
    expect(due.find((d) => d.task === 'water')).toMatchObject({ dueOn: '2027-03-11', overdueDays: -1 });
  });

  it('never reports a never-logged task as long overdue', () => {
    const plantings = [planting({ id: 'c', plantId: 'citrus', plantedOn: '2020-01-01', spotId: 'pot1', method: 'existing' })];
    const water = careDue(plantings, [pot], [], '2027-03-10').find((d) => d.task === 'water');
    expect(water).toMatchObject({ dueOn: '2027-03-10', overdueDays: 0 });
  });

  it('skips plantings dated in the future', () => {
    const plantings = [planting({ id: 'p', plantId: 'pothos', plantedOn: '2027-04-01', spotId: 'den' })];
    expect(careDue(plantings, [den], [], '2027-03-10')).toEqual([]);
  });

  it('counts a spot-wide watering for every planting in the spot', () => {
    const plantings = [planting({ id: 'p', plantId: 'pothos', plantedOn: '2027-01-01', spotId: 'den' })];
    const events: GardenEvent[] = [{ id: 'e', spotId: 'den', type: 'water', date: '2027-03-09', ...owned }];
    expect(careDue(plantings, [den], events, '2027-03-10').filter((d) => d.task === 'water')).toEqual([]);
  });

  it('reminds about citrus feeding on its set dates until logged', () => {
    const plantings = [planting({ id: 'c', plantId: 'citrus', plantedOn: '2020-01-01', spotId: 'pot1', method: 'existing' })];
    const due = careDue(plantings, [pot], [], '2027-02-20');
    expect(due.find((d) => d.task === 'feed')).toMatchObject({ dueOn: '2027-02-14', overdueDays: 6 });
    const fed: GardenEvent[] = [{ id: 'f', plantingId: 'c', type: 'feed', date: '2027-02-16', ...owned }];
    expect(careDue(plantings, [pot], fed, '2027-02-20').find((d) => d.task === 'feed')).toBeUndefined();
  });
});

describe('prep checklists and CSV', () => {
  it('shows the spring checklist in January', () => {
    expect(activeChecklists('2027-01-10').map((c) => c.id)).toEqual(['spring']);
  });

  it('quotes CSV cells with commas and quotes', () => {
    expect(toCsv([{ a: 'x, y', b: 'say "hi"' }], ['a', 'b'])).toBe('a,b\r\n"x, y","say ""hi"""\r\n');
  });
});
