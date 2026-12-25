package com.orbit.prayertimes;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;

/**
 * Small 2×2 widget: a ring that fills up from the last prayer to the next, with the next
 * prayer's name, time and a live countdown in the middle.
 */
public class RingWidgetProvider extends AppWidgetProvider {

    private static final int REQUEST_CODE = 4701;
    private static final long REFRESH_MS = 10 * 60000L;
    private static final int SIZE = 280;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        RemoteViews views = buildViews(context);
        for (int id : ids) manager.updateAppWidget(id, views);
        scheduleNext(context);
    }

    @Override
    public void onDisabled(Context context) {
        WidgetData.cancelUpdate(context, RingWidgetProvider.class, REQUEST_CODE);
    }

    static void refreshAll(Context context) {
        int[] ids = WidgetData.idsFor(context, RingWidgetProvider.class);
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
        WidgetData.scheduleUpdate(context, RingWidgetProvider.class, REQUEST_CODE, at);
    }

    private static RemoteViews buildViews(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_ring);
        views.setTextColor(R.id.ring_countdown, WidgetData.accentLight(context));
        views.setOnClickPendingIntent(R.id.ring_root, WidgetData.openApp(context));

        WidgetData data = WidgetData.load(context);
        long now = System.currentTimeMillis();
        WidgetData.Entry next = data == null ? null : data.next(now);
        WidgetData.Entry previous = data == null ? null : data.previous(now);
        if (data == null || next == null) {
            views.setTextViewText(R.id.ring_name, "Orbit");
            views.setTextViewText(R.id.ring_time, context.getString(R.string.widget_open));
            views.setViewVisibility(R.id.ring_countdown, View.GONE);
            return views;
        }

        views.setInt(R.id.ring_root, "setBackgroundResource", WidgetData.backgroundFor(data.phase(now)));
        views.setTextViewText(R.id.ring_name, next.name.toUpperCase(java.util.Locale.getDefault()));
        views.setTextViewText(R.id.ring_time, data.format(next.time));
        views.setChronometer(R.id.ring_countdown, SystemClock.elapsedRealtime() + (next.time - now), null, true);
        views.setChronometerCountDown(R.id.ring_countdown, true);
        views.setViewVisibility(R.id.ring_countdown, View.VISIBLE);

        float progress = 0f;
        if (previous != null && next.time > previous.time) {
            progress = Math.max(0f, Math.min(1f, (now - previous.time) / (float) (next.time - previous.time)));
        }
        views.setImageViewBitmap(R.id.ring_image, drawRing(progress, WidgetData.accent(context)));
        return views;
    }

    private static Bitmap drawRing(float progress, int accent) {
        Bitmap bitmap = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setStyle(Paint.Style.STROKE);
        int ar = Color.red(accent), ag = Color.green(accent), ab = Color.blue(accent);
        float cx = SIZE / 2f;
        float outer = SIZE / 2f - 22f;
        float inner = outer - 14f;

        // Two fine rings, like the wallpaper's sun path.
        paint.setStrokeWidth(1.6f);
        paint.setColor(Color.argb(70, ar, ag, ab));
        canvas.drawCircle(cx, cx, outer, paint);
        paint.setColor(Color.argb(38, ar, ag, ab));
        canvas.drawCircle(cx, cx, inner, paint);

        // Twelve marks between them.
        paint.setColor(Color.argb(80, ar, ag, ab));
        for (int i = 0; i < 12; i++) {
            double a = Math.toRadians(i * 30 - 90);
            canvas.drawLine((float) (cx + Math.cos(a) * (inner + 3)), (float) (cx + Math.sin(a) * (inner + 3)),
                (float) (cx + Math.cos(a) * (outer - 3)), (float) (cx + Math.sin(a) * (outer - 3)), paint);
        }

        if (progress > 0.005f) {
            // The time passed: a slender arc on the outer ring.
            paint.setStrokeCap(Paint.Cap.ROUND);
            paint.setStrokeWidth(4f);
            paint.setColor(accent);
            canvas.drawArc(new RectF(cx - outer, cx - outer, cx + outer, cx + outer), -90, 360 * progress, false, paint);

            // A small ivory point at its end, with a soft glow.
            double angle = Math.toRadians(-90 + 360 * progress);
            float x = (float) (cx + outer * Math.cos(angle));
            float y = (float) (cx + outer * Math.sin(angle));
            paint.setStyle(Paint.Style.FILL);
            paint.setShader(new android.graphics.RadialGradient(x, y, 20f, Color.argb(110, 250, 236, 205), Color.TRANSPARENT, android.graphics.Shader.TileMode.CLAMP));
            canvas.drawCircle(x, y, 20f, paint);
            paint.setShader(null);
            paint.setColor(Color.rgb(252, 244, 226));
            canvas.drawCircle(x, y, 5.5f, paint);
        }
        return bitmap;
    }
}
