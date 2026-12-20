/**
 * Randomized, shame-free Dopamine Snack affirmations shown on Session Complete.
 * Keep these additive and future-facing: no streaks, missed days, or guilt.
 */
export const DOPAMINE_SNACKS = [
  'Inertia: defeated. You got under the bar today. Future you says thanks.',
  'Even the smallest deposit earns interest. Banked. Go rest.',
  'You showed up for one rep at a time. That is the whole trick.',
  'The bar is heavier than the excuses. Today you moved it anyway.',
  'A tiny lift is still a lift. Your future self just got a little stronger.',
] as const;

export type DopamineSnack = (typeof DOPAMINE_SNACKS)[number];

/** Pick a snack from the pool using an injectable RNG for deterministic tests. */
export function pickDopamineSnack(
  random: () => number = Math.random
): DopamineSnack {
  const raw = random();
  const normalized = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999) : 0;
  const index = Math.floor(normalized * DOPAMINE_SNACKS.length);
  return DOPAMINE_SNACKS[index];
}
