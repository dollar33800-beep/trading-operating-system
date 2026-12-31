# Compatibility & security report

## App compatibility (engine: generic accessibility; allowlist only)
| App | Package | Status |
|---|---|---|
| WhatsApp, Telegram, Instagram, Chrome, Gmail, Maps, YouTube, Phone, Contacts, Settings | see `PKG` in `ruoxi-phone.js` | allowed in policy; **untested** |
There are no per-app adapters beyond task prompts; WhatsApp has a two-phase draft→confirm→send flow in `ruoxi-phone.js`.

## Security model
- All device actions: AppRuntime → Gateway → Policy (deny > allow, per-app observe/mutate) → exact expiring approval → re-observe → execute → audit (upstream design). The model cannot grant permissions.
- Sensitive screens (passwords, payments, OTP, security decisions) are blocked/manual by upstream policy.
- Sending a message needs your Send tap in Ruoxi; the engine may ask again.
- Accessibility, microphone, contacts, notifications use Android's official permission screens; accessibility can only be enabled by the user.
- No provider API key is stored in the repo or on the phone from us; the gateway uses your Ruoxi sign-in token, kept in MagicPhone's Keystore-backed vault. The OpenRouter key stays server-side.
- Stop button cancels the run; Android's accessibility toggle is the ultimate kill switch.
- Risks: screen text is sent to the cloud model (filtered by upstream), free gateway is shared/rate-limited, accessibility is powerful – only enable it if you accept this.
