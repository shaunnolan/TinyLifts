import {
  selectSessionStateForWidget,
  useSessionStore,
} from '../store/sessionStore';
import { buildWidgetSnapshot, WidgetSnapshotSource } from './widgetNextAction';
import { syncWidgetSnapshotForSource } from './widgetSyncCore';
import { syncWidgetNextAction } from './widgetNative';

export function syncWidgetFromState(
  state: WidgetSnapshotSource = selectSessionStateForWidget(
    useSessionStore.getState()
  )
): Promise<boolean> {
  return syncWidgetSnapshotForSource(state);
}

export function subscribeWidgetSync(): () => void {
  const initialSnapshot = buildWidgetSnapshot(
    selectSessionStateForWidget(useSessionStore.getState())
  );
  let previousLabel = initialSnapshot.nextLabel;
  void syncWidgetNextAction(initialSnapshot);

  return useSessionStore.subscribe((state) => {
    const snapshot = buildWidgetSnapshot(selectSessionStateForWidget(state));
    if (snapshot.nextLabel !== previousLabel) {
      previousLabel = snapshot.nextLabel;
      void syncWidgetNextAction(snapshot);
    }
  });
}
