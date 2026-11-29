package com.orbit.prayertimes;

import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;

import androidx.core.content.FileProvider;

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
