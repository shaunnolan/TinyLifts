package expo.modules.tinyliftscountdown

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Local Expo module that owns the read-only Android active-rest countdown
 * notification and its expiry alarm. All timer logic and copy stay in JS; this
 * module only renders the OS chronometer notification and cleans it up.
 */
class TinyLiftsCountdownModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TinyLiftsCountdown")

    AsyncFunction("showCountdownAsync") { title: String, body: String, endsAt: Double ->
      val context = appContext.reactContext
      if (context == null) {
        false
      } else {
        ActiveRestCountdownNotification.show(context, title, body, endsAt.toLong())
      }
    }

    AsyncFunction("hideCountdownAsync") {
      val context = appContext.reactContext
      if (context != null) {
        ActiveRestCountdownNotification.hide(context)
      }
    }
  }
}
