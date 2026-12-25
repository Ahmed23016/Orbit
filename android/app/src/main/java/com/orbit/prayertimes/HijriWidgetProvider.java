package com.orbit.prayertimes;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

import org.json.JSONObject;

/**
 * Small widget with today's Hijri date (day, month, year) and the Gregorian date under it.
 * The app sends the coming weeks of dates, already formatted in its language; this picks today's, by
 * the clock of the chosen place. As in the app the Hijri date changes at Maghrib, the other at midnight.
 */
public class HijriWidgetProvider extends AppWidgetProvider {

    private static final int REQUEST_CODE = 4702;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        RemoteViews views = buildViews(context);
        for (int id : ids) manager.updateAppWidget(id, views);
        scheduleNext(context);
    }

    @Override
    public void onDisabled(Context context) {
        WidgetData.cancelUpdate(context, HijriWidgetProvider.class, REQUEST_CODE);
    }

    static void refreshAll(Context context) {
        int[] ids = WidgetData.idsFor(context, HijriWidgetProvider.class);
        if (ids.length == 0) return;
        RemoteViews views = buildViews(context);
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (int id : ids) manager.updateAppWidget(id, views);
        scheduleNext(context);
    }

    /** Next refresh: just after Maghrib or midnight, whichever comes first. */
    private static void scheduleNext(Context context) {
        WidgetData data = WidgetData.load(context);
        long next;
        if (data != null) {
            next = data.nextDateChange(System.currentTimeMillis());
        } else {
            Calendar midnight = Calendar.getInstance();
            midnight.add(Calendar.DAY_OF_YEAR, 1);
            midnight.set(Calendar.HOUR_OF_DAY, 0);
            midnight.set(Calendar.MINUTE, 0);
            midnight.set(Calendar.SECOND, 0);
            next = midnight.getTimeInMillis();
        }
        WidgetData.scheduleUpdate(context, HijriWidgetProvider.class, REQUEST_CODE, next + 2000);
    }

    private static RemoteViews buildViews(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_hijri);
        views.setTextColor(R.id.hijri_day, WidgetData.accent(context));
        views.setOnClickPendingIntent(R.id.hijri_root, WidgetData.openApp(context));
        try {
            String raw = context.getSharedPreferences(PrayerWidgetProvider.PREFS, Context.MODE_PRIVATE)
                .getString(PrayerWidgetProvider.KEY_DATA, null);
            WidgetData data = WidgetData.load(context);
            if (raw == null || data == null) throw new IllegalStateException("No data yet");
            JSONObject days = new JSONObject(raw).getJSONObject("hijri");
            long now = System.currentTimeMillis();
            String weekday = days.getJSONObject(data.dayKey(now)).getString("weekday");
            JSONObject today = days.getJSONObject(data.hijriKey(now));
            views.setTextViewText(R.id.hijri_day, today.getString("date"));
            views.setTextViewText(R.id.hijri_month, today.getString("month"));
            views.setTextViewText(R.id.hijri_year, today.getString("year").toUpperCase(java.util.Locale.getDefault()));
            views.setTextViewText(R.id.hijri_gregorian, weekday);
        } catch (Exception error) {
            views.setTextViewText(R.id.hijri_day, "—");
            views.setTextViewText(R.id.hijri_month, context.getString(R.string.hijri_widget_open));
            views.setTextViewText(R.id.hijri_year, "");
            views.setTextViewText(R.id.hijri_gregorian,
                new SimpleDateFormat("EEEE d MMMM", Locale.getDefault()).format(Calendar.getInstance().getTime()));
        }
        return views;
    }
}
