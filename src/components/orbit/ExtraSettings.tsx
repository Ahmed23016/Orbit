import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Download, Upload } from "lucide-react";

import { Panel, Row, SectionLabel, Segmented, Switch } from "@/components/orbit/primitives";
import { JAMAAH_LABELS } from "@/lib/orbit/jamaah";
import { elevationMinutes, type AppSettings, type JamaahKey, type SettingsPatch } from "@/lib/orbit/settings";
import { canOpenAppSettings, getSilentAccess, openSilentAccessSettings, pinWidget, supportsNativeExtras, type WidgetName } from "@/services/nativeBridge";
import {
  ALERT_STATUS_EVENT,
  getAlertStatus,
  type AlertStatus,
  requestNotificationPermission,
} from "@/services/prayerNotifications";
import { buildFeedbackReport, clearErrors, getErrors, logError } from "@/services/errorLog";
import { exportBackup, KEPT_KEY, LAST_BACKUP_KEY, putBackCopy, shareTextFile } from "@/services/backup";
import { NO_BACKUP, type BackupMemo, type KeptCopy } from "@/lib/orbit/backupRules";
import { RestoreBackup } from "@/components/orbit/RestoreBackup";
import { showToast } from "@/components/orbit/Toast";
import { useStoredState } from "@/hooks/orbit/useStoredState";
import { zonedTime } from "@/lib/orbit/jamaah";
import { isElsewhere, untuned, type TuningKey } from "@/lib/orbit/localTuning";
import { recordName } from "@/lib/orbit/recordNames";
import { PRAYER_KEYS, PRAYER_LABELS, dayKey, isSameDay, type PrayerCalculator } from "@/lib/orbit/schedule";
import { removeDamaged, useStorageProblems } from "@/services/safeStorage";
import { OpenSettingsButton } from "@/components/orbit/OpenSettingsButton";
import { useAlertsBlocked } from "@/hooks/orbit/useAlertsBlocked";
import { useExactAlarm } from "@/hooks/orbit/useExactAlarm";
import { t, tn } from "@/lib/i18n";
import {
  parseTimetable,
  timetableDays,
  timetableEnded,
  timetableFits,
  type ParsedTimetable,
  type Timetable,
  type TimetableProblem,
} from "@/lib/orbit/timetable";
import { formatClock, formatDay, getDateInTimeZone } from "@/lib/orbit/time";
import { cn } from "@/lib/utils";
import { ReplayTipsButton } from "@/components/orbit/Tip";
import { Capacitor } from "@capacitor/core";
import { openSkyWallpaper } from "@/services/nativeBridge";
import type { LocationPreset } from "@/lib/orbit/types";

// The preview loads its font and drawing code only when this page is opened.
const WallpaperPreview = lazy(() => import("@/components/orbit/WallpaperPreview").then((m) => ({ default: m.WallpaperPreview })));

const JAMAAH_KEYS: JamaahKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha", "jumuah"];

const fieldClass =
  "orbit-touch-field w-[4.75rem] shrink-0 bg-o-surface-2 px-2 text-center text-sm tabular-nums text-o-text outline-none focus-visible:ring-2 focus-visible:ring-o-accent";

/** A refused permission, with the way to still allow it. */
function Refused({ text }: { text: string }) {
  return (
    <>
      <span className="block">{t(text)}</span>
      <OpenSettingsButton screen="notifications" className="mt-2" />
    </>
  );
}

/**
 * Set for another place, so not in use here. Null when it does count here; the settings themselves
 * are shown then.
 */
export function ElsewhereCard({
  of: key,
  settings,
  location,
  onUpdate,
}: {
  of: TuningKey;
  settings: AppSettings;
  location: LocationPreset;
  onUpdate: (patch: SettingsPatch) => void;
}) {
  if (!isElsewhere(settings, key, location)) return null;
  const from = settings.madeFor[key];
  const here = t(location.label);
  const change = (patch: SettingsPatch, text: string) => {
    const before: SettingsPatch = { [key]: settings[key], madeFor: { [key]: from } };
    onUpdate(patch);
    showToast({ text, actionLabel: t("Undo"), onAction: () => onUpdate(before) });
  };
  const button = "orbit-touch min-h-10 rounded-[0.625rem] bg-o-surface-2 px-3.5 text-sm font-medium";
  return (
    <div className="grid gap-3 px-4 py-4">
      <p className="text-[0.9375rem] leading-relaxed">
        {from
          ? t("Set for {place}, so not used in {here}. It comes back when you do.", { place: t(from.label), here })
          : t("This doesn't match {here}, so it isn't used.", { here })}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => change({ madeFor: { [key]: location } }, t("Now used in {here}", { here }))}
          className={button}
        >
          {t("Use it here too")}
        </button>
        {key === "timetable" ? null : (
          <button
            type="button"
            onClick={() => change({ ...untuned(key), madeFor: { [key]: location } }, t("Cleared, ready for {here}", { here }))}
            className={button}
          >
            {t("Set up for {here} instead", { here })}
          </button>
        )}
      </div>
    </div>
  );
}

