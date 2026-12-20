import { create } from 'zustand';
import { CueMode, nextCueMode } from '../rest/restCueConfig';

export interface PreferencesStoreState {
  /** Global sound/haptics preference used by multi-sensory cues. */
  cueMode: CueMode;
  setCueMode: (mode: CueMode) => void;
  cycleCueMode: () => void;
}

export const usePreferencesStore = create<PreferencesStoreState>((set) => ({
  cueMode: 'sound-and-haptics',
  setCueMode: (cueMode) => set({ cueMode }),
  cycleCueMode: () =>
    set((state) => ({ cueMode: nextCueMode(state.cueMode) })),
}));
