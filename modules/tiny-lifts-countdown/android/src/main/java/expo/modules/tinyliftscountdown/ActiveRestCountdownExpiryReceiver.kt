package expo.modules.tinyliftscountdown

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Clears the countdown notification when its timer reaches 00:00. Expiry stays
 * silent to honor the app's no-retroactive-alert rule; the in-app screen
 * handles the transition when foregrounded.
 */
class ActiveRestCountdownExpiryReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    if (intent?.action != ActiveRestCountdownNotification.ACTION_EXPIRE) {
      return
    }
    val notificationManager =
      context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    notificationManager.cancel(ActiveRestCountdownNotification.NOTIFICATION_ID)
  }
}
