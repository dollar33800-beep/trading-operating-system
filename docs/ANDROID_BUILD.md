# Android app (Capacitor) — build & install

The Android app is a thin native shell (Capacitor 9) around the live website
`https://dollar33800-beep.github.io/trading-operating-system/`. UI, login (Supabase),
APIs and logic are the website's — nothing was rebuilt. Website updates reach the app
automatically (no new APK needed). No secrets are in the APK (only the public anon key
that already ships in `index.html`).

## Get the APK
1. Easiest: GitHub repo → **Releases** → pre-release **android-latest** → download `TradingOS-debug.apk`.
2. Or: **Actions** → *Android APK* → latest run → Artifacts → `TradingOS-apk` (zip).
3. Open the file on the phone → allow "Install unknown apps" for your browser/files app → Install.
   (Debug APK is signed with a debug key; Play Protect may warn — choose "Install anyway".)

## Build manually
Actions → *Android APK* → **Run workflow**. It also runs on every push that changes `mobile/**`.

## Signed release APK (optional, free)
Create a keystore once (keep it safe, never commit it):

    keytool -genkeypair -v -keystore tos-release.jks -alias tos -keyalg RSA -keysize 2048 -validity 10000

Repo → Settings → Secrets and variables → Actions, add:
`ANDROID_KEYSTORE_BASE64` (`base64 -w0 tos-release.jks`), `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Re-run the workflow; `TradingOS-release.apk`
appears in the release and artifact. Without the secrets the release step is skipped.

## What is configured
- App name "Trading OS", package `com.zarvex.tradingos`, version `1.0.0`, versionCode = CI run number.
- Dark splash + logo icon (adaptive icon); splash stays until the first page loads (max 6 s).
- Back button: navigates site history (terminal/profile/reels overlays); on the first screen it sends the app to the background.
- Background: a foreground service shows a status-bar icon + notification "Trading OS is running" (tap to open, **Stop** to quit fully) and keeps the app process alive while minimized. Swiping the app away from Recents closes it.
- Notifications: permission requested on first launch (Android 13+); in-app alerts appear as system notifications while the app is in the background.
- Offline/unreachable site → local "Can't reach Trading OS" page with Retry + auto-retry when online.
- HTTPS only (cleartext and mixed content disabled), debugging off, backup off.
- External-domain links open in the system browser.
- Permissions: INTERNET, ACCESS_NETWORK_STATE, RECORD_AUDIO + MODIFY_AUDIO_SETTINGS (Ruoxi voice).
  No camera permission (image uploads use the system file picker).

## Change things
`mobile/capacitor.config.json` (site URL, name, id), `mobile/android/app/build.gradle` (version),
icons in `mobile/android/app/src/main/res/mipmap-*`. Logo source is only 200×200 px, so the icon
is slightly soft; replace the mipmap PNGs with a higher-res logo for a sharper icon.

## Honest limitations
- **Not tested on a phone or emulator** (the build sandbox has none). Verified only: CI build succeeds,
  APK contains the config, offline page, permissions and icons. Please run the checklist below.
- Needs internet (live-site wrapper); only the error page is offline.
- Ruoxi voice uses Android's own SpeechRecognizer and TextToSpeech through a small native plugin (`TosAudioPlugin`, `tos-native.js`), so it can keep working with the app in the background. Needs the Google speech service on the phone. Background listening depends on the phone's battery rules.
- Blob/data "download" buttons (exports) may not save files: Capacitor's WebView has no download handler. Not implemented.
- Play Store may reject thin website wrappers; this APK is for direct install.

- Background voice with Ruoxi is **unverified**: Android may still throttle a hidden WebView or block mic capture started from the background. Start voice while the app is open, then minimize. Some phones (Xiaomi, Oppo, Vivo, Samsung) also need Settings → Battery → Trading OS → "Unrestricted" or the service can be killed.

## Test checklist
Splash → login → dashboard → each tab → terminal/profile/reels then Back → airplane mode (error page) →
back online (auto reload) → Ruoxi chat → mic prompt → image upload → external link opens browser.
