package __PACKAGE__.widget

import __PACKAGE__.R
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.RemoteViews

/**
 * Compact 2x2 / 4x1 home-screen widget showing only the next tiny action.
 * Reads values synced by the local TinyLiftsWidget module, falling back to the
 * Empty Bar Contract default so a freshly added widget is immediately useful.
 */
class TinyLiftsWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray
  ) {
    for (appWidgetId in appWidgetIds) {
      updateWidget(context, appWidgetManager, appWidgetId)
    }
  }

  override fun onAppWidgetOptionsChanged(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetId: Int,
    newOptions: Bundle
  ) {
    updateWidget(context, appWidgetManager, appWidgetId)
  }

  private fun updateWidget(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetId: Int
  ) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val nextLabel = prefs
      .getString(KEY_NEXT_LABEL, null)
      ?.takeIf { it.isNotBlank() }
      ?: DEFAULT_NEXT_LABEL
    val deepLink = prefs
      .getString(KEY_DEEP_LINK, null)
      ?.takeIf { it.isNotBlank() }
      ?: DEFAULT_DEEP_LINK

    val options = appWidgetManager.getAppWidgetOptions(appWidgetId)
    val minHeight = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0)
    val layoutId = if (minHeight in 1..COMPACT_MAX_HEIGHT_DP) {
      R.layout.tinylifts_widget_compact
    } else {
      R.layout.tinylifts_widget
    }

    val views = RemoteViews(context.packageName, layoutId)
    views.setTextViewText(R.id.tinylifts_widget_brand, BRAND)
    views.setTextViewText(R.id.tinylifts_widget_next, nextLabel)
    views.setTextViewText(R.id.tinylifts_widget_start, START_LABEL)
    views.setOnClickPendingIntent(
      R.id.tinylifts_widget_start,
      buildStartPendingIntent(context, appWidgetId, deepLink)
    )
    appWidgetManager.updateAppWidget(appWidgetId, views)
  }

  private fun buildStartPendingIntent(
    context: Context,
    appWidgetId: Int,
    deepLink: String
  ): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(deepLink)).apply {
      setPackage(context.packageName)
      addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_CLEAR_TOP or
          Intent.FLAG_ACTIVITY_SINGLE_TOP
      )
    }
    return PendingIntent.getActivity(
      context,
      appWidgetId,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  companion object {
    const val PREFS_NAME = "tinylifts_widget"
    const val KEY_NEXT_LABEL = "next_label"
    const val KEY_DEEP_LINK = "deep_link"
    const val BRAND = "TINY LIFTS"
    const val START_LABEL = "Start"
    const val DEFAULT_NEXT_LABEL = "Next: Squat — Empty Bar (5 reps × 20 kg)"
    const val DEFAULT_DEEP_LINK = "tinylifts://session/start?source=widget"
    private const val COMPACT_MAX_HEIGHT_DP = 80
  }
}
