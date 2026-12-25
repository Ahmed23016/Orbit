package com.orbit.prayertimes;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

import java.util.Arrays;
import java.util.Calendar;
import java.util.Collections;
import java.util.List;
import java.util.TimeZone;

/** When the Hijri widget changes its dates. The app does the same in TodayView (hijriDay). */
public class WidgetDataTest {

    private static final TimeZone AMSTERDAM = TimeZone.getTimeZone("Europe/Amsterdam");
    private static final TimeZone JAKARTA = TimeZone.getTimeZone("Asia/Jakarta");

    private static long at(TimeZone zone, int year, int month, int day, int hour, int minute) {
        Calendar calendar = Calendar.getInstance(zone);
        calendar.clear();
        calendar.set(year, month - 1, day, hour, minute);
        return calendar.getTimeInMillis();
    }

    private static WidgetData with(TimeZone zone, WidgetData.Entry... entries) {
        List<WidgetData.Entry> list = Arrays.asList(entries);
        return new WidgetData("", false, zone, list);
    }

    private static final long MAGHRIB = at(AMSTERDAM, 2026, 12, 31, 16, 36);
    private static final WidgetData WINTER = with(AMSTERDAM, new WidgetData.Entry("maghrib", "2026-12-31", MAGHRIB));

    @Test
    public void hijriDateChangesAtMaghrib() {
        assertEquals("2026-12-31", WINTER.hijriKey(MAGHRIB - 1000));
        assertEquals("2027-1-1", WINTER.hijriKey(MAGHRIB));
        assertEquals("2027-1-1", WINTER.hijriKey(at(AMSTERDAM, 2026, 12, 31, 23, 59)));
        assertEquals("2026-12-31", WINTER.dayKey(at(AMSTERDAM, 2026, 12, 31, 23, 59)));
        assertEquals("2027-1-1", WINTER.hijriKey(at(AMSTERDAM, 2027, 1, 1, 0, 1)));
    }

    @Test
    public void refreshesAtMaghribThenAtMidnight() {
        assertEquals(MAGHRIB, WINTER.nextDateChange(at(AMSTERDAM, 2026, 12, 31, 9, 0)));
        assertEquals(at(AMSTERDAM, 2027, 1, 1, 0, 0), WINTER.nextDateChange(MAGHRIB));
    }

    @Test
    public void followsTheClockOfTheChosenPlace() {
        long maghrib = at(JAKARTA, 2026, 12, 25, 18, 8);
        WidgetData data = with(JAKARTA, new WidgetData.Entry("maghrib", "2026-12-25", maghrib));
        // Still the afternoon in Amsterdam, already evening in Jakarta.
        assertEquals("2026-12-26", data.hijriKey(at(AMSTERDAM, 2026, 12, 25, 13, 0)));
        // Already the 26th in Jakarta, still the 25th in Amsterdam.
        assertEquals("2026-12-26", data.dayKey(at(AMSTERDAM, 2026, 12, 25, 20, 0)));
    }

    @Test
    public void clockChangesDontSkipADay() {
        for (int[] day : new int[][] { { 2026, 3, 28 }, { 2026, 3, 29 }, { 2026, 10, 24 }, { 2026, 10, 25 } }) {
            long maghrib = at(AMSTERDAM, day[0], day[1], day[2], 19, 0);
            WidgetData data = with(AMSTERDAM, new WidgetData.Entry("maghrib", day[0] + "-" + day[1] + "-" + day[2], maghrib));
            assertEquals(day[0] + "-" + day[1] + "-" + (day[2] + 1), data.hijriKey(maghrib + 3600000));
        }
    }

    @Test
    public void withoutSunsetTheDayChangesAtMidnight() {
        WidgetData data = new WidgetData("", false, AMSTERDAM, Collections.<WidgetData.Entry>emptyList());
        assertEquals("2026-6-21", data.hijriKey(at(AMSTERDAM, 2026, 6, 21, 23, 0)));
        assertEquals(at(AMSTERDAM, 2026, 6, 22, 0, 0), data.nextDateChange(at(AMSTERDAM, 2026, 6, 21, 23, 0)));
    }
}
