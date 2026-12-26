import { FIRST_SET_LABELS, PLATE_CHANGE_COPY } from './activeSetCopy';
import { formatWeightKg } from './weight';

export type SetRole = 'warmup' | 'work';

export interface PlannedSetRoleShape {
  role: SetRole;
  ordinal: number;
  totalInRole: number;
}

export const NO_CHANGES_INSTRUCTION = 'No changes per side';
export const DELTA_SUBLINE_SEPARATOR = ' · ';
export const NEXT_CHANGE_PREFIX = 'Next change: ';
export const BATTERY_SEGMENT_COUNT = 4;

export function formatWeightList(weights: readonly number[]): string {
  return weights.map(formatWeightKg).join(' + ');
}

export function formatKeptPlatesClause(weights: readonly number[]): string {
  return `(keep the ${formatWeightList(weights)} kg on the bar)`;
}

export function formatAddPerSide(weightKg: number): string {
  return `+ ${formatWeightKg(weightKg)} kg per side`;
}

export function formatRemovePerSide(weightKg: number): string {
  return `− ${formatWeightKg(weightKg)} kg per side`;
}

export const formatRemovePill = formatRemovePerSide;

export function formatSwapPerSide(removeKg: number, addKg: number): string {
  return `− ${formatWeightKg(removeKg)} kg, + ${formatWeightKg(addKg)} kg per side`;
}

export function formatSolverInstruction(
  delta: {
    sharedPrefix: readonly number[];
    toAdd: readonly number[];
    toRemove: readonly number[];
  },
  addKg: number,
  removeKg: number
): string {
  const kept =
    delta.sharedPrefix.length > 0
      ? ` ${formatKeptPlatesClause(delta.sharedPrefix)}`
      : '';

  if (delta.toAdd.length === 0 && delta.toRemove.length === 0) {
    return `${NO_CHANGES_INSTRUCTION}${kept}`;
  }
  if (delta.toAdd.length > 0 && delta.toRemove.length === 0) {
    return `${formatAddPerSide(addKg)}${kept}`;
  }
  if (delta.toRemove.length > 0 && delta.toAdd.length === 0) {
    return formatRemovePerSide(removeKg);
  }
  return `${formatSwapPerSide(removeKg, addKg)}${kept}`;
}

export function formatRoundedWeightNote(
  achievedWeightKg: number,
  requestedWeightKg: number
): string {
  return `Loading ${formatWeightKg(achievedWeightKg)} kg instead of ${formatWeightKg(
    requestedWeightKg
  )} kg (nearest available)`;
}

export function formatSlideOff(weights: readonly number[]): string {
  if (weights.length === 1) {
    return `Slide off ${formatWeightKg(weights[0])} kg`;
  }
  const unloadOrder = weights
    .map((weightKg) => `${formatWeightKg(weightKg)} kg`)
    .join(', then ');
  return `Slide off ${unloadOrder} (outermost first)`;
}

export function formatRemovalBadgeLabel(weightKg: number): string {
  return `− ${formatWeightKg(weightKg)}`;
}

export function formatBarbellSleeveAccessibilityLabel(
  instruction: string,
  achievedWeightKg: number
): string {
  return `Barbell sleeve: ${instruction}. ${formatWeightKg(
    achievedWeightKg
  )} kg loaded.`;
}

export function formatEmptyBarSleeveAccessibilityLabel(
  weightKg: number
): string {
  return `Empty Olympic barbell sleeve, ${formatWeightKg(weightKg)} kg`;
}

export function formatSetRoleLabel(set: PlannedSetRoleShape): string {
  return set.role === 'warmup'
    ? `Warm-up • Set ${set.ordinal} of ${set.totalInRole}`
    : `Work set • Set ${set.ordinal} of ${set.totalInRole}`;
}

/** Existing callers in deltaPreview use this name. */
export const formatPlannedSetRoleLabel = formatSetRoleLabel;

