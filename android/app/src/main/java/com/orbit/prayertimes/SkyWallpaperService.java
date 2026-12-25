package com.orbit.prayertimes;

import android.content.Context;
import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.service.wallpaper.WallpaperService;
import android.view.SurfaceHolder;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/**
 * Live wallpaper in the manner of an old astronomical plate. Draws the same design as
 * src/lib/orbit/wallpaperArt.ts (the in-app preview), step for step: quiet ink tones for the time of
 * day, paper grain, a fine frame, a double-ring arc for the sun's path with the hours and prayers
 * marked, and the next prayer set in Cormorant Garamond. The darkness and accent come from the
 * app's settings through the widget data. Redraws once a minute while visible.
 */
public class SkyWallpaperService extends WallpaperService {

    private static final int IVORY = Color.rgb(242, 236, 222);
    private static Typeface light, medium, semibold, italic;
    private static Bitmap grain;

    @Override
    public Engine onCreateEngine() {
        return new SkyEngine();
    }

    /** Cormorant Garamond at a given weight, from the app's bundled fonts; plain serif if missing. */
    private static Typeface cormorant(AssetManager assets, String file, int weight, boolean isItalic) {
        try {
            String path = "public/fonts/" + file;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                return new Typeface.Builder(assets, path).setFontVariationSettings("'wght' " + weight).build();
            }
            return Typeface.createFromAsset(assets, path);
        } catch (Exception missing) {
            return Typeface.create(Typeface.SERIF, isItalic ? Typeface.ITALIC : Typeface.NORMAL);
        }
    }

    private static void loadFonts(AssetManager assets) {
        if (light != null) return;
        light = cormorant(assets, "CormorantGaramond.ttf", 300, false);
        medium = cormorant(assets, "CormorantGaramond.ttf", 500, false);
        semibold = cormorant(assets, "CormorantGaramond.ttf", 600, false);
        italic = cormorant(assets, "CormorantGaramond-Italic.ttf", 400, true);
    }

    private static Bitmap grainTile() {
        if (grain != null) return grain;
        grain = Bitmap.createBitmap(128, 128, Bitmap.Config.ARGB_8888);
        long seed = 3;
        for (int y = 0; y < 128; y++) {
            for (int x = 0; x < 128; x++) {
                seed = (seed * 16807) % 2147483647;
                int v = (int) (seed / 2147483647.0 * 255);
                grain.setPixel(x, y, Color.rgb(v, v, v));
            }
        }
        return grain;
    }

    private class SkyEngine extends Engine {
        private final Handler handler = new Handler(Looper.getMainLooper());
        private final Runnable redraw = this::draw;
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private boolean visible = false;

        @Override
        public void onVisibilityChanged(boolean isVisible) {
            visible = isVisible;
            if (visible) draw();
            else handler.removeCallbacks(redraw);
        }

        @Override
        public void onSurfaceChanged(SurfaceHolder holder, int format, int width, int height) {
            super.onSurfaceChanged(holder, format, width, height);
            draw();
        }

        @Override
        public void onDestroy() {
            super.onDestroy();
            handler.removeCallbacks(redraw);
        }

        private void draw() {
            SurfaceHolder holder = getSurfaceHolder();
            Canvas canvas = null;
            try {
                canvas = holder.lockCanvas();
                if (canvas != null) paint(canvas);
            } finally {
                if (canvas != null) holder.unlockCanvasAndPost(canvas);
            }
            handler.removeCallbacks(redraw);
            if (visible) handler.postDelayed(redraw, 60_000);
        }

        private String dayKey(WidgetData data, long now) {
            Calendar calendar = Calendar.getInstance(data.timeZone);
            calendar.setTimeInMillis(now);
            return calendar.get(Calendar.YEAR) + "-" + (calendar.get(Calendar.MONTH) + 1) + "-" + calendar.get(Calendar.DAY_OF_MONTH);
        }

        private JSONObject raw(Context context) {
            try {
                String raw = context.getSharedPreferences(PrayerWidgetProvider.PREFS, Context.MODE_PRIVATE)
                    .getString(PrayerWidgetProvider.KEY_DATA, null);
                return raw == null ? null : new JSONObject(raw);
            } catch (Exception broken) {
                return null;
            }
        }

        private int alpha(int color, float a) {
            return Color.argb(Math.round(Math.max(0, Math.min(1, a)) * 255), Color.red(color), Color.green(color), Color.blue(color));
        }

        /** Centred text, shrunk to fit within `maxWidth`. */
        private void text(Canvas canvas, String value, Typeface face, float size, float spacing, int color, float x, float y, float maxWidth) {
            paint.setShader(null);
            paint.setStyle(Paint.Style.FILL);
            paint.setTextAlign(Paint.Align.CENTER);
            paint.setTypeface(face);
            paint.setLetterSpacing(spacing);
            paint.setTextSize(size);
            float measured = paint.measureText(value);
            if (measured > maxWidth) paint.setTextSize(size * maxWidth / measured);
            paint.setColor(color);
            canvas.drawText(value, x, y, paint);
        }

        private void star8(Canvas canvas, float x, float y, float r) {
            Path path = new Path();
            for (double turn : new double[] {0, Math.PI / 4}) {
                for (int i = 0; i < 4; i++) {
                    double a = turn + i * Math.PI / 2;
                    float px = (float) (x + Math.cos(a) * r);
                    float py = (float) (y + Math.sin(a) * r);
                    if (i == 0) path.moveTo(px, py);
                    else path.lineTo(px, py);
                }
                path.close();
            }
            canvas.drawPath(path, paint);
        }

        private void paint(Canvas canvas) {
            Context context = getApplicationContext();
            loadFonts(context.getAssets());
            int width = canvas.getWidth();
            int height = canvas.getHeight();
            float dp = getResources().getDisplayMetrics().density;
            long now = System.currentTimeMillis();
            WidgetData data = WidgetData.load(context);
            JSONObject json = raw(context);
            int accent = WidgetData.accent(context);
            float dim = json == null ? 0f : (float) Math.min(0.75, Math.max(0, json.optDouble("dim", 0)));

            // Today's entries, in time order.
            List<WidgetData.Entry> entries = new ArrayList<>();
            if (data != null) {
                String key = dayKey(data, now);
                for (WidgetData.Entry entry : data.entries) if (entry.day.equals(key)) entries.add(entry);
            }
            long sunrise = -1, maghrib = -1, fajr = -1;
            WidgetData.Entry riseEntry = null, setEntry = null;
            for (WidgetData.Entry entry : entries) {
                if (entry.key.equals("sunrise")) { sunrise = entry.time; riseEntry = entry; }
                if (entry.key.equals("maghrib")) { maghrib = entry.time; setEntry = entry; }
                if (entry.key.equals("fajr")) fajr = entry.time;
            }
            boolean day = sunrise > 0 && maghrib > 0 && now >= sunrise && now < maghrib;
            float progress = day ? (float) (now - sunrise) / (float) (maghrib - sunrise) : 0f;
            boolean golden = day && (progress < 0.1f || progress > 0.88f);
            boolean dawn = !day && fajr > 0 && now >= fajr && (sunrise < 0 || now < sunrise);

            // Ink tones: night navy, dawn plum, daytime slate, golden-hour sepia.
            int top, bottom;
            if (golden) { top = Color.rgb(28, 30, 44); bottom = Color.rgb(92, 72, 58); }
            else if (day) { top = Color.rgb(26, 36, 54); bottom = Color.rgb(64, 80, 98); }
            else if (dawn) { top = Color.rgb(16, 19, 34); bottom = Color.rgb(56, 46, 66); }
            else { top = Color.rgb(9, 12, 22); bottom = Color.rgb(22, 27, 44); }
            paint.setStyle(Paint.Style.FILL);
            paint.setShader(new LinearGradient(0, 0, 0, height, top, bottom, Shader.TileMode.CLAMP));
            canvas.drawRect(0, 0, width, height, paint);

            // Paper grain.
            paint.setShader(new BitmapShader(grainTile(), Shader.TileMode.REPEAT, Shader.TileMode.REPEAT));
            paint.setAlpha(11);
            paint.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.OVERLAY));
            canvas.drawRect(0, 0, width, height, paint);
            paint.setXfermode(null);
            paint.setAlpha(255);
            paint.setShader(null);

            if (!day) {
                long seed = 11;
                for (int i = 0; i < 46; i++) {
                    seed = (seed * 16807) % 2147483647; float x = seed / 2147483647f;
                    seed = (seed * 16807) % 2147483647; float y = 0.05f + seed / 2147483647f * 0.4f;
                    seed = (seed * 16807) % 2147483647; float b = seed / 2147483647f;
                    paint.setColor(alpha(IVORY, ((dawn ? 30 : 70) + b * (dawn ? 40 : 110)) / 255f));
                    canvas.drawCircle(x * width, y * height, (0.45f + b * 0.85f) * dp, paint);
                }
            }

            // The sun's path: two fine rings, hour marks, the prayers ticked and named.
            float cx = width / 2f;
            float horizon = height * 0.5f;
            float radius = width * 0.36f;
            float hair = Math.max(1f, 0.7f * dp);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(hair);
            paint.setColor(alpha(accent, day ? 0.5f : 0.3f));
            canvas.drawArc(new RectF(cx - radius, horizon - radius, cx + radius, horizon + radius), 180, 180, false, paint);
            float inner = radius - 7 * dp;
            paint.setColor(alpha(accent, day ? 0.22f : 0.14f));
            canvas.drawArc(new RectF(cx - inner, horizon - inner, cx + inner, horizon + inner), 180, 180, false, paint);
            paint.setShader(new LinearGradient(cx - radius * 1.3f, 0, cx + radius * 1.3f, 0,
                new int[] {alpha(IVORY, 0), alpha(IVORY, 0.22f), alpha(IVORY, 0)}, null, Shader.TileMode.CLAMP));
            canvas.drawLine(cx - radius * 1.3f, horizon, cx + radius * 1.3f, horizon, paint);
            paint.setShader(null);

            if (sunrise > 0 && maghrib > sunrise) {
                long firstHour = (long) Math.ceil(sunrise / 3600000.0) * 3600000L;
                paint.setColor(alpha(accent, 0.35f));
                for (long hour = firstHour; hour < maghrib; hour += 3600000L) {
                    double a = Math.PI * (1 - (double) (hour - sunrise) / (maghrib - sunrise));
                    float nx = (float) Math.cos(a), ny = (float) -Math.sin(a);
                    canvas.drawLine(cx + nx * (radius - 7 * dp), horizon + ny * (radius - 7 * dp),
                        cx + nx * (radius - 3.5f * dp), horizon + ny * (radius - 3.5f * dp), paint);
                }
                for (WidgetData.Entry entry : entries) {
                    if (entry.time <= sunrise || entry.time >= maghrib) continue;
                    double a = Math.PI * (1 - (double) (entry.time - sunrise) / (maghrib - sunrise));
                    float nx = (float) Math.cos(a), ny = (float) -Math.sin(a);
                    paint.setStyle(Paint.Style.STROKE);
                    paint.setColor(alpha(accent, 0.75f));
                    canvas.drawLine(cx + nx * (radius - 9 * dp), horizon + ny * (radius - 9 * dp),
                        cx + nx * (radius + 5 * dp), horizon + ny * (radius + 5 * dp), paint);
                    text(canvas, entry.name, italic, 12 * dp, 0f, alpha(IVORY, 0.55f),
                        cx + nx * (radius + 17 * dp), horizon + ny * (radius + 17 * dp) + 4 * dp, width);
                }
                if (riseEntry != null) text(canvas, data.format(riseEntry.time), italic, 12 * dp, 0f, alpha(IVORY, 0.45f), cx - radius, horizon + 18 * dp, width);
                if (setEntry != null) text(canvas, data.format(setEntry.time), italic, 12 * dp, 0f, alpha(IVORY, 0.45f), cx + radius, horizon + 18 * dp, width);
            }

            if (day) {
                double a = Math.PI * (1 - progress);
                float sx = (float) (cx + Math.cos(a) * radius);
                float sy = (float) (horizon - Math.sin(a) * radius);
                int glow = golden ? Color.rgb(240, 190, 140) : Color.rgb(250, 236, 205);
                paint.setStyle(Paint.Style.FILL);
                paint.setShader(new RadialGradient(sx, sy, 28 * dp, alpha(glow, 0.36f), alpha(glow, 0), Shader.TileMode.CLAMP));
                canvas.drawCircle(sx, sy, 28 * dp, paint);
                paint.setShader(null);
                paint.setColor(Color.rgb(
                    Color.red(glow) + (255 - Color.red(glow)) * 2 / 5,
                    Color.green(glow) + (255 - Color.green(glow)) * 2 / 5,
                    Color.blue(glow) + (255 - Color.blue(glow)) * 2 / 5));
                canvas.drawCircle(sx, sy, 4.5f * dp, paint);
            }

            // Edges fall into shadow, like a print; then the chosen darkness.
            paint.setStyle(Paint.Style.FILL);
            paint.setShader(new RadialGradient(cx, height * 0.45f, Math.max(width, height) * 0.75f,
                Color.TRANSPARENT, Color.argb(120, 0, 0, 0), Shader.TileMode.CLAMP));
            canvas.drawRect(0, 0, width, height, paint);
            paint.setShader(null);
            if (dim > 0) {
                paint.setColor(Color.argb(Math.round(dim * 255), 0, 0, 0));
                canvas.drawRect(0, 0, width, height, paint);
            }

            // A fine frame with small diamonds at the corners.
            float m = 18 * dp;
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(hair);
            paint.setColor(alpha(accent, 0.22f));
            canvas.drawRect(m, m, width - m, height - m, paint);
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(alpha(accent, 0.45f));
            float[][] corners = {{m, m}, {width - m, m}, {m, height - m}, {width - m, height - m}};
            for (float[] corner : corners) {
                Path diamond = new Path();
                diamond.moveTo(corner[0], corner[1] - 3 * dp);
                diamond.lineTo(corner[0] + 3 * dp, corner[1]);
                diamond.lineTo(corner[0], corner[1] + 3 * dp);
                diamond.lineTo(corner[0] - 3 * dp, corner[1]);
                diamond.close();
                canvas.drawPath(diamond, paint);
            }

            // The next prayer.
            float base = horizon + radius * 0.78f;
            WidgetData.Entry next = data == null ? null : data.next(now);
            if (next != null) {
                text(canvas, next.name.toUpperCase(Locale.getDefault()), semibold, 14 * dp, 0.4f, alpha(IVORY, 0.62f), cx, base, width * 0.8f);
                text(canvas, data.format(next.time), light, 78 * dp, 0.01f, accent, cx, base + 76 * dp, width * 0.8f);
                long minutes = Math.max(0, (next.time - now) / 60_000L);
                JSONObject labels = json == null ? null : json.optJSONObject("labels");
                String until = minutes >= 60
                    ? (labels == null ? "in {h} h {m} min" : labels.optString("hours", "in {h} h {m} min"))
                        .replace("{h}", String.valueOf(minutes / 60)).replace("{m}", String.valueOf(minutes % 60))
                    : (labels == null ? "in {m} min" : labels.optString("minutes", "in {m} min")).replace("{m}", String.valueOf(minutes));
                text(canvas, until, italic, 18 * dp, 0.02f, alpha(IVORY, 0.7f), cx, base + 108 * dp, width * 0.8f);
            }

            // An ornament between two rules, then the place and the Hijri date.
            float ornamentY = height - 116 * dp;
            paint.setShader(null);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(hair);
            paint.setColor(alpha(accent, 0.5f));
            star8(canvas, cx, ornamentY, 8 * dp);
            paint.setColor(alpha(accent, 0.3f));
            canvas.drawLine(cx - 44 * dp, ornamentY, cx - 16 * dp, ornamentY, paint);
            canvas.drawLine(cx + 16 * dp, ornamentY, cx + 44 * dp, ornamentY, paint);
            if (data != null) {
                text(canvas, data.location.toUpperCase(Locale.getDefault()), medium, 12 * dp, 0.34f, alpha(IVORY, 0.6f), cx, height - 86 * dp, width * 0.8f);
                String hijri = "";
                try {
                    JSONObject today = json.getJSONObject("hijri").getJSONObject(data.hijriKey(now));
                    hijri = today.getString("date") + " " + today.getString("month") + " " + today.getString("year");
                } catch (Exception missing) {
                    // No Hijri line.
                }
                if (!hijri.isEmpty()) text(canvas, hijri, italic, 15 * dp, 0.02f, alpha(IVORY, 0.55f), cx, height - 64 * dp, width * 0.8f);
            }
            paint.setLetterSpacing(0f);
            paint.setTypeface(Typeface.DEFAULT);
        }
    }
}
