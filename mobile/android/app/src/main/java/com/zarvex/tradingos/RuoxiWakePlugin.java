package com.zarvex.tradingos;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Capacitor boundary of the "Hey Ruoxi" service. */
@CapacitorPlugin(name = "RuoxiWake")
public class RuoxiWakePlugin extends Plugin {
    @Override public void load() {
        WakeService.listener = (type, text) -> {
            JSObject o = new JSObject(); o.put("type", type); o.put("text", text);
            notifyListeners("voice", o);
        };
    }
    @Override protected void handleOnDestroy() {
        WakeService.listener = null;
        getContext().stopService(new Intent(getContext(), WakeService.class));
    }

    private void result(PluginCall call, boolean ok, String code) {
        JSObject o = new JSObject(); o.put("ok", ok); o.put("code", code); o.put("running", WakeService.running); call.resolve(o);
    }

    @PluginMethod public void start(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { result(call, false, "mic_permission"); return; }
        try {
            ContextCompat.startForegroundService(getContext(), new Intent(getContext(), WakeService.class).putExtra("sensitivity", call.getInt("sensitivity", 1)));
            result(call, true, "");
        } catch (RuntimeException e) { result(call, false, "start_refused"); }
    }
    @PluginMethod public void stop(PluginCall call) { getContext().stopService(new Intent(getContext(), WakeService.class)); result(call, true, ""); }
    @PluginMethod public void done(PluginCall call) {
        if (WakeService.running) getContext().startService(new Intent(getContext(), WakeService.class).setAction(WakeService.ACTION_DONE));
        result(call, true, "");
    }
    /* The in-app voice chat owns the microphone while Trading OS is on screen. */
    private void signal(PluginCall call, String action) {
        if (WakeService.running) getContext().startService(new Intent(getContext(), WakeService.class).setAction(action));
        result(call, true, "");
    }
    @PluginMethod public void pause(PluginCall call) { signal(call, WakeService.ACTION_PAUSE); }
    @PluginMethod public void resume(PluginCall call) { signal(call, WakeService.ACTION_RESUME); }
    @PluginMethod public void status(PluginCall call) { result(call, true, ""); }
}
