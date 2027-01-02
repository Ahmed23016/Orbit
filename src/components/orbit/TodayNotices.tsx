import { useContext, useEffect } from "react";
import { ChevronDown } from "lucide-react";

import { NoticeLine } from "@/components/orbit/noticeLine";
import { showToast } from "@/components/orbit/Toast";
import { useAlertsBlocked } from "@/hooks/orbit/useAlertsBlocked";
import { useCompletedHawl } from "@/hooks/orbit/useCompletedHawl";
import { useExactAlarm } from "@/hooks/orbit/useExactAlarm";
import { useKept } from "@/hooks/orbit/useScreen";
import { useStoredState } from "@/hooks/orbit/useStoredState";
import { t, tn } from "@/lib/i18n";
import { calculationMethods } from "@/lib/orbit/constants";
import type { AppSettings } from "@/lib/orbit/settings";
import { formatDay, formatDuration, getTimeZoneOffsetMinutes } from "@/lib/orbit/time";
import { elsewhere } from "@/lib/orbit/localTuning";
import { recordName } from "@/lib/orbit/recordNames";
import { markDamagedSeen, useStorageProblems } from "@/services/safeStorage";
import { KEPT_KEY, LAST_BACKUP_KEY, putBackCopy } from "@/services/backup";
import { daysToBackUp, NO_BACKUP, type BackupMemo, type KeptCopy } from "@/lib/orbit/backupRules";
import type { LocationPreset, MethodKey } from "@/lib/orbit/types";

/** Something that affects whether the times or alerts are right, with one way to fix it and one to leave it. One shows at a time. */
function Notice({
  title,
  text,
  action,
  onAction,
  dismiss,
  onDismiss,
  times = false,
}: {
  title: string;
  text: string;
  action: string;
  onAction: () => void;
  dismiss?: string;
  onDismiss?: () => void;
  /** It makes the times on the screen wrong, so it doesn't wait for a quiet moment. */
  times?: boolean;
}) {
  const button =
    "orbit-touch min-h-10 rounded-[0.625rem] px-3.5 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent active:scale-95";
  const onLine = useContext(NoticeLine);
  const [open, setOpen] = useKept(`notice-${title}`, false);
  const count = onLine?.count;
  const waits = onLine !== null && onLine.quiet && !times && !open;
  useEffect(() => {
    if (!count || waits) return;
    count(1);
    return () => count(-1);
  }, [count, waits]);
  if (waits) return null;
  const details = (
    <>
      <p className="mt-0.5 text-sm leading-relaxed text-o-muted">{text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onAction} className={`${button} bg-o-accent text-o-on-accent`}>
          {action}
        </button>
        {dismiss ? (
          <button type="button" onClick={onDismiss} className={`${button} text-o-text`}>
            {dismiss}
          </button>
        ) : null}
      </div>
    </>
  );
  if (onLine) {
    return (
      <div role="note" data-notice className="orbit-fade py-1.5 [[data-notice]~&]:hidden">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-11 w-full items-center gap-2.5 rounded-lg text-start text-[0.9375rem] leading-snug font-medium outline-none focus-visible:ring-2 focus-visible:ring-o-accent"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-o-accent" />
          <span className="min-w-0 flex-1">{title}</span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-o-muted transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        {open ? <div className="orbit-fade pb-2">{details}</div> : null}
      </div>
    );
  }
  return (
    <div role="note" data-notice className="orbit-fade rounded-2xl border border-o-line bg-o-accent-soft p-4 lg:max-w-2xl [[data-notice]~&]:hidden">
      <p className="text-[0.9375rem] font-semibold">{title}</p>
      {details}
    </div>
  );
}

/** The phone is far from the chosen place, so the times are for somewhere else. */
export function MovedNotice({ km, place, onUse, onDismiss }: { km: number; place: string; onUse: () => void; onDismiss: () => void }) {
  return (
    <Notice
      times
      title={t("You seem to be somewhere else")}
      text={t("About {km} km from {place}, so the times here may not be right.", { km, place: t(place) })}
      action={t("Use my location")}
      onAction={onUse}
      dismiss={t("Not now")}
      onDismiss={onDismiss}
    />
  );
}

/** After moving to a region with another calculation method. */
export function MethodCard({
  method,
  place,
  onUse,
  onKeep,
}: {
  method: MethodKey;
  place: string;
  onUse: () => void;
  onKeep: () => void;
}) {
  const name = t(calculationMethods[method].label);
  return (
    <Notice
      title={t("Check your calculation method")}
      text={t("For {place}, Orbit recommends {method}. Fajr and Isha can differ from your current method.", {
        place: t(place),
        method: name,
      })}
      action={t("Use {method}", { method: name })}
      onAction={onUse}
      dismiss={t("Keep mine")}
      onDismiss={onKeep}
    />
  );
}

