package com.zarvex.tradingos;

import android.Manifest;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract;
import android.provider.Settings;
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
import dev.magicphone.app.QuickActions;
import dev.magicphone.app.RuoxiBridge;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Capacitor boundary between the Ruoxi web UI and the vendored MagicPhone engine.
 * This class contains NO automation logic: every task goes to RuoxiBridge -> AppRuntime -> Agent -> Gateway/Policy -> PhoneService.
 */
@CapacitorPlugin(name = "MagicPhone", permissions = {
        @Permission(alias = "contacts", strings = { Manifest.permission.READ_CONTACTS }),
        @Permission(alias = "mic", strings = { Manifest.permission.RECORD_AUDIO }),
        @Permission(alias = "call", strings = { Manifest.permission.CALL_PHONE })
})
public class MagicPhonePlugin extends Plugin {
    private final ExecutorService exec = Executors.newSingleThreadExecutor();
    private static final String SERVICE = "dev.magicphone.app.PhoneService";

    @Override public void load() {
        RuoxiBridge.watch(getContext(), json -> {
            try { notifyListeners("state", new JSObject(json)); } catch (JSONException ignored) { }
        });
    }
    @Override protected void handleOnDestroy() { RuoxiBridge.unwatch(); }

    private JSObject res(boolean ok, String code) {
        JSObject o = new JSObject(); o.put("ok", ok); o.put("code", code == null ? "" : code); return o;
    }
    private JSObject snap() {
        try { return new JSObject(RuoxiBridge.snapshot(getContext())); } catch (JSONException e) { return res(false, "snapshot_failed"); }
    }
    private JSObject coded(String code) { return res(code == null || code.isEmpty(), code); }
    private boolean has(String perm) { return ContextCompat.checkSelfPermission(getContext(), perm) == PackageManager.PERMISSION_GRANTED; }

