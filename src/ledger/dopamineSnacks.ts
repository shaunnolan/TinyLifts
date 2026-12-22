import { DOPAMINE_SNACKS } from '../copy/ledgerCopy';

export { DOPAMINE_SNACKS };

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
