import { useEffect } from 'react';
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
}
