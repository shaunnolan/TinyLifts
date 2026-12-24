export const WEIGHT_PRECISION = 1000;

/** Round plate weights to avoid floating-point noise in arithmetic. */
export function roundPlateWeight(value: number): number {
  return Math.round(value * WEIGHT_PRECISION) / WEIGHT_PRECISION;
}

/** Format a weight compactly for labels and instructions (`20`, `72.5`, `1.25`). */
export function formatWeightKg(value: number): string {
  return String(roundPlateWeight(value));
}

export const fmtKg = formatWeightKg;
