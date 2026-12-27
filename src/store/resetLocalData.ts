import { DEFAULT_EFFORT_LEVEL } from '../ledger/ledgerMath';
import { clearActiveRestCountdownNotification } from '../notifications/activeRestCountdownNotification';
import { cancelAllTinyLiftsNotifications } from '../notifications/notificationScheduler';
import {
  cancelRestCueNotification,
  flushRestCueNotificationQueue,
} from '../notifications/restCueNotification';
import { createDefaultNotificationPreferences } from '../notifications/notificationPreferences';
import { DEFAULT_WORKOUT_ID } from '../program/programEngine';
import { DEFAULT_STATION_ENVIRONMENT } from '../program/stationShift';
import { REST_DURATION_MS } from '../rest/restTimer';
import {
  AppSettings,
  cloneDefaultSettings,
  deriveEquipmentConfig,
} from '../settings/settings';
import { DEFAULT_BAR_WEIGHT_KG } from '../solver/plateSolver';
import { flushActiveSessionPersistence } from '../storage/activeSessionStorage';
import { flushLedgerPersistence } from '../storage/ledgerStorage';
import { flushProgressionPersistence } from '../storage/progressionStorage';
import { flushReentryDismissalPersistence } from '../storage/reentryDismissalStorage';
import { flushSettingsPersistence } from '../storage/settingsStorage';
import {
  APP_OWNED_STORAGE_KEYS,
  APP_STORAGE_KEYS,
  clearAllAppOwnedStorage,
} from '../storage/storageKeys';
import { syncWidgetFromState } from '../widget/widgetSync';
import { useNotificationPreferencesStore } from './notificationPreferencesStore';
import { usePreferencesStore } from './preferencesStore';
import { useSessionStore } from './sessionStore';
import { useSettingsStore } from './settingsStore';

export { APP_OWNED_STORAGE_KEYS, APP_STORAGE_KEYS, clearAllAppOwnedStorage };

function resetSettingsStoreToDefaults(defaults: AppSettings): void {
  useSettingsStore.setState({
    theme: defaults.theme,
    feedback: defaults.feedback,
    equipment: defaults.equipment,
    hydrated: true,
  });
}

function resetNotificationPreferencesStoreToDefaults(): void {
  const defaults = createDefaultNotificationPreferences();
  useNotificationPreferencesStore.setState({
    anchors: { ...defaults.anchors },
    reengagement: defaults.reengagement,
  });
}

function resetPreferencesStoreToDefaults(): void {
  usePreferencesStore.setState({
    cueMode: 'sound-and-haptics',
    preworkBreatherEnabled: true,
  });
}

function resetSessionStoreToDefaults(
  equipmentDefaults: AppSettings['equipment']
): void {
  useSessionStore.setState({
    phase: 'launch',
    programId: 'stronglifts-5x5',
    workoutId: DEFAULT_WORKOUT_ID,
    battery: 'full',
    targetWeightKg: DEFAULT_BAR_WEIGHT_KG,
    equipmentConfig: deriveEquipmentConfig(equipmentDefaults),
    liftWeights: {},
    stallCounts: {},
    sessionExtended: false,
    sessionsBanked: 0,
    lifetimeBankKg: 0,
    completedSets: [],
    lastSetFeedback: null,
    pendingDeloads: [],
    completedRunwaySteps: [],
    runwayExpanded: false,
    breatherEndsAt: null,
    restEndsAt: null,
    restDurationMs: REST_DURATION_MS,
    restCuePlayed: false,
    restCueScheduledFor: null,
    stationEnvironment: DEFAULT_STATION_ENVIRONMENT,
    pendingStationShift: null,
    loadedPlatesPerSideKg: [],
    lastSetUndo: null,
    savedActiveSession: null,
    sessionEffort: DEFAULT_EFFORT_LEVEL,
    sessionNote: '',
    feedbackMuted: false,
    lastSession: null,
    sessionHistory: [],
    dismissedReentryForSessionId: null,
  });
}

/**
 * S4B single source of truth for "Reset local data".
 *
 * Order matters:
 * 1. Cancel every scheduled Tiny Lifts notification, including the pending
 *    T-minus 30s rest cue notification and its queued schedule operations.
 * 2. Flush queued storage writes before removing keys so an in-flight write
 *    cannot recreate a key after cleanup.
 * 3. Remove every app-owned AsyncStorage key through the central registry.
 * 4. Reset all in-memory stores to fresh first-launch defaults without calling
 *    persisting store actions (so nothing is written back to storage).
 * 5. Push the clean Launch Workout A first-set preview to the Android widget.
 */
export async function resetLocalData(): Promise<void> {
  await Promise.allSettled([
    cancelAllTinyLiftsNotifications(),
    cancelRestCueNotification(),
    clearActiveRestCountdownNotification(),
    flushRestCueNotificationQueue(),
    flushActiveSessionPersistence(),
    flushSettingsPersistence(),
    flushProgressionPersistence(),
    flushLedgerPersistence(),
    flushReentryDismissalPersistence(),
  ]);

  await clearAllAppOwnedStorage();

  const defaults = cloneDefaultSettings();
  resetSettingsStoreToDefaults(defaults);
  resetNotificationPreferencesStoreToDefaults();
  resetPreferencesStoreToDefaults();
  resetSessionStoreToDefaults(defaults.equipment);

  try {
    await syncWidgetFromState();
  } catch {
    // Widget refresh is best-effort; reset still succeeds without native code.
  }
}
