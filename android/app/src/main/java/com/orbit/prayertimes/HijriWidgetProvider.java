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
 * The app sends three weeks of dates, already formatted in its language; this picks today's and
 * refreshes just after midnight.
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

    /** Next refresh: just after local midnight. */
    private static void scheduleNext(Context context) {
        Calendar next = Calendar.getInstance();
        next.add(Calendar.DAY_OF_YEAR, 1);
        next.set(Calendar.HOUR_OF_DAY, 0);
        next.set(Calendar.MINUTE, 0);
        next.set(Calendar.SECOND, 30);
        WidgetData.scheduleUpdate(context, HijriWidgetProvider.class, REQUEST_CODE, next.getTimeInMillis());
    }

    private static RemoteViews buildViews(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_hijri);
        views.setTextColor(R.id.hijri_day, WidgetData.accent(context));
        views.setOnClickPendingIntent(R.id.hijri_root, WidgetData.openApp(context));
        try {
            String raw = context.getSharedPreferences(PrayerWidgetProvider.PREFS, Context.MODE_PRIVATE)
                .getString(PrayerWidgetProvider.KEY_DATA, null);
            if (raw == null) throw new IllegalStateException("No data yet");
            JSONObject hijri = new JSONObject(raw).getJSONObject("hijri");
            Calendar now = Calendar.getInstance();
            String key = now.get(Calendar.YEAR) + "-" + (now.get(Calendar.MONTH) + 1) + "-" + now.get(Calendar.DAY_OF_MONTH);
            JSONObject today = hijri.getJSONObject(key);
            views.setTextViewText(R.id.hijri_day, today.getString("date"));
            views.setTextViewText(R.id.hijri_month, today.getString("month"));
            views.setTextViewText(R.id.hijri_year, today.getString("year").toUpperCase(java.util.Locale.getDefault()));
            views.setTextViewText(R.id.hijri_gregorian, today.getString("weekday"));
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