export function MosqueSettings({
  settings,
  location,
  onUpdate,
  onFindMosque,
}: {
  settings: AppSettings;
  location: LocationPreset;
  onUpdate: (patch: SettingsPatch) => void;
  onFindMosque?: () => void;
}) {
  const jamaah = settings.jamaah;
  if (isElsewhere(settings, "jamaah", location)) {
    return (
      <div>
        <SectionLabel>{jamaah.mosqueName || t("Jamāʿah times")}</SectionLabel>
        <Panel>
          <ElsewhereCard of="jamaah" settings={settings} location={location} onUpdate={onUpdate} />
        </Panel>
      </div>
    );
  }

  return (
    <div>
      <Panel className="divide-y divide-o-line">
        <Row
          label={t("Jamāʿah times")}
          hint={t("Show your mosque's congregation times next to the adhan.")}
        >
          <Switch
            label={t("Jamāʿah times")}
            checked={jamaah.enabled}
            onChange={(enabled) => onUpdate({ jamaah: { enabled } })}
          />
        </Row>

            <div className="grid gap-1 px-4 py-3">
              <input
                value={jamaah.mosqueName}
                onChange={(event) => onUpdate({ jamaah: { mosqueName: event.target.value } })}
                placeholder={t("Mosque name (optional)")}
                aria-label={t("Mosque name")}
                className="h-11 w-full rounded-xl bg-o-surface-2 px-3.5 text-sm outline-none placeholder:text-o-faint focus-visible:ring-2 focus-visible:ring-o-accent"
              />
              {onFindMosque ? (
                <button type="button" onClick={onFindMosque} className="orbit-touch min-h-10 justify-self-start text-sm font-medium text-o-accent">
                  {t("Find a mosque nearby")}
                </button>
              ) : null}
            </div>
        {jamaah.enabled ? (
          <>
            <p className="px-4 py-3 text-[0.8125rem] leading-relaxed text-o-muted">
              {t("Enter your mosque's own times. The minutes shown first are only an example.")}
            </p>
            {JAMAAH_KEYS.map((key) => {
              const entry = jamaah.prayers[key];
              const update = (patch: Partial<typeof entry>) =>
                onUpdate({ jamaah: { prayers: { [key]: { ...entry, ...patch } } } });

              return (
                <div key={key} className="flex items-center gap-2 px-4 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-sm">{JAMAAH_LABELS[key]}</span>
                  <Segmented
                    value={entry.mode}
                    onChange={(mode) => update({ mode })}
                    options={[
                      { value: "off", label: t("Off") },
                      { value: "offset", label: t("+min") },
                      { value: "fixed", label: t("Time") },
                    ]}
                    className="w-[8.5rem] shrink-0"
                  />
                  {entry.mode === "offset" ? (
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={120}
                      value={entry.offset}
                      onChange={(event) => update({ offset: Math.max(0, Math.min(120, Number(event.target.value) || 0)) })}
                      aria-label={t("{prayer} minutes after adhan", { prayer: t(JAMAAH_LABELS[key]) })}
                      className={fieldClass}
                    />
                  ) : entry.mode === "fixed" ? (
                    <input
                      type="time"
                      value={entry.time}
                      onChange={(event) => update({ time: event.target.value })}
                      aria-label={t("{prayer} jamāʿah time", { prayer: t(JAMAAH_LABELS[key]) })}
                      className={`${fieldClass} !w-[6rem] !px-1`}
                    />
                  ) : (
                    <span className="w-[4.75rem] shrink-0" />
                  )}
                </div>
              );
            })}
          </>
        ) : null}
      </Panel>
    </div>
  );
}

