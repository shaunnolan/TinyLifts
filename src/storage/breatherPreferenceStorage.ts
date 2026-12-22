import AsyncStorage from '@react-native-async-storage/async-storage';

export const BREATHER_PREFERENCE_STORAGE_KEY =
  'tiny-lifts/prework-breather/v1';

export async function loadPreworkBreatherEnabled(): Promise<boolean | null> {
  try {
    const raw = await AsyncStorage.getItem(BREATHER_PREFERENCE_STORAGE_KEY);
    if (raw === 'true') {
      return true;
    }
    if (raw === 'false') {
      return false;
    }
    return null;
  } catch {
    return null;
  }
}

export async function savePreworkBreatherEnabled(
  enabled: boolean
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      BREATHER_PREFERENCE_STORAGE_KEY,
      enabled ? 'true' : 'false'
    );
  } catch {
    // Preference persistence is a convenience; never gate the set flow.
  }
}