export function formatActiveSetPill(
  _liftName: string,
  set: PlannedSetRoleShape
): string {
  return formatSetRoleLabel(set);
}

export function formatRepsWeight(reps: number, weightKg: number): string {
  return `${reps} ${reps === 1 ? 'rep' : 'reps'} × ${formatWeightKg(
    weightKg
  )} kg`;
}

export const formatSetPrescription = formatRepsWeight;

export function formatSetTargetLine(reps: number, isEmptyBar = false): string {
  return isEmptyBar
    ? `Empty bar • Target: ${reps} clean reps`
    : `Target: ${reps} clean reps`;
}

export const formatTargetLine = formatSetTargetLine;

export function formatEmptyBarCardTitle(liftName: string): string {
  return formatFirstSetCardTitle(liftName, FIRST_SET_LABELS.emptyBar);
}

export function formatFirstSetCardTitle(
  liftName: string,
  firstSetLabel: string
): string {
  return `${liftName} — ${firstSetLabel}`;
}

export function formatOptionalEmptyBarPrimerCue(barWeightKg: number): string {
  return `Optional: 5–10 reps with the empty bar (${formatWeightKg(
    barWeightKg
  )} kg).`;
}

export function formatWorkoutLabel(workoutId: string): string {
  return `Workout ${workoutId}`;
}

export function formatProgramWorkoutPill(
  programName: string,
  workoutId: string
): string {
  return `${programName} • ${formatWorkoutLabel(workoutId)}`;
}

export function formatDoneButtonLabel(
  reps: number,
  isWarmup: boolean
): string {
  return isWarmup ? 'Done' : `Done — ${reps} reps`;
}

export function formatHitFewerRepsLabel(reps: number): string {
  return `Hit fewer than ${reps} reps`;
}

export function formatUpNextTitle(
  liftName: string,
  roleLabel: string
): string {
  return `Up next: ${liftName} • ${roleLabel}`;
}

export function formatDeltaPreviewTitle(
  liftName: string,
  set: PlannedSetRoleShape
): string {
  return formatUpNextTitle(liftName, formatSetRoleLabel(set));
}

export function formatKeepCurrentWeightInstruction(setNumber: number): string {
  return `Keep current weight on bar for Set ${setNumber}`;
}

export type DeltaInstructionParams =
  | { change: 'keep'; setNumber: number }
  | { change: 'increase'; addPerSideKg: number }
  | { change: 'decrease'; removePerSideKg: number }
  | {
      change: 'swap';
      removePerSideKg: number;
      addPerSideKg: number;
    };

export function formatDeltaInstruction(
  params: DeltaInstructionParams
): string {
  switch (params.change) {
    case 'keep':
      return formatKeepCurrentWeightInstruction(params.setNumber);
    case 'increase':
      return `${NEXT_CHANGE_PREFIX}${formatAddPerSide(params.addPerSideKg)}`;
    case 'decrease':
      return `${NEXT_CHANGE_PREFIX}${formatRemovePerSide(
        params.removePerSideKg
      )}`;
    case 'swap':
      return `${NEXT_CHANGE_PREFIX}${formatSwapPerSide(
        params.removePerSideKg,
        params.addPerSideKg
      )}`;
  }
}

export function formatDeltaPreviewAccessibilityLabel(
  instruction: string,
  roundedNote: string | null
): string {
  return roundedNote ? `${instruction}. ${roundedNote}` : instruction;
}

export const formatDeltaAccessibilityLabel =
  formatDeltaPreviewAccessibilityLabel;

export function formatNextUpLabel(input: {
  workoutId: string;
  liftName: string;
  reps: number;
  weightKg: number;
  firstSetLabel?: string;
}): string {
  return `${formatNextUpPrefix(input)}${formatNextUpWeight(
    input.reps,
    input.weightKg
  )}`;
}

