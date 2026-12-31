// Ruoxi integration glue (not part of upstream MagicPhone). A thin, typed facade over upstream's AppRuntime:
// every device action still goes through upstream's Gateway/Policy/approval pipeline. Nothing here executes actions itself.
package dev.magicphone.app

import android.content.Context
import dev.magicphone.core.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*
import kotlinx.serialization.json.*

fun interface BridgeEmitter { fun emit(json: String) }

object RuoxiBridge {
    private const val PROFILE_NAME = "Ruoxi"
    private var watcher: Job? = null
    private fun rt(c: Context): AppRuntime = c.applicationContext.runtime

    /** Everything the Ruoxi UI needs, as one JSON string. */
    @JvmStatic fun snapshot(c: Context): String {
        val r = rt(c)
        val s = r.settings.value
        val profile = s.profiles.find { it.id == s.selected }
        val approval = r.approval.value
        val conv = r.archive.value.conversations.find { it.id == r.current.value }
        return buildJsonObject {
            put("engine", "MagicPhone core+runtime (vendored, MIT OR Apache-2.0)")
            put("accessibility", r.phone != null)
            put("profileReady", profile != null && profile.model.isNotBlank())
            put("model", profile?.model ?: "")
            put("endpoint", profile?.endpoint ?: "")
            put("state", r.agent.state.value.name)
            put("busy", r.submitting.value || r.agent.state.value in setOf(RunState.PLANNING, RunState.ACTING, RunState.WAITING_APPROVAL, RunState.WAITING_USER, RunState.PAUSED))
            put("question", r.agent.question.value.take(600))
            put("stream", r.agent.stream.value.takeLast(600))
            put("error", r.agent.error.value)
            put("notice", r.notice.value)
            put("tool", r.agent.activeTool.value?.name ?: "")
            put("allowAllApps", s.policy.allowAllApps)
            put("allowedApps", buildJsonArray { s.policy.apps.filter { it.value.observe && !it.value.deny }.keys.forEach { add(it) } })
            put("actions", buildJsonArray {
                r.agent.actions.value.takeLast(15).forEach { add(buildJsonObject { put("op", it.operation.name); put("app", it.app); put("status", it.status) }) }
            })
            put("approval", if (approval == null) JsonNull else buildJsonObject {
                put("id", approval.id); put("op", approval.action.op.name); put("app", approval.action.app)
                put("text", approval.action.text.take(600)); put("node", approval.action.node)
            })
            put("messages", buildJsonArray {
                (conv?.messages ?: emptyList()).takeLast(8).forEach { m -> add(buildJsonObject { put("role", m.role); put("text", m.text.take(800)) }) }
            })
            put("models", buildJsonArray { r.models.value.take(40).forEach { add(it.id) } })
            put("modelsLoading", r.modelsLoading.value)
            put("modelsError", r.modelsError.value)
        }.toString()
    }

    /** Creates/updates the "Ruoxi" model profile. `key` goes to upstream's Android-Keystore vault, never to JS storage or the repo. */
    @JvmStatic fun configure(c: Context, endpoint: String, model: String, key: String): String {
        val r = rt(c)
        return try {
            val s = r.settings.value
            val ex = s.profiles.find { it.name == PROFILE_NAME }
            val p = (ex ?: Profile(name = PROFILE_NAME, kind = ProviderKind.COMPATIBLE)).copy(endpoint = endpoint, model = model, functions = true)
            if (ex != null && ex.endpoint == endpoint && !r.agentBusy()) {
                if (key.isNotBlank()) r.secret(p.id, p.endpoint, key)
                r.saveSettings(s.copy(profiles = s.profiles.map { if (it.id == p.id) p else it }, selected = p.id))
            } else r.saveProfile(p, key)
            if (!r.settings.value.onboarded) r.saveSettings(r.settings.value.copy(onboarded = true))
            ""
        } catch (e: Exception) { (e as? SafeFailure)?.code ?: "invalid_profile" }
    }

    /** Refreshes only the bearer token of the Ruoxi profile (short-lived sign-in token) without interrupting a running task. */
    @JvmStatic fun refreshKey(c: Context, key: String): String {
        val r = rt(c)
        val p = r.settings.value.profiles.find { it.name == PROFILE_NAME } ?: return "provider_required"
        return try { if (key.isNotBlank()) r.secret(p.id, p.endpoint, key); "" } catch (e: Exception) { "invalid_profile" }
    }

    private fun AppRuntime.agentBusy() = submitting.value || agent.state.value in setOf(RunState.PLANNING, RunState.ACTING, RunState.WAITING_APPROVAL, RunState.WAITING_USER, RunState.PAUSED)

    @JvmStatic fun submit(c: Context, text: String): String {
        val r = rt(c)
        if (r.phone == null) return "accessibility_missing"
        val s = r.settings.value
        if (s.profiles.none { it.id == s.selected && it.model.isNotBlank() }) return "provider_required"
        r.notice.value = ""
        r.start(text)
        return ""
    }
    @JvmStatic fun stop(c: Context) = rt(c).stop()
    @JvmStatic fun pause(c: Context) = rt(c).agent.pause()
    @JvmStatic fun resume(c: Context) = rt(c).agent.resume()
    @JvmStatic fun approve(c: Context, yes: Boolean) = rt(c).localApproval(yes)

    /** Per-app policy. Rules are written by the UI only; model output can never call this. */
    @JvmStatic fun setApps(c: Context, packages: List<String>, allowed: Boolean) {
        val r = rt(c)
        val s = r.settings.value
        val apps = s.policy.apps.toMutableMap()
        packages.forEach { apps[it] = if (allowed) AppRule(observe = true, mutate = true) else AppRule(deny = true) }
        r.stop()
        r.saveSettings(s.copy(policy = s.policy.copy(apps = apps)))
    }
    /** Set once from the first-run consent screen; model output can never call this. */
    @JvmStatic fun setAllowAll(c: Context, enabled: Boolean) = rt(c).setAllowAllApps(enabled)
    @JvmStatic fun discoverModels(c: Context) = rt(c).discoverModels(true)
    @JvmStatic fun selectModel(c: Context, id: String): String {
        val r = rt(c)
        val s = r.settings.value
        val p = s.profiles.find { it.id == s.selected } ?: return "provider_required"
        val choice = r.models.value.find { it.id == id } ?: return "unsupported_model_setting"
        r.selectModel(p, choice)
        return ""
    }
    @JvmStatic fun history(c: Context): String {
        val a = rt(c).archive.value.audits.takeLast(40)
        return buildJsonArray { a.forEach { x -> add(buildJsonObject { put("op", x.operation); put("app", x.app); put("status", x.status); put("time", x.time) }) } }.toString()
    }

    @JvmStatic fun watch(c: Context, out: BridgeEmitter) {
        unwatch()
        val r = rt(c)
        val ctx = c.applicationContext
        watcher = r.scope.launch {
            merge(r.agent.state.map { 0 }, r.agent.stream.map { 0 }, r.agent.actions.map { 0 }, r.agent.error.map { 0 }, r.approval.map { 0 },
                r.notice.map { 0 }, r.agent.question.map { 0 }, r.models.map { 0 }, r.settings.map { 0 }, r.archive.map { 0 }, r.submitting.map { 0 })
                .collectLatest { delay(150); out.emit(snapshot(ctx)) }
        }
    }
    @JvmStatic fun unwatch() { watcher?.cancel(); watcher = null }
}
