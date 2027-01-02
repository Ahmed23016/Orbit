import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Play } from "lucide-react";

import { AlertTry } from "@/components/orbit/AlertTry";
import { ALERT_LINK, ALERT_MAIN } from "@/components/orbit/alertStyles";
import { LiveCountdownSettings, OtherReminders, QuietHoursSettings, SilenceSettings, WEB_ALERTS } from "@/components/orbit/ExtraSettings";
import { OpenSettingsButton } from "@/components/orbit/OpenSettingsButton";
import { Fold, NativeSelect, Row, Segmented, Switch } from "@/components/orbit/primitives";
import { useNow } from "@/hooks/orbit/useNow";
import { usePhoneReport } from "@/hooks/orbit/usePhoneReport";
import { useKept, useScreen } from "@/hooks/orbit/useScreen";
import { useSteady } from "@/hooks/orbit/useSteady";
import { channelsInUse, findProblems, otherRemindersOn, prayerChannel, type AlertProblem, type PhoneReport, type TestAnswer } from "@/lib/orbit/alertHealth";
import type { PlannedAlert } from "@/lib/orbit/alertPlan";
import { settingsHere } from "@/lib/orbit/localTuning";
import { FARD_KEYS, PRAYER_LABELS, prayerLabel } from "@/lib/orbit/schedule";
import { pageMoves } from "@/lib/orbit/standStill";
import type { AlertSound, AppSettings, SettingsPatch } from "@/lib/orbit/settings";
import type { AlertFold } from "@/lib/orbit/settingsSearch";
import { formatClock, formatDay, formatDuration, getDateInTimeZone, minuteDiff } from "@/lib/orbit/time";
import type { LocationPreset } from "@/lib/orbit/types";
import { t, tn } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { alertDevice, openChannelSettings, stopChannelSound, toggleChannelSound } from "@/services/alertCheck";
import { openAppSettings } from "@/services/nativeBridge";
import { ALERT_SOUNDS, getAlertStatus, openExactAlarmSettings, requestNotificationPermission } from "@/services/prayerNotifications";

const DENIED = "Permission was denied. Allow notifications for Orbit in your settings.";

let previewAudio: HTMLAudioElement | null = null;
/** Plays a sound preview, stopping any that is already playing. */
function playPreview(file: string | null) {
  previewAudio?.pause();
  if (!file) return;
  previewAudio = new Audio(`/sounds/${file}`);
  void previewAudio.play().catch(() => {});
}

/** What stands in the way, in words, with the one button that leads to the way out. */
function problemText(problem: AlertProblem): { title: string; text: string; button: string } {
  switch (problem.kind) {
    case "blocked":
      return { title: t("Your alerts can't reach you"), text: t("They are on in Orbit, but this device doesn't allow its notifications."), button: t("Allow") };
    case "failed":
      return { title: t("The alerts couldn't be set"), text: t("If this keeps happening, send feedback under Backup & about."), button: t("Try again") };
    case "off":
      return { title: t("Some alerts are switched off in Android"), text: t("This kind of alert is off in Android's settings for Orbit."), button: t("Open its settings") };
    case "battery":
      return { title: t("Your phone may stop the alerts"), text: t("Battery use for Orbit is set to “Restricted”. Under Battery, choose “Unrestricted”."), button: t("Open phone settings") };
    case "mute":
      return { title: t("Alerts come without sound"), text: t("Their sound is off in Android's settings for Orbit."), button: t("Open its settings") };
    case "late":
      return { title: t("Alerts may come late"), text: t("Android may delay alerts by a few minutes. Turn on “Alarms & reminders” for Orbit."), button: t("Allow") };
  }
}

/** A file someone chose can have any name; in a row it has to fit. */
const short = (name: string) => (name.length > 22 ? `${name.slice(0, 20).trimEnd()}…` : name);

/** What the phone answered, one line each. Only what this device can tell. */
function checksOf(phone: PhoneReport, settings: AppSettings): Array<{ name: string; value: string; ok: boolean; passing?: boolean }> {
  const used = channelsInUse(settings.notifications).filter(({ id }) => phone.channels[id]);
  const sounds = used.filter(({ silent }) => !silent);
  const heard = sounds.every(({ id }) => phone.channels[id].on && phone.channels[id].sound);
  return [
    { name: t("Notifications"), value: phone.allowed ? t("Allowed") : t("Not allowed"), ok: phone.allowed },
    ...(sounds.length ? [{ name: t("Sound in Android"), value: heard ? t("On") : t("Off"), ok: heard }] : []),
    ...(phone.exact === null ? [] : [{ name: t("On the exact minute"), value: phone.exact ? t("Allowed") : t("Not allowed"), ok: phone.exact }]),
    ...(phone.restricted === null ? [] : [{ name: t("Battery saving"), value: phone.restricted ? t("Holds Orbit back") : t("Doesn't hold Orbit back"), ok: !phone.restricted }]),
    ...(phone.muted === null ? [] : [{ name: t("Volume right now"), value: phone.muted ? t("Off or silent") : t("On"), ok: !phone.muted, passing: true }]),
    ...(phone.dnd === null ? [] : [{ name: t("Do Not Disturb right now"), value: phone.dnd ? t("On") : t("Off"), ok: !phone.dnd, passing: true }]),
  ];
}

