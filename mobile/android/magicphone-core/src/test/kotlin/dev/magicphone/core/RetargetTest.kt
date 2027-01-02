package dev.magicphone.core

import kotlin.test.*

class RetargetTest {
    private val bar = Rect(0, 10, 90, 40)
    private fun screen(id: String, vararg nodes: Node) =
        Screen(id, "food.app", 1, 1, 100, 200, 0, true, false, false, false, nodes.toList())
    private fun node(id: String, label: String, bounds: Rect = bar) = Node(id, label, bounds, false, false, false)
    private fun tap() = Action(Op.TAP, "food.app", "a", "a:0")

    @Test fun rotatingSearchHintKeepsTheSameControl() {
        val moved = retarget(tap(), screen("a", node("a:0", "Search \"biryani\"")), screen("b", node("b:3", "Search \"paneer\"")))
        assertEquals("b" to "b:3", moved?.snapshot to moved?.node)
    }

    @Test fun uniquelyNamedButtonThatMovedIsFollowed() {
        val moved = retarget(tap(), screen("a", node("a:0", "ADD")), screen("b", node("b:1", "ADD", Rect(0, 60, 90, 90))))
        assertEquals("b:1", moved?.node)
    }

    @Test fun anotherButtonInTheSamePlaceIsNeverTapped() {
        assertNull(retarget(tap(), screen("a", node("a:0", "ADD")), screen("b", node("b:0", "Pay now"))))
    }

    @Test fun ambiguousOrForeignScreensStayStale() {
        val old = screen("a", node("a:0", "ADD"))
        assertNull(retarget(tap(), old, screen("b", node("b:0", "ADD", Rect(0, 60, 9, 90)), node("b:1", "ADD", Rect(0, 100, 9, 130)))))
        assertNull(retarget(tap(), old, screen("b", node("b:0", "ADD")).copy(app = "other.app")))
    }
}