export function formatNextUpPrefix(input: {
  workoutId: string;
  liftName: string;
  firstSetLabel?: string;
}): string {
  return `Next up: ${formatWorkoutLabel(input.workoutId)} • ${
    input.liftName
  } — ${input.firstSetLabel ?? FIRST_SET_LABELS.emptyBar} `;
}

export function formatNextUpWeight(reps: number, weightKg: number): string {
  return `(${reps} × ${formatWeightKg(weightKg)} kg)`;
}

export const CLEAR_BAR_ACCESSIBILITY_PREFIX =
  'Clear all plates from both sides of the bar.';

export function formatPlateChangeAccessibilityLabel(change: {
  clearBar?: boolean;
  remove: readonly number[];
  add: readonly number[];
}): string {
  const addClause =
    change.add.length > 0
      ? `add ${change.add.map(formatWeightKg).join(', ')} kg`
      : null;
  if (change.clearBar) {
    return addClause
      ? `${CLEAR_BAR_ACCESSIBILITY_PREFIX} Then ${PLATE_CHANGE_COPY.eachSide.toLowerCase()}: ${addClause}.`
      : CLEAR_BAR_ACCESSIBILITY_PREFIX;
  }
  const parts: string[] = [];
  if (change.remove.length > 0) {
    parts.push(
      `remove ${change.remove.map(formatWeightKg).join(', ')} kg`
    );
  }
  if (addClause) {
    parts.push(addClause);
  }
  if (parts.length === 0) {
    return `${PLATE_CHANGE_COPY.eachSide}: ${PLATE_CHANGE_COPY.noChange.toLowerCase()}.`;
  }
  return `${PLATE_CHANGE_COPY.eachSide}: ${parts
    .map((part, index) =>
      index === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)
    )
    .join('. ')}.`;
}

export function formatSessionCount(count: number): string {
  return `${count} ${count === 1 ? 'session' : 'sessions'}`;
}

export function formatLifetimeSessionsLabel(count: number): string {
  return `Lifetime · ${formatSessionCount(count)}`;
}

/**
 * Normalize a volume value to at most two decimal places while avoiding
 * binary floating-point drift (e.g. 0.1 + 0.2 -> 0.3, 1.005 -> 1.01).
 */
export function roundVolumeKg(value: number): number {
  return Math.round((value + 1e-9) * 100) / 100;
}

