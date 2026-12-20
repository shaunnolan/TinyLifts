import { WorkoutId } from '../program/programEngine';

export const WIDGET_DEEP_LINK_SCHEME = 'tinylifts';
export const WIDGET_START_URL = 'tinylifts://session/start?source=widget';

export interface WidgetDeepLinkAction {
  type: 'start-session';
  source: string | null;
  workoutId: WorkoutId | null;
}

function parseQuery(query: string): Map<string, string> {
  const params = new Map<string, string>();
  if (!query) {
    return params;
  }
  for (const pair of query.split('&')) {
    if (!pair) {
      continue;
    }
    const [rawKey, rawValue = ''] = pair.split('=');
    try {
      params.set(
        decodeURIComponent(rawKey),
        decodeURIComponent(rawValue.replace(/\+/g, ' '))
      );
    } catch {
      // Ignore malformed query fragments rather than failing the launch.
    }
  }
  return params;
}

/**
 * Recognizes the widget's Start deep link:
 * - tinylifts://session/start?source=widget (canonical)
 * - tinylifts://start?source=widget (short form)
 * - tinylifts:///session/start (empty host form)
 */
export function parseWidgetDeepLink(
  url: string | null | undefined
): WidgetDeepLinkAction | null {
  if (!url || typeof url !== 'string') {
    return null;
  }
  const match = url
    .trim()
    .match(/^tinylifts:\/\/([^/?#]*)([^?#]*)?(?:\?([^#]*))?/i);
  if (!match) {
    return null;
  }

  const host = (match[1] ?? '').toLowerCase();
  const path = (match[2] ?? '').replace(/\/+$/, '').toLowerCase();
  const isStart =
    (host === 'session' && path === '/start') ||
    host === 'start' ||
    (host === '' && path === '/session/start');

  if (!isStart) {
    return null;
  }

  const params = parseQuery(match[3] ?? '');
  const workoutParam = (params.get('workout') ?? '').toUpperCase();
  const workoutId: WorkoutId | null =
    workoutParam === 'A' || workoutParam === 'B' ? workoutParam : null;

  return {
    type: 'start-session',
    source: params.get('source') ?? null,
    workoutId,
  };
}
