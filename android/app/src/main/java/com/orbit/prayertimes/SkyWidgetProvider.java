package com.orbit.prayertimes;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;

/**
 * "Sky" widget: the same sun/moon arc as the app's Today card, the next prayer and a live
 * countdown, on a background that follows the time of day. Redraws every 10 minutes and at
 * each prayer time.
 */
public class SkyWidgetProvider extends AppWidgetProvider {

    private static final int REQUEST_CODE = 4601;
    private static final long REFRESH_MS = 10 * 60000L;
    private static final int W = 560;
    private static final int H = 250;

    // Arc geometry: a half-ellipse resting on the horizon.
    private static final float BASE = H * 0.80f;
    private static final float CX = W / 2f;
    private static final float RX = W * 0.40f;
    private static final float RY = H * 0.50f;

    private static final float[][] STARS = {
        {0.08f, 0.20f}, {0.17f, 0.42f}, {0.30f, 0.12f}, {0.66f, 0.15f}, {0.78f, 0.38f},
        {0.90f, 0.14f}, {0.45f, 0.06f}, {0.57f, 0.33f}, {0.22f, 0.62f}, {0.84f, 0.58f},
    };

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        RemoteViews views = buildViews(context);
        for (int id : ids) manager.updateAppWidget(id, views);
        scheduleNext(context);
    }

    @Override
    public void onDisabled(Context context) {
        WidgetData.cancelUpdate(context, SkyWidgetProvider.class, REQUEST_CODE);
    }

    static void refreshAll(Context context) {
        int[] ids = WidgetData.idsFor(context, SkyWidgetProvider.class);
        if (ids.length == 0) return;
        RemoteViews views = buildViews(context);
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (int id : ids) manager.updateAppWidget(id, views);
        scheduleNext(context);
    }

    private static void scheduleNext(Context context) {
        long now = System.currentTimeMillis();
        WidgetData data = WidgetData.load(context);
        WidgetData.Entry next = data == null ? null : data.next(now);
        long at = now + REFRESH_MS;
        if (next != null) at = Math.min(at, next.time + 1000);
        WidgetData.scheduleUpdate(context, SkyWidgetProvider.class, REQUEST_CODE, at);
    }

    private static float[] arcPoint(float t) {
        double a = Math.PI * t;
        return new float[] {(float) (CX - RX * Math.cos(a)), (float) (BASE - RY * Math.sin(a))};
    }

    private static Path arcPath(float from, float to) {
        Path path = new Path();
        int steps = Math.max(2, Math.round((to - from) * 60));
        for (int i = 0; i <= steps; i++) {
            float[] p = arcPoint(from + (to - from) * i / steps);
            if (i == 0) path.moveTo(p[0], p[1]);
            else path.lineTo(p[0], p[1]);
        }
        return path;
    }

    private static RemoteViews buildViews(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_sky);
        views.setTextColor(R.id.sky_countdown, WidgetData.accentLight(context));
        views.setOnClickPendingIntent(R.id.sky_root, WidgetData.openApp(context));

        WidgetData data = WidgetData.load(context);
        long now = System.currentTimeMillis();
        WidgetData.Entry next = data == null ? null : data.next(now);
        if (data == null || next == null) {
            views.setTextViewText(R.id.sky_label, "ORBIT");
            views.setTextViewText(R.id.sky_name, context.getString(R.string.widget_open));
            views.setTextViewText(R.id.sky_time, "");
            views.setViewVisibility(R.id.sky_countdown, View.GONE);
            return views;
        }

        String phase = data.phase(now);
        views.setInt(R.id.sky_root, "setBackgroundResource", WidgetData.backgroundFor(phase));
        views.setTextViewText(
            R.id.sky_label,
            ("sunrise".equals(next.key) ? WidgetData.label(context, "fajrEnds", "Fajr ends") : WidgetData.label(context, "next", "Next prayer"))
                .toUpperCase(java.util.Locale.getDefault())
                + (data.location.isEmpty() ? "" : "  ·  " + data.location.toUpperCase(java.util.Locale.getDefault()))
        );
        views.setTextViewText(R.id.sky_name, next.name);
        views.setTextViewText(R.id.sky_time, data.format(next.time));
        views.setChronometer(R.id.sky_countdown, SystemClock.elapsedRealtime() + (next.time - now), WidgetData.label(context, "countdown", "in %s"), true);
        views.setChronometerCountDown(R.id.sky_countdown, true);
        views.setViewVisibility(R.id.sky_countdown, View.VISIBLE);
        views.setImageViewBitmap(R.id.sky_image, drawSky(data, now, phase, WidgetData.accent(context), WidgetData.serifItalic(context)));
        return views;
    }

    /** Today's sun arc (or tonight's moon arc) with the body at its current position. */
    private static Bitmap drawSky(WidgetData data, long now, String phase, int accent, android.graphics.Typeface italic) {
        Bitmap bitmap = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        int ar = Color.red(accent), ag = Color.green(accent), ab = Color.blue(accent);

        String today = data.dayKey(now);
        String tomorrow = data.dayKey(now + 86400000L);
        WidgetData.Entry sunrise = data.find(today, "sunrise");
        WidgetData.Entry maghrib = data.find(today, "maghrib");
        if (sunrise == null || maghrib == null) return bitmap;

        boolean day = now >= sunrise.time && now < maghrib.time;
        long start;
        long end;
        String startLabel;
        String endLabel;
        String[][] markerKeys;
        if (day) {
            start = sunrise.time;
            end = maghrib.time;
            startLabel = data.format(sunrise.time);
            endLabel = data.format(maghrib.time);
            markerKeys = new String[][] {{today, "dhuhr"}, {today, "asr"}};
        } else if (now < sunrise.time) {
            start = maghrib.time - 86400000L; // yesterday's sunset, near enough
            end = sunrise.time;
            startLabel = maghrib.name;
            endLabel = data.format(sunrise.time);
            markerKeys = new String[][] {{today, "fajr"}};
        } else {
            WidgetData.Entry nextSunrise = data.find(tomorrow, "sunrise");
            start = maghrib.time;
            end = nextSunrise != null ? nextSunrise.time : maghrib.time + 12 * 3600000L;
            startLabel = data.format(maghrib.time);
            endLabel = nextSunrise != null ? data.format(nextSunrise.time) : sunrise.name;
            markerKeys = new String[][] {{today, "isha"}, {tomorrow, "fajr"}};
        }
        float t = Math.max(0f, Math.min(1f, (now - start) / (float) (end - start)));

        // A few fine stars on dark skies.
        if (!day && ("night".equals(phase) || "dusk".equals(phase) || "dawn".equals(phase))) {
            paint.setColor(Color.argb(110, 242, 236, 222));
            for (float[] star : STARS) canvas.drawCircle(star[0] * W, star[1] * H, 1.2f, paint);
        }

        // The horizon, fading at both ends.
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(1.4f);
        paint.setShader(new LinearGradient(W * 0.04f, 0, W * 0.96f, 0,
            new int[] {Color.argb(0, 242, 236, 222), Color.argb(70, 242, 236, 222), Color.argb(0, 242, 236, 222)}, null, Shader.TileMode.CLAMP));
        canvas.drawLine(W * 0.04f, BASE, W * 0.96f, BASE, paint);
        paint.setShader(null);

        // The path as a fine line; the part travelled a little stronger.
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setStrokeWidth(1.4f);
        paint.setColor(Color.argb(day ? 90 : 60, ar, ag, ab));
        canvas.drawPath(arcPath(0f, 1f), paint);
        if (t > 0) {
            paint.setStrokeWidth(2.4f);
            paint.setColor(Color.argb(200, ar, ag, ab));
            canvas.drawPath(arcPath(0f, t), paint);
        }

        // Prayers along the path: a short tick and the name in small italics.
        paint.setTypeface(italic);
        paint.setTextAlign(Paint.Align.CENTER);
        paint.setTextSize(19f);
        for (String[] key : markerKeys) {
            WidgetData.Entry marker = data.find(key[0], key[1]);
            if (marker == null) continue;
            float mt = (marker.time - start) / (float) (end - start);
            if (mt < 0 || mt > 1) continue;
            float[] p = arcPoint(mt);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(1.6f);
            paint.setColor(Color.argb(190, ar, ag, ab));
            canvas.drawLine(p[0], p[1] - 7f, p[0], p[1] + 7f, paint);
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(Color.argb(mt <= t ? 120 : 190, 242, 236, 222));
            if (Math.abs(mt - t) > 0.07f) canvas.drawText(marker.name, p[0], p[1] + 30f, paint);
        }

        // The sun: a small ivory point with a soft glow; at night a fine open ring.
        float[] body = arcPoint(t);
        paint.setStyle(Paint.Style.FILL);
        paint.setShader(new RadialGradient(body[0], body[1], 30f,
            Color.argb(day ? 110 : 60, 250, 236, 205), Color.TRANSPARENT, Shader.TileMode.CLAMP));
        canvas.drawCircle(body[0], body[1], 30f, paint);
        paint.setShader(null);
        if (day) {
            paint.setColor(Color.rgb(252, 244, 226));
            canvas.drawCircle(body[0], body[1], 6.5f, paint);
        } else {
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(1.6f);
            paint.setColor(Color.rgb(242, 236, 222));
            canvas.drawCircle(body[0], body[1], 6.5f, paint);
            paint.setStyle(Paint.Style.FILL);
        }

        // The ends of the path, in italics.
        paint.setColor(Color.argb(150, 242, 236, 222));
        paint.setTextSize(19f);
        paint.setTextAlign(Paint.Align.LEFT);
        canvas.drawText(startLabel, W * 0.05f, H - 14f, paint);
        paint.setTextAlign(Paint.Align.RIGHT);
        canvas.drawText(endLabel, W * 0.95f, H - 14f, paint);
        return bitmap;
    }
}
