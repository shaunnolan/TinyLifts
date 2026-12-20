package expo.modules.tinyliftswidget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Local Expo module that stores the current next-action copy in shared
 * preferences and asks the app's TinyLiftsWidgetProvider to refresh.
 */
class TinyLiftsWidgetModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TinyLiftsWidget")

    AsyncFunction("setNextActionAsync") { nextLabel: String, deepLink: String ->
      val context = appContext.reactContext
      if (context != null) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs
          .edit()
          .putString(KEY_NEXT_LABEL, nextLabel)
          .putString(KEY_DEEP_LINK, deepLink)
          .apply()
        updateAllWidgets(context)
      }
    }

    AsyncFunction("refreshAsync") {
      val context = appContext.reactContext
      if (context != null) {
        updateAllWidgets(context)
      }
    }
  }

  private fun updateAllWidgets(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    val component = ComponentName(
      context.packageName,
      "${context.packageName}.widget.TinyLiftsWidgetProvider"
    )
    val ids = manager.getAppWidgetIds(component)
    if (ids.isEmpty()) {
      return
    }
    val intent = Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE).apply {
      setComponent(component)
      putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
    }
    context.sendBroadcast(intent)
  }

  companion object {
    const val PREFS_NAME = "tinylifts_widget"
    const val KEY_NEXT_LABEL = "next_label"
    const val KEY_DEEP_LINK = "deep_link"
  }
}
