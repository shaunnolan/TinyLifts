import {
  RESET_LOCAL_DATA_BODY,
  RESET_LOCAL_DATA_CANCEL_LABEL,
  RESET_LOCAL_DATA_CLOSE_ACCESSIBILITY_LABEL,
  RESET_LOCAL_DATA_CLOSE_GLYPH,
  RESET_LOCAL_DATA_CONFIRM_LABEL,
  RESET_LOCAL_DATA_COPY,
  RESET_LOCAL_DATA_ROW_ACCESSIBILITY_LABEL,
  RESET_LOCAL_DATA_ROW_LABEL,
  RESET_LOCAL_DATA_TITLE,
  SETTINGS_COPY,
} from '../copy/settingsCopy';

describe('Reset local data copy', () => {
  it('owns the approved row, confirmation sheet, and action copy', () => {
    expect(RESET_LOCAL_DATA_ROW_LABEL).toBe('Reset local data');
    expect(RESET_LOCAL_DATA_TITLE).toBe('Reset local data?');
    expect(RESET_LOCAL_DATA_BODY).toBe(
      "Clears saved workouts, weights, equipment, and settings on this device. This can't be undone."
    );
    expect(RESET_LOCAL_DATA_CANCEL_LABEL).toBe('Cancel');
    expect(RESET_LOCAL_DATA_CONFIRM_LABEL).toBe('Reset data');
    expect(RESET_LOCAL_DATA_ROW_ACCESSIBILITY_LABEL).toBe(
      RESET_LOCAL_DATA_ROW_LABEL
    );
    expect(RESET_LOCAL_DATA_CLOSE_ACCESSIBILITY_LABEL).toBe('Close');
    expect(RESET_LOCAL_DATA_CLOSE_GLYPH).toBe('×');
    expect(SETTINGS_COPY.resetLocalData).toBe(RESET_LOCAL_DATA_COPY);
  });

  it('stays sentence case, calm, and free of exclamation warnings', () => {
    const allCopy = Object.values(RESET_LOCAL_DATA_COPY);
    for (const value of allCopy) {
      expect(value).not.toMatch(/!+/);
    }
    expect(RESET_LOCAL_DATA_TITLE.charAt(0)).toBe(
      RESET_LOCAL_DATA_TITLE.charAt(0).toUpperCase()
    );
    expect(RESET_LOCAL_DATA_CONFIRM_LABEL).toBe(
      `${RESET_LOCAL_DATA_CONFIRM_LABEL.charAt(0)}${RESET_LOCAL_DATA_CONFIRM_LABEL
        .slice(1)
        .toLowerCase()}`
    );
  });
});
