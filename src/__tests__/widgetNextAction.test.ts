import {
  DEFAULT_WIDGET_NEXT_LABEL,
  buildDefaultWidgetSnapshot,
  buildWidgetSnapshot,
  formatWidgetNextAction,
  WIDGET_BRAND,
  WIDGET_START_LABEL,
  WidgetSnapshotSource,
} from '../widget/widgetNextAction';
import {
  formatWidgetNextActionEmptyBar,
  formatWidgetNextActionWeighted,
} from '../copy/launchCopy';
import { WIDGET_START_URL } from '../widget/widgetDeepLink';
import type { CompletedSetRecord } from '../program/programEngine';

function source(
  overrides: Partial<WidgetSnapshotSource> = {}
): WidgetSnapshotSource {
  return {
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'full',
    liftWeights: {},
    completedSets: [],
    ...overrides,
  };
}

const completedSquatRampAndWork: CompletedSetRecord[] = [
  { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
  { liftId: 'squat', role: 'warmup', ordinal: 2, reps: 5 },
  { liftId: 'squat', role: 'warmup', ordinal: 3, reps: 3 },
  { liftId: 'squat', role: 'warmup', ordinal: 4, reps: 2 },
  ...[1, 2, 3, 4, 5].map((ordinal) => ({
    liftId: 'squat' as const,
    role: 'work' as const,
    ordinal,
    reps: 5,
  })),
];

describe('Android widget next-action model', () => {
  it('formats the launch action as the first warm-up set', () => {
    expect(buildWidgetSnapshot(source())).toEqual({
      brand: WIDGET_BRAND,
      nextLabel: DEFAULT_WIDGET_NEXT_LABEL,
      startLabel: WIDGET_START_LABEL,
      deepLink: WIDGET_START_URL,
    });
    expect(DEFAULT_WIDGET_NEXT_LABEL).toBe(
      formatWidgetNextAction('Squat', 5, 20, true)
    );
    expect(buildDefaultWidgetSnapshot().nextLabel).toBe(
      DEFAULT_WIDGET_NEXT_LABEL
    );
    expect(buildDefaultWidgetSnapshot()).toEqual({
      brand: WIDGET_BRAND,
      nextLabel: DEFAULT_WIDGET_NEXT_LABEL,
      startLabel: WIDGET_START_LABEL,
      deepLink: WIDGET_START_URL,
    });
  });

  it('shows the current warm-up set while active', () => {
    const snapshot = buildWidgetSnapshot(source({ phase: 'active' }));
    expect(snapshot.nextLabel).toBe(
      formatWidgetNextAction('Squat', 5, 20, true)
    );
  });

  it('shows the next ramp-up set with its target weight and reps', () => {
    const snapshot = buildWidgetSnapshot(
      source({
        phase: 'rest',
        liftWeights: { squat: 70 },
        completedSets: [{ liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 }],
      })
    );
    expect(snapshot.nextLabel).toBe(
      formatWidgetNextAction('Squat', 5, 40, false)
    );
  });

  it('shows the loaded work set once the full warm-up ramp is complete', () => {
    const snapshot = buildWidgetSnapshot(
      source({
        phase: 'rest',
        liftWeights: { squat: 70 },
        completedSets: [
          { liftId: 'squat', role: 'warmup', ordinal: 1, reps: 5 },
          { liftId: 'squat', role: 'warmup', ordinal: 2, reps: 5 },
          { liftId: 'squat', role: 'warmup', ordinal: 3, reps: 3 },
          { liftId: 'squat', role: 'warmup', ordinal: 4, reps: 2 },
        ],
      })
    );
    expect(snapshot.nextLabel).toBe(
      formatWidgetNextAction('Squat', 5, 70, false)
    );
  });

  it('respects per-lift working weight overrides and sentence-case lift names', () => {
    const snapshot = buildWidgetSnapshot(
      source({
        phase: 'active',
        workoutId: 'B',
        liftWeights: { 'overhead-press': 42.5 },
        completedSets: completedSquatRampAndWork,
      })
    );
    // Overhead press 42.5 kg starts with its own generated warm-up ramp.
    expect(snapshot.nextLabel).toBe(
      formatWidgetNextAction('Overhead press', 5, 20, true)
    );
  });

  it('shows the next lift’s generated warm-up after Lift 1 finishes', () => {
    const snapshot = buildWidgetSnapshot(
      source({
        phase: 'active',
        liftWeights: { 'bench-press': 70 },
        completedSets: completedSquatRampAndWork,
      })
    );
    expect(snapshot.nextLabel).toBe(
      formatWidgetNextAction('Bench press', 5, 30, false)
    );
  });

  it('shows an empty-bar work set when Lift 2 generates 0 warm-ups', () => {
    const snapshot = buildWidgetSnapshot(
      source({
        phase: 'active',
        completedSets: completedSquatRampAndWork,
      })
    );
    expect(snapshot.nextLabel).toBe(
      formatWidgetNextAction('Bench press', 5, 20, true)
    );
  });

  it('keeps the next lift’s first warm-up during an exercise transition rest', () => {
    const snapshot = buildWidgetSnapshot(
      source({
        phase: 'breather',
        liftWeights: { 'bench-press': 70 },
        completedSets: completedSquatRampAndWork,
      })
    );
    expect(snapshot.nextLabel).toBe(
      formatWidgetNextAction('Bench press', 5, 30, false)
    );
  });

  it('shows the next workout first warm-up action after banking', () => {
    const snapshot = buildWidgetSnapshot(source({ phase: 'banked' }));
    expect(snapshot.nextLabel).toBe(
      formatWidgetNextAction('Squat', 5, 20, true)
    );
  });

  it('routes work and empty-bar targets through the shared widget formatters', () => {
    expect(formatWidgetNextAction('Bench press', 5, 20, true)).toBe(
      formatWidgetNextActionEmptyBar('Bench press', 5, 20)
    );
    expect(formatWidgetNextAction('Deadlift', 5, 60, false)).toBe(
      formatWidgetNextActionWeighted('Deadlift', 5, 60)
    );
  });
});
