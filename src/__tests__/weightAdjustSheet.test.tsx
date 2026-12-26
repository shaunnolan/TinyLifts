import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  WEIGHT_ADJUST_SHEET_COLORS,
  WEIGHT_ADJUST_SHEET_RADIUS,
  WEIGHT_ADJUST_STEPPER_SIZE,
  WeightAdjustSheet,
  type WeightAdjustSheetProps,
} from '../components/WeightAdjustSheet';
import { BUMPER_PLATE_HEIGHT } from '../components/BarbellSleeve';
import { sentenceCaseLiftName } from '../copy/format';
import { formatWeightKg } from '../copy/weight';
import {
  WEIGHT_ADJUST_COPY,
  formatDecreaseWeightAccessibilityLabel,
  formatEachSideCaption,
  formatIncreaseWeightAccessibilityLabel,
  formatResetAccessibilityLabel,
  formatWasWeightLabel,
  formatWeightValueKg,
  formatWorkoutEyebrow,
} from '../copy/weightAdjustCopy';
import type { LiftId, ProgramId } from '../program/programEngine';
import { getWeightAdjustStepsKg } from '../program/reentry';
import type { WorkingWeightsKg } from '../program/liftWeights';
import {
  DEFAULT_COMMERCIAL_PLATES,
  cloneDefaultSettings,
  deriveEquipmentConfig,
  type EquipmentConfig,
  type EquipmentSettings,
} from '../settings/settings';
import { solvePlateLoading } from '../solver/plateSolver';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
} from '../theme/tokens';

function flattenedStyle(node: { props: { style?: unknown } }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

function textContent(node: { props?: Record<string, any> }): string {
  const children = node.props?.children;
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.join('');
  }
  if (children && typeof children === 'object' && 'props' in children) {
    return textContent(children as { props?: Record<string, any> });
  }
  return '';
}

function defaultEquipmentConfig(): EquipmentConfig {
  return deriveEquipmentConfig(cloneDefaultSettings().equipment);
}

function commercialWithPlates(plates: number[]): EquipmentConfig {
  const base = cloneDefaultSettings().equipment;
  return deriveEquipmentConfig({
    ...base,
    environment: 'commercial',
    commercialPlates: plates,
  });
}

function homeEquipmentConfig(
  overrides: Partial<EquipmentSettings> = {}
): EquipmentConfig {
  return deriveEquipmentConfig({
    ...cloneDefaultSettings().equipment,
    environment: 'home',
    ...overrides,
  });
}

