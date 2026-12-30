package com.zarvex.tradingos;

import android.accessibilityservice.AccessibilityService;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;
import java.util.regex.Pattern;

/**
 * Accessibility service used ONLY when the user gives Ruoxi a phone-control command.
 * It does nothing on its own: it has no event logic, it just offers helpers that PhoneControlPlugin calls.
 * Scope is limited to a fixed package list in accessibility_service_config.xml.
 * Password fields are never read; texts that look like OTPs/passwords are filtered out.
 */
public class TosAutomationService extends AccessibilityService {
    public static volatile TosAutomationService instance;

    private static final Pattern SENSITIVE = Pattern.compile(
            "(?i)(\\botp\\b|one[- ]time|verification code|\\bpassword\\b|passcode|\\bpin\\b|^\\d{4,8}$)");

    @Override protected void onServiceConnected() { instance = this; }
    @Override public void onAccessibilityEvent(AccessibilityEvent event) { /* intentionally passive */ }
    @Override public void onInterrupt() { }
    @Override public boolean onUnbind(android.content.Intent i) { instance = null; return super.onUnbind(i); }
    @Override public void onDestroy() { instance = null; super.onDestroy(); }

    // ---------- helpers ----------
    public String activePackage() {
        AccessibilityNodeInfo r = getRootInActiveWindow();
        return (r == null || r.getPackageName() == null) ? "" : r.getPackageName().toString();
    }

    public AccessibilityNodeInfo find(Predicate<AccessibilityNodeInfo> p) {
        return find(getRootInActiveWindow(), 0, p);
    }

    private AccessibilityNodeInfo find(AccessibilityNodeInfo n, int depth, Predicate<AccessibilityNodeInfo> p) {
        if (n == null || depth > 40) return null;
        if (p.test(n)) return n;
        for (int i = 0; i < n.getChildCount(); i++) {
            AccessibilityNodeInfo r = find(n.getChild(i), depth + 1, p);
            if (r != null) return r;
        }
        return null;
    }

    public AccessibilityNodeInfo byId(String id) {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return null;
        List<AccessibilityNodeInfo> l = root.findAccessibilityNodeInfosByViewId(id);
        return (l == null || l.isEmpty()) ? null : l.get(0);
    }

    public AccessibilityNodeInfo byLabel(final String... labels) {
        return find(n -> {
            if (!n.isVisibleToUser()) return false;
            CharSequence d = n.getContentDescription(), t = n.getText();
            for (String s : labels) {
                if ((d != null && d.toString().equalsIgnoreCase(s)) || (t != null && t.toString().equalsIgnoreCase(s))) return true;
            }
            return false;
        });
    }

    public boolean click(AccessibilityNodeInfo n) {
        AccessibilityNodeInfo c = n;
        for (int i = 0; c != null && i < 6; i++) {
            if (c.isClickable() && c.isEnabled()) return c.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            c = c.getParent();
        }
        return false;
    }

    public boolean back() { return performGlobalAction(GLOBAL_ACTION_BACK); }

    public boolean scroll(boolean forward) {
        AccessibilityNodeInfo s = find(n -> n.isScrollable() && n.isVisibleToUser());
        if (s == null) return false;
        return s.performAction(forward ? AccessibilityNodeInfo.ACTION_SCROLL_FORWARD : AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD);
    }

    /** Visible, non-sensitive texts of the active window (max `max` items). */
    public List<String> visibleTexts(int max) {
        List<String> out = new ArrayList<>();
        collect(getRootInActiveWindow(), 0, out, max);
        return out;
    }

    private void collect(AccessibilityNodeInfo n, int depth, List<String> out, int max) {
        if (n == null || depth > 40 || out.size() >= max) return;
        if (n.isVisibleToUser() && !n.isPassword()) {
            CharSequence t = n.getText();
            if (t == null || t.length() == 0) t = n.getContentDescription();
            if (t != null && t.length() > 0 && !SENSITIVE.matcher(t).find()) {
                String s = t.toString();
                out.add(s.length() > 200 ? s.substring(0, 200) : s);
            }
        }
        for (int i = 0; i < n.getChildCount() && out.size() < max; i++) collect(n.getChild(i), depth + 1, out, max);
    }
}
