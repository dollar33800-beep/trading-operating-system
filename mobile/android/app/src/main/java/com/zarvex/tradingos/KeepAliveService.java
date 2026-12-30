package com.zarvex.tradingos;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

/**
 * Foreground service: keeps the app process alive while it is in the background and shows a
 * persistent status-bar icon so the user can see it is running (needed for talking to Ruoxi).
 * Stopped with the "Stop" action in the notification or when the app is closed.
 */
public class KeepAliveService extends Service {
    public static final String ACTION_STOP = "com.zarvex.tradingos.STOP";
    private static final String CHANNEL = "tos_running";
    private static final int NOTIF_ID = 4101;
    public static volatile boolean running = false;
    private boolean voice = false;
    private PowerManager.WakeLock wl;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopForeground(true);
            stopSelf();
            sendBroadcast(new Intent(MainActivity.ACTION_QUIT).setPackage(getPackageName()));
            return START_NOT_STICKY;
        }
        if (intent != null && intent.hasExtra("voice")) voice = intent.getBooleanExtra("voice", false);
        updateWakeLock();
        running = true;
        createChannel();
        Intent open = new Intent(this, MainActivity.class)
                .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int imm = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        PendingIntent openPi = PendingIntent.getActivity(this, 0, open, imm);
        Intent stop = new Intent(this, KeepAliveService.class).setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(this, 1, stop, imm);

        Notification n = new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(voice ? R.drawable.ic_stat_voice : R.drawable.ic_stat_running)
                .setContentTitle(voice ? "Ruoxi is listening" : "Trading OS is running")
                .setContentText(voice ? "Voice chat is active. Tap to open." : "Tap to open and talk to Ruoxi")
                .setContentIntent(openPi)
                .addAction(0, "Stop", stopPi)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_SERVICE)
                .build();

        try {
            if (Build.VERSION.SDK_INT >= 34) {
                boolean mic = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                        == PackageManager.PERMISSION_GRANTED;
                int type = mic ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                               : ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE;
                startForeground(NOTIF_ID, n, type);
            } else {
                startForeground(NOTIF_ID, n);
            }
        } catch (RuntimeException e) {
            // e.g. the system refused a foreground start; the app keeps working normally without it.
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    private void updateWakeLock() {
        try {
            if (voice) {
                if (wl == null) {
                    PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                    wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "tradingos:voice");
                }
                if (!wl.isHeld()) wl.acquire(4 * 60 * 60 * 1000L);
            } else if (wl != null && wl.isHeld()) {
                wl.release();
            }
        } catch (RuntimeException ignored) { }
    }

    @Override
    public void onDestroy() {
        running = false;
        voice = false;
        updateWakeLock();
        super.onDestroy();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "App running", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
