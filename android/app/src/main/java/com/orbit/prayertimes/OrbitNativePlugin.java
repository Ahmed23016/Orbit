package com.orbit.prayertimes;

import android.app.ActivityManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.os.Build;
import android.content.Context;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.media.AudioManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.provider.Settings;
import android.view.View;
import android.view.Window;

import androidx.core.app.NotificationCompat;
import androidx.core.content.FileProvider;
import androidx.core.graphics.ColorUtils;
import androidx.core.view.WindowCompat;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Bridge for features the web layer can't do: widgets, auto-silent and sharing backups. */
@CapacitorPlugin(name = "OrbitNative")
public class OrbitNativePlugin extends Plugin {

    private static OrbitNativePlugin instance;
    private static volatile boolean volumeKeys = false;

    @Override
    public void load() {
        instance = this;
    }

    /**
     * Paints the strips behind the status and navigation bars. Android 15 and up ignores the window's own
     * bar colours, and there an older web view (before 140) stops short of the bars, so the strips would
     * stay white. With a newer web view the page itself reaches behind them and covers this.
     */
    @PluginMethod
    public void setBarColors(PluginCall call) {
        final int top;
        final int bottom;
        try {
            top = Color.parseColor(call.getString("top", ""));
            bottom = Color.parseColor(call.getString("bottom", ""));
        } catch (IllegalArgumentException error) {
            call.reject("Not a colour");
            return;
        }
        getBridge().executeOnMainThread(() -> {
            ((View) getBridge().getWebView().getParent()).setBackground(new BarStrips(top, bottom));
            Window window = getActivity().getWindow();
            WindowCompat.getInsetsController(window, window.getDecorView())
                .setAppearanceLightNavigationBars(ColorUtils.calculateLuminance(bottom) > 0.5);
            call.resolve();
        });
    }

    /** One colour for the upper half and one for the lower; the web view covers everything between the bars. */
    private static class BarStrips extends Drawable {
        private final Paint top = new Paint();
        private final Paint bottom = new Paint();

        BarStrips(int topColor, int bottomColor) {
            top.setColor(topColor);
            bottom.setColor(bottomColor);
        }

        @Override
        public void draw(Canvas canvas) {
            Rect area = getBounds();
            canvas.drawRect(area.left, area.top, area.right, area.exactCenterY(), top);
            canvas.drawRect(area.left, area.exactCenterY(), area.right, area.bottom, bottom);
        }

        @Override
        public void setAlpha(int alpha) {}

        @Override
        public void setColorFilter(ColorFilter filter) {}

        @Override
        public int getOpacity() {
            return PixelFormat.OPAQUE;
        }
    }

    /**
     * How far the magnetic sensor can be trusted, while a compass is on screen: Android's own rating of
     * it and the strength of the field in µT. Sent when either changes noticeably, not for every reading.
     */
    private final SensorEventListener magnetic = new SensorEventListener() {
        private double field = 0;
        private double sentField = 0;

        @Override
        public void onSensorChanged(SensorEvent event) {
            double x = event.values[0], y = event.values[1], z = event.values[2];
            double strength = Math.sqrt(x * x + y * y + z * z);
            field = field == 0 ? strength : field + (strength - field) * 0.1;
            if (event.accuracy == sentStatus && Math.abs(field - sentField) < 5) return;
            sentStatus = event.accuracy;
            sentField = field;
            JSObject data = new JSObject();
            data.put("status", event.accuracy);
            data.put("field", Math.round(field));
            notifyListeners("magneticState", data);
        }

        @Override
        public void onAccuracyChanged(Sensor sensor, int accuracy) {
            // The next reading carries it.
        }
    };
    /** What was last sent; -1 sends the next reading in any case, for whoever starts to follow. */
    private int sentStatus = -1;
    private boolean magneticWanted = false;

    @PluginMethod
    public void watchMagneticField(PluginCall call) {
        magneticWanted = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        followMagneticField(magneticWanted);
        call.resolve();
    }