export function QuietSettings({
  settings,
  onUpdate,
}: {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
}) {
  const native = supportsNativeExtras();
  const [silentHint, setSilentHint] = useState("");
  const [adhkarHint, setAdhkarHint] = useState("");
  const autoSilent = settings.autoSilent;

  // Coming back from the system's "Do Not Disturb access" screen: finish turning it on.
  useEffect(() => {
    if (!native) return;
    const onVisible = async () => {
      if (document.visibilityState !== "visible" || !silentHint) return;
      if (await getSilentAccess()) {
        setSilentHint("");
        onUpdate({ autoSilent: { enabled: true } });
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [native, silentHint, onUpdate]);

  const toggleSilent = async (enabled: boolean) => {
    if (!enabled) {
      onUpdate({ autoSilent: { enabled: false } });
      return;
    }
    if (await getSilentAccess()) {
      onUpdate({ autoSilent: { enabled: true } });
      return;
    }
    setSilentHint("Allow Orbit under “Do Not Disturb access”, then come back.");
    await openSilentAccessSettings();
  };

  const toggleAdhkar = async (enabled: boolean) => {
    setAdhkarHint("");
    if (!enabled) {
      onUpdate({ adhkarReminders: { enabled: false } });
      return;
    }
    const permission = await requestNotificationPermission();
    if (permission === "granted") {
      onUpdate({ adhkarReminders: { enabled: true } });
    } else {
      setAdhkarHint("Allow notifications for Orbit to get reminders.");
    }
  };

  return (
    <div>
      <SectionLabel>{t("Focus")}</SectionLabel>
      <Panel className="divide-y divide-o-line">
        <Row
          label={t("Adhkār reminders")}
          hint={adhkarHint ? <Refused text={adhkarHint} /> : t("20 minutes after Fajr and after Asr.")}
        >
          <Switch
            label={t("Adhkār reminders")}
            checked={settings.adhkarReminders.enabled}
            onChange={(enabled) => void toggleAdhkar(enabled)}
          />
        </Row>

        <Row
          label={t("Silence during prayer")}
          hint={
            !native
              ? t("Available in the Android app.")
              : silentHint ||
                (settings.jamaah.enabled
                  ? t("From the jamāʿah time; your ringer comes back afterwards.")
                  : t("From just after the adhan alert; your ringer comes back afterwards."))
          }
        >
          <Switch
            label={t("Silence during prayer")}
            checked={native && autoSilent.enabled}
            onChange={(enabled) => (native ? void toggleSilent(enabled) : undefined)}
          />
        </Row>

        {native && autoSilent.enabled ? (
          <div className="grid gap-3 px-4 py-4">
            <div className="grid gap-2">
              <span className="text-[0.8125rem] text-o-muted">{t("For")}</span>
              <Segmented
                value={String(autoSilent.minutes)}
                onChange={(value) => onUpdate({ autoSilent: { minutes: Number(value) } })}
                options={[
                  { value: "10", label: t("10 min") },
                  { value: "15", label: t("15 min") },
                  { value: "20", label: t("20 min") },
                  { value: "30", label: t("30 min") },
                ]}
              />
            </div>
            <div className="grid gap-2">
              <span className="text-[0.8125rem] text-o-muted">{t("Switch to")}</span>
              <Segmented
                value={autoSilent.mode}
                onChange={(mode) => onUpdate({ autoSilent: { mode } })}
                options={[
                  { value: "vibrate", label: t("Vibrate") },
                  { value: "silent", label: t("Silent") },
                ]}
              />
            </div>
          </div>
        ) : null}
      </Panel>
    </div>
  );
}

/**
 * Android 12+ may hold alerts back by several minutes unless Orbit is allowed to set exact
 * alarms ("Alarms & reminders"). Shown only when something time-critical is on and it's off.
 */
export function ExactAlarmNotice({ needed }: { needed: boolean }) {
  const { mayBeLate, allow } = useExactAlarm(needed);
  if (!mayBeLate) return null;

  return (
    <button
      type="button"
      onClick={allow}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-start transition active:bg-o-surface-2"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-base">{t("Allow on-time alerts")}</span>
        <span className="block text-[0.8125rem] text-o-muted">
          {t("Android may delay alerts by a few minutes. Turn on “Alarms & reminders” for Orbit.")}
        </span>
      </span>
      <span className="shrink-0 text-sm font-medium text-o-accent">{t("Allow")}</span>
    </button>
  );
}

export function RamadanSettingsPanel({
  settings,
  onUpdate,
}: {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
}) {
  const ramadan = settings.ramadan;
  const [hint, setHint] = useState("");

  const toggleAlert = async (field: "suhoorReminder" | "iftarAlert", enabled: boolean) => {
    setHint("");
    if (enabled && (await requestNotificationPermission()) !== "granted") {
      setHint("Allow notifications for Orbit to get suhoor and iftar alerts.");
      return;
    }
    onUpdate({ ramadan: { [field]: enabled } });
  };

  return (
    <div>
      <SectionLabel>{t("Ramadan")}</SectionLabel>
      <Panel className="divide-y divide-o-line">
        <Row
          label={t("Ramadan mode")}
          hint={t("Fasting countdown on Today, a Ramadan timetable and fast tracker. Turns itself on in Ramadan.")}
        >
          <Switch label={t("Ramadan mode")} checked={ramadan.enabled} onChange={(enabled) => onUpdate({ ramadan: { enabled } })} />
        </Row>

        {ramadan.enabled ? (
          <>
            <div className="grid gap-2 px-4 py-4">
              <span className="text-[0.8125rem] text-o-muted">{t("Imsak (stop eating before Fajr)")}</span>
              <Segmented
                value={String(ramadan.imsakMinutes)}
                onChange={(value) => onUpdate({ ramadan: { imsakMinutes: Number(value) } })}
                options={[
                  { value: "0", label: t("At Fajr") },
                  { value: "5", label: t("5 min") },
                  { value: "10", label: t("10 min") },
                  { value: "15", label: t("15 min") },
                ]}
              />
            </div>
            <Row label={t("Suhoor reminder")} hint={hint ? <Refused text={hint} /> : t("{n} minutes before Fajr.", { n: ramadan.suhoorMinutes })}>
              <Switch
                label={t("Suhoor reminder")}
                checked={ramadan.suhoorReminder}
                onChange={(enabled) => void toggleAlert("suhoorReminder", enabled)}
              />
            </Row>
            {ramadan.suhoorReminder ? (
              <div className="px-4 py-3">
                <Segmented
                  value={String(ramadan.suhoorMinutes)}
                  onChange={(value) => onUpdate({ ramadan: { suhoorMinutes: Number(value) } })}
                  options={[
                    { value: "30", label: t("30 min") },
                    { value: "45", label: t("45 min") },
                    { value: "60", label: "1 h" },
                    { value: "90", label: "1½ h" },
                  ]}
                />
              </div>
            ) : null}
            <Row label={t("Iftar alert")} hint={t("At Maghrib, with the iftar duʿāʾ.")}>
              <Switch
                label={t("Iftar alert")}
                checked={ramadan.iftarAlert}
                onChange={(enabled) => void toggleAlert("iftarAlert", enabled)}
              />
            </Row>
          </>
        ) : null}
      </Panel>
    </div>
  );
}

export function BackupSettings() {
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [memo, setMemo, memoLoaded] = useStoredState<BackupMemo>(LAST_BACKUP_KEY, NO_BACKUP);
  /** Android doesn't say whether the file was saved: the time of the one being asked about. */
  const [asking, setAsking] = useState<string | null>(null);

  const saved = (at: string) => {
    setAsking(null);
    setMemo({ at, later: null });
    setMessage({ tone: "ok", text: t("Keep the file somewhere other than this device, like Drive.") });
  };
  const onExport = async () => {
    setMessage(null);
    setAsking(null);
    setBusy(true);
    try {
      const { at, result } = await exportBackup();
      if (result === "saved") saved(at);
      else if (result === "unsure") setAsking(at);
    } catch {
      setMessage({ tone: "error", text: t("Couldn't create the backup.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <SectionLabel>{t("Backup")}</SectionLabel>
      <Panel className="divide-y divide-o-line">
        <RestoreBackup
          idle={
            asking ? (
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3" role="status">
                <p className="text-[0.9375rem]">{t("Did you save the file?")}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => saved(asking)} className="min-h-11 rounded-xl bg-o-accent px-4 text-sm font-medium text-o-on-accent">
                    {t("Yes, saved")}
                  </button>
                  <button type="button" onClick={() => setAsking(null)} className="min-h-11 rounded-xl bg-o-surface-2 px-4 text-sm font-medium">
                    {t("No")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid gap-1 px-4 py-3" role="status">
                {memoLoaded ? (
                  <p className="text-[0.9375rem]">
                    {memo.at
                      ? t("Last backup: {date}", { date: formatDay(new Date(memo.at), { day: "numeric", month: "long", year: "numeric" }) })
                      : t("No backup made yet.")}
                  </p>
                ) : null}
                <p className={cn("text-[0.8125rem] leading-relaxed", message?.tone === "error" ? "text-o-danger" : "text-o-muted")}>
                  {message?.text ??
                    t("Your prayer log, qaḍāʾ count, fasts, Qibla places, tasbīḥ totals and settings, in one file.")}
                </p>
                {supportsNativeExtras() ? (
                  <p className="text-[0.8125rem] leading-relaxed text-o-muted">
                    {t("Orbit isn't part of Android's backup to Google. Removing the app removes your records, unless you saved a file.")}
                  </p>
                ) : null}
              </div>
            )
          }
        >
          {(choose) => (
            <div className="grid grid-cols-2 gap-2 p-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onExport()}
                className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-o-accent-soft text-sm font-medium text-o-accent transition active:scale-[0.98] disabled:opacity-60"
              >
                <Upload className="h-4 w-4" />
                {t("Save backup")}
              </button>
              <button
                type="button"
                onClick={choose}
                className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-o-surface-2 text-sm font-medium transition active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                {t("Restore")}
              </button>
            </div>
          )}
        </RestoreBackup>
      </Panel>
      <KeptCopies />
      <DamagedCopies />
    </div>
  );
}

/** What was here before a backup was restored, to go back to. */
function KeptCopies() {
  const [copies, setCopies, loaded] = useStoredState<KeptCopy[]>(KEPT_KEY, []);
  const [confirm, setConfirm] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!loaded || copies.length === 0) return null;
  const putBack = async (copy: KeptCopy) => {
    setBusy(true);
    setFailed(false);
    try {
      await putBackCopy(copy);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-6">
      <SectionLabel>{t("From before a restore")}</SectionLabel>
      <Panel className="divide-y divide-o-line">
        {copies.map((copy) => (
          <Row
            key={copy.id}
            label={t("Kept on {date}", { date: formatDay(new Date(copy.at), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) })}
            hint={tn("{n} prayer logged", "{n} prayers logged", copy.prayers)}
          >
            <button
              type="button"
              disabled={busy}
              onClick={() => void putBack(copy)}
              className="min-h-11 shrink-0 rounded-xl bg-o-surface-2 px-4 text-sm font-medium disabled:opacity-60"
            >
              {t("Put back")}
            </button>
          </Row>
        ))}
        <div className="px-4 py-2">
          <p className={cn("text-[0.8125rem] leading-relaxed", failed ? "text-o-danger" : "text-o-muted")} role={failed ? "alert" : undefined}>
            {failed ? t("That didn't work. Nothing has changed.") : t("What is here now is then kept in its place.")}
          </p>
          <button
            type="button"
            onClick={() => (confirm ? setCopies([]) : setConfirm(true))}
            onBlur={() => setConfirm(false)}
            className={cn("min-h-11 text-sm font-medium", confirm ? "text-o-danger" : "text-o-muted")}
          >
            {confirm ? t("Tap again to remove it for good") : t("Remove")}
          </button>
        </div>
      </Panel>
    </div>
  );
}

/** Records Orbit couldn't read, set aside: to save, send to someone who can repair them, or remove. */
function DamagedCopies() {
  const { damaged } = useStorageProblems();
  const [confirm, setConfirm] = useState(false);
  if (damaged.length === 0) return null;
  return (
    <div className="mt-6">
      <SectionLabel>{t("Damaged records")}</SectionLabel>
      <Panel className="grid gap-3 p-4">
        <p className="text-[0.9375rem] leading-relaxed text-o-muted">
          {t("Orbit couldn't read {names} and kept this copy. It may still be possible to repair it.", {
            names: [...new Set(damaged.map((item) => recordName(item.key)))].join(t(", ")),
          })}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              void shareTextFile("orbit-damaged-records.json", JSON.stringify(damaged, null, 2), "application/json").catch((error) =>
                logError("damaged copy", error)
              )
            }
            className="orbit-touch min-h-10 rounded-[0.625rem] bg-o-surface-2 px-3.5 text-sm font-medium"
          >
            {t("Save the copy")}
          </button>
          <button
            type="button"
            onClick={() => (confirm ? void removeDamaged() : setConfirm(true))}
            onBlur={() => setConfirm(false)}
            className={cn("orbit-touch min-h-10 px-3.5 text-sm font-medium", confirm ? "text-o-danger" : "text-o-muted")}
          >
            {confirm ? t("Tap again to remove it for good") : t("Remove")}
          </button>
        </div>
      </Panel>
    </div>
  );
}

const WIDGETS: Array<{ name: WidgetName; title: string; hint: string }> = [
  { name: "PrayerWidgetProvider", title: "Next prayer", hint: "Its time, with a live countdown" },
  { name: "SkyWidgetProvider", title: "Sky", hint: "The sun and moon on their arc" },
  { name: "RingWidgetProvider", title: "Countdown", hint: "A ring that fills up toward the next prayer" },
  { name: "HijriWidgetProvider", title: "Hijri date", hint: "Today's Hijri and Gregorian date" },
];

/** Android's home-screen widgets, which nothing else in the app points to. */
export function WidgetSettings() {
  const [manual, setManual] = useState(false);
  if (!supportsNativeExtras()) return null;
  return (
    <div>
      <SectionLabel>{t("Home screen widgets")}</SectionLabel>
      <Panel className="divide-y divide-o-line">
        {WIDGETS.map(({ name, title, hint }) => (
          <Row key={name} label={t(title)} hint={t(hint)}>
            <button
              type="button"
              aria-label={t("Add the widget {name}", { name: t(title) })}
              onClick={() => void pinWidget(name).then((asked) => setManual(!asked))}
              className="orbit-touch min-h-10 shrink-0 rounded-[0.625rem] bg-o-surface-2 px-3.5 text-sm font-medium"
            >
              {t("Add")}
            </button>
          </Row>
        ))}
        <p role="status" className={cn("px-4 py-3 text-[0.8125rem] leading-relaxed", manual ? "text-o-text" : "text-o-muted")}>
          {t("Or hold an empty spot on your home screen, tap Widgets and look for Orbit.")}
        </p>
      </Panel>
    </div>
  );
}

export function TravelSettingsPanel({
  settings,
  onUpdate,
  current,
}: {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
  /** Where prayer times are being calculated for right now. */
  current: { latitude: number; longitude: number; label: string; timeZone: string };
}) {
  const travel = settings.travel;
  const home = travel.home;
  const atHome =
    home !== null && Math.abs(home.latitude - current.latitude) < 0.01 && Math.abs(home.longitude - current.longitude) < 0.01;
  const setHome = () => onUpdate({ travel: { home: { ...current } } });

  return (
    <div>
      <SectionLabel>{t("Travel")}</SectionLabel>
      <Panel className="divide-y divide-o-line">
        <Row
          label={t("Traveller mode")}
          hint={t("When you are {km} km or more from home, Today shows shortened and combined prayers.", { km: travel.thresholdKm })}
        >
          <Switch
            label={t("Traveller mode")}
            checked={travel.enabled}
            onChange={(enabled) => onUpdate({ travel: enabled && !home ? { enabled, home: { ...current } } : { enabled } })}
          />
        </Row>
        {travel.enabled ? (
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <span className="min-w-0">
              <span className="block text-base">{t("Home")}</span>
              <span className="block truncate text-[0.8125rem] text-o-muted">{home ? home.label : t("Not set")}</span>
            </span>
            {atHome ? (
              <span className="shrink-0 text-[0.8125rem] text-o-muted">{t("You're here")}</span>
            ) : (
              <button type="button" onClick={setHome} className="orbit-touch shrink-0 text-sm font-medium text-o-accent">
                {t("Set to")}{" "}{current.label}
              </button>
            )}
          </div>
        ) : null}
      </Panel>
    </div>
  );
}

export function JumuahSettingsPanel({
  settings,
  onUpdate,
}: {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
}) {
  const jumuah = settings.jumuah;
  const [hint, setHint] = useState("");

  const toggleKahf = async (enabled: boolean) => {
    setHint("");
    if (enabled && (await requestNotificationPermission()) !== "granted") {
      setHint("Allow notifications for Orbit to get the Friday reminder.");
      return;
    }
    onUpdate({ jumuah: { kahfReminder: enabled } });
  };

  return (
    <div>
      <SectionLabel>{t("Jumuʿah")}</SectionLabel>
      <Panel className="divide-y divide-o-line">
        <Row
          label={t("Friday card")}
          hint={t("The sunnahs of Jumuʿah on Today, with the last hour before Maghrib.")}
        >
          <Switch label={t("Friday card")} checked={jumuah.enabled} onChange={(enabled) => onUpdate({ jumuah: { enabled } })} />
        </Row>
        <Row label={t("I pray Jumuʿah")} hint={t("When off, the midday prayer on Friday is called Dhuhr. While travelling it always is.")}>
          <Switch label={t("I pray Jumuʿah")} checked={jumuah.attends} onChange={(attends) => onUpdate({ jumuah: { attends } })} />
        </Row>
        <Row label={t("al-Kahf reminder")} hint={hint ? <Refused text={hint} /> : t("A notification on Friday morning, two hours after sunrise.")}>
          <Switch label={t("al-Kahf reminder")} checked={jumuah.kahfReminder} onChange={(enabled) => void toggleKahf(enabled)} />
        </Row>
      </Panel>
    </div>
  );
}

export function FeedbackSettings({ settings, timeZone }: { settings: AppSettings; timeZone: string }) {
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void getErrors().then((errors) => setCount(errors.length));
  }, []);

  const send = async () => {
    setBusy(true);
    try {
      const report = buildFeedbackReport(await getErrors(), {
        version: __APP_VERSION__,
        language: settings.language,
        method: settings.prayerMethod,
        madhab: settings.madhab,
        timeZone,
      });
      await shareTextFile(`orbit-feedback-${new Date().toISOString().slice(0, 10)}.txt`, report, "text/plain", t("Send feedback"));
    } catch (error) {
      logError("feedback", error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <SectionLabel>{t("About")}</SectionLabel>
      <Panel className="divide-y divide-o-line">
        <button
          type="button"
          disabled={busy}
          onClick={() => void send()}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-start transition active:bg-o-surface-2 disabled:opacity-60"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-base">{t("Send feedback")}</span>
            <span className="block text-[0.8125rem] text-o-muted">
              {t("Opens a report you can email or message. It includes recent errors, never your location.")}
            </span>
          </span>
        </button>
        <div className="flex items-center justify-between gap-3 px-4 py-3 text-[0.8125rem] text-o-muted">
          <span>
            Orbit {__APP_VERSION__}
            {count ? ` · ${t("{n} errors logged", { n: count })}` : ""}
          </span>
          {count ? (
            <button
              type="button"
              onClick={() => void clearErrors().then(() => setCount(0))}
              className="orbit-touch font-medium text-o-accent"
            >
              {t("Clear log")}
            </button>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}

const PROBLEMS: Record<TimetableProblem["problem"], string> = {
  date: "line {n} has no date",
  times: "line {n} misses times",
  order: "the times on line {n} aren't in order",
};

export function TimetableSettings({
  settings,
  location,
  calcFor,
  onUpdate,
}: {
  settings: AppSettings;
  location: LocationPreset;
  /** The calculated times of a place, to see whether a file can be for it. */
  calcFor: (place: LocationPreset) => PrayerCalculator;
  onUpdate: (patch: SettingsPatch) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ name: string; parsed: ParsedTimetable } | null>(null);
  const [message, setMessage] = useState("");
  const timetable = settings.timetable;
  const today = getDateInTimeZone(new Date(), location.timeZone);
  const ended = timetableEnded(timetable, today);
  // Today when the file covers it, else its first day: a wrong afternoon shows at once.
  const sample = preview ? (timetableDays(preview.parsed.rows).find((day) => isSameDay(day, today)) ?? preview.parsed.first) : null;
  const fits = !preview || timetableFits(preview.parsed.rows, calcFor(location), location.timeZone);
  const range = (rows: Record<string, unknown>) => {
    const days = timetableDays(rows as Timetable["rows"]);
    if (!days.length) return "";
    const fmt = (date: Date) => formatDay(date, { day: "numeric", month: "short", year: "numeric" });
    return `${fmt(days[0])} – ${fmt(days[days.length - 1])}`;
  };

  const onFile = async (file: File | undefined) => {
    setMessage("");
    setPreview(null);
    if (!file) return;
    try {
      const parsed = parseTimetable(await file.text());
      if (parsed.days === 0) {
        setMessage(t("No days found. Each row needs a date and the five prayer times."));
        return;
      }
      setPreview({ name: file.name.replace(/\.[^.]+$/, ""), parsed });
    } catch (error) {
      logError("timetable import", error);
      setMessage(t("Couldn't read that file."));
    }
  };

  return (
    <div>
      <SectionLabel>{t("Mosque timetable")}</SectionLabel>
      <Panel className="divide-y divide-o-line">
        {timetable ? (
          <Row
            label={timetable.name || t("Imported timetable")}
            hint={
              <>
                {t("{n} days · {range}", { n: Object.keys(timetable.rows).length, range: range(timetable.rows) })}
                {ended ? <span className="block text-o-danger">{t("Ended. The times are calculated until you add a new one.")}</span> : null}
              </>
            }
          >
            <Switch
              label={t("Use the mosque's times")}
              checked={timetable.enabled}
              onChange={(enabled) => onUpdate({ timetable: { ...timetable, enabled } })}
            />
          </Row>
        ) : null}
        {timetable ? <ElsewhereCard of="timetable" settings={settings} location={location} onUpdate={onUpdate} /> : null}

        {preview ? (
          <div className="grid gap-3 px-4 py-4 text-sm">
            <p>
              {t("{n} days · {range}", { n: preview.parsed.days, range: range(preview.parsed.rows) })}
              {preview.parsed.errors.length ? (
                <span className="block text-[0.8125rem] text-o-muted">
                  {tn("{n} line skipped", "{n} lines skipped", preview.parsed.errors.length)}: {preview.parsed.errors.slice(0, 3).map(({ line, problem }) => t(PROBLEMS[problem], { n: line })).join(t(", "))}
                </span>
              ) : null}
            </p>
            {sample ? (
              <div>
                <p className="text-[0.8125rem] text-o-muted">
                  {t("Check one day: {date}", { date: formatDay(sample, { weekday: "long", day: "numeric", month: "long" }) })}
                </p>
                <ul className="mt-1.5 grid grid-cols-3 gap-x-4 gap-y-1.5">
                  {PRAYER_KEYS.filter((key) => preview.parsed.rows[dayKey(sample)][key]).map((key) => (
                    <li key={key}>
                      <span className="block text-[0.8125rem] text-o-muted">{t(PRAYER_LABELS[key])}</span>
                      <span className="tabular-nums">
                        {formatClock(zonedTime(sample, preview.parsed.rows[dayKey(sample)][key]!, location.timeZone)!, location.timeZone, settings.timeFormat === "12h")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {fits ? null : (
              <p role="alert" className="leading-relaxed text-o-danger">
                {t("Sunrise and Maghrib in this file are far from those in {place}. Is it for another place?", { place: t(location.label) })}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setPreview(null)} className="orbit-touch h-10 rounded-xl bg-o-surface-2 text-sm font-medium">
                {t("Cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdate({ timetable: { name: preview.name, enabled: true, rows: preview.parsed.rows }, madeFor: { timetable: location } });
                  setPreview(null);
                }}
                className="orbit-touch h-10 rounded-xl bg-o-accent text-sm font-medium text-o-on-accent"
              >
                {t("Use these times")}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-2 px-4 py-3.5">
            <p className="text-[0.8125rem] leading-relaxed text-o-muted">
              {t(
                "Import your mosque's monthly or yearly timetable as a CSV file (date, Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha). Its times then replace the calculation on those days, for the list, alerts and widgets."
              )}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="orbit-touch flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-o-accent-soft text-sm font-medium text-o-accent"
              >
                <Download className="h-4 w-4" />
                {timetable ? t("Replace") : t("Import CSV")}
              </button>
              {timetable ? (
                <button
                  type="button"
                  onClick={() => {
                    // With the mosque it belongs to, so Undo works from anywhere.
                    const before: SettingsPatch = { timetable, madeFor: { timetable: settings.madeFor.timetable } };
                    onUpdate({ timetable: null });
                    showToast({ text: t("Timetable removed"), actionLabel: t("Undo"), onAction: () => onUpdate(before) });
                  }}
                  className="orbit-touch h-10 rounded-xl bg-o-surface-2 px-4 text-sm font-medium text-o-muted"
                >
                  {t("Remove")}
                </button>
              ) : null}
            </div>
            {message ? <p className="text-xs text-o-danger">{message}</p> : null}
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/plain"
              className="hidden"
              onChange={(event) => {
                void onFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </div>
        )}
      </Panel>
    </div>
  );
}

export function TodayScreenSettings({
  settings,
  onUpdate,
  location,
}: {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
  location?: LocationPreset;
}) {
  return (
    <div>
      <SectionLabel>{t("Today screen")}</SectionLabel>
      <Panel className="divide-y divide-o-line">
        <Row label={t("Simple mode")} hint={t("Today as a plain list, without the extra tools and statistics. Nothing is deleted.")}>
          <Switch label={t("Simple mode")} checked={settings.simpleMode} onChange={(simpleMode) => onUpdate({ simpleMode })} />
        </Row>
        <Row label={t("Suggestions")} hint={t("Adhkār, Sūrat al-Kahf and sunnah fasts, when it is their time.")}>
          <Switch
            label={t("Suggestions")}
            checked={settings.todayCards.suggestions !== false}
            onChange={(suggestions) => onUpdate({ todayCards: { suggestions } })}
          />
        </Row>
        <Row label={t("Daily āyah or ḥadīth")} hint={t("With the Name of the day.")}>
          <Switch
            label={t("Daily āyah or ḥadīth")}
            checked={settings.todayCards.reminder}
            onChange={(reminder) => onUpdate({ todayCards: { reminder } })}
          />
        </Row>
        <Row label={t("Prayer tracker")} hint={t("Tick off prayers and see your week.")}>
          <Switch label={t("Prayer tracker")} checked={settings.showTracker} onChange={(showTracker) => onUpdate({ showTracker })} />
        </Row>
        <Row label={t("Day insights")} hint={t("Ḍuḥā, tahajjud, the sun and the moon.")}>
          <Switch
            label={t("Day insights")}
            checked={settings.todayCards.insights}
            onChange={(insights) => onUpdate({ todayCards: { insights } })}
          />
        </Row>
        {(Capacitor.getPlatform() === "android" || import.meta.env.DEV) && location ? (
          <div className="px-4 py-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-base">{t("Live sky wallpaper")}</div>
                <div className="mt-0.5 text-[0.8125rem] leading-relaxed text-o-muted">
                  {t("Your home screen shows the sky over your place and the next prayer.")}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void openSkyWallpaper()}
                className="orbit-touch h-9 shrink-0 rounded-full bg-o-accent-soft px-4 text-sm font-semibold text-o-accent transition active:scale-95"
              >
                {t("Set")}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-[7.5rem_1fr] items-center gap-4">
              <Suspense fallback={<div className="aspect-[9/20] rounded-2xl bg-o-surface-2" />}>
                <WallpaperPreview settings={settings} location={location} className="w-full rounded-2xl ring-1 ring-o-line" />
              </Suspense>
              <div className="min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm">{t("Darkness")}</span>
                  <span className="text-[0.8125rem] text-o-muted tabular-nums">{Math.round((settings.wallpaperDim / 0.75) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={75}
                  step={5}
                  value={Math.round(settings.wallpaperDim * 100)}
                  onChange={(event) => onUpdate({ wallpaperDim: Number(event.target.value) / 100 })}
                  aria-label={t("Darkness")}
                  className="mt-2 h-8 w-full cursor-pointer accent-[var(--o-accent)]"
                />
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-o-muted">
                  {t("Darkens the sky and lines; the lettering stays clear. Changes reach your home screen at once.")}
                </p>
              </div>
            </div>
          </div>
        ) : null}
        <Row label={t("Look up")} hint={t("On clear evenings, suggest looking at the moon. Checks the cloud cover online with your approximate area.")}>
          <Switch
            label={t("Look up")}
            checked={settings.todayCards.lookUp === true}
            onChange={(lookUp) => onUpdate({ todayCards: { lookUp } })}
          />
        </Row>
        <Row label={t("Tips")} hint={t("Small one-time hints for taps and gestures.")}>
          <ReplayTipsButton />
        </Row>
        <Row label={t("Pronunciation")} hint={t("Adhkār and duʿāʾs in Latin letters too, when the app is in English.")}>
          <Switch
            label={t("Pronunciation")}
            checked={settings.showPronunciation}
            onChange={(showPronunciation) => onUpdate({ showPronunciation })}
          />
        </Row>
        <Row label={t("English meanings")} hint={t("Under āyāt, ḥadīth, duʿāʾs and the Names when the app is in Arabic.")}>
          <Switch
            label={t("English meanings")}
            checked={settings.showMeanings}
            onChange={(showMeanings) => onUpdate({ showMeanings })}
          />
        </Row>
      </Panel>
    </div>
  );
}

/** A website can't wake itself up. */
export const WEB_ALERTS = "In a browser, alerts only come while Orbit is open. The Android app also alerts you when it is closed.";

/**
 * Whether alerts will come: how far ahead they are scheduled, from the last sync, or that the device
 * doesn't let them through. `reminders`: something other than the prayer alerts is on.
 */
export function AlertCoverage({ enabled, reminders = false, onAllowed }: { enabled: boolean; reminders?: boolean; onAllowed?: () => void }) {
  const [status, setStatus] = useState<AlertStatus | null>(null);
  const { blocked, clear } = useAlertsBlocked(enabled || reminders);
  const [refused, setRefused] = useState(false);
  useEffect(() => {
    const read = () => void getAlertStatus().then(setStatus);
    read();
    window.addEventListener(ALERT_STATUS_EVENT, read);
    return () => window.removeEventListener(ALERT_STATUS_EVENT, read);
  }, [enabled]);
  if (blocked) {
    const allow = async () => {
      if ((await requestNotificationPermission()) !== "granted") return setRefused(true);
      clear();
      onAllowed?.();
    };
    return (
      <div role="note" className="rounded-2xl border border-o-line bg-o-accent-soft p-4">
        <p className="text-[0.9375rem] font-semibold">{t("Your alerts can't reach you")}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-o-muted">
          {t("They are on in Orbit, but this device doesn't allow its notifications.")}
        </p>
        <div className="mt-3 grid">
          {refused ? (
            canOpenAppSettings() ? (
              <OpenSettingsButton screen="notifications" />
            ) : (
              <p role="alert" className="text-sm leading-relaxed text-o-danger">
                {t("Permission was denied. Allow notifications for Orbit in your settings.")}
              </p>
            )
          ) : (
            <button
              type="button"
              onClick={() => void allow()}
              className="orbit-touch h-10 justify-self-start rounded-[0.625rem] bg-o-accent px-3.5 text-sm font-medium text-o-on-accent outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent active:scale-95"
            >
              {t("Allow")}
            </button>
          )}
        </div>
      </div>
    );
  }
  if (!enabled) return null;
  if (!Capacitor.isNativePlatform()) {
    return <p className="text-[0.9375rem] leading-relaxed text-o-muted">{t(WEB_ALERTS)}</p>;
  }
  if (!status) return null;
  const until = status.until ? formatDay(new Date(status.until), { weekday: "short", day: "numeric", month: "long" }) : null;
  return (
    <p className={cn("text-[0.9375rem] leading-relaxed", status.ok ? "text-o-muted" : "text-o-danger")}>
      {status.ok
        ? until
          ? t("Alerts are scheduled until {date}. Opening Orbit extends this.", { date: until })
          : t("No alerts are due in the coming days.")
        : t("The last alert update failed. Open Settings → Backup & about → Send feedback if this keeps happening.")}
    </p>
  );
}

export function QuietHoursSettings({
  settings,
  onUpdate,
}: {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
}) {
  const quiet = settings.quietHours;
  const timeInput =
    "orbit-touch-field bg-o-surface-2 px-2 text-sm tabular-nums text-o-text outline-none focus-visible:ring-2 focus-visible:ring-o-accent";
  return (
    <div>
      <SectionLabel>{t("Quiet hours")}</SectionLabel>
      <Panel className="divide-y divide-o-line">
        <Row label={t("Quiet hours")} hint={t("No alerts during these hours, for sleep, exams or meetings. Reminders that can wait come before or after; only suhoor still wakes you.")}>
          <Switch label={t("Quiet hours")} checked={quiet.enabled} onChange={(enabled) => onUpdate({ quietHours: { enabled } })} />
        </Row>
        {quiet.enabled ? (
          <>
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <label className="flex items-center gap-2">
                {t("From")}
                <input
                  type="time"
                  value={quiet.start}
                  onChange={(event) => event.target.value && onUpdate({ quietHours: { start: event.target.value } })}
                  className={timeInput}
                />
              </label>
              <label className="flex items-center gap-2">
                {t("To")}
                <input
                  type="time"
                  value={quiet.end}
                  onChange={(event) => event.target.value && onUpdate({ quietHours: { end: event.target.value } })}
                  className={timeInput}
                />
              </label>
            </div>
            <Row label={t("Still alert for Fajr")}>
              <Switch
                label={t("Still alert for Fajr")}
                checked={quiet.keepFajr}
                onChange={(keepFajr) => onUpdate({ quietHours: { keepFajr } })}
              />
            </Row>
          </>
        ) : null}
      </Panel>
    </div>
  );
}

export function ElevationSettings({
  settings,
  onUpdate,
  location,
}: {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
  location: LocationPreset;
}) {
  const shift = elevationMinutes(settings.elevation, location.latitude);
  if (isElsewhere(settings, "elevation", location)) {
    return (
      <div>
        <SectionLabel>{t("Elevation")}</SectionLabel>
        <Panel>
          <ElsewhereCard of="elevation" settings={settings} location={location} onUpdate={onUpdate} />
        </Panel>
      </div>
    );
  }
  return (
    <Panel>
      <Row
        label={t("Elevation")}
        hint={
          shift
            ? t("Sunrise {n} min earlier and Maghrib {n} min later. For mountains or high floors.", { n: shift })
            : t("Height above the land around you, in metres. For mountains or high floors.")
        }
      >
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={3000}
          step={10}
          value={settings.elevation || ""}
          placeholder="0"
          aria-label={t("Elevation in metres")}
          onChange={(event) => {
            const metres = Math.max(0, Math.min(3000, Math.round(Number(event.target.value) || 0)));
            onUpdate({ elevation: metres });
          }}
          className="orbit-touch-field w-24 bg-o-surface-2 px-3 text-end text-sm tabular-nums text-o-text outline-none focus-visible:ring-2 focus-visible:ring-o-accent"
        />
      </Row>
    </Panel>
  );
}

export function LiveCountdownSettings({
  settings,
  onUpdate,
}: {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
}) {
  if (Capacitor.getPlatform() !== "android") return null;
  return (
    <Panel>
      <Row label={t("Countdown in notifications")} hint={t("A quiet, ongoing notification counting down to the next prayer.")}>
        <Switch
          label={t("Countdown in notifications")}
          checked={settings.liveCountdown}
          onChange={(liveCountdown) => onUpdate({ liveCountdown })}
        />
      </Row>
    </Panel>
  );
}

/** The daily moment when the sun points to the Qibla, as an alert. */
export function QiblaSunSettings({
  settings,
  onUpdate,
}: {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
}) {
  const [hint, setHint] = useState("");
  const toggle = async (enabled: boolean) => {
    setHint("");
    if (enabled && (await requestNotificationPermission()) !== "granted") {
      setHint("Allow notifications for Orbit to get this reminder.");
      return;
    }
    onUpdate({ qiblaSunReminder: enabled });
  };
  return (
    <div>
      <SectionLabel>{t("Rasd al-Qibla")}</SectionLabel>
      <Panel>
        <Row
          label={t("Remind me each day")}
          hint={hint ? <Refused text={hint} /> : t("A few minutes before the sun points to the Qibla.")}
        >
          <Switch label={t("Remind me each day")} checked={settings.qiblaSunReminder} onChange={(on) => void toggle(on)} />
        </Row>
      </Panel>
    </div>
  );
}

export function FastingRemindersSettings({
  settings,
  onUpdate,
}: {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
}) {
  const [hint, setHint] = useState("");
  const toggle = async (enabled: boolean) => {
    setHint("");
    if (enabled && (await requestNotificationPermission()) !== "granted") {
      setHint("Allow notifications for Orbit to get fasting reminders.");
      return;
    }
    onUpdate({ fastingReminders: enabled });
  };
  return (
    <div>
      <SectionLabel>{t("Sunnah fasts")}</SectionLabel>
      <Panel>
        <Row
          label={t("Fasting reminders")}
          hint={hint ? <Refused text={hint} /> : t("The evening before Mondays and Thursdays, the white days, ʿĀshūrāʾ and Arafah.")}
        >
          <Switch label={t("Fasting reminders")} checked={settings.fastingReminders} onChange={(on) => void toggle(on)} />
        </Row>
      </Panel>
    </div>
  );
}
