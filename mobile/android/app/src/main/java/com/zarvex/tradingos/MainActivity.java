package com.zarvex.tradingos;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.core.content.ContextCompat;
import androidx.core.splashscreen.SplashScreen;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    public static final String ACTION_QUIT = "com.zarvex.tradingos.QUIT";
    private boolean ready = false;

    private final BroadcastReceiver quitReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) { finishAndRemoveTask(); }
    };

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Keep the splash on screen until the first page (site or offline error page) has loaded.
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        splash.setKeepOnScreenCondition(() -> !ready);
        registerPlugin(TosAudioPlugin.class);
        registerPlugin(MagicPhonePlugin.class);
        registerPlugin(RuoxiWakePlugin.class);
        super.onCreate(savedInstanceState);

        bridge.addWebViewListener(new WebViewListener() {
            @Override public void onPageLoaded(WebView w) { ready = true; }
            @Override public void onReceivedError(WebView w) { ready = true; }
            @Override public void onReceivedHttpError(WebView w) { ready = true; }
        });
        // Safety: never hold the splash longer than 6 s.
        getWindow().getDecorView().postDelayed(() -> ready = true, 6000);

        ContextCompat.registerReceiver(this, quitReceiver, new IntentFilter(ACTION_QUIT), ContextCompat.RECEIVER_NOT_EXPORTED);

        // Back button: go back in the site's history (overlays use history.pushState);
        // at the first screen, send the app to the background (it keeps running; use "Stop" in the notification to quit).
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                WebView w = bridge != null ? bridge.getWebView() : null;
                if (w != null && w.canGoBack()) { w.goBack(); return; }
                moveTaskToBack(true);
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        // (Re)start the foreground service while the app is visible, so it is allowed to start.
        // Called again after the mic permission is granted so the service gets the microphone type.
        try {
            ContextCompat.startForegroundService(this, new Intent(this, KeepAliveService.class));
        } catch (RuntimeException ignored) { }
    }

    @Override
    public void onDestroy() {
        try { unregisterReceiver(quitReceiver); } catch (RuntimeException ignored) { }
        if (isFinishing()) { stopService(new Intent(this, KeepAliveService.class)); }
        super.onDestroy();
    }
}
