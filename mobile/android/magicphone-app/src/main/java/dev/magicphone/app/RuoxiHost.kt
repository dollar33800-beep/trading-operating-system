// Ruoxi integration glue (not part of upstream MagicPhone). Replaces upstream MainActivity.chatIntent:
// tapping a MagicPhone notification/bubble opens the Ruoxi app instead of MagicPhone's own Compose UI.
package dev.magicphone.app

import android.content.Context
import android.content.Intent

object RuoxiHost {
    fun chatIntent(context: Context, conversation: String? = null): Intent {
        val i = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
        return i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
}
