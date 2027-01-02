// Ruoxi addition (not part of upstream MagicPhone): one fixed, user-commanded WhatsApp send without the AI model.
package dev.magicphone.app

import android.app.KeyguardManager
import android.content.Context
import android.accessibilityservice.GestureDescription
import android.content.Intent
import android.graphics.Path
import android.graphics.Rect
import android.net.Uri
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Toast
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

fun interface SendResult { fun done(code: String) }

object QuickActions {
    private val PACKAGES = setOf("com.whatsapp", "com.whatsapp.w4b")
    @Volatile private var sending = false

    /** Result codes: sent, unverified, not_ready, accessibility_missing, device_locked, busy, bad_input. */
    @JvmStatic fun sendWhatsApp(c: Context, pkg: String, number: String, message: String, out: SendResult) {
        val runtime = c.applicationContext.runtime
        val service = runtime.phone ?: return out.done("accessibility_missing")
        if (pkg !in PACKAGES || number.length !in 8..15 || !number.all { it.isDigit() } || message.isBlank()) return out.done("bad_input")
        if (service.getSystemService(KeyguardManager::class.java).isKeyguardLocked) return out.done("device_locked")
        if (sending) return out.done("busy")
        sending = true
        runtime.scope.launch {
            var code = "not_ready"
            try {
                val link = Uri.parse("https://api.whatsapp.com/send?phone=$number&text=${Uri.encode(message)}")
                service.startActivity(Intent(Intent.ACTION_VIEW, link).setPackage(pkg)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP))
                fun node(id: String): AccessibilityNodeInfo? {
                    val root = service.rootInActiveWindow ?: return null
                    if (root.packageName?.toString() != pkg) return null
                    return root.findAccessibilityNodeInfosByViewId("$pkg:id/$id").firstOrNull()
                }
                for (i in 0 until 40) {
                    delay(400)
                    // Tap Send only when the chat box holds exactly the text the user dictated.
                    if (node("entry")?.text?.toString()?.trim() != message.trim()) continue
                    val button = node("send") ?: continue
                    if (!button.performAction(AccessibilityNodeInfo.ACTION_CLICK)) continue
                    delay(1500)
                    val left = node("entry")
                    code = if (left != null && left.text?.toString()?.trim() != message.trim()) "sent" else "unverified"
                    break // never tap twice
                }
            } catch (e: Exception) {
                code = "not_ready"
            } finally {
                sending = false
            }
            if (code == "sent") Toast.makeText(service, "Ho gaya: message bhej diya", Toast.LENGTH_LONG).show()
            out.done(code)
        }
    }

    private val PROTECTED = setOf("com.android.settings", "com.android.systemui", "com.android.permissioncontroller",
        "com.google.android.permissioncontroller", "com.android.packageinstaller", "com.google.android.packageinstaller")
    private val RISKY = Regex("pay|buy|order|send|delete|remove|confirm|transfer|checkout|भेज|ऑर्डर|भुगतान|हटा", RegexOption.IGNORE_CASE)
    @Volatile private var tapping = false

    /** Launcher apps as (package, visible name), so a spoken name can be matched. */
    @JvmStatic fun apps(c: Context): List<Pair<String, String>> = c.applicationContext.runtime.launchable()

    /** Result codes: opened, accessibility_missing, app_missing. */
    @JvmStatic fun openApp(c: Context, pkg: String, restart: Boolean): String {
        val service = c.applicationContext.runtime.phone ?: return "accessibility_missing"
        val intent = c.packageManager.getLaunchIntentForPackage(pkg) ?: return "app_missing"
        return try { service.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or if (restart) Intent.FLAG_ACTIVITY_CLEAR_TASK else 0)); "opened" } catch (e: Exception) { "app_missing" }
    }

    @JvmStatic fun stopTaps() { tapping = false }

    /**
     * Taps one visible element (found by its label), or the middle of the screen, a number of times.
     * Result codes: done, stopped, not_found, risky, protected, app_changed, accessibility_missing, device_locked, busy, bad_input.
     */
    @JvmStatic fun tapRepeat(c: Context, label: String, center: Boolean, times: Int, out: SendResult) {
        val runtime = c.applicationContext.runtime
        val service = runtime.phone ?: return out.done("accessibility_missing")
        if (times !in 1..50 || (!center && label.isBlank())) return out.done("bad_input")
        if (service.getSystemService(KeyguardManager::class.java).isKeyguardLocked) return out.done("device_locked")
        if (tapping) return out.done("busy")
        tapping = true
        runtime.scope.launch {
            var code = "not_found"
            var count = 0
            try {
                // If the request came from inside Trading OS, give the other app a moment to come back.
                for (i in 0 until 10) { if (service.rootInActiveWindow?.packageName?.toString() != c.packageName) break; delay(300) }
                val root = service.rootInActiveWindow
                val pkg = root?.packageName?.toString() ?: ""
                fun text(n: AccessibilityNodeInfo) = "${n.text ?: ""} ${n.contentDescription ?: ""}".trim()
                fun find(n: AccessibilityNodeInfo, match: (AccessibilityNodeInfo) -> Boolean, depth: Int = 0): AccessibilityNodeInfo? {
                    if (depth > 40) return null
                    for (i in 0 until n.childCount) n.getChild(i)?.let { child -> find(child, match, depth + 1)?.let { return it } }
                    return if (n.isVisibleToUser && match(n)) n else null
                }
                var point: Pair<Float, Float>? = null
                var name = label
                if (root != null && pkg != c.packageName && pkg !in PROTECTED) {
                    val screen = service.resources.displayMetrics
                    if (center) {
                        val x = screen.widthPixels / 2; val y = screen.heightPixels / 2
                        name = find(root, { n -> val b = Rect(); n.getBoundsInScreen(b); b.contains(x, y) && text(n).isNotEmpty() })?.let { text(it) } ?: ""
                        point = x.toFloat() to y.toFloat()
                    } else {
                        val node = find(root, { n -> text(n).equals(label, true) }) ?: find(root, { n -> text(n).contains(label, true) })
                        if (node != null) {
                            name = "$label ${text(node)}"
                            val b = Rect(); node.getBoundsInScreen(b); point = b.exactCenterX() to b.exactCenterY()
                        }
                    }
                }
                val target = point
                if (pkg == c.packageName || pkg in PROTECTED) code = "protected"
                else if (target != null && RISKY.containsMatchIn(name)) code = "risky"
                else if (target != null) {
                    code = "done"
                    while (count < times) {
                        if (!tapping) { code = "stopped"; break }
                        if (service.rootInActiveWindow?.packageName?.toString() != pkg) { code = "app_changed"; break }
                        val path = Path().apply { moveTo(target.first, target.second) }
                        service.dispatchGesture(GestureDescription.Builder().addStroke(GestureDescription.StrokeDescription(path, 0, 60)).build(), null, null)
                        count++
                        delay(350)
                    }
                }
            } catch (e: Exception) {
                code = "not_found"
            } finally {
                tapping = false
            }
            out.done("$code:$count")
        }
    }

    /** Brings Trading OS forward so a question (which contact, which WhatsApp) is visible. */
    @JvmStatic fun front(c: Context) {
        val service = c.applicationContext.runtime.phone ?: return
        c.packageManager.getLaunchIntentForPackage(c.packageName)?.let {
            service.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
        }
    }
}
