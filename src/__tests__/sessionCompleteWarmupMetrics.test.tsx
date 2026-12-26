import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmptyBarSmokeScreen from '../../app/index';
import {
  formatVolumeDeltaKg,
  formatWeightKgLabel,
  sentenceCaseLiftName,
} from '../copy/format';
import { HERO_SUMMARY_COPY } from '../copy/ledgerCopy';
import { SESSION_COMPLETE_COPY } from '../copy/sessionCompleteCopy';
import { formatWeightKg } from '../copy/weight';
import { computeBankedKg } from '../ledger/ledgerMath';
import {
  CompletedSetRecord,
  expandPlanSets,
  generateSessionPlan,
  LiftId,
} from '../program/programEngine';
import { WorkingWeightsKg } from '../program/liftWeights';
import {
  DEFAULT_APP_SETTINGS,
  deriveEquipmentConfig,
} from '../settings/settings';
import { useSessionStore } from '../store/sessionStore';
import { ThemeProvider } from '../theme/ThemeProvider';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

async function renderScreen() {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider initialPreference="light">
        <EmptyBarSmokeScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function buildCompletedSets(
  liftWeights: WorkingWeightsKg,
  options: { upToLiftId?: LiftId } = {}
): CompletedSetRecord[] {
  const config = deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment);
  const plan = generateSessionPlan(
    'stronglifts-5x5',
    'A',
    'half',
    {
      barWeightKg: config.barWeightKg,
      availablePlatesKg: config.availablePlatesKg,
      platePairLimits: config.platePairLimits,
      maxLoadKg: config.maxLoadKg,
    },
    liftWeights
  );
  const sets = expandPlanSets(plan, liftWeights);
  const endIndex = options.upToLiftId
    ? sets.findIndex((set) => set.liftId === options.upToLiftId)
    : sets.length;
  return sets.slice(0, endIndex).map((set) => ({
    liftId: set.liftId,
    role: set.role,
    ordinal: set.ordinal,
    reps: set.reps,
    targetReps: set.reps,
    targetWeightKg: set.weightKg,
  }));
}

function heroWeight(weightKg: number): string {
  return `${formatWeightKg(weightKg)} ${HERO_SUMMARY_COPY.weightUnit}`;
}

function heroUniformSummary(
  sets: number,
  reps: number,
  weightKg: number
): string {
  return `${sets}${HERO_SUMMARY_COPY.timesSeparator}${reps}${
    HERO_SUMMARY_COPY.atSeparator
  }${heroWeight(weightKg)}`;
}

function heroWarmupOnlySummary(sets: number, totalReps: number): string {
  return `${sets} ${
    sets === 1
      ? HERO_SUMMARY_COPY.warmupSetSingular
      : HERO_SUMMARY_COPY.warmupSetPlural
  }${HERO_SUMMARY_COPY.setsSeparator}${totalReps} ${
    totalReps === 1
      ? HERO_SUMMARY_COPY.repSingular
      : HERO_SUMMARY_COPY.repPlural
  }`;
}

function nodeText(node: { props?: Record<string, any> }): string {
  const children = node.props?.children;
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children
      .map((child) => {
        if (typeof child === 'string' || typeof child === 'number') {
          return String(child);
        }
        if (child && typeof child === 'object' && 'props' in child) {
          return nodeText(child as { props?: Record<string, any> });
        }
        return '';
      })
      .join('');
  }
  if (children && typeof children === 'object' && 'props' in children) {
    return nodeText(children as { props?: Record<string, any> });
  }
  return '';
}

function seedBankedSession(completedSets: CompletedSetRecord[]) {
  useSessionStore.setState({
    phase: 'banked',
    programId: 'stronglifts-5x5',
    workoutId: 'A',
    battery: 'half',
    targetWeightKg: 20,
    liftWeights: {},
    sessionsBanked: 1,
    lifetimeBankKg: computeBankedKg(completedSets, 20),
    completedSets,
    lastSetFeedback: null,
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    breatherEndsAt: null,
    restEndsAt: null,
    restCuePlayed: false,
    restCueScheduledFor: null,
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    savedActiveSession: null,
    sessionEffort: null,
    sessionNote: '',
    safeBonusEnabled: false,
    lastSession: null,
    sessionHistory: [],
    equipmentConfig: deriveEquipmentConfig(DEFAULT_APP_SETTINGS.equipment),
  });
}

