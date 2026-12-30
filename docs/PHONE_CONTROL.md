# Ruoxi AI Phone Control (Android app)

Open Ruoxi chat → 📱 button → **AI PHONE CONTROL** (only visible in the Android app).

## Flow
command (voice/text) → rule-based parser (`ruoxi-phone.js`, structured action: app, action, target, params, risk, confirm, status)
→ permission check → native action (`PhoneControlPlugin`, `TosAutomationService`) → verification → result + history.
No AI-generated code or shell command is ever run. The parser only produces a fixed set of actions.

## Supported (implemented)
| Command | How |
|---|---|
| Open WhatsApp/Telegram/Instagram/Chrome/Gmail/Maps/YouTube/Phone/Settings | PackageManager launch intent; "not installed" detected |
| Search in Chrome / YouTube / Maps | App's public search URL via intent (opens results; does not scrape) |
| WhatsApp: search contact | Contacts lookup + opens WhatsApp |
| WhatsApp: draft / send message | Contacts → (chooser if ambiguous) → `wa.me` deep link pre-fills the chat → accessibility checks chat title + message box → **Confirm & Send** dialog → accessibility taps Send → checks message is visible in chat |
| Call <name> | Contact lookup → opens dialer with number (you press call) |
| Read screen, tap <text>, scroll, back | AccessibilityService, each with confirmation where sensitive |
| Stop | Emergency Stop button cancels and discards any pending draft |

Not implemented: Telegram/Instagram/Gmail message automation (open only), website→phone remote control (needs a relay;
a browser cannot control the phone), LLM-based planning (parser is rule-based), contact disambiguation by number beyond the chooser.

## Chat / voice routing (new)
In the Android app, Ruoxi chat and voice send phone-style commands to Phone Control automatically
(e.g. "मेरा व्हाट्सएप खोलो राजेंद्र को मैसेज करो", "Rahul ko message bhejo ki main late hoon", "Chrome par bitcoin price search karo").
Hindi, English and Hinglish are parsed; Devanagari contact names are also searched in Latin spelling (राजेंद्र → rajendr…).
If the message text is missing Ruoxi asks for it. Several steps in one sentence ("... aur phir Chrome par ...") run in order and stop at the first failure or cancel.
Confirmation now happens **before** WhatsApp opens; Ruoxi then verifies the chat title and message box and only then taps Send
(if the chat does not match, nothing is sent).

## Safety
- Send only after Confirm, only for a draft < 2 min old, only if WhatsApp is in front and the message is in the box.
- "Sent" = Send tapped and message visible in the chat. It is never reported as delivered.
- Ambiguous/duplicate contacts always show a chooser; no contact → error.
- Accessibility scope is a fixed package list; password fields and OTP/password-like texts are never read.
- Contacts and history stay on the phone (history keeps app/action/target/status, not message text).
- Default country code for 10-digit numbers is 91 (change: `localStorage.tosPhoneCC`).

## Enable
Install APK → Permissions list in the panel: Microphone, Contacts, Accessibility (Settings → Accessibility → Ruoxi Phone Control).
On Android 13+ sideloaded apps: App info → ⋮ → **Allow restricted settings** first, or the accessibility toggle is greyed out.
Without accessibility Ruoxi still opens WhatsApp with the message typed; you press Send yourself.

## Test results (honest)
- `node tests/phone_parser.mjs`: all command-parsing checks pass, including Hindi/Hinglish and multi-step cases (run in the build sandbox).
- CI build with the accessibility service + plugin compiles and the APK contains them.
- **Not run on a device** (no phone/emulator in the sandbox): tests 1–10 of the original list (open apps, contact search,
  duplicate contacts, draft, confirm-send, cancel, denied permissions, stop) are implemented but UNVERIFIED on hardware.
  WhatsApp's view IDs (`com.whatsapp:id/entry`, `send`, `conversation_contact_name`) can change between WhatsApp versions;
  a label fallback ("Send") exists, otherwise Ruoxi reports "nothing was sent".