async function renderSheet(
  props: WeightAdjustSheetProps,
  theme: 'light' | 'dark' = 'light',
  width = 390
) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width, height: 844 },
        insets: { top: 44, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider initialPreference={theme}>
        <WeightAdjustSheet {...props} />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

interface MultiTestOptions {
  theme?: 'light' | 'dark';
  width?: number;
  programId?: ProgramId;
  liftWeights?: WorkingWeightsKg;
  equipmentConfig?: EquipmentConfig;
  dropPct?: number;
  visible?: boolean;
  onSave?: (weights: WorkingWeightsKg) => void;
  onRequestClose?: () => void;
}

async function renderMultiSheet(options: MultiTestOptions = {}) {
  const onSave = options.onSave ?? jest.fn();
  const onRequestClose = options.onRequestClose ?? jest.fn();
  const screen = await renderSheet(
    {
      visible: options.visible ?? true,
      mode: 'multi',
      programId: options.programId ?? 'stronglifts-5x5',
      liftWeights: options.liftWeights ?? {},
      equipmentConfig: options.equipmentConfig ?? defaultEquipmentConfig(),
      dropPct: options.dropPct ?? 0.1,
      onSave,
      onRequestClose,
    },
    options.theme ?? 'light',
    options.width ?? 390
  );
  return { screen, onSave, onRequestClose };
}

interface SingleTestOptions {
  theme?: 'light' | 'dark';
  width?: number;
  liftId?: LiftId;
  initialWeightKg?: number;
  baselineKg?: number;
  equipmentConfig?: EquipmentConfig;
  visible?: boolean;
  onApply?: (weightKg: number) => void;
  onRequestClose?: () => void;
}

async function renderSingleSheet(options: SingleTestOptions = {}) {
  const initialWeightKg = options.initialWeightKg ?? 70;
  const onApply = options.onApply ?? jest.fn();
  const onRequestClose = options.onRequestClose ?? jest.fn();
  const screen = await renderSheet(
    {
      visible: options.visible ?? true,
      mode: 'single',
      liftId: options.liftId ?? 'squat',
      initialWeightKg,
      baselineKg: options.baselineKg ?? initialWeightKg,
      equipmentConfig: options.equipmentConfig ?? defaultEquipmentConfig(),
      onApply,
      onRequestClose,
    },
    options.theme ?? 'light',
    options.width ?? 390
  );
  return { screen, onApply, onRequestClose };
}

describe('WeightAdjustSheet — shared chrome and multi-lift mode', () => {
  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'renders the bottom sheet chrome, grouped rows, dividers, and theme styles in %s at %spx',
    async (theme, width) => {
      const { screen } = await renderMultiSheet({
        theme,
        width,
        liftWeights: { squat: 70 },
      });
      const palette = theme === 'light' ? lightPalette : darkPalette;
      const sheetColors = WEIGHT_ADJUST_SHEET_COLORS[theme];
      const sheet = screen.getByTestId('weight-adjust-sheet');

      expect(sheet.props.accessibilityViewIsModal).toBe(true);
      expect(flattenedStyle(sheet)).toMatchObject({
        backgroundColor: sheetColors.surface,
        borderTopLeftRadius: WEIGHT_ADJUST_SHEET_RADIUS,
        borderTopRightRadius: WEIGHT_ADJUST_SHEET_RADIUS,
      });
      expect(
        flattenedStyle(screen.getByTestId('weight-adjust-handle'))
      ).toMatchObject({ backgroundColor: sheetColors.handle });
      expect(
        flattenedStyle(
          screen.getByTestId('weight-adjust-backdrop', {
            includeHiddenElements: true,
          })
        )
      ).toMatchObject({ backgroundColor: sheetColors.scrim });

      const closeButton = screen.getByTestId('weight-adjust-close-button');
      expect(closeButton.props.accessibilityLabel).toBe(
        WEIGHT_ADJUST_COPY.closeAccessibilityLabel
      );
      expect(flattenedStyle(closeButton)).toMatchObject({
        width: 44,
        height: 44,
        minWidth: 44,
        minHeight: 44,
      });

      expect(screen.getByTestId('weight-adjust-title')).toHaveTextContent(
        WEIGHT_ADJUST_COPY.multiTitle
      );
      expect(flattenedStyle(screen.getByTestId('weight-adjust-title')))
        .toMatchObject({
          fontFamily: fontFamilies.bold,
          color: palette.inkPrimary,
        });
      expect(screen.getByTestId('weight-adjust-subtitle')).toHaveTextContent(
        WEIGHT_ADJUST_COPY.multiSubtitle
      );
      expect(flattenedStyle(screen.getByTestId('weight-adjust-subtitle')))
        .toMatchObject({ color: palette.inkSecondary, fontSize: 13 });

      const groupA = within(screen.getByTestId('weight-adjust-group-A'));
      const groupB = within(screen.getByTestId('weight-adjust-group-B'));
      expect(screen.getByTestId('weight-adjust-group-label-A')).toHaveTextContent(
        formatWorkoutEyebrow('A')
      );
      expect(screen.getByTestId('weight-adjust-group-label-B')).toHaveTextContent(
        formatWorkoutEyebrow('B')
      );
      expect(
        flattenedStyle(screen.getByTestId('weight-adjust-group-label-A'))
      ).toMatchObject({ color: palette.inkMuted, fontSize: 12 });

      expect(groupA.getByTestId('weight-adjust-row-squat')).toBeTruthy();
      expect(groupA.getByTestId('weight-adjust-row-bench-press')).toBeTruthy();
      expect(groupA.getByTestId('weight-adjust-row-barbell-row')).toBeTruthy();
      expect(groupB.getByTestId('weight-adjust-row-overhead-press')).toBeTruthy();
      expect(groupB.getByTestId('weight-adjust-row-deadlift')).toBeTruthy();
      expect(screen.getAllByTestId('weight-adjust-row-squat')).toHaveLength(1);
      expect(screen.queryByTestId('weight-adjust-row-power-clean')).toBeNull();

      const squatRow = screen.getByTestId('weight-adjust-row-squat');
      expect(within(squatRow).getByText('Squat')).toBeTruthy();
      expect(
        flattenedStyle(within(squatRow).getByText('Squat'))
      ).toMatchObject({ fontFamily: fontFamilies.bold });
      expect(screen.getByTestId('weight-adjust-value-squat')).toHaveTextContent(
        formatWeightValueKg(62.5)
      );
      expect(flattenedStyle(screen.getByTestId('weight-adjust-value-squat')))
        .toMatchObject({
          fontFamily: fontFamilies.bold,
          fontVariant: ['tabular-nums'],
        });
      expect(screen.getByTestId('weight-adjust-was-squat')).toHaveTextContent(
        formatWasWeightLabel(70)
      );
      expect(screen.getByTestId('weight-adjust-was-deadlift')).toHaveTextContent(
        formatWasWeightLabel(40)
      );
      expect(screen.queryByTestId('weight-adjust-was-bench-press')).toBeNull();

      const minusSquat = screen.getByTestId('weight-adjust-minus-squat');
      const plusSquat = screen.getByTestId('weight-adjust-plus-squat');
      expect(minusSquat.props.accessibilityLabel).toBe(
        formatDecreaseWeightAccessibilityLabel(sentenceCaseLiftName('squat'))
      );
      expect(plusSquat.props.accessibilityLabel).toBe(
        formatIncreaseWeightAccessibilityLabel(sentenceCaseLiftName('squat'))
      );
      expect(flattenedStyle(minusSquat)).toMatchObject({
        width: WEIGHT_ADJUST_STEPPER_SIZE.row,
        height: WEIGHT_ADJUST_STEPPER_SIZE.row,
        backgroundColor: sheetColors.stepperFill,
        borderWidth: 0,
      });
      expect(flattenedStyle(plusSquat)).toMatchObject({
        width: WEIGHT_ADJUST_STEPPER_SIZE.row,
        height: WEIGHT_ADJUST_STEPPER_SIZE.row,
        backgroundColor: sheetColors.stepperFill,
        borderWidth: 0,
      });
      expect(
        flattenedStyle(minusSquat).width
      ).toBeGreaterThanOrEqual(44);
      expect(
        flattenedStyle(
          within(minusSquat).getByText(WEIGHT_ADJUST_COPY.decrementGlyph)
        )
      ).toMatchObject({ color: sheetColors.stepperIcon });

      const dividers = screen.queryAllByTestId(/^weight-adjust-divider-/);
      expect(dividers).toHaveLength(3);
      expect(
        flattenedStyle(screen.getByTestId('weight-adjust-divider-squat'))
      ).toMatchObject({ height: 1, backgroundColor: sheetColors.hairline });
      expect(
        screen.queryByTestId('weight-adjust-divider-deadlift')
      ).toBeNull();

      const saveButton = screen.getByTestId('weight-adjust-save-button');
      expect(
        within(saveButton).getByText(WEIGHT_ADJUST_COPY.saveWeights)
      ).toBeTruthy();
      expect(flattenedStyle(saveButton).backgroundColor).toBe(
        palette.accentPrimary
      );
      const cancelButton = screen.getByTestId('weight-adjust-cancel-button');
      expect(
        flattenedStyle(cancelButton)
      ).toMatchObject({
        minHeight: 44,
        borderWidth: 0,
        backgroundColor: 'transparent',
      });
      expect(
        within(cancelButton).getByText(WEIGHT_ADJUST_COPY.cancel)
      ).toBeTruthy();
      expect(screen.getByTestId('weight-adjust-footer')).toBeTruthy();
    }
  );

  it('renders nothing when hidden', async () => {
    const { screen } = await renderMultiSheet({ visible: false });
    expect(screen.queryByTestId('weight-adjust-sheet')).toBeNull();
    expect(screen.queryByTestId('weight-adjust-modal')).toBeNull();
  });

  it('groups actual Starting Strength lifts with Squat deduped under Workout A', async () => {
    const { screen } = await renderMultiSheet({ programId: 'starting-strength' });
    const groupA = within(screen.getByTestId('weight-adjust-group-A'));
    const groupB = within(screen.getByTestId('weight-adjust-group-B'));
    expect(groupA.getByTestId('weight-adjust-row-squat')).toBeTruthy();
    expect(groupA.getByTestId('weight-adjust-row-bench-press')).toBeTruthy();
    expect(groupA.getByTestId('weight-adjust-row-deadlift')).toBeTruthy();
    expect(groupA.queryByTestId('weight-adjust-row-barbell-row')).toBeNull();
    expect(groupB.getByTestId('weight-adjust-row-overhead-press')).toBeTruthy();
    expect(groupB.getByTestId('weight-adjust-row-power-clean')).toBeTruthy();
    expect(groupB.queryByTestId('weight-adjust-row-squat')).toBeNull();
    expect(screen.getAllByTestId('weight-adjust-row-squat')).toHaveLength(1);
    expect(screen.getByTestId('weight-adjust-value-squat')).toHaveTextContent(
      formatWeightValueKg(62.5)
    );
    expect(screen.getByTestId('weight-adjust-value-deadlift')).toHaveTextContent(
      formatWeightValueKg(52.5)
    );
    expect(screen.getByTestId('weight-adjust-was-squat')).toHaveTextContent(
      formatWasWeightLabel(70)
    );
    expect(screen.getByTestId('weight-adjust-value-power-clean')).toHaveTextContent(
      formatWeightValueKg(35)
    );
  });

  it('prepopulates suggestions, shows Was only when dirty, and saves the drafted map', async () => {
    const { screen, onSave, onRequestClose } = await renderMultiSheet({
      liftWeights: { squat: 70 },
    });

    expect(screen.getByTestId('weight-adjust-value-squat')).toHaveTextContent(
      formatWeightValueKg(62.5)
    );
    expect(screen.getByTestId('weight-adjust-value-deadlift')).toHaveTextContent(
      formatWeightValueKg(35)
    );
    expect(screen.getByTestId('weight-adjust-was-squat')).toHaveTextContent(
      formatWasWeightLabel(70)
    );
    expect(screen.queryByTestId('weight-adjust-was-bench-press')).toBeNull();

    await fireEvent.press(screen.getByTestId('weight-adjust-plus-bench-press'));
    expect(
      screen.getByTestId('weight-adjust-value-bench-press')
    ).toHaveTextContent(formatWeightValueKg(22.5));
    expect(screen.getByTestId('weight-adjust-was-bench-press')).toHaveTextContent(
      formatWasWeightLabel(20)
    );
    await fireEvent.press(screen.getByTestId('weight-adjust-minus-bench-press'));
    expect(
      screen.getByTestId('weight-adjust-value-bench-press')
    ).toHaveTextContent(formatWeightValueKg(20));
    expect(screen.queryByTestId('weight-adjust-was-bench-press')).toBeNull();

    // 0.5 kg is off by default: the 62.5 kg suggestion steps by 2.5 kg.
    await fireEvent.press(screen.getByTestId('weight-adjust-plus-squat'));
    expect(screen.getByTestId('weight-adjust-value-squat')).toHaveTextContent(
      formatWeightValueKg(65)
    );

    await fireEvent.press(screen.getByTestId('weight-adjust-save-button'));
    expect(onSave).toHaveBeenCalledWith({
      squat: 65,
      'bench-press': 20,
      'barbell-row': 25,
      'overhead-press': 20,
      deadlift: 35,
    });
    expect(onRequestClose).toHaveBeenCalledTimes(1);
  });

  it('steps 0.5 kg micro-plates when stocked and saves the micro-plate weight', async () => {
    const { screen, onSave } = await renderMultiSheet({
      liftWeights: { squat: 70 },
      equipmentConfig: commercialWithPlates([
        ...DEFAULT_COMMERCIAL_PLATES,
        0.5,
      ]),
    });
    await fireEvent.press(screen.getByTestId('weight-adjust-plus-squat'));
    expect(screen.getByTestId('weight-adjust-value-squat')).toHaveTextContent(
      formatWeightValueKg(63.5)
    );
    await fireEvent.press(screen.getByTestId('weight-adjust-save-button'));
    expect(onSave).toHaveBeenCalledWith({
      squat: 63.5,
      'bench-press': 20,
      'barbell-row': 27,
      'overhead-press': 20,
      deadlift: 36,
    });
  });

  it('leaves drafts unsaved on cancel', async () => {
    const { screen, onSave, onRequestClose } = await renderMultiSheet();
    await fireEvent.press(screen.getByTestId('weight-adjust-plus-squat'));
    await fireEvent.press(screen.getByTestId('weight-adjust-cancel-button'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onRequestClose).toHaveBeenCalledTimes(1);
  });
});

describe('WeightAdjustSheet — single-lift mode', () => {
  it.each(['light', 'dark'] as const)(
    'renders the exercise header, stepper, Was/Reset, sleeve preview, caption, note, and footer in %s theme',
    async (theme) => {
      const { screen } = await renderSingleSheet({ theme });
      const palette = theme === 'light' ? lightPalette : darkPalette;
      const sheetColors = WEIGHT_ADJUST_SHEET_COLORS[theme];

      expect(screen.getByTestId('weight-adjust-title')).toHaveTextContent(
        sentenceCaseLiftName('squat')
      );
      expect(screen.getByTestId('weight-adjust-title').props.accessibilityRole)
        .toBe('header');
      expect(flattenedStyle(screen.getByTestId('weight-adjust-title')))
        .toMatchObject({ fontFamily: fontFamilies.bold });
      expect(screen.getByTestId('weight-adjust-subtitle')).toHaveTextContent(
        WEIGHT_ADJUST_COPY.singleSubtitle
      );

      expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
        formatWeightValueKg(70)
      );
      expect(
        flattenedStyle(screen.getByTestId('weight-adjust-hero-weight'))
      ).toMatchObject({
        width: '100%',
        textAlign: 'center',
        fontFamily: fontFamilies.bold,
        fontVariant: ['tabular-nums'],
      });
      expect(
        flattenedStyle(screen.getByTestId('weight-adjust-stepper'))
      ).toMatchObject({
        width: '100%',
        height: WEIGHT_ADJUST_STEPPER_SIZE.hero,
        flexDirection: 'row',
        alignItems: 'center',
      });
      for (const trackId of [
        'weight-adjust-minus-track',
        'weight-adjust-plus-track',
      ]) {
        expect(flattenedStyle(screen.getByTestId(trackId))).toMatchObject({
          width: WEIGHT_ADJUST_STEPPER_SIZE.hero,
          alignItems: 'center',
          justifyContent: 'center',
        });
      }
      expect(
        flattenedStyle(screen.getByTestId('weight-adjust-readout-track'))
      ).toMatchObject({
        flex: 1,
        minWidth: 0,
        alignItems: 'center',
        justifyContent: 'center',
      });
      expect(screen.getByTestId('weight-adjust-was')).toHaveTextContent(
        formatWasWeightLabel(70)
      );
      const wasRow = screen.getByTestId('weight-adjust-was-row');
      expect(flattenedStyle(wasRow)).toMatchObject({
        height: 28,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
      });
      expect(flattenedStyle(wasRow).flexWrap).toBeUndefined();
      expect(screen.queryByTestId('weight-adjust-reset')).toBeNull();

      const minus = screen.getByTestId('weight-adjust-minus');
      const plus = screen.getByTestId('weight-adjust-plus');
      expect(minus.props.accessibilityLabel).toBe(
        formatDecreaseWeightAccessibilityLabel()
      );
      expect(plus.props.accessibilityLabel).toBe(
        formatIncreaseWeightAccessibilityLabel()
      );
      expect(minus.props.accessibilityRole).toBe('button');
      expect(plus.props.accessibilityRole).toBe('button');
      expect(flattenedStyle(minus)).toMatchObject({
        width: WEIGHT_ADJUST_STEPPER_SIZE.hero,
        height: WEIGHT_ADJUST_STEPPER_SIZE.hero,
        backgroundColor: sheetColors.stepperFill,
        borderWidth: 0,
      });
      expect(
        flattenedStyle(minus).width
      ).toBeGreaterThanOrEqual(48);
      expect(
        flattenedStyle(plus).height
      ).toBeGreaterThanOrEqual(48);

      const preview = screen.getByTestId('weight-adjust-sleeve-preview');
      expect(flattenedStyle(preview)).toMatchObject({
        width: '100%',
        height: BUMPER_PLATE_HEIGHT,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      });
      expect(screen.getByTestId('weight-adjust-sleeve')).toBeTruthy();
      expect(
        flattenedStyle(screen.getByTestId('weight-adjust-sleeve-caption'))
      ).toMatchObject({
        color: palette.inkSecondary,
        fontSize: 12.5,
        lineHeight: 18,
        minHeight: 36,
        width: '100%',
        textAlign: 'center',
        fontVariant: ['tabular-nums'],
      });
      expect(
        flattenedStyle(
          screen.getByTestId('weight-adjust-sleeve-caption-container')
        )
      ).toMatchObject({
        width: '100%',
        minHeight: 36,
        alignItems: 'flex-start',
        justifyContent: 'center',
      });
      expect(screen.getByTestId('weight-adjust-note')).toHaveTextContent(
        WEIGHT_ADJUST_COPY.note
      );
      expect(flattenedStyle(screen.getByTestId('weight-adjust-note')))
        .toMatchObject({ color: palette.inkMuted, fontSize: 12 });

      expect(
        within(screen.getByTestId('weight-adjust-apply-button')).getByText(
          WEIGHT_ADJUST_COPY.applyWeight
        )
      ).toBeTruthy();
      expect(
        flattenedStyle(screen.getByTestId('weight-adjust-apply-button'))
          .backgroundColor
      ).toBe(palette.accentPrimary);
      expect(
        within(screen.getByTestId('weight-adjust-cancel-button')).getByText(
          WEIGHT_ADJUST_COPY.cancel
        )
      ).toBeTruthy();
      expect(screen.getByTestId('weight-adjust-sheet').props.accessibilityViewIsModal)
        .toBe(true);
    }
  );

  it('shows Reset only when dirty and restores the baseline', async () => {
    const { screen } = await renderSingleSheet({
      theme: 'light',
      initialWeightKg: 70,
      baselineKg: 70,
    });
    expect(screen.queryByTestId('weight-adjust-reset')).toBeNull();

    await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(67.5)
    );
    expect(screen.getByTestId('weight-adjust-was')).toHaveTextContent(
      formatWasWeightLabel(70)
    );

    const reset = screen.getByTestId('weight-adjust-reset');
    expect(reset.props.accessibilityLabel).toBe(
      formatResetAccessibilityLabel(70)
    );
    expect(reset.props.hitSlop).toEqual({
      top: 10,
      bottom: 10,
      left: 8,
      right: 8,
    });
    expect(flattenedStyle(reset)).toMatchObject({
      minHeight: 0,
      paddingVertical: 0,
      paddingHorizontal: 0,
      borderWidth: 0,
      backgroundColor: 'transparent',
    });
    expect(flattenedStyle(reset).height).toBeUndefined();
    expect(
      flattenedStyle(screen.getByTestId('weight-adjust-was-row')).height
    ).toBe(28);
    const resetText = within(reset).getByText(WEIGHT_ADJUST_COPY.reset);
    expect(flattenedStyle(resetText)).toMatchObject({
      color: WEIGHT_ADJUST_SHEET_COLORS.light.resetInk,
      fontSize: 13,
    });

    await fireEvent.press(reset);
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(70)
    );
    expect(screen.queryByTestId('weight-adjust-reset')).toBeNull();
  });

  it('keeps stepper, reset row, sleeve frame, and caption geometry fixed across value and empty-bar changes', async () => {
    const { screen } = await renderSingleSheet({
      initialWeightKg: 22.5,
      baselineKg: 22.5,
    });
    const snapshot = () => ({
      stepper: flattenedStyle(screen.getByTestId('weight-adjust-stepper')),
      minusTrack: flattenedStyle(
        screen.getByTestId('weight-adjust-minus-track')
      ),
      plusTrack: flattenedStyle(screen.getByTestId('weight-adjust-plus-track')),
      readoutTrack: flattenedStyle(
        screen.getByTestId('weight-adjust-readout-track')
      ),
      heroWeight: flattenedStyle(
        screen.getByTestId('weight-adjust-hero-weight')
      ),
      wasRow: flattenedStyle(screen.getByTestId('weight-adjust-was-row')),
      preview: flattenedStyle(
        screen.getByTestId('weight-adjust-sleeve-preview')
      ),
      captionContainer: flattenedStyle(
        screen.getByTestId('weight-adjust-sleeve-caption-container')
      ),
      caption: flattenedStyle(
        screen.getByTestId('weight-adjust-sleeve-caption')
      ),
    });
    const before = snapshot();

    await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(20)
    );
    expect(screen.getByTestId('weight-adjust-reset')).toBeTruthy();
    expect(
      screen.getByTestId('weight-adjust-sleeve-caption')
    ).toHaveTextContent(WEIGHT_ADJUST_COPY.emptyBar);
    expect(snapshot()).toEqual(before);

    await fireEvent.press(screen.getByTestId('weight-adjust-plus'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(22.5)
    );
    expect(screen.queryByTestId('weight-adjust-reset')).toBeNull();
    expect(snapshot()).toEqual(before);
  });

  it.each(['light', 'dark'] as const)(
    'uses the theme Reset ink in %s',
    async (theme) => {
      const { screen } = await renderSingleSheet({ theme });
      await fireEvent.press(screen.getByTestId('weight-adjust-plus'));
      expect(
        flattenedStyle(
          within(screen.getByTestId('weight-adjust-reset')).getByText(
            WEIGHT_ADJUST_COPY.reset
          )
        ).color
      ).toBe(WEIGHT_ADJUST_SHEET_COLORS[theme].resetInk);
    }
  );

  it('steps through micro-plate weights when 0.5 kg is enabled and disables minus at the bar', async () => {
    const { screen } = await renderSingleSheet({
      initialWeightKg: 20,
      baselineKg: 20,
      equipmentConfig: commercialWithPlates([
        ...DEFAULT_COMMERCIAL_PLATES,
        0.5,
      ]),
    });
    const minus = screen.getByTestId('weight-adjust-minus');
    const plus = screen.getByTestId('weight-adjust-plus');

    expect(minus.props.accessibilityState).toMatchObject({ disabled: true });
    expect(flattenedStyle(minus).opacity).toBeCloseTo(0.35);
    expect(plus.props.accessibilityState).toMatchObject({ disabled: false });

    await fireEvent.press(screen.getByTestId('weight-adjust-plus'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(21)
    );
    expect(screen.getByTestId('weight-adjust-minus').props.accessibilityState)
      .toMatchObject({ disabled: false });
    await fireEvent.press(screen.getByTestId('weight-adjust-plus'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(22)
    );
    await fireEvent.press(screen.getByTestId('weight-adjust-plus'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(22.5)
    );
    await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(22)
    );
  });

  it('steps 2.5 kg increments when 0.5 kg is off and disables minus at the bar', async () => {
    const { screen } = await renderSingleSheet({
      initialWeightKg: 20,
      baselineKg: 20,
    });
    await fireEvent.press(screen.getByTestId('weight-adjust-plus'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(22.5)
    );
    await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(20)
    );
    expect(
      screen.getByTestId('weight-adjust-minus').props.accessibilityState
    ).toMatchObject({ disabled: true });
  });

  it('caps Home Rack steps at maxLoadKg and disables plus at the profile max', async () => {
    const homeConfig = homeEquipmentConfig();
    expect(homeConfig.maxLoadKg).toBe(97.5);
    const { screen } = await renderSingleSheet({
      initialWeightKg: 95,
      baselineKg: 95,
      equipmentConfig: homeConfig,
    });
    expect(
      screen.getByTestId('weight-adjust-plus').props.accessibilityState
    ).toMatchObject({ disabled: false });
    await fireEvent.press(screen.getByTestId('weight-adjust-plus'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(97.5)
    );
    expect(
      screen.getByTestId('weight-adjust-plus').props.accessibilityState
    ).toMatchObject({ disabled: true });
    expect(
      screen.getByTestId('weight-adjust-minus').props.accessibilityState
    ).toMatchObject({ disabled: false });
  });

  it('caps Commercial steps at max(300, currentWeightKg + 40) and disables plus at the cap', async () => {
    const config = defaultEquipmentConfig();
    const steps = getWeightAdjustStepsKg({
      ...config,
      currentWeightKg: 260,
    });
    expect(steps[steps.length - 1]).toBe(300);
    const { screen } = await renderSingleSheet({
      initialWeightKg: 260,
      baselineKg: 260,
      equipmentConfig: config,
    });
    const presses = steps.filter((step) => step > 260).length;
    for (let index = 0; index < presses; index += 1) {
      await fireEvent.press(screen.getByTestId('weight-adjust-plus'));
    }
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(300)
    );
    expect(
      screen.getByTestId('weight-adjust-plus').props.accessibilityState
    ).toMatchObject({ disabled: true });

    const heavy = await renderSingleSheet({
      initialWeightKg: 320,
      baselineKg: 320,
      equipmentConfig: config,
    });
    expect(
      heavy.screen.getByTestId('weight-adjust-plus').props.accessibilityState
    ).toMatchObject({ disabled: false });
    await fireEvent.press(heavy.screen.getByTestId('weight-adjust-plus'));
    expect(
      heavy.screen.getByTestId('weight-adjust-hero-weight')
    ).toHaveTextContent(formatWeightValueKg(322.5));
  });

  it('reuses the sleeve renderer with no loading arrow or span bracket and shows Each side caption', async () => {
    const config = defaultEquipmentConfig();
    const { screen } = await renderSingleSheet({
      initialWeightKg: 50,
      baselineKg: 50,
      equipmentConfig: config,
    });
    const expectedPlates = solvePlateLoading({
      targetWeightKg: 50,
      barWeightKg: config.barWeightKg,
      availablePlatesKg: config.availablePlatesKg,
      platePairLimits: config.platePairLimits,
      currentPlatesPerSideKg: [],
      mode: 'workset',
    }).targetPlatesPerSideKg;
    expect(expectedPlates.length).toBeGreaterThan(0);

    const preview = screen.getByTestId('weight-adjust-sleeve-preview');
    expect(within(preview).getByTestId('weight-adjust-sleeve')).toBeTruthy();
    expect(within(preview).queryByTestId('delta-add-arrow')).toBeNull();
    expect(within(preview).queryByTestId('delta-remove-arrow')).toBeNull();
    expect(within(preview).queryByTestId('delta-add-span')).toBeNull();
    expect(within(preview).queryByTestId('sleeve-note')).toBeNull();
    expectedPlates.forEach((plateKg, index) => {
      expect(
        textContent(within(preview).getByTestId(`plate-label-keep-${index}`))
      ).toBe(formatWeightKg(plateKg));
    });
    expect(
      screen.getByTestId('weight-adjust-sleeve-caption')
    ).toHaveTextContent(formatEachSideCaption(expectedPlates));
    expect(formatEachSideCaption([10, 5])).toBe('Each side: 10 + 5 kg');
  });

  it('shows Empty bar and the bare EmptyBarSleeve at bar weight, then updates live', async () => {
    const { screen } = await renderSingleSheet({
      initialWeightKg: 20,
      baselineKg: 20,
    });
    const preview = screen.getByTestId('weight-adjust-sleeve-preview');
    expect(within(preview).queryByTestId('weight-adjust-sleeve')).toBeNull();
    expect(within(preview).getByTestId('barbell-svg')).toBeTruthy();
    expect(
      screen.getByTestId('weight-adjust-sleeve-caption')
    ).toHaveTextContent(WEIGHT_ADJUST_COPY.emptyBar);
    expect(formatEachSideCaption([])).toBe(WEIGHT_ADJUST_COPY.emptyBar);

    await fireEvent.press(screen.getByTestId('weight-adjust-plus'));
    expect(screen.getByTestId('weight-adjust-hero-weight')).toHaveTextContent(
      formatWeightValueKg(22.5)
    );
    expect(
      within(screen.getByTestId('weight-adjust-sleeve-preview')).getByTestId(
        'weight-adjust-sleeve'
      )
    ).toBeTruthy();
    expect(
      screen.getByTestId('weight-adjust-sleeve-caption')
    ).toHaveTextContent(
      formatEachSideCaption(
        solvePlateLoading({
          targetWeightKg: 22.5,
          barWeightKg: 20,
          availablePlatesKg: defaultEquipmentConfig().availablePlatesKg,
          platePairLimits: defaultEquipmentConfig().platePairLimits,
          currentPlatesPerSideKg: [],
          mode: 'workset',
        }).targetPlatesPerSideKg
      )
    );
    expect(
      within(screen.getByTestId('weight-adjust-sleeve-preview')).queryByTestId(
        'delta-add-arrow'
      )
    ).toBeNull();
    expect(
      within(screen.getByTestId('weight-adjust-sleeve-preview')).queryByTestId(
        'delta-add-span'
      )
    ).toBeNull();
  });

  it('applies the stepped weight and closes', async () => {
    const { screen, onApply, onRequestClose } = await renderSingleSheet({
      initialWeightKg: 70,
      baselineKg: 70,
    });
    await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
    await fireEvent.press(screen.getByTestId('weight-adjust-apply-button'));
    expect(onApply).toHaveBeenCalledWith(67.5);
    expect(onRequestClose).toHaveBeenCalledTimes(1);
  });

  it.each(['cancel', 'backdrop', 'close', 'requestClose'] as const)(
    'closes without applying via %s',
    async (path) => {
      const { screen, onApply, onRequestClose } = await renderSingleSheet({
        initialWeightKg: 70,
        baselineKg: 70,
      });
      await fireEvent.press(screen.getByTestId('weight-adjust-minus'));
      if (path === 'cancel') {
        await fireEvent.press(screen.getByTestId('weight-adjust-cancel-button'));
      } else if (path === 'backdrop') {
    await fireEvent.press(
      screen.getByTestId('weight-adjust-backdrop', {
        includeHiddenElements: true,
      })
    );
      } else if (path === 'close') {
        await fireEvent.press(screen.getByTestId('weight-adjust-close-button'));
      } else {
    await fireEvent(screen.getByTestId('weight-adjust-modal'), 'requestClose');
      }
      expect(onApply).not.toHaveBeenCalled();
      expect(onRequestClose).toHaveBeenCalledTimes(1);
    }
  );
});
