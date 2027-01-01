import type { Planting, Spot } from '../domain/types';
import { everyLabel, gardenGridMakerAdvice, TAPE_DEFAULTS, waterPlan } from '../domain/water';
import { useForecast, useToday } from '../hooks';

const round = (n: number, places = 1) => Math.round(n * 10 ** places) / 10 ** places;

export function WaterCard({ spot, plantings }: { spot: Spot; plantings: Planting[] }) {
  const today = useToday();
  const { forecast } = useForecast();
  const plan = waterPlan(spot, plantings, today, forecast?.days);
  if (!plan) return null;
  const { water } = spot;
  const drip = spot.irrigation === 'drip';
  const tapeFt = water?.kind === 'drip-tape' && water.lines && water.lineFt ? water.lines * water.lineFt : null;
  const lineGapIn = tapeFt && spot.widthFt ? (spot.widthFt * 12) / water!.lines! : null;

  return (
    <section className="card">
      <h2>Watering now</h2>
      <p className="big">
        {plan.minutes ? `${plan.minutes} min ${everyLabel(plan.everyDays)}` : `${round(plan.gallons)} gallons ${everyLabel(plan.everyDays)}`}
      </p>
      <p className="muted">
        {plan.gpm ? `About ${round(plan.gallons)} gallons each time at ${round(plan.gpm, 2)} gallons per minute. ` : ''}
        Based on {plan.source === 'forecast' ? "this week's forecast" : 'average Phoenix weather for this month'}: {plan.planted ? 'the plants use' : 'nothing is growing here yet, but a full-grown spot uses'} about{' '}
        {round(plan.inchesPerDay, 2)} inches of water a day.
      </p>
      {plan.seedlings && <p>Seeds are sprouting. Keep the top of the soil moist; in hot weather split this into two shorter runs.</p>}
      {drip && !plan.gpm && <p className="warn">Press Edit and choose the watering system (or enter a measured flow) to get a run time in minutes.</p>}
      {water?.kind === 'garden-grid' && plan.minutes && (
        <p>
          Garden Grid's maker suggests {gardenGridMakerAdvice(today)}. Start between the two, then check the soil 2 inches down before the next watering.
        </p>
      )}
      {tapeFt && lineGapIn && (
        <p>
          {water!.lines} lines of {water!.lineFt} ft, about {round(lineGapIn)} inches apart. Uses {round(tapeFt)} ft of a {TAPE_DEFAULTS.rollFt} ft roll.
          {lineGapIn > 18 ? ' That is a wide gap for vegetables; add a line or plant close to the tape.' : ''}
        </p>
      )}
      {drip && (
        <p className="tiny muted">
          Run it near sunrise. For a truer number, run the system into a bucket for a minute, or read your water meter, and enter the measured flow.
        </p>
      )}
    </section>
  );
}
