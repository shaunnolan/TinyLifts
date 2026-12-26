import { useEffect } from 'react';
import * as Linking from 'expo-linking';
import { useSessionStore } from '../store/sessionStore';
import {
  parseWidgetDeepLink,
  WidgetDeepLinkAction,
} from '../widget/widgetDeepLink';
import { subscribeWidgetSync } from '../widget/widgetSync';

/**
 * Applies a recognized widget deep link by entering the active session at
 * Set 1. If the user is already mid-session, progress is preserved.
 */
export function applyWidgetDeepLink(
  action: WidgetDeepLinkAction | null
): boolean {
  if (!action || action.type !== 'start-session') {
    return false;
  }

  const state = useSessionStore.getState();
  if (
    state.phase === 'active' ||
    state.phase === 'breather' ||
    state.phase === 'rest' ||
    state.phase === 'stationShift' ||
    state.phase === 'batteryChoice'
  ) {
    return true;
  }

  if (state.phase === 'banked') {
    state.resetToLaunch();
  }

  if (action.workoutId) {
    useSessionStore.setState({ workoutId: action.workoutId });
  }
  useSessionStore.getState().startEmptyBar();
  return true;
}

/**
 * Subscribes to widget deep links and mirrors the next-action snapshot to the
 * native Android widget when that module is available.
 */
export function useWidgetIntegration(): void {
  useEffect(() => subscribeWidgetSync(), []);

  useEffect(() => {
    let cancelled = false;

    const handleUrl = (url: string | null) => {
      if (cancelled) {
        return;
      }
      applyWidgetDeepLink(parseWidgetDeepLink(url));
    };

    void Linking.getInitialURL()
      .then(handleUrl)
      .catch(() => undefined);
    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleUrl(url);
    });

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, []);
}
