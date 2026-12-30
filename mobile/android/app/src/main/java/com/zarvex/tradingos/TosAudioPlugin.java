package com.zarvex.tradingos;

import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Native audio helpers for Ruoxi voice (Android WebView has no reliable speechSynthesis):
 *  - speak/stop: Android TextToSpeech, reports "end"/"error" per utterance id through the "tts" event.
 *  - beepMute: silences the system start/stop tones of speech recognition (notification + system streams).
 */
@CapacitorPlugin(name = "TosAudio")
public class TosAudioPlugin extends Plugin {
    private TextToSpeech tts;
    private boolean ready = false, failed = false;
    private final List<Runnable> queue = new ArrayList<>();
    private boolean beepMuted = false;

    @Override
    public void load() {
        Context c = getContext().getApplicationContext();
        tts = new TextToSpeech(c, status -> {
            if (status == TextToSpeech.SUCCESS) {
                tts.setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { }
                    @Override public void onDone(String id) { emit(id, "end"); }
                    @Override public void onError(String id) { emit(id, "error"); }
                    @Override public void onStop(String id, boolean interrupted) { /* cancel is reported by JS */ }
                });
                ready = true;
            } else {
                failed = true;
            }
            synchronized (queue) { for (Runnable r : queue) r.run(); queue.clear(); }
        });
    }

    private void emit(String id, String type) {
        JSObject o = new JSObject();
        o.put("id", id);
        o.put("type", type);
        notifyListeners("tts", o);
    }

    @PluginMethod
    public void speak(PluginCall call) {
        final String id = call.getString("id", "0");
        final String text = call.getString("text", "");
        final String lang = call.getString("lang", "en-US");
        final float pitch = call.getFloat("pitch", 1f);
        final float rate = call.getFloat("rate", 1f);
        call.resolve();
        Runnable job = () -> {
            if (failed || tts == null || text.trim().isEmpty()) { emit(id, "error"); return; }
            try {
                Locale loc = Locale.forLanguageTag(lang);
                int r = tts.setLanguage(loc);
                if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) tts.setLanguage(Locale.US);
                tts.setPitch(Math.max(0.5f, Math.min(2f, pitch)));
                tts.setSpeechRate(Math.max(0.5f, Math.min(2f, rate)));
                Bundle p = new Bundle();
                p.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1f);
                if (tts.speak(text, TextToSpeech.QUEUE_ADD, p, id) != TextToSpeech.SUCCESS) emit(id, "error");
            } catch (RuntimeException e) { emit(id, "error"); }
        };
        synchronized (queue) {
            if (ready || failed) job.run(); else queue.add(job);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try { if (tts != null && ready) tts.stop(); } catch (RuntimeException ignored) { }
        call.resolve();
    }

    @PluginMethod
    public void beepMute(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        setBeepMuted(on);
        call.resolve();
    }

    /** Tells the foreground service whether voice chat is active (notification text/icon + CPU wake lock). */
    @PluginMethod
    public void voiceState(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        try {
            Intent i = new Intent(getContext(), KeepAliveService.class).putExtra("voice", on);
            ContextCompat.startForegroundService(getContext(), i);
        } catch (RuntimeException ignored) { }
        call.resolve();
    }

    private synchronized void setBeepMuted(boolean on) {
        if (on == beepMuted) return;
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return;
        int dir = on ? AudioManager.ADJUST_MUTE : AudioManager.ADJUST_UNMUTE;
        int[] streams = { AudioManager.STREAM_NOTIFICATION, AudioManager.STREAM_SYSTEM };
        for (int s : streams) {
            try { am.adjustStreamVolume(s, dir, 0); } catch (RuntimeException ignored) { }
        }
        beepMuted = on;
    }

    @Override
    protected void handleOnDestroy() {
        setBeepMuted(false);
        try { if (tts != null) { tts.stop(); tts.shutdown(); } } catch (RuntimeException ignored) { }
    }
}
