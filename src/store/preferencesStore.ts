import { create } from 'zustand';
import { CueMode, nextCueMode } from '../rest/restCueConfig';
import {
  loadPreworkBreatherEnabled,
  savePreworkBreatherEnabled,
} from '../storage/breatherPreferenceStorage';

export interface PreferencesStoreState {
  /** Global sound/haptics preference used by multi-sensory cues. */
  cueMode: CueMode;
  /** Optional 60-second pre-work breather before the first working set. */
  preworkBreatherEnabled: boolean;
  setCueMode: (mode: CueMode) => void;
  cycleCueMode: () => void;
  setPreworkBreatherEnabled: (enabled: boolean) => void;
  togglePreworkBreather: () => void;
}

export const usePreferencesStore = create<PreferencesStoreState>((set) => ({
  cueMode: 'sound-and-haptics',
  preworkBreatherEnabled: true,
  setCueMode: (cueMode) => set({ cueMode }),
  cycleCueMode: () =>
    set((state) => ({ cueMode: nextCueMode(state.cueMode) })),
  setPreworkBreatherEnabled: (enabled) => {
    set({ preworkBreatherEnabled: enabled });
    void savePreworkBreatherEnabled(enabled);
  },
  togglePreworkBreather: () =>
    set((state) => {
      const enabled = !state.preworkBreatherEnabled;
      void savePreworkBreatherEnabled(enabled);
      return { preworkBreatherEnabled: enabled };
    }),
}));

export async function hydratePreworkBreatherPreference(): Promise<boolean | null> {
  const stored = await loadPreworkBreatherEnabled();
  if (stored === null) {
    return null;
  }
  usePreferencesStore.setState({ preworkBreatherEnabled: stored });
  return stored;
}

void hydratePreworkBreatherPreference();
