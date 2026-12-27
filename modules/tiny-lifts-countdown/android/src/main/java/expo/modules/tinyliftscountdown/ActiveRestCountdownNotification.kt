package expo.modules.tinyliftscountdown

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import kotlin.math.max

/**
 * Read-only live countdown notification driven by Android's OS chronometer.
 * Uses one dedicated silent ongoing channel, one fixed notification id, and
 * one expiry alarm so re-posts replace the existing countdown silently.
 */
object ActiveRestCountdownNotification {
  const val CHANNEL_ID = "tiny-lifts-active-rest-timer"
  const val CHANNEL_NAME = "Active rest timer"
  const val CHANNEL_DESCRIPTION =
    "Quiet rest countdown on the lock screen and notification shade."
  const val NOTIFICATION_ID = 1701
  const val ACTION_EXPIRE =
    "expo.modules.tinyliftscountdown.ACTION_EXPIRE_REST_COUNTDOWN"
  const val REQUEST_CODE_EXPIRY = 1702
  const val REQUEST_CODE_CONTENT = 1703
  const val META_DATA_DEFAULT_ICON_KEY =
    "expo.modules.notifications.default_notification_icon"

  fun show(
    context: Context,
    title: String,
    body: String,
    endsAtMs: Long
  ): Boolean {
    val notificationManager =
      context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (endsAtMs <= System.currentTimeMillis() ||
      !notificationsAllowed(context, notificationManager)
    ) {
      hide(context)
      return false
    }

    ensureChannel(notificationManager)
    val builder = createBuilder(context)
    builder
      .setSmallIcon(resolveSmallIcon(context))
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(Notification.BigTextStyle().bigText(body))
      .setWhen(endsAtMs)
      .setShowWhen(true)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setAutoCancel(false)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setCategory(Notification.CATEGORY_STOPWATCH)

    val contentIntent = buildContentIntent(context)
    if (contentIntent != null) {
      builder.setContentIntent(contentIntent)
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      builder.setTimeoutAfter(max(0L, endsAtMs - System.currentTimeMillis()))
    } else {
      @Suppress("DEPRECATION")
      builder.setPriority(Notification.PRIORITY_LOW)
      @Suppress("DEPRECATION")
      builder.setDefaults(0)
      @Suppress("DEPRECATION")
      builder.setSound(null)
      @Suppress("DEPRECATION")
      builder.setVibrate(null)
    }

    notificationManager.notify(NOTIFICATION_ID, builder.build())
    scheduleExpiry(context, endsAtMs)
    return true
  }

  fun hide(context: Context) {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    alarmManager.cancel(expiryPendingIntent(context))
    val notificationManager =
      context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    notificationManager.cancel(NOTIFICATION_ID)
  }

  private fun createBuilder(context: Context): Notification.Builder {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(context, CHANNEL_ID)
    } else {
      Notification.Builder(context)
    }
  }

  private fun ensureChannel(notificationManager: NotificationManager) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return
    }
    if (notificationManager.getNotificationChannel(CHANNEL_ID) != null) {
      return
    }
    val channel = NotificationChannel(
      CHANNEL_ID,
      CHANNEL_NAME,
      NotificationManager.IMPORTANCE_LOW
    ).apply {
      description = CHANNEL_DESCRIPTION
      setSound(null, null)
      enableVibration(false)
      enableLights(false)
      setShowBadge(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    notificationManager.createNotificationChannel(channel)
  }

  private fun notificationsAllowed(
    context: Context,
    notificationManager: NotificationManager
  ): Boolean {
    if (!notificationManager.areNotificationsEnabled()) {
      return false
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) !=
      PackageManager.PERMISSION_GRANTED
    ) {
      return false
    }
    return true
  }

  private fun resolveSmallIcon(context: Context): Int {
    return try {
      val appInfo = context.packageManager.getApplicationInfo(
        context.packageName,
        PackageManager.GET_META_DATA
      )
      val metadataIcon = appInfo.metaData?.getInt(META_DATA_DEFAULT_ICON_KEY, 0) ?: 0
      if (metadataIcon != 0) {
        metadataIcon
      } else if (appInfo.icon != 0) {
        appInfo.icon
      } else {
        android.R.drawable.ic_dialog_info
      }
    } catch (e: Exception) {
      android.R.drawable.ic_dialog_info
    }
  }

  private fun buildContentIntent(context: Context): PendingIntent? {
    val launchIntent =
      context.packageManager.getLaunchIntentForPackage(context.packageName)
        ?: return null
    launchIntent.addFlags(
      Intent.FLAG_ACTIVITY_NEW_TASK or
        Intent.FLAG_ACTIVITY_CLEAR_TOP or
        Intent.FLAG_ACTIVITY_SINGLE_TOP
    )
    return PendingIntent.getActivity(
      context,
      REQUEST_CODE_CONTENT,
      launchIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  private fun expiryPendingIntent(context: Context): PendingIntent {
    val intent = Intent(context, ActiveRestCountdownExpiryReceiver::class.java).apply {
      action = ACTION_EXPIRE
    }
    return PendingIntent.getBroadcast(
      context,
      REQUEST_CODE_EXPIRY,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  private fun scheduleExpiry(context: Context, endsAtMs: Long) {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val pendingIntent = expiryPendingIntent(context)
    alarmManager.cancel(pendingIntent)
    val canScheduleExact =
      Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
        alarmManager.canScheduleExactAlarms()
    if (canScheduleExact) {
      try {
        alarmManager.setExactAndAllowWhileIdle(
          AlarmManager.RTC_WAKEUP,
          endsAtMs,
          pendingIntent
        )
        return
      } catch (e: SecurityException) {
        // Exact alarms can still be revoked by the user; fall back quietly.
      }
    }
    alarmManager.setAndAllowWhileIdle(
      AlarmManager.RTC_WAKEUP,
      endsAtMs,
      pendingIntent
    )
  }
}