/** Away from the place some corrections were made for: they rest until the return. Said once a place. */
export function ElsewhereNotice({
  settings,
  here,
  onOpen,
}: {
  settings: AppSettings;
  here: LocationPreset;
  onOpen: (page: "mosque" | "prayer") => void;
}) {
  const [settled, setSettled, loaded] = useStoredState<string[]>("orbit:away-settled", []);
  const away = elsewhere(settings, here);
  if (!loaded || away.length === 0) return null;
  const from = settings.madeFor[away[0]];
  const pair = `${from?.label ?? "?"}|${here.latitude.toFixed(0)},${here.longitude.toFixed(0)}`;
  if (settled.includes(pair)) return null;
  const mosque = away.includes("timetable") || away.includes("jamaah");
  const place = from ? t(from.label) : t("another place");
  return (
    <Notice
      title={t("Calculated times in {place}", { place: t(here.label) })}
      text={
        mosque
          ? t("Your mosque's times are for {place}, so they aren't used here. They come back when you do.", { place })
          : t("Your own corrections are for {place}, so they aren't used here. They come back when you do.", { place })
      }
      action={t("OK")}
      onAction={() => setSettled([...settled, pair].slice(-20))}
      dismiss={t("See settings")}
      onDismiss={() => onOpen(mosque ? "mosque" : "prayer")}
    />
  );
}

/** The imported timetable has run out; until a new one is added the times are calculated. */
export function TimetableEndedNotice({ ended, onAdd, onCalculate }: { ended: Date | null; onAdd: () => void; onCalculate: () => void }) {
  if (!ended) return null;
  return (
    <Notice
      title={t("Your mosque's timetable has ended")}
      text={t("It ran until {date}. Since then Orbit calculates the times, which can differ from your mosque's.", {
        date: formatDay(ended, { day: "numeric", month: "long" }),
      })}
      action={t("Add a new one")}
      onAction={onAdd}
      dismiss={t("Keep calculated times")}
      onDismiss={onCalculate}
    />
  );
}

/** After a restore, or after undoing one: says what is here now, with the way back. */
export function RestoredNotice() {
  const [copies, setCopies, loaded] = useStoredState<KeptCopy[]>(KEPT_KEY, []);
  const latest = copies[0];
  if (!loaded || !latest || latest.seen) return null;
  const undone = latest.kind === "undo";
  return (
    <Notice
      title={undone ? t("Your earlier records are back") : t("Your backup is restored")}
      text={
        undone
          ? t("What you had from the backup is kept too. You find it in Settings, under Backup.")
          : t("What was here before is kept, in case this was the wrong file. You find it in Settings, under Backup.")
      }
      action={t("OK")}
      onAction={() => setCopies(copies.map((copy) => ({ ...copy, seen: true })))}
      dismiss={t("Undo")}
      onDismiss={() => void putBackCopy(latest).catch(() => showToast({ text: t("That didn't work. Nothing has changed.") }))}
    />
  );
}

/** Months of prayers that are only on this device; asked at most twice a year. */
export function BackupNotice({ log, now, onOpen }: { log: Record<string, unknown[]>; now: Date; onOpen: () => void }) {
  const [memo, setMemo, loaded] = useStoredState<BackupMemo>(LAST_BACKUP_KEY, NO_BACKUP);
  const days = loaded ? daysToBackUp(log, memo, now) : 0;
  if (days === 0) return null;
  return (
    <Notice
      title={t("Keep your records safe")}
      text={
        memo.at
          ? tn("{n} day of prayers since your last backup is only on this device.", "{n} days of prayers since your last backup are only on this device.", days)
          : tn("{n} day of prayers is only on this device.", "{n} days of prayers are only on this device.", days)
      }
      action={t("Make a backup")}
      onAction={onOpen}
      dismiss={t("Not now")}
      onDismiss={() => setMemo({ ...memo, later: now.toISOString() })}
    />
  );
}

