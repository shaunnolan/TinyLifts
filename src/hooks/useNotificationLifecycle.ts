import { useEffect } from 'react';
import { AppState } from 'react-native';
import { syncActiveRestCountdownNotification } from '../notifications/activeRestCountdownNotification';
import { usePreferencesStore } from '../store/preferencesStore';
import { useNotificationPreferencesStore } from '../store/notificationPreferencesStore';
import { useSessionStore } from '../store/sessionStore';

/**
 * Hydrates saved gentle-reminder preferences and keeps scheduled local
 * notifications in step with cue mode and real session activity.
 */
export function useNotificationLifecycle(): void {
  useEffect(() => {
    void useNotificationPreferencesStore
      .getState()
      .hydrateNotificationPreferences();
  }, []);

  useEffect(() => {
    return usePreferencesStore.subscribe((state, previous) => {
      if (state.cueMode !== previous.cueMode) {
        void useNotificationPreferencesStore
          .getState()
          .syncNotificationScheduleNow();
      }
    });
  }, []);

  useEffect(() => {
    return useSessionStore.subscribe((state, previous) => {
      const startedSession =
        previous.phase === 'launch' && state.phase === 'active';
      const bankedSession =
        previous.phase !== 'banked' && state.phase === 'banked';
      if (startedSession || bankedSession) {
        void useNotificationPreferencesStore
          .getState()
          .rescheduleReengagement();
      }
    });
  }, []);

  // Keeps the read-only Android active-rest countdown notification in step
  // with all three timer phases, silent expiry, and foreground reconciliation.
  useEffect(() => {
    const syncCountdown = () => {
      void syncActiveRestCountdownNotification(useSessionStore.getState());
    };
    syncCountdown();
    const unsubscribe = useSessionStore.subscribe((state, previous) => {
      const timerRelevantChanged =
        state.phase !== previous.phase ||
        state.restEndsAt !== previous.restEndsAt ||
        state.breatherEndsAt !== previous.breatherEndsAt ||
        state.completedSets !== previous.completedSets ||
        state.loadedPlatesPerSideKg !== previous.loadedPlatesPerSideKg ||
        state.liftWeights !== previous.liftWeights ||
        state.equipmentConfig !== previous.equipmentConfig ||
        state.sessionExtended !== previous.sessionExtended ||
        state.programId !== previous.programId ||
        state.workoutId !== previous.workoutId ||
        state.battery !== previous.battery;
      if (timerRelevantChanged) {
        syncCountdown();
      }
    });
    const appStateSubscription = AppState.addEventListener(
      'change',
      (nextState) => {
        if (nextState === 'active') {
          syncCountdown();
        }
      }
    );
    return () => {
      unsubscribe();
      appStateSubscription.remove();
    };
  }, []);
}
