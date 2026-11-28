import { useEffect, useRef, useState } from "react";
import { AlarmClock, BellOff, BookOpenText, Building2, Download, MoonStar, Upload } from "lucide-react";

import { Panel, Row, SectionLabel, Segmented, Switch } from "@/components/orbit/primitives";
import { JAMAAH_LABELS } from "@/lib/orbit/jamaah";
import type { AppSettings, JamaahKey, SettingsPatch } from "@/lib/orbit/settings";
import { getSilentAccess, openSilentAccessSettings, supportsNativeExtras } from "@/services/nativeBridge";
import {
  getExactAlarmState,
  openExactAlarmSettings,
  requestNotificationPermission,
  type ExactAlarmState,
} from "@/services/prayerNotifications";
import {
  exportBackup,
  parseBackup,
  restoreBackup,
  summarizeBackup,
  type Backup,
} from "@/services/backup";

const JAMAAH_KEYS: JamaahKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha", "jumuah"];

const fieldClass =
  "h-9 w-[4.75rem] shrink-0 rounded-lg bg-o-surface-2 px-2 text-center text-sm tabular-nums text-o-text outline-none focus-visible:ring-2 focus-visible:ring-o-accent";

export function MosqueSettings({
  settings,
  onUpdate,
}: {
  settings: AppSettings;
  onUpdate: (patch: SettingsPatch) => void;
}) {
  const jamaah = settings.jamaah;

  return (
    <div>
      <SectionLabel>Mosque</SectionLabel>
      <Panel className="divide-y divide-o-line">
        <Row
          label={
            <span className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-o-accent" />
              Jamāʿah times
            </span>
          }
          hint="Show your mosque's congregation times next to the adhan."
        >
          <Switch
            label="Jamāʿah times"
            checked={jamaah.enabled}
            onChange={(enabled) => onUpdate({ jamaah: { enabled } })}
          />
        </Row>

        {jamaah.enabled ? (
          <>
            <div className="px-4 py-3">
              <input
                value={jamaah.mosqueName}
                onChange={(event) => onUpdate({ jamaah: { mosqueName: event.target.value } })}
                placeholder="Mosque name (optional)"
                aria-label="Mosque name"
                className="h-11 w-full rounded-xl bg-o-surface-2 px-3.5 text-sm outline-none placeholder:text-o-faint focus-visible:ring-2 focus-visible:ring-o-accent"
              />
            </div>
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
                      { value: "off", label: "Off" },
                      { value: "offset", label: "+min" },
                      { value: "fixed", label: "Time" },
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
                      aria-label={`${JAMAAH_LABELS[key]} minutes after adhan`}
                      className={fieldClass}
                    />
                  ) : entry.mode === "fixed" ? (
                    <input
                      type="time"
                      value={entry.time}
                      onChange={(event) => update({ time: event.target.value })}
                      aria-label={`${JAMAAH_LABELS[key]} jamāʿah time`}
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
      <SectionLabel>Focus</SectionLabel>
      <Panel className="divide-y divide-o-line">
        <Row
          label={
            <span className="flex items-center gap-2">
              <BookOpenText className="h-4 w-4 text-o-accent" />
              Adhkār reminders
            </span>
          }
          hint={adhkarHint || "20 minutes after Fajr and after Asr."}
        >
          <Switch
            label="Adhkār reminders"
            checked={settings.adhkarReminders.enabled}
            onChange={(enabled) => void toggleAdhkar(enabled)}
          />
        </Row>

        <Row
          label={
            <span className="flex items-center gap-2">
              <BellOff className="h-4 w-4 text-o-accent" />
              Silence during prayer
            </span>
          }
          hint={
            !native
              ? "Available in the Android app."
              : silentHint ||
                (settings.jamaah.enabled
                  ? "From the jamāʿah time; your ringer comes back afterwards."
                  : "From the adhan; your ringer comes back afterwards.")
          }
        >
          <Switch
            label="Silence during prayer"
            checked={native && autoSilent.enabled}
            onChange={(enabled) => (native ? void toggleSilent(enabled) : undefined)}
          />
        </Row>

        {native && autoSilent.enabled ? (
          <div className="grid gap-3 px-4 py-4">
            <div className="grid gap-2">
              <span className="text-xs text-o-faint">For</span>
              <Segmented
                value={String(autoSilent.minutes)}
                onChange={(value) => onUpdate({ autoSilent: { minutes: Number(value) } })}
                options={[
                  { value: "10", label: "10 min" },
                  { value: "15", label: "15 min" },
                  { value: "20", label: "20 min" },
                  { value: "30", label: "30 min" },
                ]}
              />
            </div>
            <div className="grid gap-2">
              <span className="text-xs text-o-faint">Switch to</span>
              <Segmented
                value={autoSilent.mode}
                onChange={(mode) => onUpdate({ autoSilent: { mode } })}
                options={[
                  { value: "vibrate", label: "Vibrate" },
                  { value: "silent", label: "Silent" },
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
  const [state, setState] = useState<ExactAlarmState>("unsupported");

  useEffect(() => {
    if (!needed) return;
    let active = true;
    const check = () => void getExactAlarmState().then((next) => active && setState(next));
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [needed]);

  if (!needed || state !== "denied") return null;

  return (
    <button
      type="button"
      onClick={() => void openExactAlarmSettings().then(setState)}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-o-surface-2"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-o-accent-soft text-o-accent">
        <AlarmClock className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">Allow on-time alerts</span>
        <span className="block text-xs text-o-muted">
          Android may delay alerts by a few minutes. Turn on “Alarms &amp; reminders” for Orbit.
        </span>
      </span>
      <span className="shrink-0 text-sm font-medium text-o-accent">Allow</span>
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
      <SectionLabel>Ramadan</SectionLabel>
      <Panel className="divide-y divide-o-line">
        <Row
          label={
            <span className="flex items-center gap-2">
              <MoonStar className="h-4 w-4 text-o-accent" />
              Ramadan mode
            </span>
          }
          hint="Fasting countdown on Today, a Ramadan timetable and fast tracker. Turns itself on in Ramadan."
        >
          <Switch label="Ramadan mode" checked={ramadan.enabled} onChange={(enabled) => onUpdate({ ramadan: { enabled } })} />
        </Row>

        {ramadan.enabled ? (
          <>
            <div className="grid gap-2 px-4 py-4">
              <span className="text-xs text-o-faint">Imsak (stop eating before Fajr)</span>
              <Segmented
                value={String(ramadan.imsakMinutes)}
                onChange={(value) => onUpdate({ ramadan: { imsakMinutes: Number(value) } })}
                options={[
                  { value: "0", label: "At Fajr" },
                  { value: "5", label: "5 min" },
                  { value: "10", label: "10 min" },
                  { value: "15", label: "15 min" },
                ]}
              />
            </div>
            <Row label="Suhoor reminder" hint={hint || `${ramadan.suhoorMinutes} minutes before Fajr.`}>
              <Switch
                label="Suhoor reminder"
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
                    { value: "30", label: "30 min" },
                    { value: "45", label: "45 min" },
                    { value: "60", label: "1 h" },
                    { value: "90", label: "1½ h" },
                  ]}
                />
              </div>
            ) : null}
            <Row label="Iftar alert" hint="At Maghrib, with the iftar duʿāʾ.">
              <Switch
                label="Iftar alert"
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

type Pending = { backup: Backup; summary: ReturnType<typeof summarizeBackup> };

export function BackupSettings() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);

  const onExport = async () => {
    setMessage(null);
    setBusy(true);
    try {
      await exportBackup();
      setMessage({ tone: "ok", text: "Backup ready. Keep the file somewhere safe, like Drive or Files." });
    } catch {
      setMessage({ tone: "error", text: "Couldn't create the backup." });
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (file: File | undefined) => {
    setMessage(null);
    setPending(null);
    if (!file) return;
    try {
      const backup = parseBackup(await file.text());
      setPending({ backup, summary: summarizeBackup(backup) });
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Couldn't read that file." });
    }
  };

  return (
    <div>
      <SectionLabel>Backup</SectionLabel>
      <Panel className="divide-y divide-o-line">
        <div className="grid grid-cols-2 gap-2 p-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onExport()}
            className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-o-accent-soft text-sm font-medium text-o-accent transition active:scale-[0.98] disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            Save backup
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-o-surface-2 text-sm font-medium transition active:scale-[0.98]"
          >
            <Download className="h-4 w-4" />
            Restore
          </button>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(event) => {
              void onFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>

        {pending ? (
          <div className="grid gap-3 px-4 py-4">
            <div className="text-sm">
              Backup from{" "}
              <span className="font-medium">
                {pending.summary.createdAt.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}
              </span>
              : {pending.summary.prayersLogged} prayers logged, {pending.summary.places}{" "}
              {pending.summary.places === 1 ? "place" : "places"}
              {pending.summary.hasSettings ? ", settings" : ""}.
            </div>
            <p className="text-xs text-o-muted">Restoring replaces what is on this device now.</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPending(null)}
                className="h-10 rounded-xl bg-o-surface-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void restoreBackup(pending.backup)}
                className="h-10 rounded-xl bg-o-accent text-sm font-medium text-o-on-accent"
              >
                Restore
              </button>
            </div>
          </div>
        ) : (
          <p
            className={
              message?.tone === "error" ? "px-4 py-3 text-xs text-o-danger" : "px-4 py-3 text-xs text-o-muted"
            }
          >
            {message?.text ??
              "Your prayer log, qaḍāʾ count, fasts, Qibla places, tasbīḥ totals and settings, in one file."}
          </p>
        )}
      </Panel>
    </div>
  );
}