/** Records that couldn't be read: nothing is thrown away, and it isn't kept quiet. */
export function DamagedNotice({ onRestore }: { onRestore: () => void }) {
  const { damaged, unread } = useStorageProblems();
  if (unread) {
    return (
      <Notice
        title={t("Your records couldn't be opened")}
        text={t("Nothing was deleted, but what you mark now isn't saved. Open Orbit again; that usually helps.")}
        action={t("Open again")}
        onAction={() => window.location.reload()}
      />
    );
  }
  const fresh = damaged.filter((item) => !item.seen);
  if (fresh.length === 0) return null;
  const names = [...new Set(fresh.map((item) => recordName(item.key)))].join(t(", "));
  return (
    <Notice
      title={t("Some records are damaged")}
      text={t("Orbit couldn't read: {names}. It kept a copy of the damaged data. If you have a backup, you can restore it.", { names })}
      action={t("Restore a backup")}
      onAction={onRestore}
      dismiss={t("OK")}
      onDismiss={() => void markDamagedSeen()}
    />
  );
}

/** A zakāt year completed: stays until it is taken care of, so a missed day isn't a missed year. */
export function ZakatCard({ settings, onOpen }: { settings: AppSettings; onOpen: () => void }) {
  const { completed, settle, undo } = useCompletedHawl(settings);
  if (!completed) return null;
  return (
    <Notice
      title={t("Your zakāt year is complete")}
      text={t("It completed on {date}. If your savings still reach the niṣāb, zakāt is due.", {
        date: formatDay(completed.date, { day: "numeric", month: "long" }),
      })}
      action={t("Work it out")}
      onAction={onOpen}
      dismiss={t("Taken care of")}
      onDismiss={() => {
        settle();
        showToast({ text: t("Zakāt noted for this year"), actionLabel: t("Undo"), onAction: undo });
      }}
    />
  );
}

/** Alerts are on in Orbit, but the phone doesn't let them through. */
export function AlertsBlockedCard({ enabled, onAllow, onTurnOff }: { enabled: boolean; onAllow: () => Promise<boolean>; onTurnOff: () => void }) {
  const { blocked, clear } = useAlertsBlocked(enabled);
  if (!blocked) return null;
  return (
    <Notice
      title={t("Your alerts can't reach you")}
      text={t("Prayer alerts are on in Orbit, but this device doesn't allow its notifications.")}
      action={t("Allow")}
      onAction={() => void onAllow().then((allowed) => allowed && clear())}
      dismiss={t("Turn alerts off")}
      onDismiss={onTurnOff}
    />
  );
}

/**
 * The chosen place keeps another time than this device: either you travelled and the times are
 * still for the old place, or you chose a faraway one. Asked once, then a line keeps saying it.
 */
/** Whose local time the times are in, when the device is set to another. */
// eslint-disable-next-line react-refresh/only-export-components
export function zoneText(place: string, timeZone: string, now: Date): string | null {
  const ahead = getTimeZoneOffsetMinutes(now, timeZone) + now.getTimezoneOffset();
  if (ahead === 0) return null;
  const values = { place: t(place), time: formatDuration(ahead) };
  return ahead > 0
    ? t("These times are in the local time of {place}, {time} ahead of this device.", values)
    : t("These times are in the local time of {place}, {time} behind this device.", values);
}

export function ZoneNotice({ place, timeZone, now, onChange }: { place: string; timeZone: string; now: Date; onChange: () => void }) {
  const [settled, setSettled, loaded] = useStoredState<string[]>("orbit:zone-settled", []);
  // Where notices are one line, the timetable says it instead: see zoneText.
  const onLine = useContext(NoticeLine);
  const text = zoneText(place, timeZone, now);
  if (!loaded || !text) return null;
  const name = t(place);
  // The two places, not the difference: summer time shouldn't ask again.
  const pair = `${timeZone}|${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
  if (settled.includes(pair)) return onLine ? null : <p className="text-sm leading-relaxed text-o-muted">{text}</p>;
  return (
    <Notice
      times
      title={t("Are you still in {place}?", { place: name })}
      text={text}
      action={t("Change place")}
      onAction={onChange}
      dismiss={t("Keep {place}", { place: name })}
      onDismiss={() => setSettled([...settled, pair].slice(-20))}
    />
  );
}

/** Android holds alerts back unless "Alarms & reminders" is allowed; offered once on Today. */
export function ExactAlarmCard({ needed }: { needed: boolean }) {
  const [seen, setSeen, loaded] = useStoredState<string[]>("orbit:tips", []);
  const { mayBeLate, allow } = useExactAlarm(needed);
  if (!mayBeLate || !loaded || seen.includes("exact-alarm")) return null;
  return (
    <Notice
      title={t("Allow on-time alerts")}
      text={t("Android may delay alerts by a few minutes. Turn on “Alarms & reminders” for Orbit.")}
      action={t("Allow")}
      onAction={allow}
      dismiss={t("Not now")}
      onDismiss={() => setSeen([...seen, "exact-alarm"])}
    />
  );
}
