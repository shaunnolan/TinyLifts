import React from 'react';
import { StyleSheet } from 'react-native';
import { render, within } from '@testing-library/react-native';
import {
  PLATE_CHANGE_COLORS,
  PlateChangeStrip,
} from '../components/PlateChangeStrip';
import { BarbellSleeve } from '../components/BarbellSleeve';
import { PLATE_CHANGE_COPY } from '../copy/activeSetCopy';
import { formatPlateChangeAccessibilityLabel } from '../copy/format';
import type { PlateLoadPlan } from '../solver/plateSolver';
import { ThemeProvider } from '../theme/ThemeProvider';
import {
  darkPalette,
  fontFamilies,
  lightPalette,
  typography,
} from '../theme/tokens';

async function renderStrip(
  previousPlatesPerSide: readonly number[],
  nextPlatesPerSide: readonly number[],
  theme: 'light' | 'dark' = 'light'
) {
  return render(
    <ThemeProvider initialPreference={theme}>
      <PlateChangeStrip
        previousPlatesPerSide={previousPlatesPerSide}
        nextPlatesPerSide={nextPlatesPerSide}
      />
    </ThemeProvider>
  );
}

function flattenedStyle(node: { props: { style?: unknown } }) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    any
  >;
}

describe('PlateChangeStrip', () => {
  it.each([
    ['light', 360],
    ['light', 390],
    ['dark', 360],
    ['dark', 390],
  ] as const)(
    'renders the add-only state compactly in %s at %spx',
    async (theme, _width) => {
      const screen = await renderStrip([], [10], theme);
      const palette = theme === 'light' ? lightPalette : darkPalette;
      const colors = PLATE_CHANGE_COLORS[theme];
      const root = screen.getByTestId('plate-change-strip');

      expect(root.props.accessibilityLabel).toBe(
        formatPlateChangeAccessibilityLabel({ remove: [], add: [10] })
      );
      expect(root.props.accessibilityLabel).toBe('Each side: add 10 kg.');
      expect(root.props['aria-label']).toBe(root.props.accessibilityLabel);

      const eachSide = screen.getByTestId('plate-change-each-side');
      expect(eachSide).toHaveTextContent(PLATE_CHANGE_COPY.eachSide);
      expect(flattenedStyle(eachSide)).toMatchObject({
        color: palette.inkSecondary,
        fontSize: typography['body-sm'].fontSize,
        fontFamily: fontFamilies.medium,
        marginBottom: 6,
      });

      expect(screen.queryByTestId('plate-change-remove')).toBeNull();
      const addStrip = screen.getByTestId('plate-change-add');
      expect(flattenedStyle(addStrip)).toMatchObject({
        backgroundColor: colors.addStrip,
        borderWidth: 0,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
        flexDirection: 'row',
        columnGap: 8,
        width: '100%',
      });
      expect(within(addStrip).getByText(PLATE_CHANGE_COPY.add)).toBeTruthy();
      expect(flattenedStyle(within(addStrip).getByText(PLATE_CHANGE_COPY.add)))
        .toMatchObject({
          color: colors.addLabel,
          fontFamily: fontFamilies.semibold,
          fontSize: 13,
        });

      const token = screen.getByTestId('plate-change-add-token-0');
      expect(flattenedStyle(token)).toMatchObject({
        width: 30,
        height: 30,
        borderRadius: 9999,
        borderWidth: 1.5,
        backgroundColor: colors.addChipFill,
        borderColor: colors.addChipBorder,
      });
      const tokenText = within(token).getByText('10');
      expect(flattenedStyle(tokenText)).toMatchObject({
        color: colors.addChipText,
        fontFamily: fontFamilies.bold,
        fontSize: 12,
        lineHeight: 12,
        letterSpacing: 0,
        fontVariant: ['tabular-nums'],
      });
      expect(screen.queryByTestId('delta-badge-add')).toBeNull();
    }
  );

  it('renders remove above add with individual chips and a concise accessibility summary', async () => {
    const screen = await renderStrip(
      [10, 10, 5, 2.5],
      [10, 10, 5, 5, 0.5, 0.5, 0.5],
      'light'
    );
    const colors = PLATE_CHANGE_COLORS.light;

    expect(
      screen.getAllByTestId(/^plate-change-(remove|add)$/).map(
        (node) => node.props.testID
      )
    ).toEqual(['plate-change-remove', 'plate-change-add']);
    expect(screen.getByText(PLATE_CHANGE_COPY.eachSide)).toBeTruthy();
    expect(PLATE_CHANGE_COPY.remove.startsWith('− ')).toBe(true);

    const removeStrip = screen.getByTestId('plate-change-remove');
    expect(flattenedStyle(removeStrip)).toMatchObject({
      backgroundColor: colors.removeStrip,
      borderWidth: 0,
    });
    expect(
      flattenedStyle(within(removeStrip).getByText(PLATE_CHANGE_COPY.remove))
    ).toMatchObject({ color: colors.removeLabel, fontSize: 13 });
    const removeTokens = within(removeStrip).getAllByTestId(
      /^plate-change-remove-token-/
    );
    expect(removeTokens).toHaveLength(1);
    expect(within(removeTokens[0]).getByText('2.5')).toBeTruthy();
    expect(flattenedStyle(removeTokens[0])).toMatchObject({
      backgroundColor: colors.removeChipFill,
      borderColor: colors.removeChipBorder,
    });

    const addStrip = screen.getByTestId('plate-change-add');
    expect(flattenedStyle(addStrip)).toMatchObject({
      backgroundColor: colors.addStrip,
      borderWidth: 0,
    });
    const addTokens = within(addStrip).getAllByTestId(
      /^plate-change-add-token-/
    );
    expect(addTokens).toHaveLength(4);
    expect(
      addTokens.map(
        (token) => within(token).getByText(/./).props.children
      )
    ).toEqual(['5', '0.5', '0.5', '0.5']);
    expect(flattenedStyle(within(addTokens[0]).getByText('5'))).toMatchObject({
      fontSize: 12,
      lineHeight: 12,
      letterSpacing: 0,
    });
    expect(
      flattenedStyle(within(addTokens[1]).getByText('0.5'))
    ).toMatchObject({
      fontSize: 10.5,
      lineHeight: 10.5,
      letterSpacing: -0.2,
    });

    const root = screen.getByTestId('plate-change-strip');
    expect(root.props.accessibilityLabel).toBe(
      'Each side: remove 2.5 kg. Add 5, 0.5, 0.5, 0.5 kg.'
    );
    expect(screen.queryByText(/×/)).toBeNull();
  });

  it('renders remove-only without an add strip', async () => {
    const screen = await renderStrip([10, 10, 5], [10, 10], 'dark');
    const colors = PLATE_CHANGE_COLORS.dark;

    expect(screen.getByText(PLATE_CHANGE_COPY.eachSide)).toBeTruthy();
    expect(screen.queryByTestId('plate-change-add')).toBeNull();
    const removeStrip = screen.getByTestId('plate-change-remove');
    expect(flattenedStyle(removeStrip)).toMatchObject({
      backgroundColor: colors.removeStrip,
      borderWidth: 0,
    });
    const token = screen.getByTestId('plate-change-remove-token-0');
    expect(within(token).getByText('5')).toBeTruthy();
    expect(flattenedStyle(token)).toMatchObject({
      backgroundColor: colors.removeChipFill,
      borderColor: colors.removeChipBorder,
    });
    expect(flattenedStyle(within(token).getByText('5'))).toMatchObject({
      color: colors.removeChipText,
    });
    expect(screen.getByTestId('plate-change-strip').props.accessibilityLabel)
      .toBe('Each side: remove 5 kg.');
  });

  it('renders a quiet no-change line with no strips or Each side label', async () => {
    const screen = await renderStrip([10, 5], [10, 5], 'light');
    const palette = lightPalette;

    expect(screen.queryByTestId('plate-change-each-side')).toBeNull();
    expect(screen.queryByTestId('plate-change-remove')).toBeNull();
    expect(screen.queryByTestId('plate-change-add')).toBeNull();
    const none = screen.getByTestId('plate-change-none');
    expect(none).toHaveTextContent(PLATE_CHANGE_COPY.noChange);
    expect(flattenedStyle(none)).toMatchObject({
      color: palette.inkSecondary,
      fontSize: 13,
      lineHeight: 18,
    });
    expect(screen.getByTestId('plate-change-strip').props.accessibilityLabel)
      .toBe('Each side: no plate change.');
  });

  it('wraps six-plus individual plate chips with decimal sizing', async () => {
    const plates = [25, 20, 15, 10, 5, 2.5, 1.25, 0.5];
    const screen = await renderStrip([], plates, 'dark');
    const addStrip = screen.getByTestId('plate-change-add');
    const tokens = within(addStrip).getAllByTestId(
      /^plate-change-add-token-/
    );
    expect(tokens).toHaveLength(plates.length);
    expect(
      tokens.map((token) => within(token).getByText(/./).props.children)
    ).toEqual(['25', '20', '15', '10', '5', '2.5', '1.25', '0.5']);
    expect(
      flattenedStyle(within(addStrip).getByTestId('plate-change-add-token-0'))
    ).toMatchObject({ width: 30, height: 30, flexShrink: 0 });
    expect(flattenedStyle(screen.getByTestId('plate-change-add-chips')))
      .toMatchObject({
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 6,
      flex: 1,
      });
    expect(flattenedStyle(within(tokens[5]).getByText('2.5'))).toMatchObject({
      fontSize: 10.5,
      letterSpacing: -0.2,
    });
  });

  it('marks only the newly added plates on the sleeve for a partial swap', async () => {
    const previous = [10, 10, 5, 2.5];
    const next = [10, 10, 5, 5, 0.5, 0.5, 0.5];
    const plan: PlateLoadPlan = {
      requestedWeightKg: 70,
      achievedWeightKg: 70,
      barWeightKg: 7,
      mode: 'workset',
      currentPlatesPerSideKg: previous,
      targetPlatesPerSideKg: next,
      targetSideWeightKg: 31.5,
      sharedPrefix: [10, 10, 5],
      toRemove: [2.5],
      toAdd: [5, 0.5, 0.5, 0.5],
      addPerSideKg: 6.5,
      removePerSideKg: 2.5,
      netPerSideKg: 4,
      rounded: false,
      note: null,
      instruction: 'test instruction',
    };
    const screen = await render(
      <ThemeProvider initialPreference="light">
        <BarbellSleeve plan={plan} unchangedCount={3} reduceMotion>
          <PlateChangeStrip
            previousPlatesPerSide={previous}
            nextPlatesPerSide={next}
          />
        </BarbellSleeve>
      </ThemeProvider>
    );

    expect(screen.getByTestId('plate-change-remove-token-0')).toBeTruthy();
    expect(
      within(screen.getByTestId('plate-change-remove-token-0')).getByText(
        '2.5'
      )
    ).toBeTruthy();
    expect(
      screen.getAllByTestId(/^plate-change-add-token-/)
    ).toHaveLength(4);

    const span = screen.getByTestId('delta-add-span');
    const firstAdded = screen.getByTestId('plate-rect-add-3');
    const lastAdded = screen.getByTestId('plate-rect-add-6');
    const lastKept = screen.getByTestId('plate-rect-keep-2');
    expect(Number(span.props.x1)).toBeCloseTo(
      Number(firstAdded.props.x),
      3
    );
    expect(Number(span.props.x2)).toBeCloseTo(
      Number(lastAdded.props.x) + Number(lastAdded.props.width),
      3
    );
    expect(Number(span.props.x1)).toBeGreaterThan(
      Number(lastKept.props.x) + Number(lastKept.props.width)
    );
  });
});
