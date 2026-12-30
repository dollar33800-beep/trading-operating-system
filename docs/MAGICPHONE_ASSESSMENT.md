# MagicPhone × Ruoxi — assessment (what was and was not done)

Source inspected: https://github.com/fazakis/magicphone (shallow clone, README/ARCHITECTURE/LICENSE/module layout read; not built).

## Facts found
- Kotlin + Jetpack Compose app, modules `app` and `core` (~74 Kotlin files), minSdk 30, compileSdk 37, its own AccessibilityService,
  Gateway/Policy/approval pipeline, Keystore-encrypted history, model providers, MCP, fixture apps and acceptance docs.
- License: MIT (plus Apache-2.0 file and NOTICE). Reuse is allowed if the copyright notice and license text are kept.

## Decision
Ruoxi's APK is a Capacitor (web) shell, MagicPhone is a standalone native Compose application with its own service, UI,
storage and run loop. They cannot be merged by copying files: two accessibility services would compete, the Compose app
needs SDK 37 and minSdk 30 (Ruoxi: minSdk 24), and its Gateway is built around its own UI and policy store.
Importing it blindly would either break Ruoxi's build or create a second execution path that bypasses the first one's rules.
Because of that **no MagicPhone code was copied into Ruoxi**, so no MagicPhone license text is bundled yet.
If code is ever copied, keep its MIT notice and list it in THIRD_PARTY notices.

## What was done instead (own implementation, same ideas)
- Single native gateway: all device actions go through `PhoneControlPlugin` (typed actions, no arbitrary code/shell).
- Approval before sensitive actions (send message, call, read screen, tap), exact recipient/number/message shown.
- Verification before sending (chat title + message in box) and after (message visible; never "delivered").
- Emergency Stop discards drafts; drafts expire after 2 minutes; accessibility limited to a fixed package list; passwords/OTP-like text never read.
- History keeps only app/action/target/status on the phone.

## Not done (needs a separate, larger project)
Model-driven multi-step agent loop, screen screenshots, per-app allow/deny policy editor, encrypted history, model-provider profiles,
website↔phone relay with device pairing, generic adapters for 30+ apps, emulator benchmark/compatibility matrix. None of these exist yet
and none are claimed. A realistic next step is to run MagicPhone itself on a test phone and let Ruoxi hand tasks to it through an
explicit, authenticated bridge.
