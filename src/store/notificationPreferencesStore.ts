import { create } from 'zustand';
import { TransitionAnchorId } from '../notifications/notificationCopy';
import {
  createDefaultNotificationPreferences,
  NotificationPreferences,
} from '../notifications/notificationPreferences';
import {
  cancelReengagementNudge,
  cancelTransitionAnchorNotification,
  cueSettingsForMode,
  ensureNotificationPermissionAsync,
  hasNotificationPermissionAsync,
  scheduleReengagementNudge,
  scheduleTransitionAnchorNotification,
  syncNotificationSchedule,
} from '../notifications/notificationScheduler';
import {
  loadNotificationPreferences,
  saveNotificationPreferences,
} from '../storage/notificationPreferenceStorage';
import { usePreferencesStore } from './preferencesStore';

export interface NotificationPreferencesStoreState
  extends NotificationPreferences {
  setTransitionAnchorEnabled: (
    anchorId: TransitionAnchorId,
    enabled: boolean
  ) => Promise<void>;
  setReengagementEnabled: (enabled: boolean) => Promise<void>;
  hydrateNotificationPreferences: () => Promise<void>;
  rescheduleReengagement: () => Promise<void>;
  syncNotificationScheduleNow: () => Promise<void>;
}

function getCueSettings() {
  return cueSettingsForMode(usePreferencesStore.getState().cueMode);
}

function selectPreferences(
  state: Pick<NotificationPreferencesStoreState, 'anchors' | 'reengagement'>
): NotificationPreferences {
  return {
    anchors: { ...state.anchors },
    reengagement: state.reengagement,
  };
}

function currentPreferences(): NotificationPreferences {
  return selectPreferences(useNotificationPreferencesStore.getState());
}

export const useNotificationPreferencesStore =
  create<NotificationPreferencesStoreState>((set, get) => ({
    ...createDefaultNotificationPreferences(),

    setTransitionAnchorEnabled: async (anchorId, enabled) => {
      if (enabled) {
        const granted = await ensureNotificationPermissionAsync();
        if (!granted) {
          return;
        }
      }

      set((state) => ({
        anchors: { ...state.anchors, [anchorId]: enabled },
      }));
      await saveNotificationPreferences(currentPreferences());

      const cues = getCueSettings();
      if (enabled) {
        await scheduleTransitionAnchorNotification(anchorId, cues);
      } else {
        await cancelTransitionAnchorNotification(anchorId);
      }
    },

    setReengagementEnabled: async (enabled) => {
      if (enabled) {
        const granted = await ensureNotificationPermissionAsync();
        if (!granted) {
          return;
        }
      }

      set({ reengagement: enabled });
      await saveNotificationPreferences(currentPreferences());

      const cues = getCueSettings();
      if (enabled) {
        await scheduleReengagementNudge(cues);
      } else {
        await cancelReengagementNudge();
      }
    },

    hydrateNotificationPreferences: async () => {
      const stored = await loadNotificationPreferences();
      if (stored) {
        set({
          anchors: { ...stored.anchors },
          reengagement: stored.reengagement,
        });
      }
      await syncNotificationSchedule(currentPreferences(), getCueSettings());
    },

    rescheduleReengagement: async () => {
      if (!get().reengagement) {
        return;
      }
      const permitted = await hasNotificationPermissionAsync();
      if (!permitted) {
        return;
      }
      await scheduleReengagementNudge(getCueSettings());
    },

    syncNotificationScheduleNow: async () => {
      await syncNotificationSchedule(currentPreferences(), getCueSettings());
    },
  }));
