# OFPPT Hub — Android build

- Capacitor 7, appId `ma.ofppt.hub`, minSdk 23, compile/target SDK 35. Plugins: local-notifications, filesystem, share, app, @capacitor-community/file-opener.
- Web code lives at the repo root (one codebase). `node copy-web.js` copies it into `www/` (removes the web manifest; no service worker in the APK).
- Build: `npm install && node copy-web.js && npx cap sync android && cd android && ./gradlew assembleRelease --max-workers=1`
  (needs ANDROID_HOME with platforms;android-35 + build-tools;35.0.0, JDK 21, and `android/keystore.properties` pointing to the release keystore).
- Signing key: alias `ofppthub`, SHA-1 65:A5:01:A8:80:5E:32:53:33:D5:56:0F:DF:28:4B:B4:E2:1E:2A:2F. Keystore + password are ONLY in Drive › OFPPT › OFPPT Hub › OFPPT-Hub-KEYS-keep-safe.zip (never in this repo).
- Each release: bump `versionCode`/`versionName` in android/app/build.gradle and APP_VERSION in app.js, copy the APK to `download/OFPPT-Hub.apk`.