describe('Screen 5 work-set metrics exclude warm-ups across all lifts', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it('summarizes only work sets for every lift while keeping warm-up-inclusive volume', async () => {
    const liftWeights = {
      squat: 70,
      'bench-press': 70,
      'barbell-row': 60,
    };
    const completedSets = buildCompletedSets(liftWeights);
    expect(
      completedSets.filter((set) => set.role === 'warmup').length
    ).toBeGreaterThan(0);
    seedBankedSession(completedSets);

    const screen = await renderScreen();

    expect(screen.getByTestId('banked-screen')).toBeTruthy();
    const expectedSummaries: Array<[LiftId, string]> = [
      ['squat', heroUniformSummary(3, 5, 70)],
      ['bench-press', heroUniformSummary(3, 5, 70)],
      ['barbell-row', heroUniformSummary(3, 5, 60)],
    ];
    for (const [liftId, summary] of expectedSummaries) {
      const row = screen.getByTestId(`hero-lift-summary-${liftId}`);
      expect(row).toHaveTextContent(summary);
      expect(row).not.toHaveTextContent(HERO_SUMMARY_COPY.warmupSetPlural);
    }
    expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
      formatWeightKg(70)
    );
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.newPrLabel
    );
    for (const liftId of ['squat', 'bench-press', 'barbell-row'] as const) {
      expect(screen.getByTestId(`hero-lift-pr-pill-${liftId}`)).toBeTruthy();
    }

    const expectedVolume = computeBankedKg(completedSets, 20);
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(expectedVolume)
    );
    expect(screen.getByTestId('today-volume-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
  });

  it('ignores heavier lift 2 warm-ups for top-lift and PRs when no work set was completed for that lift', async () => {
    const completedSets = buildCompletedSets(
      { squat: 30, 'bench-press': 70 },
      { upToLiftId: 'barbell-row' }
    ).filter(
      (set) =>
        set.liftId === 'squat' ||
        (set.liftId === 'bench-press' && set.role === 'warmup')
    );
    const benchWarmups = completedSets.filter(
      (set) => set.liftId === 'bench-press' && set.role === 'warmup'
    );
    expect(benchWarmups).toHaveLength(4);
    const heaviestBenchWarmup = Math.max(
      ...benchWarmups.map((set) => set.targetWeightKg ?? 0)
    );
    expect(heaviestBenchWarmup).toBeGreaterThan(30);
    seedBankedSession(completedSets);

    const screen = await renderScreen();

    expect(screen.getByTestId('hero-lift-summary-squat')).toHaveTextContent(
      heroUniformSummary(3, 5, 30)
    );
    expect(
      screen.getByTestId('hero-lift-summary-bench-press')
    ).toHaveTextContent(
      heroWarmupOnlySummary(
        benchWarmups.length,
        benchWarmups.reduce((sum, set) => sum + set.reps, 0)
      )
    );
    expect(screen.getByTestId('hero-lift-pr-pill-squat')).toBeTruthy();
    expect(
      screen.queryByTestId('hero-lift-pr-pill-bench-press')
    ).toBeNull();
    expect(
      screen.queryByTestId('hero-lift-weight-bench-press')
    ).toBeNull();
    expect(nodeText(screen.getByTestId('top-lift-medallion-weight'))).toBe(
      formatWeightKg(30)
    );
    expect(screen.getByTestId('top-lift-pill-text')).toHaveTextContent(
      SESSION_COMPLETE_COPY.newPrLabel
    );
    expect(screen.getByTestId('hero-lift-name-bench-press')).toHaveTextContent(
      sentenceCaseLiftName('bench-press')
    );

    const expectedVolume = computeBankedKg(completedSets, 20);
    expect(expectedVolume).toBeGreaterThan(
      completedSets
        .filter((set) => set.role === 'work')
        .reduce(
          (sum, set) => sum + set.reps * (set.targetWeightKg ?? 0),
          0
        )
    );
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(expectedVolume)
    );
    expect(screen.getByTestId('today-volume-label')).toHaveTextContent(
      SESSION_COMPLETE_COPY.volumeTodayWithWarmups
    );
  });

  it('renders a compact barbell-row summary for differing work weights and fixed-decimal volumes', async () => {
    const completedSets: CompletedSetRecord[] = [
      {
        liftId: 'barbell-row',
        role: 'work',
        ordinal: 1,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 22.5,
        achievedWeightKg: 22.5,
      },
      {
        liftId: 'barbell-row',
        role: 'work',
        ordinal: 2,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 25,
        achievedWeightKg: 25,
      },
      {
        liftId: 'barbell-row',
        role: 'work',
        ordinal: 3,
        reps: 5,
        targetReps: 5,
        targetWeightKg: 25,
        achievedWeightKg: 25,
      },
    ];
    seedBankedSession(completedSets);

    const screen = await renderScreen();
    const expectedSummary = `3${HERO_SUMMARY_COPY.timesSeparator}5${
      HERO_SUMMARY_COPY.atSeparator
    }${HERO_SUMMARY_COPY.topPrefix} ${formatWeightKg(25)} kg`;
    const summary = screen.getByTestId('hero-lift-summary-barbell-row');
    expect(summary).toHaveTextContent(expectedSummary);
    expect(summary).not.toHaveTextContent(HERO_SUMMARY_COPY.setsWord);

    const expectedVolume = 5 * 22.5 + 5 * 25 + 5 * 25;
    expect(screen.getByTestId('hero-volume-delta')).toHaveTextContent(
      formatVolumeDeltaKg(expectedVolume)
    );
    expect(screen.getByTestId('hero-lifetime-total')).toHaveTextContent(
      formatWeightKgLabel(expectedVolume)
    );
  });
});
