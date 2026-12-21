# TinyLifts
Defeat workout overwhelm, eliminate setup friction, and build training consistency—one tiny set at a time.

## Running on Android

The Android home-screen widget and local notifications use custom native code, so they are not available in Expo Go. Build and install the native debug app instead:

```bash
npm install
npm run android
```

The `android` script runs `expo run:android`, which applies the local widget config plugin and installs a development build on the connected emulator/device. After installation, long-press the home screen → Widgets → Tiny Lifts to add the widget.
