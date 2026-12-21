export interface SeedMathInput {
  /** How many healthy plants you want to end up with. */
  transplantsNeeded: number;
  /** 0 to 1. */
  germinationRate: number;
  /** Share of sprouted seedlings lost before planting out, 0 to 1. */
  seedlingLoss: number;
  /** Extra margin, 0 to 1. */
  buffer: number;
}

/**
 * seeds = ceil(transplants / (germination × (1 − loss)) × (1 + buffer))
 *
 * Example: 12 transplants at 85% germination, 10% loss and 15% buffer = 19 seeds.
 */
export function seedsToStart({ transplantsNeeded, germinationRate, seedlingLoss, buffer }: SeedMathInput): number {
  if (transplantsNeeded <= 0) return 0;
  const survival = germinationRate * (1 - seedlingLoss);
  if (survival <= 0) throw new Error('Germination rate must be above 0 and seedling loss below 100%.');
  // Round off floating-point noise before taking the ceiling.
  const raw = Number(((transplantsNeeded / survival) * (1 + buffer)).toFixed(6));
  return Math.ceil(raw);
}

/** Seeds sown into hot soil (June to September) need a bigger margin. */
export function defaultBuffer(monthOfSowing: number): number {
  return monthOfSowing >= 6 && monthOfSowing <= 9 ? 0.25 : 0.15;
}

/** How many plants fit in a rectangular bed at the given spacing (square grid). */
export function plantsThatFit(widthFt: number, lengthFt: number, spacingIn: number): number {
  if (spacingIn <= 0) return 0;
  const across = Math.floor((widthFt * 12) / spacingIn);
  const along = Math.floor((lengthFt * 12) / spacingIn);
  return Math.max(0, across) * Math.max(0, along);
}
