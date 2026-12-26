import { buildWidgetSnapshot, WidgetSnapshotSource } from './widgetNextAction';
import { syncWidgetNextAction } from './widgetNative';

/**
 * Builds the next-action snapshot from plain session fields and pushes it to
 * the Android widget. Kept free of store imports so the session store can
 * refresh the widget after recovery actions without a circular dependency.
 */
export function syncWidgetSnapshotForSource(
  source: WidgetSnapshotSource
): Promise<boolean> {
  return syncWidgetNextAction(buildWidgetSnapshot(source));
}