/**
 * Settings → Alerts: first whether anything stands in the way, then the next alert and a way to try one,
 * then every setting that makes something ring. It never says that alerts *will* come: the phone doesn't
 * tell everything, and the page says what it can't see.
 */
export function AlertsPage({
  settings,
  location,
  onUpdate,
  onAllowed,
  nextAlert,
  initialFold,
}: {
  settings: AppSettings;
  location: LocationPreset;
  onUpdate: (patch: SettingsPatch) => void;
  /** Plans the alerts again, after something that blocked them was allowed. */
  onAllowed: () => void;
  /** The prayer alert that comes first, by the same rules as the planning itself. */
  nextAlert: () => PlannedAlert | null;
  /** The row to open: what was looked for with the search. */
  initialFold?: AlertFold | null;
}) {
  const device = alertDevice();
  const alerts = settings.notifications;
  const jamaah = settingsHere(settings, location).jamaah;
  const { report: phone, refresh } = usePhoneReport();
  const now = useNow(15000);
  const minute = Math.floor(now.getTime() / 60000);
  // Weighed once a minute and whenever a setting changes (`nextAlert` is new then).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const next = useMemo(() => (alerts.enabled ? nextAlert() : null), [nextAlert, alerts.enabled, minute]);
  const [until, setUntil] = useState<number | null>(null);
  useEffect(() => void getAlertStatus().then((status) => setUntil(status?.until ?? null)), [phone]);
  const [answer, setAnswer] = useState<TestAnswer | null>(null);
  const [refused, setRefused] = useState("");
  const [open, setOpen] = useKept<AlertFold[]>("fold", initialFold ? [initialFold] : []);
  const returning = useScreen()?.returning;
  const status = useSteady<HTMLElement>();
  const fold = (id: AlertFold) => ({ id: `alerts-${id}`, open: open.includes(id), onToggle: () => setOpen(open.includes(id) ? open.filter((other) => other !== id) : [...open, id]) });
  const show = useCallback((id: AlertFold) => {
    pageMoves();
    setOpen((current) => (current.includes(id) ? current : [...current, id]));
    requestAnimationFrame(() => document.getElementById(`alerts-${id}`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
  }, [setOpen]);
  useEffect(() => {
    if (initialFold && !returning) document.getElementById(`alerts-${initialFold}`)?.scrollIntoView({ block: "center" });
  }, [initialFold, returning]);
  useEffect(() => stopChannelSound, []);

  const clock = (at: Date) => formatClock(at, location.timeZone, settings.timeFormat === "12h");
  const ownName = (fajr: boolean) => phone?.channels[prayerChannel("own", fajr)]?.name ?? null;
  // A sound chosen in Android means nothing on another device (a restored backup): it rings with its own.
  const canOwn = device === "android" && (phone ? Object.keys(phone.channels).length > 0 : true);
  const soundOf = (field: "sound" | "fajrSound"): AlertSound => (alerts[field] === "own" && device !== "android" ? "default" : alerts[field]);
  const nameOf = (field: "sound" | "fajrSound") =>
    soundOf(field) === "own" ? (ownName(field === "fajrSound") ?? t("Phone default")) : t(ALERT_SOUNDS[soundOf(field)].label);

  const others = otherRemindersOn(settings);
  const problems = phone ? findProblems(phone, alerts, others > 0 || settings.zakatHawl !== null) : [];
  const problem = problems[0];
  const failed = answer === "silent" || answer === "nothing";
  const checks = phone ? checksOf(phone, settings) : [];
  const today = getDateInTimeZone(now, location.timeZone);
  const isToday = next ? getDateInTimeZone(next.at, location.timeZone).getTime() === today.getTime() : true;

  const allow = async () => {
    const permission = await requestNotificationPermission();
    if (permission !== "granted") {
      setRefused(permission === "unsupported" ? "Notifications aren't supported here." : DENIED);
      return false;
    }
    setRefused("");
    refresh();
    return true;
  };
  const turn = async (enabled: boolean) => {
    if (!enabled) setRefused("");
    if (enabled && !(await allow())) return;
    onUpdate({ notifications: { enabled } });
  };
  const fix = async (kind: AlertProblem) => {
    if (kind.kind === "blocked") {
      if (await allow()) onAllowed();
    } else if (kind.kind === "failed") onAllowed();
    else if (kind.kind === "battery") openAppSettings("app");
    else if (kind.kind === "late") {
      await openExactAlarmSettings();
      refresh();
      onAllowed();
    } else if ("channel" in kind) void openChannelSettings(kind.channel);
  };
  const refusal = refused ? (
    <div className="mt-3 grid gap-2">
      <p role="alert" className="text-[0.9375rem] leading-relaxed text-o-danger">{t(refused)}</p>
      {refused === DENIED ? <OpenSettingsButton screen="notifications" /> : null}
    </div>
  ) : null;

  const lead = (minutes: number) => (minutes === 0 ? t("At adhan") : t("{n} min before", { n: minutes }));
  const different = FARD_KEYS.some((key) => alerts[key] && alerts.perPrayer[key] !== null && alerts.perPrayer[key] !== alerts.minutesBefore);
  const text = problem ? problemText(problem) : null;

  return (
    <>
      <section ref={status}>
        {problem && text ? (
          <div role="note" className="mb-6 rounded-2xl bg-o-accent-soft p-4">
            <h2 className="text-lg font-medium">{text.title}</h2>
            <p className="mt-1 text-[0.9375rem] leading-relaxed text-o-muted">{text.text}</p>
            {problem.kind === "blocked" && refusal ? (
              refusal
            ) : (
              <button type="button" onClick={() => void fix(problem)} className={cn(ALERT_MAIN, "mt-3.5")}>
                {text.button}
              </button>
            )}
            {problems.length > 1 ? (
              <p className="mt-3 text-[0.875rem] text-o-muted">
                {tn("After this, {n} more thing needs you.", "After this, {n} more things need you.", problems.length - 1)}
              </p>
            ) : null}
          </div>
        ) : null}
        {!alerts.enabled ? (
          <>
            <h2 className="text-xl font-medium">{t("Prayer alerts are off")}</h2>
            {(problem ? null : refusal) ?? (
              <button type="button" onClick={() => void turn(true)} className={cn(ALERT_MAIN, "mt-4")}>
                {t("Turn on alerts")}
              </button>
            )}
          </>
        ) : !phone ? null : (
          <>
            {problem ? null : device === "web" ? (
              <p className="mb-5 text-[0.9375rem] leading-relaxed text-o-muted">{t(WEB_ALERTS)}</p>
            ) : failed ? null : (
              <p className="mb-5 flex items-center gap-2.5 text-base">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-o-accent text-o-on-accent">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
                {t("Orbit sees nothing in the way")}
              </p>
            )}
            {phone.allowed ? (
              <>
                {next?.extra?.prayer ? (
                  <>
                    <p className="text-[0.9375rem] text-o-muted">{t("Next alert")}</p>
                    <p className="mt-0.5 text-[1.75rem] leading-tight font-medium tabular-nums">
                      {clock(next.at)}
                      {t(", ")}
                      {prayerLabel(next.extra.prayer, getDateInTimeZone(next.at, location.timeZone))}
                    </p>
                    <p className="mt-1 text-[0.9375rem] text-o-muted">
                      {isToday ? t("in {time}", { time: formatDuration(Math.max(1, minuteDiff(next.at, now))) }) : t("Tomorrow")}
                      {next.extra.lead ? `${t(", ")}${t("{n} min before", { n: next.extra.lead })}` : null}
                      {t(", ")}
                      {nameOf(next.extra.prayer === "fajr" ? "fajrSound" : "sound")}
                    </p>
                  </>
                ) : (
                  <p className="text-[0.9375rem] text-o-muted">{t("No alerts are due in the coming days.")}</p>
                )}
                <AlertTry phone={phone} alerts={{ ...alerts, sound: soundOf("sound") }} quiet={Boolean(problem)} clock={clock} onAnswer={setAnswer} onSound={() => show("sound")} />
              </>
            ) : null}
          </>
        )}
      </section>

      {alerts.enabled && phone && device !== "web" ? (
        <div className="-mt-2 border-t border-o-line">
          <Fold
            {...fold("checks")}
            title={t("Checks")}
            value={problems.length > 0 ? tn("{n} needs you", "{n} need you", problems.length) : failed ? t("Nothing found") : t("All fine")}
          >
            <ul>
              {checks.map(({ name, value, ok, passing }) => (
                <li key={name} className="flex min-h-11 items-center justify-between gap-4 py-1.5">
                  <span className="text-[0.9375rem]">{name}</span>
                  <span className={cn("flex items-center gap-2 text-end text-[0.9375rem]", ok ? "text-o-muted" : passing ? "font-medium" : "font-medium text-o-danger")}>
                    {value}
                    {ok ? <Check className="h-4 w-4 shrink-0 text-o-accent" /> : null}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-2 grid gap-2 text-[0.875rem] leading-relaxed text-o-muted">
              {until ? <p>{t("Alerts are scheduled until {date}. Opening Orbit extends this.", { date: formatDay(new Date(until), { day: "numeric", month: "long" }) })}</p> : null}
              <p>
                {device === "ios"
                  ? t("Orbit can't see the mute switch, the volume or a Focus. Only trying an alert shows that.")
                  : t("Some phones also keep a list of sleeping apps, which Orbit can't see. Only trying an alert shows that.")}
              </p>
            </div>
          </Fold>
        </div>
      ) : null}

      <div>
        <Row label={t("Prayer alerts")} className="px-0">
          <Switch label={t("Prayer alerts")} checked={alerts.enabled} onChange={(enabled) => void turn(enabled)} />
        </Row>
        {alerts.enabled ? (
          <>
            <div className="flex flex-wrap gap-1.5 border-b border-o-line pt-1 pb-5">
              {FARD_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={alerts[key]}
                  onClick={() => onUpdate({ notifications: { [key]: !alerts[key] } })}
                  className={cn(
                    "orbit-touch h-9 flex-auto rounded-xl px-2 text-[0.8125rem] font-medium transition",
                    alerts[key] ? "bg-o-accent-soft text-o-accent ring-1 ring-o-accent/40 ring-inset" : "bg-o-surface-2 text-o-faint line-through"
                  )}
                >
                  {t(PRAYER_LABELS[key])}
                </button>
              ))}
            </div>

            <Fold {...fold("when")} title={t("Remind me")} value={different ? t("Differs per prayer") : lead(alerts.minutesBefore)}>
              <Segmented
                value={String(alerts.minutesBefore)}
                onChange={(value) => onUpdate({ notifications: { minutesBefore: Number(value) } })}
                options={[
                  { value: "0", label: t("At adhan") },
                  { value: "10", label: t("10 min") },
                  { value: "15", label: t("15 min") },
                  { value: "30", label: t("30 min") },
                ]}
              />
              <p className="mt-5 mb-1 text-[0.9375rem] text-o-muted">{t("A different time for some prayers")}</p>
              {FARD_KEYS.filter((key) => alerts[key]).map((key) => (
                <div key={key} className="flex min-h-12 items-center justify-between gap-3">
                  <span className="text-[0.9375rem]">{t(PRAYER_LABELS[key])}</span>
                  <NativeSelect
                    label={t(PRAYER_LABELS[key])}
                    className="w-40 max-w-none"
                    value={alerts.perPrayer[key] === null ? "same" : String(alerts.perPrayer[key])}
                    onChange={(value) =>
                      onUpdate({ notifications: { perPrayer: { ...alerts.perPrayer, [key]: value === "same" ? null : Number(value) } } })
                    }
                    options={[
                      { value: "same", label: t("Same as above") },
                      { value: "0", label: t("At adhan") },
                      ...[5, 10, 15, 20, 30, 45, 60].map((minutes) => ({ value: String(minutes), label: t("{n} min before", { n: minutes }) })),
                    ]}
                  />
                </div>
              ))}
            </Fold>

            <Fold
              {...fold("sound")}
              title={t("Sound")}
              value={nameOf("sound") === nameOf("fajrSound") ? short(nameOf("sound")) : `${short(nameOf("sound"))}${t(", ")}${t("Fajr")}: ${short(nameOf("fajrSound"))}`}
            >
              {(
                [
                  ["sound", "Sound"],
                  ["fajrSound", "Fajr sound"],
                ] as const
              ).map(([field, label]) => {
                const chosen = soundOf(field);
                const channel = prayerChannel("own", field === "fajrSound");
                const own = ownName(field === "fajrSound");
                return (
                  <div key={field} className="pb-3">
                    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="text-[0.9375rem]">{t(label)}</span>
                      <span className="ms-auto flex items-center gap-2">
                        <NativeSelect
                          label={t(label)}
                          className="w-40 max-w-none"
                          value={chosen}
                          onChange={(value) => {
                            stopChannelSound();
                            onUpdate({ notifications: { [field]: value } });
                          }}
                          options={(Object.keys(ALERT_SOUNDS) as AlertSound[])
                            .filter((key) => key !== "own" || canOwn)
                            .map((key) => ({ value: key, label: t(ALERT_SOUNDS[key].label) }))}
                        />
                        <button
                          type="button"
                          aria-label={chosen === "own" ? t("Play or stop {sound}", { sound: nameOf(field) }) : t("Play {sound}", { sound: nameOf(field) })}
                          disabled={chosen !== "own" && !ALERT_SOUNDS[chosen].file}
                          onClick={() => {
                            playPreview(ALERT_SOUNDS[chosen].file);
                            if (chosen === "own") toggleChannelSound(channel);
                          }}
                          className="orbit-touch grid h-9 w-9 shrink-0 place-items-center rounded-full bg-o-accent-soft text-o-accent transition active:scale-90 disabled:opacity-30"
                        >
                          <Play className="h-4 w-4" fill="currentColor" />
                        </button>
                      </span>
                    </div>
                    {chosen === "own" ? (
                      <div className="mt-1 rounded-2xl bg-o-surface-2 p-4">
                        {own ? (
                          <div className="flex items-center justify-between gap-3">
                            <span className="min-w-0 truncate text-[0.9375rem] font-medium" dir="auto">
                              {own}
                            </span>
                            <button type="button" onClick={() => void openChannelSettings(channel)} className={cn(ALERT_LINK, "shrink-0")}>
                              {t("Change")}
                            </button>
                          </div>
                        ) : (
                          <>
                            <p className="text-[0.875rem] leading-relaxed text-o-muted">
                              {t("Android opens the page of this alert. Tap Sound there: on most phones you can add a file, such as an adhān. Until then it rings with your phone's own sound.")}
                            </p>
                            <button type="button" onClick={() => void openChannelSettings(channel)} className={cn(ALERT_MAIN, "mt-3")}>
                              {t("Choose in Android")}
                            </button>
                          </>
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </Fold>

            {jamaah.enabled ? (
              <Fold {...fold("jamaah")} title={t("Before the jamāʿah")} value={alerts.jamaahMinutes ? t(`${alerts.jamaahMinutes} min`) : t("Off")}>
                <Segmented
                  value={String(alerts.jamaahMinutes)}
                  onChange={(value) => onUpdate({ notifications: { jamaahMinutes: Number(value) } })}
                  options={[
                    { value: "0", label: t("Off") },
                    { value: "10", label: t("10 min") },
                    { value: "15", label: t("15 min") },
                    { value: "20", label: t("20 min") },
                    { value: "30", label: t("30 min") },
                  ]}
                />
                <p className="mt-2.5 text-[0.875rem] leading-relaxed text-o-muted">{t("An extra alert so you can leave in time for the congregation.")}</p>
              </Fold>
            ) : null}

            {settings.showTracker ? (
              <Fold {...fold("unmarked")} title={t("If a prayer isn't marked yet")} value={alerts.lastCall ? t(`${alerts.lastCall} min`) : t("Off")}>
                <Segmented
                  value={String(alerts.lastCall)}
                  onChange={(value) => onUpdate({ notifications: { lastCall: Number(value) } })}
                  options={[
                    { value: "0", label: t("Off") },
                    { value: "15", label: t("15 min") },
                    { value: "30", label: t("30 min") },
                    { value: "45", label: t("45 min") },
                  ]}
                />
                <p className="mt-2.5 text-[0.875rem] leading-relaxed text-o-muted">
                  {t("One reminder this long before its time ends. For Isha, before the middle of the night.")}
                </p>
              </Fold>
            ) : null}
          </>
        ) : null}

        <Fold {...fold("other")} title={t("Other reminders")} value={others ? t("{n} on", { n: others }) : t("Off")}>
          <OtherReminders settings={settings} onUpdate={onUpdate} />
        </Fold>
        {alerts.enabled || others > 0 || settings.quietHours.enabled || settings.zakatHawl !== null ? (
          <Fold {...fold("quiet")} title={t("Quiet hours")} value={settings.quietHours.enabled ? `${settings.quietHours.start}–${settings.quietHours.end}` : t("Off")}>
            <QuietHoursSettings settings={settings} onUpdate={onUpdate} />
          </Fold>
        ) : null}
        {device === "android" ? (
          <Fold {...fold("silence")} title={t("Silence during prayer")} value={settings.autoSilent.enabled ? t(`${settings.autoSilent.minutes} min`) : t("Off")}>
            <SilenceSettings settings={settings} onUpdate={onUpdate} />
          </Fold>
        ) : null}
        <LiveCountdownSettings settings={settings} onUpdate={onUpdate} />
      </div>
    </>
  );
}
