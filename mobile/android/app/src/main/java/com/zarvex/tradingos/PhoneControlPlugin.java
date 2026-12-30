package com.zarvex.tradingos;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract;
import android.provider.Settings;
import android.view.accessibility.AccessibilityNodeInfo;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Ruoxi phone control. Every method is called from the Ruoxi UI after a user command; nothing runs on its own.
 * Sending a WhatsApp message needs an explicit confirmed=true from the UI, a fresh draft, and the Send button
 * of the real WhatsApp screen. No shell commands, no code from the AI is ever executed.
 */
@CapacitorPlugin(name = "TosPhone", permissions = {
        @Permission(alias = "contacts", strings = { Manifest.permission.READ_CONTACTS }),
        @Permission(alias = "mic", strings = { Manifest.permission.RECORD_AUDIO })
})
public class PhoneControlPlugin extends Plugin {
    private static final String WA = "com.whatsapp";
    private static final long DRAFT_TTL_MS = 2 * 60 * 1000L;

    private final ExecutorService exec = Executors.newSingleThreadExecutor();
    private volatile boolean cancelled = false;
    private String pendNumber, pendName, pendMsg;
    private long pendTs = 0;

    // ---------- permissions / status ----------
    private boolean accessibilityEnabled() {
        try {
            String s = Settings.Secure.getString(getContext().getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
            if (s == null) return false;
            String me = new ComponentName(getContext(), TosAutomationService.class).flattenToString();
            for (String x : s.split(":")) if (x.equalsIgnoreCase(me)) return true;
        } catch (RuntimeException ignored) { }
        return false;
    }

    private boolean installed(String pkg) {
        try { getContext().getPackageManager().getPackageInfo(pkg, 0); return true; }
        catch (PackageManager.NameNotFoundException | RuntimeException e) { return false; }
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject o = new JSObject();
        o.put("accessibilityEnabled", accessibilityEnabled());
        o.put("accessibilityConnected", TosAutomationService.instance != null);
        o.put("contacts", ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED);
        o.put("mic", ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED);
        o.put("notifications", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        o.put("background", KeepAliveService.running);
        JSObject apps = new JSObject();
        String[][] m = { {"whatsapp", WA}, {"telegram", "org.telegram.messenger"}, {"instagram", "com.instagram.android"},
                {"chrome", "com.android.chrome"}, {"gmail", "com.google.android.gm"}, {"maps", "com.google.android.apps.maps"},
                {"youtube", "com.google.android.youtube"}, {"dialer", "com.google.android.dialer"} };
        for (String[] a : m) apps.put(a[0], installed(a[1]));
        o.put("apps", apps);
        call.resolve(o);
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void requestContacts(PluginCall call) {
        if (getPermissionState("contacts") == PermissionState.GRANTED) { call.resolve(); return; }
        requestPermissionForAlias("contacts", call, "permDone");
    }

    @PluginMethod
    public void requestMic(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) { call.resolve(); return; }
        requestPermissionForAlias("mic", call, "permDone");
    }

    @PermissionCallback
    private void permDone(PluginCall call) { call.resolve(); }

    // ---------- simple intent actions ----------
    private String pkgFor(String app) {
        switch (app) {
            case "whatsapp": return WA;
            case "telegram": return "org.telegram.messenger";
            case "instagram": return "com.instagram.android";
            case "chrome": return "com.android.chrome";
            case "gmail": return "com.google.android.gm";
            case "maps": return "com.google.android.apps.maps";
            case "youtube": return "com.google.android.youtube";
            case "dialer": return "com.google.android.dialer";
            case "settings": return "com.android.settings";
            default: return null;
        }
    }

    private JSObject res(boolean ok, String code, String detail) {
        JSObject o = new JSObject();
        o.put("ok", ok);
        o.put("code", code);
        if (detail != null) o.put("detail", detail);
        return o;
    }

    @PluginMethod
    public void openApp(PluginCall call) {
        cancelled = false;
        String app = call.getString("app", "");
        String pkg = pkgFor(app);
        if (pkg == null) { call.resolve(res(false, "unsupported_app", app)); return; }
        Intent i = "dialer".equals(app) ? new Intent(Intent.ACTION_DIAL) : getContext().getPackageManager().getLaunchIntentForPackage(pkg);
        if (i == null) { call.resolve(res(false, "not_installed", app)); return; }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { getContext().startActivity(i); call.resolve(res(true, "opened", app)); }
        catch (ActivityNotFoundException e) { call.resolve(res(false, "not_installed", app)); }
    }

    /** Search through the app's own public URL/intent. Opens the results; it does not scrape them. */
    @PluginMethod
    public void search(PluginCall call) {
        cancelled = false;
        String app = call.getString("app", "chrome");
        String q = call.getString("query", "");
        if (q.trim().isEmpty()) { call.resolve(res(false, "empty_query", null)); return; }
        String pkg = pkgFor(app);
        Uri u;
        switch (app) {
            case "chrome": u = Uri.parse("https://www.google.com/search?q=" + Uri.encode(q)); break;
            case "youtube": u = Uri.parse("https://www.youtube.com/results?search_query=" + Uri.encode(q)); break;
            case "maps": u = Uri.parse("geo:0,0?q=" + Uri.encode(q)); break;
            default: call.resolve(res(false, "search_not_supported", app)); return;
        }
        Intent i = new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (pkg != null && installed(pkg)) i.setPackage(pkg);
        else if (!"chrome".equals(app) && !"youtube".equals(app)) { call.resolve(res(false, "not_installed", app)); return; }
        try { getContext().startActivity(i); call.resolve(res(true, "opened", app)); }
        catch (ActivityNotFoundException e) { call.resolve(res(false, "not_installed", app)); }
    }

    /** Opens the dialer with the number filled in. The user presses the call button. */
    @PluginMethod
    public void dial(PluginCall call) {
        String n = call.getString("number", "");
        if (n.isEmpty()) { call.resolve(res(false, "no_number", null)); return; }
        Intent i = new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(n))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { getContext().startActivity(i); call.resolve(res(true, "dialer_opened", null)); }
        catch (ActivityNotFoundException e) { call.resolve(res(false, "no_dialer", null)); }
    }

    // ---------- contacts ----------
    private String normalize(String raw, String cc) {
        String t = raw.trim();
        String d = t.replaceAll("[^0-9]", "");
        if (t.startsWith("+")) return d;
        d = d.replaceFirst("^0+", "");
        if (d.length() == 10) return cc + d;
        return d;
    }

    @PluginMethod
    public void findContacts(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            call.resolve(res(false, "contacts_permission", null)); return;
        }
        final String name = call.getString("name", "").trim();
        final String cc = call.getString("cc", "91");
        if (name.isEmpty()) { call.resolve(res(false, "empty_name", null)); return; }
        exec.execute(() -> {
            JSArray arr = new JSArray();
            Set<String> seen = new HashSet<>();
            Cursor c = null;
            try {
                c = getContext().getContentResolver().query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                        new String[] { ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER },
                        ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " LIKE ?", new String[] { "%" + name + "%" },
                        ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC");
                while (c != null && c.moveToNext() && arr.length() < 12) {
                    String dn = c.getString(0), num = c.getString(1);
                    if (dn == null || num == null) continue;
                    String wa = normalize(num, cc);
                    if (wa.length() < 8) continue;
                    if (!seen.add(dn.toLowerCase() + "|" + wa)) continue;
                    JSObject o = new JSObject();
                    o.put("name", dn);
                    o.put("number", num);
                    o.put("wa", wa);
                    arr.put(o);
                }
            } catch (RuntimeException e) {
                call.resolve(res(false, "contacts_error", null)); return;
            } finally { if (c != null) c.close(); }
            JSObject o = res(true, "found", null);
            o.put("contacts", arr);
            call.resolve(o);
        });
    }

