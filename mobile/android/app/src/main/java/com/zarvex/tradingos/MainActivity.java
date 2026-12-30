package com.zarvex.tradingos;

import android.os.Bundle;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private boolean ready = false;
    private long lastBack = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Keep the splash on screen until the first page (site or offline error page) has loaded.
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        splash.setKeepOnScreenCondition(() -> !ready);
        super.onCreate(savedInstanceState);

        bridge.addWebViewListener(new WebViewListener() {
            @Override public void onPageLoaded(WebView w) { ready = true; }
            @Override public void onReceivedError(WebView w) { ready = true; }
            @Override public void onReceivedHttpError(WebView w) { ready = true; }
        });
        // Safety: never hold the splash longer than 6 s.
        getWindow().getDecorView().postDelayed(() -> ready = true, 6000);

        // Back button: go back in the site's history (overlays use history.pushState), else press twice to exit.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                WebView w = bridge != null ? bridge.getWebView() : null;
                if (w != null && w.canGoBack()) { w.goBack(); return; }
                long now = System.currentTimeMillis();
                if (now - lastBack < 2000) { finish(); }
                else { lastBack = now; Toast.makeText(MainActivity.this, "Press back again to exit", Toast.LENGTH_SHORT).show(); }
            }
        });
    }
}
