// Ruoxi addition (not part of upstream MagicPhone): one fixed, user-commanded WhatsApp send without the AI model.
package dev.magicphone.app

import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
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

    /** Brings Trading OS forward so a question (which contact, which WhatsApp) is visible. */
    @JvmStatic fun front(c: Context) {
        val service = c.applicationContext.runtime.phone ?: return
        c.packageManager.getLaunchIntentForPackage(c.packageName)?.let {
            service.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
        }
    }
}
