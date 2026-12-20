import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Returns the platform's reduce-motion preference, or null while the initial
 * asynchronous query is still pending.
 */
export function useReducedMotion(): boolean | null {
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    let subscription: { remove?: () => void } | undefined;

    const query = AccessibilityInfo.isReduceMotionEnabled?.();
    if (query && typeof query.then === 'function') {
      query
        .then((enabled) => {
          if (active) {
            setReduceMotion(Boolean(enabled));
          }
        })
        .catch(() => {
          if (active) {
            setReduceMotion(false);
          }
        });
    } else if (active) {
      setReduceMotion(false);
    }

    const listener = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      (enabled: boolean) => {
        if (active) {
          setReduceMotion(Boolean(enabled));
        }
      }
    );
    if (listener && typeof listener.remove === 'function') {
      subscription = listener;
    }

    return () => {
      active = false;
      subscription?.remove?.();
    };
  }, []);

  return reduceMotion;
}