    private void followMagneticField(boolean on) {
        SensorManager sensors = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        if (sensors == null) return;
        sensors.unregisterListener(magnetic);
        sentStatus = -1;
        Sensor sensor = on ? sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD) : null;
        if (sensor != null) sensors.registerListener(magnetic, sensor, SensorManager.SENSOR_DELAY_UI);
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        if (magneticWanted) followMagneticField(false);
        stopSound();
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (magneticWanted) followMagneticField(true);
    }

    /** While the tasbīḥ counter is open: volume keys count (up) and undo (down). */
    @PluginMethod
    public void setVolumeKeys(PluginCall call) {
        volumeKeys = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        call.resolve();
    }

    static boolean volumeKeysActive() {
        return volumeKeys && instance != null;
    }

    /** Called by MainActivity; returns true when the key was used (so the volume doesn't change). */
    static boolean onVolumeKey(boolean up) {
        if (!volumeKeysActive()) return false;
        JSObject data = new JSObject();
        data.put("direction", up ? "up" : "down");
        instance.notifyListeners("volumeKey", data);
        return true;
    }

    private static final String COUNTDOWN_CHANNEL = "orbit_countdown";
    private static final int COUNTDOWN_ID = 71001;

    /**
     * An ongoing, silent notification counting down to the next prayer (Android draws the timer
     * itself, so it stays live while the app is closed). It removes itself at the prayer time.
     */
    @PluginMethod
    public void showCountdown(PluginCall call) {
        String title = call.getString("title", "");
        String body = call.getString("body", "");
        Double at = call.getDouble("at");
        if (at == null) {
            call.reject("Missing time");
            return;
        }
        Context context = getContext();
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) {
            call.reject("No notification service");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                COUNTDOWN_CHANNEL, call.getString("channelName", "Next prayer countdown"), NotificationManager.IMPORTANCE_LOW);
            channel.setShowBadge(false);
            channel.setSound(null, null);
            channel.enableVibration(false);
            manager.createNotificationChannel(channel);
        }
        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        PendingIntent open = launch == null ? null : PendingIntent.getActivity(
            context, COUNTDOWN_ID, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long when = at.longValue();
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, COUNTDOWN_CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_orbit)
            .setContentTitle(title)
            .setContentText(body)
            .setWhen(when)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setTimeoutAfter(Math.max(1000L, when - System.currentTimeMillis()));
        if (open != null) builder.setContentIntent(open);
        manager.notify(COUNTDOWN_ID, builder.build());
        call.resolve();
    }

    /** Opens the system picker with Orbit's live sky wallpaper selected. */
    @PluginMethod
    public void openWallpaperPicker(PluginCall call) {
        Intent intent = new Intent(android.app.WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
        intent.putExtra(android.app.WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
            new android.content.ComponentName(getContext(), SkyWallpaperService.class));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Wallpaper picker unavailable", error);
        }
    }

    /** Asks the home screen to add one of Orbit's widgets; it shows its own question. */
    @PluginMethod
    public void pinWidget(PluginCall call) {
        final Class<?> provider;
        switch (call.getString("name", "")) {
            case "PrayerWidgetProvider": provider = PrayerWidgetProvider.class; break;
            case "SkyWidgetProvider": provider = SkyWidgetProvider.class; break;
            case "RingWidgetProvider": provider = RingWidgetProvider.class; break;
            case "HijriWidgetProvider": provider = HijriWidgetProvider.class; break;
            default:
                call.reject("Unknown widget");
                return;
        }
        boolean asked = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            AppWidgetManager manager = getContext().getSystemService(AppWidgetManager.class);
            asked = manager != null && manager.isRequestPinAppWidgetSupported()
                && manager.requestPinAppWidget(new ComponentName(getContext(), provider), null, null);
        }
        JSObject result = new JSObject();
        result.put("asked", asked);
        call.resolve(result);
    }

    /** Hands a text (a duʿāʾ) to another app. */
    @PluginMethod
    public void shareText(PluginCall call) {
        String text = call.getString("text");
        if (text == null) {
            call.reject("Missing text");
            return;
        }
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
        Intent chooser = Intent.createChooser(send, call.getString("title", ""));
        try {
            getContext().startActivity(chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not share", error);
        }
    }

    /** Orbit's page in the phone's settings, where a refused permission can still be allowed. */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Context context = getContext();
        Intent details = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.fromParts("package", context.getPackageName(), null));
        Intent intent = details;
        switch (call.getString("screen", "app")) {
            case "notifications":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, context.getPackageName());
                }
                break;
            case "sound": intent = new Intent(Settings.ACTION_SOUND_SETTINGS); break;
            // Android has this page but no public name for it; without it Orbit's own page opens.
            case "dnd": intent = new Intent("android.settings.ZEN_MODE_SETTINGS"); break;
            // The makers keep their list of sleeping apps on the phone's battery page.
            case "battery": intent = new Intent(Intent.ACTION_POWER_USAGE_SUMMARY); break;
            default: break;
        }
        try {
            context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve();
        } catch (Exception error) {
            try {
                context.startActivity(details.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                call.resolve();
            } catch (Exception second) {
                call.reject("Settings unavailable", second);
            }
        }
    }

    /**
     * What stands in the way of the alerts, as far as Android tells: its battery limit for Orbit, whether
     * notifications can be heard right now, and each kind of alert as it is set in Android. The lists of
     * sleeping apps that some makers keep can't be read.
     */
    @PluginMethod
    public void getAlertReport(PluginCall call) {
        Context context = getContext();
        JSObject result = new JSObject();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            ActivityManager activity = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            if (activity != null) result.put("restricted", activity.isBackgroundRestricted());
        }
        AudioManager audio = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
        result.put("muted", audio != null && (audio.getRingerMode() != AudioManager.RINGER_MODE_NORMAL
            || audio.getStreamVolume(AudioManager.STREAM_NOTIFICATION) == 0));
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        int filter = manager == null ? NotificationManager.INTERRUPTION_FILTER_UNKNOWN : manager.getCurrentInterruptionFilter();
        result.put("dnd", filter > NotificationManager.INTERRUPTION_FILTER_ALL);
        JSObject channels = new JSObject();
        if (manager != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            for (NotificationChannel channel : manager.getNotificationChannels()) {
                JSObject one = new JSObject();
                Uri sound = channel.getSound();
                int importance = channel.getImportance();
                one.put("on", importance != NotificationManager.IMPORTANCE_NONE);
                one.put("sound", sound != null && importance >= NotificationManager.IMPORTANCE_DEFAULT);
                one.put("name", soundName(context, sound));
                channels.put(channel.getId(), one);
            }
        }
        result.put("channels", channels);
        call.resolve(result);
    }

    /** The name of a sound someone chose; null for none and for the phone's own. */
    private static Object soundName(Context context, Uri sound) {
        if (sound == null || Settings.System.DEFAULT_NOTIFICATION_URI.equals(sound)
            || context.getPackageName().equals(sound.getHost())) return JSObject.NULL;
        try {
            Ringtone ringtone = RingtoneManager.getRingtone(context, sound);
            String title = ringtone == null ? null : ringtone.getTitle(context);
            return title == null ? JSObject.NULL : title;
        } catch (Exception error) {
            return JSObject.NULL;
        }
    }

    /** Android's page of one kind of alert, where its sound is chosen. */
    @PluginMethod
    public void openChannelSettings(PluginCall call) {
        String channel = call.getString("channel");
        if (channel == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            call.reject("No channels");
            return;
        }
        try {
            getContext().startActivity(new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName())
                .putExtra(Settings.EXTRA_CHANNEL_ID, channel)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve();
        } catch (Exception error) {
            call.reject("Settings unavailable", error);
        }
    }

    private Ringtone playing;

    /** Plays the sound of one kind of alert as loud as it will ring, or stops it. */
    @PluginMethod
    public void toggleChannelSound(PluginCall call) {
        boolean wasPlaying = playing != null && playing.isPlaying();
        stopSound();
        String id = call.getString("channel");
        if (!wasPlaying && id != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager =
                (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            NotificationChannel channel = manager == null ? null : manager.getNotificationChannel(id);
            Ringtone ringtone = channel == null || channel.getSound() == null
                ? null : RingtoneManager.getRingtone(getContext(), channel.getSound());
            if (ringtone == null) {
                call.reject("No sound");
                return;
            }
            if (channel.getAudioAttributes() != null) ringtone.setAudioAttributes(channel.getAudioAttributes());
            playing = ringtone;
            ringtone.play();
        }
        call.resolve();
    }

    @PluginMethod
    public void stopChannelSound(PluginCall call) {
        stopSound();
        call.resolve();
    }

    private void stopSound() {
        if (playing != null) playing.stop();
        playing = null;
    }

    @PluginMethod
    public void hideCountdown(PluginCall call) {
        NotificationManager manager =
            (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) manager.cancel(COUNTDOWN_ID);
        call.resolve();
    }

    @PluginMethod
    public void updateWidget(PluginCall call) {
        String data = call.getString("data");
        if (data == null) {
            call.reject("Missing widget data");
            return;
        }

        Context context = getContext();
        context.getSharedPreferences(PrayerWidgetProvider.PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(PrayerWidgetProvider.KEY_DATA, data)
            .apply();
        WidgetData.refreshAll(context);
        call.resolve();
    }

    @PluginMethod
    public void getSilentAccess(PluginCall call) {
        NotificationManager manager =
            (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        JSObject result = new JSObject();
        result.put("granted", manager != null && manager.isNotificationPolicyAccessGranted());
        call.resolve(result);
    }

    @PluginMethod
    public void openSilentAccessSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void scheduleSilent(PluginCall call) {
        JSArray windows = call.getArray("windows");
        String mode = call.getString("mode", "vibrate");
        SilentScheduler.save(getContext(), windows == null ? "[]" : windows.toString(), mode);
        SilentScheduler.scheduleNext(getContext());
        call.resolve();
    }

    @PluginMethod
    public void cancelSilent(PluginCall call) {
        SilentScheduler.clear(getContext());
        call.resolve();
    }

    /** Writes a file to the cache and opens the share sheet (save to Files, Drive, send…). */
    @PluginMethod
    public void shareFile(PluginCall call) {
        String name = call.getString("name", "orbit-backup.json");
        String content = call.getString("content");
        String mimeType = call.getString("mimeType", "application/json");
        if (content == null) {
            call.reject("Missing content");
            return;
        }
        try {
            Context context = getContext();
            File dir = new File(context.getCacheDir(), "shared");
            if (!dir.exists() && !dir.mkdirs()) throw new Exception("Cannot create cache folder");
            File file = new File(dir, name.replaceAll("[^A-Za-z0-9._-]", "_"));
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(content.getBytes(StandardCharsets.UTF_8));
            }
            Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(mimeType);
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.putExtra(Intent.EXTRA_SUBJECT, name);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(send, call.getString("title", "Save Orbit backup"));
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            context.startActivity(chooser);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not share the backup", error);
        }
    }
}
