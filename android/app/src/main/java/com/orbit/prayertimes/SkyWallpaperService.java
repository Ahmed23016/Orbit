package com.orbit.prayertimes;

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Shader;
import android.os.Handler;
import android.os.Looper;
import android.service.wallpaper.WallpaperService;
import android.view.SurfaceHolder;

import java.util.Random;

/**
 * Live wallpaper: the sky over your place right now. The colour follows the time between the
 * day's prayers (night, dawn, day, golden hour), the sun travels its arc from sunrise to Maghrib,
 * stars come out at night, and the next prayer sits low on the screen. It reads the times the app
 * already sends to the widgets and redraws once a minute while visible.
 */
public class SkyWallpaperService extends WallpaperService {

    @Override
    public Engine onCreateEngine() {
        return new SkyEngine();
    }

    private class SkyEngine extends Engine {
        private final Handler handler = new Handler(Looper.getMainLooper());
        private final Runnable redraw = this::draw;
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float[][] stars = new float[70][3];
        private boolean visible = false;

        SkyEngine() {
            Random random = new Random(7);
            for (float[] star : stars) {
                star[0] = random.nextFloat();
                star[1] = random.nextFloat() * 0.65f;
                star[2] = 0.6f + random.nextFloat() * 1.6f;
            }
        }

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

        private long timeAfter(WidgetData data, String key, long after) {
            for (WidgetData.Entry entry : data.entries) {
                if (entry.key.equals(key) && entry.time > after) return entry.time;
            }
            return -1;
        }

        private long timeBefore(WidgetData data, String key, long before) {
            long found = -1;
            for (WidgetData.Entry entry : data.entries) {
                if (entry.key.equals(key) && entry.time <= before) found = entry.time;
            }
            return found;
        }

        private void draw() {
            SurfaceHolder holder = getSurfaceHolder();
            Canvas canvas = null;
            try {
                canvas = holder.lockCanvas();
                if (canvas != null) paintSky(canvas);
            } finally {
                if (canvas != null) holder.unlockCanvasAndPost(canvas);
            }
            handler.removeCallbacks(redraw);
            if (visible) handler.postDelayed(redraw, 60_000);
        }

        private void paintSky(Canvas canvas) {
            int width = canvas.getWidth();
            int height = canvas.getHeight();
            float density = getResources().getDisplayMetrics().density;
            long now = System.currentTimeMillis();
            WidgetData data = WidgetData.load(getApplicationContext());

            // Where we are in the day: 0 at sunrise, 1 at Maghrib; night otherwise.
            long sunrise = data == null ? -1 : timeBefore(data, "sunrise", now);
            long maghrib = data == null || sunrise < 0 ? -1 : timeAfter(data, "maghrib", sunrise);
            boolean day = sunrise > 0 && maghrib > now;
            float progress = day ? (float) (now - sunrise) / (float) (maghrib - sunrise) : 0f;
            long nextFajr = data == null ? -1 : timeAfter(data, "fajr", now);
            boolean dawn = !day && nextFajr > 0 && nextFajr - now < 75 * 60_000L;

            int top;
            int bottom;
            if (day && (progress < 0.08f || progress > 0.9f)) {
                top = Color.rgb(46, 74, 140);
                bottom = Color.rgb(236, 152, 92);
            } else if (day) {
                top = Color.rgb(40, 106, 196);
                bottom = Color.rgb(150, 196, 236);
            } else if (dawn) {
                top = Color.rgb(20, 28, 66);
                bottom = Color.rgb(120, 92, 136);
            } else {
                top = Color.rgb(6, 9, 20);
                bottom = Color.rgb(24, 32, 66);
            }
            paint.setShader(new LinearGradient(0, 0, 0, height, top, bottom, Shader.TileMode.CLAMP));
            canvas.drawRect(0, 0, width, height, paint);
            paint.setShader(null);

            if (!day) {
                paint.setColor(Color.WHITE);
                paint.setAlpha(dawn ? 70 : 170);
                for (float[] star : stars) {
                    canvas.drawCircle(star[0] * width, star[1] * height, star[2] * density, paint);
                }
                paint.setAlpha(255);
            } else {
                double angle = Math.PI * progress;
                float cx = (float) (width / 2.0 - Math.cos(angle) * width * 0.4);
                float cy = (float) (height * 0.42 - Math.sin(angle) * height * 0.26);
                float r = 18 * density;
                paint.setColor(Color.argb(60, 255, 236, 180));
                canvas.drawCircle(cx, cy, r * 2.4f, paint);
                paint.setColor(Color.rgb(255, 232, 170));
                canvas.drawCircle(cx, cy, r, paint);
            }

            if (data != null) {
                WidgetData.Entry next = data.next(now);
                if (next != null) {
                    paint.setTextAlign(Paint.Align.CENTER);
                    paint.setColor(Color.argb(225, 255, 255, 255));
                    paint.setTextSize(22 * density);
                    paint.setFakeBoldText(true);
                    canvas.drawText(next.name + "  " + data.format(next.time), width / 2f, height * 0.8f, paint);
                    paint.setFakeBoldText(false);
                    paint.setTextSize(13 * density);
                    paint.setColor(Color.argb(170, 255, 255, 255));
                    canvas.drawText(data.location, width / 2f, height * 0.8f + 22 * density, paint);
                }
            }
        }
    }
}
