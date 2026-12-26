import { create } from 'zustand';
import { CueMode, nextCueMode } from '../rest/restCueConfig';
import {
  loadPreworkBreatherEnabled,
  savePreworkBreatherEnabled,
} from '../storage/breatherPreferenceStorage';

export interface PreferencesStoreState {
  /** Global sound/haptics preference used by multi-sensory cues. */
  cueMode: CueMode;
  /**
   * Legacy pre-work breather flag retained for API/storage compatibility.
   * The 60-second intra-lift Pre-work Set Breather is always enabled for v1,
   * so this value always resolves to true and never gates the breather.
   */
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
    // Preserve the legacy storage write for compatibility, but v1 always
    // enables the intra-lift breather.
    set({ preworkBreatherEnabled: true });
    void savePreworkBreatherEnabled(enabled);
  },
  togglePreworkBreather: () => {
    set({ preworkBreatherEnabled: true });
    void savePreworkBreatherEnabled(true);
  },
}));

export async function hydratePreworkBreatherPreference(): Promise<boolean | null> {
  const stored = await loadPreworkBreatherEnabled();
  // Read the legacy key for compatibility with old installs, but never let a
  // saved false flag disable the v1 Pre-work Set Breather.
  usePreferencesStore.setState({ preworkBreatherEnabled: true });
  return stored;
}

void hydratePreworkBreatherPreference();
