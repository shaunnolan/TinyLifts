import {
  ACTIVE_REST_TIMER_CHANNEL_COPY,
} from '../copy/notificationsCopy';
import {
  ACTIVE_REST_NOTIFICATION_NATIVE_ID,
  ACTIVE_REST_TIMER_CHANNEL_ID,
} from '../notifications/activeRestCountdownNative';

declare const require: (moduleName: string) => any;
declare const process: { cwd: () => string };

const MODULE_DIR = 'modules/tiny-lifts-countdown';

function readModuleFile(relativePath: string): string {
  const fs = require('fs') as {
    readFileSync: (path: string, encoding: string) => string;
  };
  const path = require('path') as {
    join: (...parts: string[]) => string;
  };
  return fs.readFileSync(
    path.join(process.cwd(), MODULE_DIR, relativePath),
    'utf8'
  );
}

describe('TinyLiftsCountdown native module config', () => {
  const manifest = readModuleFile('android/src/main/AndroidManifest.xml');
  const moduleConfig = readModuleFile('expo-module.config.json');
  const moduleSource = readModuleFile(
    'android/src/main/java/expo/modules/tinyliftscountdown/TinyLiftsCountdownModule.kt'
  );
  const notificationSource = readModuleFile(
    'android/src/main/java/expo/modules/tinyliftscountdown/ActiveRestCountdownNotification.kt'
  );
  const receiverSource = readModuleFile(
    'android/src/main/java/expo/modules/tinyliftscountdown/ActiveRestCountdownExpiryReceiver.kt'
  );

  it('autolinks a local Android Expo module and registers a non-exported expiry receiver', () => {
    expect(moduleConfig).toContain(
      'expo.modules.tinyliftscountdown.TinyLiftsCountdownModule'
    );
    expect(manifest).toContain(
      'expo.modules.tinyliftscountdown.ActiveRestCountdownExpiryReceiver'
    );
    expect(manifest).toMatch(/android:exported="false"/);
    expect(moduleSource).toContain('Name("TinyLiftsCountdown")');
    expect(moduleSource).toContain('showCountdownAsync');
    expect(moduleSource).toContain('hideCountdownAsync');
  });

  it('uses a dedicated silent public ongoing channel and single fixed notification id', () => {
    expect(notificationSource).toContain(
      `CHANNEL_ID = "${ACTIVE_REST_TIMER_CHANNEL_ID}"`
    );
    expect(notificationSource).toContain(
      `NOTIFICATION_ID = ${ACTIVE_REST_NOTIFICATION_NATIVE_ID}`
    );
    expect(notificationSource).toContain(
      'NotificationManager.IMPORTANCE_LOW'
    );
    expect(notificationSource).toContain('setSound(null, null)');
    expect(notificationSource).toContain('enableVibration(false)');
    expect(notificationSource).toContain('setShowBadge(false)');
    expect(notificationSource).toContain(
      'lockscreenVisibility = Notification.VISIBILITY_PUBLIC'
    );
    expect(notificationSource).toContain(
      `CHANNEL_NAME = "${ACTIVE_REST_TIMER_CHANNEL_COPY.name}"`
    );
    expect(notificationSource).toContain(
      `"${ACTIVE_REST_TIMER_CHANNEL_COPY.description}"`
    );
    expect(notificationSource.match(/notificationManager\.notify\(/g)).toHaveLength(1);
    expect(notificationSource).toContain(
      'notificationManager.notify(NOTIFICATION_ID, builder.build())'
    );
  });

  it('drives the OS chronometer countdown without JS polling and stays read-only', () => {
    expect(notificationSource).toContain('setWhen(endsAtMs)');
    expect(notificationSource).toContain('setUsesChronometer(true)');
    expect(notificationSource).toContain('setChronometerCountDown(true)');
    expect(notificationSource).toContain('setOngoing(true)');
    expect(notificationSource).toContain('setOnlyAlertOnce(true)');
    expect(notificationSource).toContain(
      'setVisibility(Notification.VISIBILITY_PUBLIC)'
    );
    expect(notificationSource).toContain('setTimeoutAfter');
    expect(notificationSource).toContain('setExactAndAllowWhileIdle');
    expect(notificationSource).toContain('setAndAllowWhileIdle');
    expect(notificationSource).toContain('getLaunchIntentForPackage');
    expect(notificationSource).not.toMatch(/addAction\(/);
    expect(notificationSource).not.toMatch(/setSound\(.*default/i);
    expect(notificationSource).not.toMatch(/Handler\(|postDelayed|Timer\(/);
  });

  it('cancels both the live notification and expiry alarm on hide/expiry', () => {
    expect(notificationSource).toContain('fun hide(context: Context)');
    expect(notificationSource).toContain('alarmManager.cancel(expiryPendingIntent(context))');
    expect(notificationSource).toContain(
      'notificationManager.cancel(NOTIFICATION_ID)'
    );
    expect(receiverSource).toContain(
      'intent?.action != ActiveRestCountdownNotification.ACTION_EXPIRE'
    );
    expect(receiverSource).toContain(
      'notificationManager.cancel(ActiveRestCountdownNotification.NOTIFICATION_ID)'
    );
    expect(receiverSource).not.toMatch(/Notification\.Builder|manager\.notify/);
  });
});
