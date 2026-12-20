import {
  selectSessionStateForWidget,
  useSessionStore,
} from '../store/sessionStore';
import { syncWidgetNextAction } from './widgetNative';
import { buildWidgetSnapshot, WidgetSnapshotSource } from './widgetNextAction';

export function syncWidgetFromState(
  state: WidgetSnapshotSource = selectSessionStateForWidget(
    useSessionStore.getState()
  )
): Promise<boolean> {
  return syncWidgetNextAction(buildWidgetSnapshot(state));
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
