import { create } from 'zustand';

export type SmokePhase = 'launch' | 'active' | 'banked';

export interface SessionSmokeState {
  phase: SmokePhase;
  liftName: string;
  targetWeightKg: number;
  targetReps: number;
  sessionsBanked: number;
  startEmptyBar: () => void;
  completeEmptyBarSet: () => void;
  resetToLaunch: () => void;
}

export const useSessionStore = create<SessionSmokeState>((set) => ({
  phase: 'launch',
  liftName: 'Squat',
  targetWeightKg: 20,
  targetReps: 5,
  sessionsBanked: 0,
  startEmptyBar: () => set({ phase: 'active' }),
  completeEmptyBarSet: () =>
    set((state) => ({
      phase: 'banked',
      sessionsBanked: state.sessionsBanked + 1,
    })),
  resetToLaunch: () => set({ phase: 'launch' }),
}));
