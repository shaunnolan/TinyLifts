import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { AppText } from '../components/ui';
import { ThemeProvider } from '../theme/ThemeProvider';

function renderText(props: React.ComponentProps<typeof AppText>) {
  return render(
    <ThemeProvider initialPreference="light">
      <AppText {...props} />
    </ThemeProvider>
  );
}

describe('AppText font variant handling', () => {
  it('omits the fontVariant key entirely when tabular is false', async () => {
    const { getByText } = await renderText({ children: 'Plain text' });
    const style = StyleSheet.flatten(getByText('Plain text').props.style);

    // React Native's processFontVariant crashes on undefined, so the key must
    // not be present at all unless tabular numerals are requested.
    expect(Object.prototype.hasOwnProperty.call(style, 'fontVariant')).toBe(
      false
    );
  });

  it('sets tabular numerals when tabular is true', async () => {
    const { getByText } = await renderText({
      children: '5 reps',
      tabular: true,
    });
    const style = StyleSheet.flatten(getByText('5 reps').props.style);

    expect(style.fontVariant).toEqual(['tabular-nums']);
  });
});
