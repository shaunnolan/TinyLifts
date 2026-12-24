import { formatWeightKg } from './weight';
import widgetCopy from './widgetCopy.json';

export const CHECKMARK = '✓';
export const RUNWAY_CHEVRON_EXPANDED = '▴';
export const RUNWAY_CHEVRON_COLLAPSED = '▾';

export const RUNWAY_STEPS = [
  { id: 'water', label: 'Water', accessibilityLabel: 'Water bottle filled' },
  { id: 'shoes', label: 'Shoes', accessibilityLabel: 'Shoes on' },
  { id: 'audio', label: 'Audio', accessibilityLabel: 'Audio connected' },
  { id: 'rack', label: 'Rack', accessibilityLabel: 'Rack cleared' },
] as const;

export const BATTERY_COPY = {
  low: {
    label: 'Low Battery',
    caption: '1 lift • ~10m',
    detail: 'Low Battery: 1 top work set, guilt-free.',
  },
  half: {
    label: 'Half Battery',
    caption: '3×5 • ~30m',
    detail: 'Half Battery: Reduced volume, half the fatigue.',
  },
  full: {
    label: 'Full Battery',
    caption: '5×5 • ~55m',
    detail: 'Full Battery: Full program, standard volume.',
  },
} as const;

export const LAUNCH_POLICY = {
  /** Retired homepage carryover card copy; Screen 1 must not render it. */
  removedHomepageCopy: ['Last session banked'],
} as const;

export const LIFT_NAMES_COPY = {
  squat: 'Squat',
  'bench-press': 'Bench Press',
  'barbell-row': 'Barbell Row',
  'overhead-press': 'Overhead Press',
  deadlift: 'Deadlift',
  'power-clean': 'Power Clean',
} as const;

export const PROGRAM_NAMES_COPY = {
  'stronglifts-5x5': 'StrongLifts 5x5',
  'starting-strength': 'Starting Strength',
} as const;

export const WIDGET_APP_LABEL = widgetCopy.appLabel;
export const WIDGET_DESCRIPTION = widgetCopy.description;
export const WIDGET_BRAND = widgetCopy.brand;
export const WIDGET_START_LABEL = widgetCopy.startLabel;
export const DEFAULT_WIDGET_NEXT_LABEL = widgetCopy.defaultNextLabel;
export const WIDGET_START_URL = widgetCopy.startUrl;

export function formatWidgetNextActionEmptyBar(
  liftName: string,
  reps: number,
  weightKg: number
): string {
  return `Next: ${liftName} — Empty Bar (${reps} reps × ${formatWeightKg(
    weightKg
  )} kg)`;
}

export function formatWidgetNextActionWeighted(
  liftName: string,
  reps: number,
  weightKg: number
): string {
  return `Next: ${liftName} — ${formatWeightKg(weightKg)} kg (${reps} reps)`;
}
