# MagicPhone integration (Ruoxi / Trading OS Android app)

Upstream: https://github.com/fazakis/magicphone (commit a3a0293), © 2026 Nikos Fazakis, licensed **MIT OR Apache-2.0**.
The licence files (`LICENSE`, `LICENSE-APACHE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`) are kept in `mobile/android/magicphone-core/` and `mobile/android/magicphone-app/`.
Ruoxi does not own MagicPhone code; Ruoxi-specific files are listed below.

## Architecture (as built)

```
Ruoxi web UI  (ruoxi-phone.js: 📱 AI PHONE CONTROL panel, Hindi/Hinglish normaliser, contact resolution, confirm dialogs)
   │  Capacitor.Plugins.MagicPhone
MagicPhonePlugin.java        (app/ – no automation logic, only forwards)
   │
RuoxiBridge.kt               (magicphone-app/ – thin typed facade, JSON snapshots)
   │
AppRuntime → Agent → Gateway → Policy → approval → DevicePort    (upstream, unchanged logic)
   │
PhoneService (AccessibilityService, upstream)  → Android apps
   ▲
Model gateway: Supabase edge function `tos-llm` (OpenAI-compatible, JWT-verified, free Kilo models). Planning (Agent) and execution (Gateway/PhoneService) stay separate, as upstream.
```

## What is vendored
| Module | Source | Status |
|---|---|---|
| `:magicphone-core` (pure JVM: Agent, Policy, Providers, Storage, Network, Scripts, MCP, OAuth …) | upstream `core/` | **unmodified**, upstream unit tests run in CI (`test-core.log`, BUILD SUCCESSFUL) |
| `:magicphone-app` (AppRuntime, PhoneService, Vault, task notifications, voice input …) | upstream `app/` minus Compose UI | modified, see below |

### Modifications to upstream (all documented)
- Removed Compose UI screens (MainActivity, SettingsScreen, Design, ModelSettings, …) – Ruoxi's own panel replaces them. `ReadAloudButton` composable removed from `SpeechPlayback.kt`.
- `MainActivity.chatIntent(` → `RuoxiHost.chatIntent(` (new file; returns Ruoxi's launch intent).
- `Resources.kt` (new): `errorResource()` / `stateResource()` extracted from upstream `MainActivity.kt`.
- `accessibility_service.xml`: `settingsActivity` → `com.zarvex.tradingos.MainActivity`.
- Removed Greek strings (`values-el`).
- New Ruoxi files: `RuoxiBridge.kt`, `RuoxiHost.kt`, `Resources.kt`, `MagicPhonePlugin.java`, `ruoxi-phone.js`, `supabase/functions/tos-llm`.
- Android project: Kotlin 2.3.10 plugins added, **minSdk raised 24 → 30** (MagicPhone requires 30; app now needs Android 11+), `MagicApp` is the Application class. Application ID, signing config and the live-URL Capacitor setup are unchanged.

### Removed from Ruoxi (previous own implementation)
`TosAutomationService`, `PhoneControlPlugin` and the JS execution path were deleted so that **no code path can act on the phone without going through MagicPhone's Gateway/Policy/approval**. Only the command parser/normaliser remains in JS (it produces task text; it executes nothing).

## Run flow, e.g. "Rahul ko message bhejo ki main 10 minute late ho jaunga"
1. JS normaliser → `send_message(target=Rahul, message=…)` (Devanagari transliteration, honorific stripping).
2. Contacts read-only lookup (Android permission). Several matches / same name with different numbers → chooser; none → ask for exact name.
3. Engine task 1: open WhatsApp, search contact, open chat, verify title, **type draft, do not send**.
4. JS shows **To / Message / what the engine reported** → user presses **Send** (or Cancel; nothing is sent).
5. Engine task 2: verify chat title + draft text, tap Send once, check the message appears. Engine's own approval dialog still applies.
6. The panel reports the engine's own words; it never says "delivered".
"Open chat" commands never send. Emergency **Stop** cancels the engine run and any open dialog.

## Blockers / limits (honest)
- **Not tested on a device or emulator.** The sandbox has no Android SDK/emulator access and cannot reach Google/Maven hosts; builds run only in GitHub Actions. See `TEST_REPORT.md`.
- Free AI models: OpenRouter key has no credit (HTTP 402). The only keyless free path is the Kilo gateway via `tos-llm` (rate-limited, tool-calling quality **unverified**). Reliable use likely needs a stronger model: either top up the OpenRouter account later, or add your own provider profile on the phone (stored in Android Keystore by MagicPhone's Vault, never in the repo).
- The `tos-llm` bearer is the user's short-lived Ruoxi sign-in token; it is refreshed before each task.
- Website↔phone relay/device pairing (control the phone from the website in a desktop browser) is **not** built; this works inside the Android app only.
- The 80%-of-apps benchmark was **not** run.
- MagicPhone upstream targets AGP 9; here it is compiled with AGP 8.13 / compileSdk 36 (builds fine in CI).
