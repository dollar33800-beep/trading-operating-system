package com.zarvex.tradingos;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.media.*;
import android.media.audiofx.AcousticEchoCanceler;
import android.media.audiofx.NoiseSuppressor;
import android.os.*;
import android.speech.*;
import androidx.core.app.NotificationCompat;
import com.k2fsa.sherpa.onnx.*;
import dev.magicphone.app.RuoxiBridge;
import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.regex.Pattern;

/**
 * "Hey Zarvic" (or "Hey Ruoxi") hands-free mode.
 * WAKE: offline keyword spotting (sherpa-onnx) only; no audio leaves the phone.
 * LISTEN: Android SpeechRecognizer takes one command (on-device when the phone offers it).
 * BUSY: the web app answers with Ruoxi's own brain and voice; keyword spotting stays on so the user can cut in.
 * After the reply, one follow-up is accepted without the wake word.
 */
public class WakeService extends Service {
    public interface Listener { void onVoice(String type, String text); }
    static volatile Listener listener;
    static volatile boolean running;

    static final String ACTION_STOP = "tos.wake.STOP", ACTION_DONE = "tos.wake.DONE", ACTION_PAUSE = "tos.wake.PAUSE", ACTION_RESUME = "tos.wake.RESUME";
    private static final String CHANNEL = "tos_wake", DIR = "kws";
    private static final int NOTIF = 4102, RATE = 16000;
    private static final Pattern STOP_WORDS = Pattern.compile("^\\s*(stop|cancel|ruko|ruk jao|bas|band karo|stop abhi ruk jao|stop speaking|stop talking|chup|chup ho jao|chup raho|चुप|चुप हो जाओ|रुको|रुक जाओ|बस|बंद करो)\\s*[.!।]*\\s*$", Pattern.CASE_INSENSITIVE);
    /* BPE pieces of the spellings the English model hears for "Hey Zarvic" and "Hey Ruoxi". */
    private static final String[] WAKE = {"▁HE Y ▁ Z AR VI C", "▁HE Y ▁ Z AR VI K", "▁HE Y ▁ Z AR VI S", "▁HE Y ▁ Z AR ▁VI C", "▁HE Y ▁ Z AR W IC K", "▁HE Y ▁JA R VI C", "▁HE Y ▁RU O X I", "▁HE Y ▁RO O K S Y", "▁HE Y ▁RO SH I", "▁HE Y ▁RU ▁SHE", "▁HE Y ▁RO X Y", "▁HE Y ▁RU K SH I", "▁HE Y ▁RO CK S Y", "▁HE Y ▁RO O K ▁SEE", "▁HE Y ▁RO O SH Y", "▁HE Y ▁RU SH Y", "▁HE Y ▁RO O X Y"};

    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile boolean alive, spotting, paused, busy;
    /* After "Hey Zarvic" (or when asked to) keep taking commands, also over other apps, until told to stop. */
    private volatile boolean continuous, talking;
    private boolean muted;
    private static final Pattern SLEEP_WORDS = Pattern.compile("^\\s*(bas|bye|so jao|sunna band karo|stop listening|band karo|बस|सो जाओ|सुनना बंद करो|बंद करो)\\s*[.!।]*\\s*$", Pattern.CASE_INSENSITIVE);
    private volatile int sensitivity = 1;
    private Thread thread;
    private SpeechRecognizer recognizer;
    private PowerManager.WakeLock lock;
    private long busySince;
    private boolean onDeviceFailed;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String a = intent == null ? null : intent.getAction();
        if (ACTION_STOP.equals(a)) { emit("off", ""); stopSelf(); return START_NOT_STICKY; }
        if (ACTION_DONE.equals(a)) { if (alive && busy) afterReply(); else if (!alive) stopSelf(); return START_NOT_STICKY; }
        if (ACTION_PAUSE.equals(a)) { if (alive) { paused = true; main.removeCallbacksAndMessages(null); unmute(); cancelRecognizer(); stopSpotting(); } else stopSelf(); return START_NOT_STICKY; }
        if (ACTION_RESUME.equals(a)) { if (alive) { paused = false; if (continuous && talking && !busy) listen(); else startSpotting(); } else stopSelf(); return START_NOT_STICKY; }
        if (intent != null) { sensitivity = Math.max(0, Math.min(2, intent.getIntExtra("sensitivity", 1))); continuous = intent.getBooleanExtra("continuous", true); }
        if (!foreground()) { stopSelf(); return START_NOT_STICKY; }
        if (alive) { stopSpotting(); } else {
            alive = true; running = true;
            lock = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "tradingos:wake");
            lock.acquire(8 * 60 * 60 * 1000L);
        }
        busy = false; paused = false; talking = false;
        startSpotting();
        return START_NOT_STICKY;
    }

    private boolean foreground() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Hey Zarvic listening", NotificationManager.IMPORTANCE_LOW));
        PendingIntent open = PendingIntent.getActivity(this, 10, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent off = PendingIntent.getService(this, 11, new Intent(this, WakeService.class).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new NotificationCompat.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_stat_voice)
                .setContentTitle("Say \"Hey Zarvic\"").setContentText("Microphone is on. Wake word stays on this phone.")
                .setContentIntent(open).addAction(0, "Turn off", off).setOngoing(true).build();
        try {
            startForeground(NOTIF, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
            return true;
        } catch (RuntimeException e) { emit("error", "Android refused background microphone"); return false; }
    }

    private synchronized void startSpotting() {
        if (!alive || paused || spotting) return;
        spotting = true;
        thread = new Thread(this::spot, "ruoxi-kws");
        thread.start();
    }

    private synchronized void stopSpotting() {
        spotting = false;
        Thread t = thread; thread = null;
        if (t != null && t != Thread.currentThread()) try { t.join(1500); } catch (InterruptedException ignored) { }
    }

    private String keywordFile() throws Exception {
        String[] level = {":1.5 #0.2", ":2.5 #0.08", ":3.0 #0.05"};
        StringBuilder b = new StringBuilder();
        for (String w : WAKE) b.append(w).append(' ').append(level[sensitivity]).append(" @RUOXI\n");
        b.append("▁ST O P :2.0 #0.25 @STOP\n");
        File f = new File(getFilesDir(), "wake-keywords.txt");
        try (FileOutputStream out = new FileOutputStream(f)) { out.write(b.toString().getBytes("UTF-8")); }
        return f.getAbsolutePath();
    }

    /** Copies the model out of the APK once, because the keyword file has to be a real file next to it. */
    private String model(String name) throws Exception {
        File f = new File(getFilesDir(), name);
        if (!f.exists()) {
            File part = new File(getFilesDir(), name + ".part");
            try (java.io.InputStream in = getAssets().open(DIR + "/" + name); FileOutputStream out = new FileOutputStream(part)) {
                byte[] buf = new byte[65536]; int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            }
            if (!part.renameTo(f)) throw new java.io.IOException("model copy failed");
        }
        return f.getAbsolutePath();
    }

    private void spot() {
        KeywordSpotter kws = null; OnlineStream stream = null; AudioRecord mic = null;
        AcousticEchoCanceler aec = null; NoiseSuppressor ns = null;
        String heard = null;
        try {
            OnlineTransducerModelConfig t = new OnlineTransducerModelConfig();
            t.setEncoder(model("encoder.onnx")); t.setDecoder(model("decoder.onnx")); t.setJoiner(model("joiner.onnx"));
            OnlineModelConfig m = new OnlineModelConfig();
            m.setTransducer(t); m.setTokens(model("tokens.txt")); m.setNumThreads(1);
            KeywordSpotterConfig c = new KeywordSpotterConfig();
            c.setModelConfig(m); c.setKeywordsFile(keywordFile());
            kws = new KeywordSpotter(null, c);
            stream = kws.createStream("");
            int size = Math.max(AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT), RATE);
            mic = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, size);
            if (mic.getState() != AudioRecord.STATE_INITIALIZED) throw new IllegalStateException("microphone busy");
            if (AcousticEchoCanceler.isAvailable()) { aec = AcousticEchoCanceler.create(mic.getAudioSessionId()); if (aec != null) aec.setEnabled(true); }
            if (NoiseSuppressor.isAvailable()) { ns = NoiseSuppressor.create(mic.getAudioSessionId()); if (ns != null) ns.setEnabled(true); }
            mic.startRecording();
            short[] pcm = new short[RATE / 10];
            while (spotting && heard == null) {
                int n = mic.read(pcm, 0, pcm.length);
                if (n < 0) throw new IllegalStateException("microphone read failed");
                float[] f = new float[n];
                for (int i = 0; i < n; i++) f[i] = pcm[i] / 32768f;
                stream.acceptWaveform(f, RATE);
                while (kws.isReady(stream)) {
                    kws.decode(stream);
                    String k = kws.getResult(stream).getKeyword();
                    if (k.isEmpty()) continue;
                    kws.reset(stream);
                    if (k.equals("RUOXI") || (k.equals("STOP") && (busy || speaking()))) { heard = k; break; }
                }
                if (busy && SystemClock.elapsedRealtime() - busySince > 90_000) busy = false;
            }
        } catch (Throwable e) {
            spotting = false;
            main.post(() -> { emit("error", "Wake word could not start: " + e.getMessage()); stopSelf(); });
        } finally {
            if (mic != null) { try { mic.stop(); } catch (RuntimeException ignored) { } mic.release(); }
            if (aec != null) aec.release();
            if (ns != null) ns.release();
            if (stream != null) stream.release();
            if (kws != null) kws.release();
        }
        final String k = heard;
        if (k != null) main.post(() -> onKeyword(k));
    }

    private boolean speaking() {
        AudioManager am = getSystemService(AudioManager.class);
        return am != null && am.isMusicActive();
    }

    private void onKeyword(String k) {
        stopSpotting();
        if (!alive || paused) return;
        if (busy || speaking()) emit("interrupt", "");
        busy = false;
        if (k.equals("STOP")) { talking = false; dev.magicphone.app.QuickActions.stopTaps(); RuoxiBridge.stop(this); emit("stop", ""); startSpotting(); return; }
        talking = true;
        emit("wake", "");
        try { new ToneGenerator(AudioManager.STREAM_MUSIC, 60).startTone(ToneGenerator.TONE_PROP_BEEP, 120); } catch (RuntimeException ignored) { }
        main.postDelayed(this::listen, 250);
    }

    private void listen() {
        if (!alive || paused) return;
        cancelRecognizer();
        final boolean onDevice = Build.VERSION.SDK_INT >= 31 && !onDeviceFailed && SpeechRecognizer.isOnDeviceRecognitionAvailable(this);
        if (!onDevice && !SpeechRecognizer.isRecognitionAvailable(this)) { emit("error", "This phone has no speech recognition"); startSpotting(); return; }
        recognizer = onDevice ? SpeechRecognizer.createOnDeviceSpeechRecognizer(this) : SpeechRecognizer.createSpeechRecognizer(this);
        recognizer.setRecognitionListener(new RecognitionListener() {
            private String first(Bundle b) {
                ArrayList<String> l = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                return l == null || l.isEmpty() ? "" : l.get(0);
            }
            @Override public void onResults(Bundle b) { unmute(); cancelRecognizer(); command(first(b)); }
            @Override public void onPartialResults(Bundle b) { String s = first(b); if (!s.isEmpty()) emit("partial", s); }
            @Override public void onError(int code) {
                unmute(); cancelRecognizer();
                // 12/13 = language not supported / not downloaded for on-device recognition
                if (onDevice && (code == 12 || code == 13)) { onDeviceFailed = true; main.postDelayed(WakeService.this::listen, 150); return; }
                // 6/7 = silence or nothing understood: in a conversation, simply listen again.
                if (continuous && talking && (code == 6 || code == 7)) { relisten(); return; }
                emit("idle", "");
                startSpotting();
            }
            @Override public void onReadyForSpeech(Bundle b) { main.postDelayed(WakeService.this::unmute, 300); emit("listening", ""); }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float v) { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onEvent(int t, Bundle b) { }
        });
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "hi-IN")
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        recognizer.startListening(i);
    }

    private static final Pattern NAME_PREFIX = Pattern.compile("^\\s*((hey|hi|ok|okay)\\s+)?(zarvic|zarvik|zarvis|ruoxi|ज़ार्विक|जार्विक)\\b[\\s,.!]*", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    private void command(String heard) {
        String text = NAME_PREFIX.matcher(heard).replaceFirst("");
        if (text.trim().isEmpty()) { if (continuous && talking) { relisten(); return; } emit("idle", ""); startSpotting(); return; }
        if (SLEEP_WORDS.matcher(text).matches()) talking = false;
        if (SLEEP_WORDS.matcher(text).matches() || STOP_WORDS.matcher(text).matches()) {
            dev.magicphone.app.QuickActions.stopTaps(); RuoxiBridge.stop(this); emit("stop", text);
            if (continuous && talking) relisten(); else startSpotting();
            return;
        }
        busy = true; busySince = SystemClock.elapsedRealtime();
        emit("command", text);
        startSpotting();
    }

    /** The web app finished handling the command: wait for her voice to end, then take one follow-up. */
    private void afterReply() {
        main.postDelayed(new Runnable() {
            private int waited;
            @Override public void run() {
                if (!alive || paused || !busy) return;
                // Music or a video that keeps playing is not her voice: go back to the wake word, never take it as a command.
                if (speaking()) { if (++waited < 150) main.postDelayed(this, 400); else { busy = false; talking = false; emit("idle", ""); } return; }
                busy = false;
                stopSpotting();
                listen();
            }
        }, 1200);
    }

    /** Restarts listening without the recogniser's beep on every quiet turn. */
    private void relisten() {
        main.postDelayed(() -> {
            if (!alive || paused || busy) return;
            if (speaking()) { talking = false; emit("idle", ""); startSpotting(); return; }
            AudioManager am = getSystemService(AudioManager.class);
            if (am != null) { am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_MUTE, 0); muted = true; main.postDelayed(this::unmute, 2500); }
            stopSpotting();
            listen();
        }, 350);
    }

    private void unmute() {
        if (!muted) return;
        muted = false;
        AudioManager am = getSystemService(AudioManager.class);
        if (am != null) am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_UNMUTE, 0);
    }

    private void cancelRecognizer() {
        SpeechRecognizer r = recognizer; recognizer = null;
        if (r != null) { try { r.cancel(); r.destroy(); } catch (RuntimeException ignored) { } }
    }

    private void emit(String type, String text) {
        Listener l = listener;
        if (l != null) l.onVoice(type, text);
    }

    @Override public void onDestroy() {
        alive = false; running = false; busy = false;
        main.removeCallbacksAndMessages(null);
        unmute();
        cancelRecognizer();
        stopSpotting();
        if (lock != null && lock.isHeld()) lock.release();
        super.onDestroy();
    }
}