    private boolean serviceEnabled() {
        String s = Settings.Secure.getString(getContext().getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (s == null) return false;
        ComponentName want = new ComponentName(getContext().getPackageName(), SERVICE);
        for (String part : s.split(":")) {
            ComponentName c = ComponentName.unflattenFromString(part);
            if (c != null && c.equals(want)) return true;
        }
        return false;
    }

    @PluginMethod public void status(PluginCall call) {
        JSObject o = snap();
        o.put("accessibilityEnabled", serviceEnabled());
        try { o.put("appVersion", getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).versionName); }
        catch (PackageManager.NameNotFoundException ignored) { }
        o.put("contacts", has(Manifest.permission.READ_CONTACTS));
        o.put("mic", has(Manifest.permission.RECORD_AUDIO));
        o.put("notifications", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        call.resolve(o);
    }
    @PluginMethod public void configure(PluginCall call) {
        call.resolve(coded(RuoxiBridge.configure(getContext(), call.getString("endpoint", ""), call.getString("model", ""), call.getString("key", ""))));
    }
    @PluginMethod public void refreshKey(PluginCall call) { call.resolve(coded(RuoxiBridge.refreshKey(getContext(), call.getString("key", "")))); }
    @PluginMethod public void run(PluginCall call) {
        String t = call.getString("task", "").trim();
        if (t.isEmpty()) { call.resolve(res(false, "empty_task")); return; }
        call.resolve(coded(RuoxiBridge.submit(getContext(), t)));
    }
    @PluginMethod public void stop(PluginCall call) { QuickActions.stopTaps(); RuoxiBridge.stop(getContext()); call.resolve(res(true, "")); }
    @PluginMethod public void pause(PluginCall call) { RuoxiBridge.pause(getContext()); call.resolve(res(true, "")); }
    @PluginMethod public void resume(PluginCall call) { RuoxiBridge.resume(getContext()); call.resolve(res(true, "")); }
    @PluginMethod public void approve(PluginCall call) { RuoxiBridge.approve(getContext(), Boolean.TRUE.equals(call.getBoolean("yes", false))); call.resolve(res(true, "")); }
    @PluginMethod public void setApps(PluginCall call) {
        List<String> pk = new ArrayList<>();
        try { JSArray a = call.getArray("packages"); for (int i = 0; a != null && i < a.length(); i++) pk.add(a.getString(i)); } catch (JSONException e) { call.resolve(res(false, "bad_input")); return; }
        RuoxiBridge.setApps(getContext(), pk, Boolean.TRUE.equals(call.getBoolean("allowed", true)));
        call.resolve(res(true, ""));
    }
    @PluginMethod public void setAllowAll(PluginCall call) {
        RuoxiBridge.setAllowAll(getContext(), Boolean.TRUE.equals(call.getBoolean("enabled", false)));
        call.resolve(res(true, ""));
    }
    @PluginMethod public void discoverModels(PluginCall call) { RuoxiBridge.discoverModels(getContext()); call.resolve(res(true, "")); }
    @PluginMethod public void selectModel(PluginCall call) { call.resolve(coded(RuoxiBridge.selectModel(getContext(), call.getString("id", "")))); }
    @PluginMethod public void history(PluginCall call) {
        try { JSObject o = res(true, ""); o.put("items", new JSArray(RuoxiBridge.history(getContext()))); call.resolve(o); }
        catch (JSONException e) { call.resolve(res(false, "history_failed")); }
    }

    // ---- Hands-free actions the user commanded; fixed steps, no AI model ----
    @PluginMethod public void whatsappApps(PluginCall call) {
        JSArray a = new JSArray();
        for (String p : new String[] { "com.whatsapp", "com.whatsapp.w4b" })
            if (getContext().getPackageManager().getLaunchIntentForPackage(p) != null) a.put(p);
        JSObject o = res(true, ""); o.put("apps", a); call.resolve(o);
    }
    @PluginMethod public void sendWhatsApp(PluginCall call) {
        QuickActions.sendWhatsApp(getContext(), call.getString("app", ""), call.getString("number", ""), call.getString("message", ""),
                code -> call.resolve(res("sent".equals(code), code)));
    }
    /* Alarm in the clock app when the requested time is the next occurrence; otherwise a pre-filled calendar event. */
    @PluginMethod public void remind(PluginCall call) {
        Integer hour = call.getInt("hour"), minute = call.getInt("minute", 0);
        Long at = call.getLong("at");
        String title = call.getString("title", "Reminder");
        if (hour == null || hour < 0 || hour > 23 || minute < 0 || minute > 59) { call.resolve(res(false, "bad_time")); return; }
        boolean alarm = Boolean.TRUE.equals(call.getBoolean("alarm", true));
        android.content.Intent i = alarm
                ? new android.content.Intent(android.provider.AlarmClock.ACTION_SET_ALARM)
                    .putExtra(android.provider.AlarmClock.EXTRA_HOUR, hour.intValue())
                    .putExtra(android.provider.AlarmClock.EXTRA_MINUTES, minute.intValue())
                    .putExtra(android.provider.AlarmClock.EXTRA_MESSAGE, title)
                    .putExtra(android.provider.AlarmClock.EXTRA_SKIP_UI, true)
                : new android.content.Intent(android.content.Intent.ACTION_INSERT, android.provider.CalendarContract.Events.CONTENT_URI)
                    .putExtra(android.provider.CalendarContract.EXTRA_EVENT_BEGIN_TIME, at == null ? System.currentTimeMillis() : at.longValue())
                    .putExtra(android.provider.CalendarContract.Events.TITLE, title);
        try {
            getContext().startActivity(i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve(res(true, ""));
        } catch (RuntimeException e) { call.resolve(res(false, "no_app")); }
    }

    @PluginMethod public void apps(PluginCall call) {
        exec.execute(() -> {
            JSArray list = new JSArray();
            for (kotlin.Pair<String, String> a : QuickActions.apps(getContext())) {
                JSObject o = new JSObject(); o.put("pkg", a.getFirst()); o.put("label", a.getSecond()); list.put(o);
            }
            JSObject r = res(true, ""); r.put("apps", list); call.resolve(r);
        });
    }
    @PluginMethod public void openApp(PluginCall call) {
        String code = QuickActions.openApp(getContext(), call.getString("pkg", ""), Boolean.TRUE.equals(call.getBoolean("restart", false)));
        call.resolve(res("opened".equals(code), code));
    }
    @PluginMethod public void tapRepeat(PluginCall call) {
        QuickActions.tapRepeat(getContext(), call.getString("label", ""), Boolean.TRUE.equals(call.getBoolean("center", false)), call.getInt("times", 1), code -> {
            String[] p = code.split(":");
            JSObject r = res("done".equals(p[0]), p[0]); r.put("count", p.length > 1 ? Integer.parseInt(p[1]) : 0); call.resolve(r);
        });
    }
    @PluginMethod public void front(PluginCall call) { QuickActions.front(getContext()); call.resolve(res(true, "")); }
    @PluginMethod public void placeCall(PluginCall call) {
        if (getPermissionState("call") == PermissionState.GRANTED) { dial(call); return; }
        requestPermissionForAlias("call", call, "callDone");
    }
    @PermissionCallback private void callDone(PluginCall call) {
        if (getPermissionState("call") == PermissionState.GRANTED) dial(call); else call.resolve(res(false, "call_permission"));
    }
    private void dial(PluginCall call) {
        String n = call.getString("number", "").replaceAll("[^0-9+]", "");
        if (n.length() < 3) { call.resolve(res(false, "bad_input")); return; }
        try {
            getActivity().startActivity(new Intent(Intent.ACTION_CALL, Uri.fromParts("tel", n, null)));
            call.resolve(res(true, ""));
        } catch (RuntimeException e) { call.resolve(res(false, "call_failed")); }
    }

    // ---- Android settings / permissions (official mechanisms only) ----
    @PluginMethod public void openAccessibilitySettings(PluginCall call) {
        getContext().startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); call.resolve();
    }
    @PluginMethod public void openAppSettings(PluginCall call) {
        getContext().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); call.resolve();
    }
    @PluginMethod public void requestContacts(PluginCall call) {
        if (getPermissionState("contacts") == PermissionState.GRANTED) { call.resolve(); return; }
        requestPermissionForAlias("contacts", call, "permDone");
    }
    @PluginMethod public void requestMic(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) { call.resolve(); return; }
        requestPermissionForAlias("mic", call, "permDone");
    }
    @PermissionCallback private void permDone(PluginCall call) { call.resolve(); }

    /** Read-only contact lookup used to disambiguate names BEFORE a task is planned (duplicates are surfaced to the user). */
    @PluginMethod public void findContacts(PluginCall call) {
        if (!has(Manifest.permission.READ_CONTACTS)) { call.resolve(res(false, "contacts_permission")); return; }
        final String name = call.getString("name", "").trim();
        if (name.isEmpty()) { call.resolve(res(false, "empty_name")); return; }
        exec.execute(() -> {
            JSArray arr = new JSArray(); Set<String> seen = new HashSet<>(); Cursor c = null;
            try {
                c = getContext().getContentResolver().query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                        new String[] { ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER },
                        ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " LIKE ?", new String[] { "%" + name + "%" },
                        ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC");
                while (c != null && c.moveToNext() && arr.length() < 12) {
                    String dn = c.getString(0), num = c.getString(1);
                    if (dn == null || num == null) continue;
                    String d = num.replaceAll("[^0-9]", "");
                    if (d.length() < 8 || !seen.add(dn.toLowerCase() + "|" + d)) continue;
                    JSObject o = new JSObject(); o.put("name", dn); o.put("number", num); arr.put(o);
                }
            } catch (RuntimeException e) { call.resolve(res(false, "contacts_error")); return; }
            finally { if (c != null) c.close(); }
            JSObject o = res(true, "found"); o.put("contacts", arr); call.resolve(o);
        });
    }
}
