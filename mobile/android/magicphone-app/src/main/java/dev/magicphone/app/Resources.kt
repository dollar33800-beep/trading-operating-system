// Copyright 2026 Nikos Fazakis. SPDX-License-Identifier: MIT OR Apache-2.0
// Extracted unchanged from upstream MainActivity.kt (these helpers are used by the runtime, the rest of that file is Compose UI).
package dev.magicphone.app

import dev.magicphone.core.*

fun errorResource(code: String): Int =
    when {
        code == "explanation_read_only" -> R.string.explain_read_only
        code == "explanation_not_enabled" -> R.string.explain_not_enabled
        code == "attachment_limit" -> R.string.attachment_limit
        code == "file_too_large" -> R.string.file_too_large
        code == "file_count_limit" -> R.string.file_count_limit
        code == "file_unreadable" -> R.string.file_unreadable
        code == "images_unsupported" -> R.string.attachment_model_unsupported
        code in setOf("attachment_save_failed", "reply_not_accepted") -> R.string.attachment_save_failed
        code == "conversation_changed" -> R.string.voice_chat_changed
        code == "screen_context_changed" -> R.string.screen_context_changed
        code == "unsupported_model_setting" -> R.string.unsupported_model_setting
        code == "voice_unavailable" -> R.string.voice_unavailable
        code == "voice_empty" -> R.string.voice_empty
        code == "voice_chat_changed" -> R.string.voice_chat_changed
        code == "empty_model_response" -> R.string.error_empty_response
        code == "accessibility_missing" -> R.string.error_accessibility
        code == "window_not_focused" -> R.string.error_window_not_focused
        code == "protected_control" -> R.string.error_protected_control
        code in setOf("screen_uncertain", "capture_uncertain") -> R.string.error_screen_uncertain
        code in setOf("app_not_allowed", "mcp_consent", "approval_denied") ->
            R.string.error_policy
        code in
            setOf(
                "stale_target",
                "stale_approval",
                "approval_expired",
                "fresh_observation_required",
            ) -> R.string.error_stale
        code == "manual_secret" -> R.string.error_secret
        code == "manual_security" -> R.string.error_manual_security
        code == "device_locked" -> R.string.error_device_locked
        code == "secure_window" -> R.string.error_secure_window
        code in setOf("session_expired", "sign_in_required") -> R.string.error_session
        code in
            setOf(
                "usage_limit",
                "consent_or_eligibility",
                "consent_denied",
                "plan_consent_required",
            ) -> R.string.error_limit
        code == "action_uncertain" -> R.string.error_uncertain
        code == "invalid_model_action" -> R.string.error_model_action
        code == "verification_required" -> R.string.error_verification
        code in setOf("invalid_action", "invalid_target", "invalid_coordinates") -> R.string.error_action_target
        code in setOf("run_budget", "repeated_failure") -> R.string.error_run_budget
        code in setOf("provider_required", "api_key_required", "models_failed") ->
            R.string.error_provider
        code == "revocation_unconfirmed" -> R.string.error_revoke
        code == "signed_out" -> R.string.signed_out
        else -> R.string.error_generic
    }

fun stateResource(state: RunState): Int = when (state) {
            RunState.IDLE -> R.string.state_idle
            RunState.PLANNING -> R.string.state_planning
            RunState.WAITING_APPROVAL -> R.string.state_waiting_approval
            RunState.ACTING -> R.string.state_acting
            RunState.WAITING_USER -> R.string.state_waiting_user
            RunState.PAUSED -> R.string.state_paused
            RunState.FAILED -> R.string.state_failed
            RunState.COMPLETED -> R.string.state_completed
            RunState.STOPPED -> R.string.state_stopped
            RunState.INTERRUPTED -> R.string.state_interrupted
        }

