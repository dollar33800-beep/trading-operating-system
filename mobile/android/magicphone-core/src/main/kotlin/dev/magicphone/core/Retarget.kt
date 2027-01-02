// Ruoxi addition (not part of upstream MagicPhone).
package dev.magicphone.core

private val SEARCH_LABEL = Regex("search|खोज|सर्च", RegexOption.IGNORE_CASE)

/**
 * Animated apps (rotating search hints, sliding banners) change the snapshot id while the model is thinking.
 * If the very same control is still on the screen, point the action at it; otherwise return null and stay stale.
 */
fun retarget(action: Action, old: Screen, now: Screen): Action? {
    if (action.op !in setOf(Op.TAP, Op.LONG_PRESS, Op.TEXT, Op.SCROLL) || action.node.isBlank() || action.coordinate) return null
    if (old.app != now.app || old.window != now.window || old.displayId != now.displayId || old.rotation != now.rotation ||
        old.width != now.width || old.height != now.height || now.locked || now.sensitive) return null
    val was = old.nodes.find { it.ref == action.node } ?: return null
    fun sameKind(n: Node) = n.enabled && !n.sensitive && n.clickable == was.clickable && n.editable == was.editable && n.scrollable == was.scrollable
    fun sameText(n: Node) = n.label == was.label || was.editable || (SEARCH_LABEL.containsMatchIn(was.label) && SEARCH_LABEL.containsMatchIn(n.label))
    val found = now.nodes.find { it.bounds == was.bounds && sameKind(it) && sameText(it) }
        // It moved: accept it only when its name points to exactly one control.
        ?: now.nodes.filter { was.label.isNotBlank() && it.label == was.label && sameKind(it) }.singleOrNull()
        ?: return null
    return action.copy(snapshot = now.id, node = found.ref)
}