export function formatLocalizedNumber(value: number): string {
  return roundVolumeKg(value).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

/**
 * Format a volume total with en-US grouping and exactly two decimal places,
 * except that whole values drop the `.00` suffix (e.g. 1920 -> "1,920",
 * 72.5 -> "72.50", 1000.25 -> "1,000.25").
 */
export function formatVolumeNumber(value: number): string {
  const formatted = roundVolumeKg(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return formatted.endsWith('.00') ? formatted.slice(0, -3) : formatted;
}

export function formatVolumeDeltaKg(addedKg: number): string {
  return `+${formatVolumeNumber(addedKg)} kg`;
}

export function formatWeightKgLabel(weightKg: number): string {
  return `${formatVolumeNumber(weightKg)} kg`;
}

export function formatSessionCompletePill(
  batteryLabel: string,
  workoutId: string
): string {
  return `${batteryLabel} session • ${formatWorkoutLabel(workoutId)}`;
}

export function formatDeloadWeightChange(
  liftName: string,
  previousWeightKg: number,
  newWeightKg: number
): string {
  return `${liftName}: ${formatWeightKg(previousWeightKg)} kg → ${formatWeightKg(
    newWeightKg
  )} kg`;
}

export function formatBatteryOptionAccessibilityLabel(meta: {
  label: string;
  segments: number;
  caption: string;
}): string {
  return `${meta.label}, ${meta.segments} of ${BATTERY_SEGMENT_COUNT} segments, ${meta.caption}`;
}

export function formatRunwayPillLabel(
  completed: number,
  total: number
): string {
  return completed === total && total > 0
    ? `✓ Prep complete · ${completed}/${total}`
    : `Quick prep (optional) · ${completed}/${total}`;
}

export function formatLogRepsAccessibilityLabel(reps: number): string {
  return `Log ${reps} ${reps === 1 ? 'rep' : 'reps'}`;
}

export function formatRestStatusLabel(liftName: string): string {
  return `Rest • Next: ${liftName}`;
}

export function formatRestSnackLine(snack: string): string {
  return `💡 ${snack}`;
}

export function formatBreatherStatusLabel(liftName: string): string {
  return `Breather • Next: ${liftName}`;
}

export function formatBreatherTargetLine(
  reps: number,
  weightKg: number
): string {
  return `Work set 1 • ${formatRepsWeight(reps, weightKg)}`;
}

export function formatBreatherTimerAccessibilityLabel(
  formattedTime: string
): string {
  return `Breather timer, ${formattedTime} remaining`;
}

export function formatCueDeliveryLine(
  modeLabel: string,
  cueMode: string
): string {
  return `${modeLabel} · ${
    cueMode === 'off' ? 'silent cue' : 'single cue sent'
  }`;
}

/** Shared slot label for the upcoming first set, e.g. `Warm-up 1` / `Work set 1`. */
export function formatSetSlotLabel(role: SetRole, ordinal: number): string {
  return role === 'warmup' ? `Warm-up ${ordinal}` : `Work set ${ordinal}`;
}

export function formatStationFirstSetLabel(input: {
  isEmptyBar: boolean;
  role: SetRole;
  ordinal: number;
}): string {
  return input.isEmptyBar
    ? FIRST_SET_LABELS.emptyBar
    : formatSetSlotLabel(input.role, input.ordinal);
}

export function formatStationStatusLine(input: {
  liftName: string;
  reps: number;
  weightKg: number;
  isEmptyBar: boolean;
  /** First-set role/ordinal for loaded targets (e.g. `Warm-up 1`). */
  role?: SetRole;
  ordinal?: number;
  /** Explicit first-set label override, e.g. `Warm-up 1` / `Work set 1`. */
  firstSetLabel?: string;
}): string {
  const weightText = formatWeightKg(input.weightKg);
  const setLabel = input.isEmptyBar
    ? FIRST_SET_LABELS.emptyBar
    : (input.firstSetLabel ??
      (input.role
        ? formatSetSlotLabel(input.role, input.ordinal ?? 1)
        : null));
  if (setLabel) {
    return `Next: ${input.liftName} — ${setLabel} (${input.reps} reps × ${weightText} kg)`;
  }
  // Legacy callers without first-set identity keep the old loaded summary.
  return `Next: ${input.liftName} — ${input.reps} reps × ${weightText} kg`;
}

export function formatStationCtaLabel(toLiftName: string): string {
  return `Continue to ${toLiftName}`;
}

export function formatStationShiftHeader(
  fromLiftName: string,
  toLiftName: string
): string {
  return `Moving from ${fromLiftName} to ${toLiftName}`;
}

export function formatStationContextPill(
  fromLiftName: string,
  toLiftName: string
): string {
  return `Station shift • ${fromLiftName} → ${toLiftName}`;
}

export function formatEmptyBarReadySubtext(weightKg: number): string {
  return `Bar is empty (${formatWeightKg(weightKg)} kg) and ready.`;
}

export function formatEffortAccessibilityLabel(label: string): string {
  return `${label} effort`;
}

/** e.g. "bench-press" / "Bench Press" -> "Bench press", "squat" -> "Squat". */
export function sentenceCaseLiftName(liftId: string): string {
  return liftId
    .replace(/-/g, ' ')
    .split(' ')
    .map((word, index) =>
      index === 0
        ? word.charAt(0).toUpperCase() + word.slice(1)
        : word.charAt(0).toLowerCase() + word.slice(1)
    )
    .join(' ');
}
