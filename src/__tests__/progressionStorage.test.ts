import AsyncStorage from '@react-native-async-storage/async-storage';
import { DELOAD_MESSAGE } from '../program/progression';
import {
  clearProgressionStorage,
  flushProgressionPersistence,
  loadProgressionState,
  PROGRESSION_STORAGE_KEY,
  saveProgressionState,
} from '../storage/progressionStorage';

describe('Progression persistence storage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await clearProgressionStorage();
  });

  it('round-trips lift weight overrides and pending deloads', async () => {
    const state = {
      version: 1 as const,
      liftWeights: { squat: 62.5 },
      pendingDeloads: [
        {
          liftId: 'squat' as const,
          liftName: 'Squat',
          previousWeightKg: 70,
          newWeightKg: 62.5,
          message: DELOAD_MESSAGE,
        },
      ],
    };
    await saveProgressionState(state);
    await flushProgressionPersistence();

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      PROGRESSION_STORAGE_KEY,
      JSON.stringify(state)
    );
    expect(await loadProgressionState()).toEqual(state);
  });

  it('returns null for missing or corrupt payloads', async () => {
    expect(await loadProgressionState()).toBeNull();
    await AsyncStorage.setItem(PROGRESSION_STORAGE_KEY, '{broken');
    expect(await loadProgressionState()).toBeNull();
  });
});