    // ---------- WhatsApp: prepare draft, then send only after confirmation ----------
    @PluginMethod
    public void whatsappDraft(PluginCall call) {
        cancelled = false;
        String number = call.getString("wa", ""), name = call.getString("name", ""), msg = call.getString("message", "");
        if (!installed(WA)) { call.resolve(res(false, "not_installed", "whatsapp")); return; }
        if (number.length() < 8 || msg.trim().isEmpty()) { call.resolve(res(false, "bad_input", null)); return; }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + number + "?text=" + Uri.encode(msg)))
                .setPackage(WA).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { getContext().startActivity(i); }
        catch (ActivityNotFoundException e) { call.resolve(res(false, "not_installed", "whatsapp")); return; }
        pendNumber = number; pendName = name; pendMsg = msg; pendTs = System.currentTimeMillis();
        call.resolve(res(true, "draft_opened", null));
    }

    /** Reads the open WhatsApp screen: chat title and whether the typed text is in the message box. */
    @PluginMethod
    public void whatsappCheck(PluginCall call) {
        exec.execute(() -> {
            TosAutomationService s = TosAutomationService.instance;
            JSObject o = res(true, "checked", null);
            if (s == null) { o.put("accessibility", false); call.resolve(o); return; }
            o.put("accessibility", true);
            for (int i = 0; i < 12 && !cancelled; i++) {
                if (WA.equals(s.activePackage())) break;
                sleep(300);
            }
            o.put("inWhatsApp", WA.equals(s.activePackage()));
            AccessibilityNodeInfo t = s.byId("com.whatsapp:id/conversation_contact_name");
            if (t != null && t.getText() != null) o.put("title", t.getText().toString());
            AccessibilityNodeInfo e = s.byId("com.whatsapp:id/entry");
            boolean has = false;
            if (e != null && e.getText() != null && pendMsg != null && !e.isShowingHintText()) {
                String x = e.getText().toString();
                has = x.contains(pendMsg.length() > 30 ? pendMsg.substring(0, 30) : pendMsg);
            }
            o.put("messageInBox", has);
            call.resolve(o);
        });
    }

    @PluginMethod
    public void whatsappSend(PluginCall call) {
        if (!Boolean.TRUE.equals(call.getBoolean("confirmed", false))) { call.resolve(res(false, "not_confirmed", null)); return; }
        if (pendMsg == null || System.currentTimeMillis() - pendTs > DRAFT_TTL_MS) {
            clearPending(); call.resolve(res(false, "draft_expired", null)); return;
        }
        cancelled = false;
        exec.execute(() -> {
            final String msg = pendMsg;
            TosAutomationService s = TosAutomationService.instance;
            if (s == null) { call.resolve(res(false, "accessibility_off", null)); return; }
            for (int i = 0; i < 12 && !cancelled; i++) { if (WA.equals(s.activePackage())) break; sleep(300); }
            if (cancelled) { clearPending(); call.resolve(res(false, "cancelled", null)); return; }
            if (!WA.equals(s.activePackage())) { call.resolve(res(false, "whatsapp_not_in_front", null)); return; }
            AccessibilityNodeInfo e = s.byId("com.whatsapp:id/entry");
            if (e == null || e.getText() == null || e.isShowingHintText() || !e.getText().toString().contains(msg.length() > 30 ? msg.substring(0, 30) : msg)) {
                call.resolve(res(false, "message_not_in_box", "The prepared message is not in the chat box; nothing was sent.")); return;
            }
            AccessibilityNodeInfo b = s.byId("com.whatsapp:id/send");
            if (b == null) b = s.byLabel("Send", "भेजें");
            if (b == null) { call.resolve(res(false, "send_button_not_found", null)); return; }
            if (cancelled) { clearPending(); call.resolve(res(false, "cancelled", null)); return; }
            boolean tapped = s.click(b);
            if (!tapped) { call.resolve(res(false, "tap_failed", null)); return; }
            clearPending();
            sleep(1500);
            boolean visible = false;
            String probe = msg.length() > 30 ? msg.substring(0, 30) : msg;
            for (String t : s.visibleTexts(80)) if (t.contains(probe)) { visible = true; break; }
            AccessibilityNodeInfo e2 = s.byId("com.whatsapp:id/entry");
            boolean boxEmpty = e2 == null || e2.getText() == null || e2.isShowingHintText() || e2.getText().length() == 0;
            JSObject o = res(true, visible && boxEmpty ? "sent_visible_in_chat" : "send_tapped_unverified",
                    "Send was tapped. This is not a delivery confirmation.");
            o.put("verified", visible && boxEmpty);
            call.resolve(o);
        });
    }

    private void clearPending() { pendNumber = pendName = pendMsg = null; pendTs = 0; }

    private static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException ignored) { Thread.currentThread().interrupt(); } }

    // ---------- generic UI actions (user-commanded) ----------
    private TosAutomationService svc(PluginCall call) {
        TosAutomationService s = TosAutomationService.instance;
        if (s == null) call.resolve(res(false, "accessibility_off", null));
        return s;
    }

    @PluginMethod
    public void readScreen(PluginCall call) {
        TosAutomationService s = svc(call); if (s == null) return;
        List<String> l = s.visibleTexts(60);
        JSArray a = new JSArray();
        for (String x : l) a.put(x);
        JSObject o = res(true, "read", null);
        o.put("package", s.activePackage());
        o.put("texts", a);
        call.resolve(o);
    }

    @PluginMethod
    public void tap(PluginCall call) {
        TosAutomationService s = svc(call); if (s == null) return;
        String t = call.getString("text", "");
        AccessibilityNodeInfo n = t.isEmpty() ? null : s.byLabel(t);
        if (n == null) { call.resolve(res(false, "not_found", t)); return; }
        call.resolve(s.click(n) ? res(true, "tapped", t) : res(false, "tap_failed", t));
    }

    @PluginMethod
    public void scroll(PluginCall call) {
        TosAutomationService s = svc(call); if (s == null) return;
        boolean fwd = !"up".equals(call.getString("dir", "down"));
        call.resolve(s.scroll(fwd) ? res(true, "scrolled", null) : res(false, "not_scrollable", null));
    }

    @PluginMethod
    public void back(PluginCall call) {
        TosAutomationService s = svc(call); if (s == null) return;
        call.resolve(s.back() ? res(true, "back", null) : res(false, "failed", null));
    }

    /** Emergency stop: cancels anything running and discards the pending message draft. */
    @PluginMethod
    public void stop(PluginCall call) {
        cancelled = true;
        clearPending();
        call.resolve(res(true, "stopped", null));
    }
}
