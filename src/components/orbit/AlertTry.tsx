import { useEffect, useState, type ReactNode } from "react";

import { useStoredState } from "@/hooks/orbit/useStoredState";
import { NO_TEST, prayerChannel, testStep, type AlertTest, type PhoneReport, type TestAnswer } from "@/lib/orbit/alertHealth";
import type { NotificationSettings } from "@/lib/orbit/settings";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { alertDevice, cancelTry, openChannelSettings, tryAlert } from "@/services/alertCheck";
import { canOpenAppSettings, openAppSettings } from "@/services/nativeBridge";
import { ALERT_SOUNDS } from "@/services/prayerNotifications";
import { ALERT_LINK, ALERT_MAIN, ALERT_SOFT } from "@/components/orbit/alertStyles";

/** One thing to look at after a test that failed, with the way to it when there is one. */
function Cause({ title, text, onOpen }: { title: string; text: string; onOpen?: () => void }) {
  return (
    <li className="flex items-center justify-between gap-4 border-b border-o-line py-3 last:border-0">
      <span className="min-w-0">
        <span className="block text-base">{title}</span>
        <span className="mt-0.5 block text-[0.875rem] leading-snug text-o-muted">{text}</span>
      </span>
      {onOpen ? (
        <button type="button" onClick={onOpen} aria-label={`${t("Open")}: ${title}`} className={cn(ALERT_SOFT, "shrink-0")}>
          {t("Open")}
        </button>
      ) : null}
    </li>
  );
}

/** What can make an alert silent or stop it, on this device, the likeliest first. */
function Causes({ answer, phone, alerts, onSound }: { answer: "silent" | "nothing"; phone: PhoneReport; alerts: NotificationSettings; onSound: () => void }) {
  const device = alertDevice();
  if (device === "web") {
    return <Cause title={t("Keep Orbit open")} text={t("In a browser, alerts only come while this page is open, and your computer may silence them.")} />;
  }
  const settings = canOpenAppSettings() ? () => openAppSettings("notifications") : undefined;
  if (answer === "silent") {
    return (
      <>
        {alerts.sound === "silent" ? <Cause title={t("Silent is chosen in Orbit")} text={t("Choose another sound below.")} onOpen={onSound} /> : null}
        <Cause
          title={device === "ios" ? t("The mute switch and the volume") : t("The volume of notifications")}
          text={phone.muted ? t("It is off or on silent right now.") : t("It is separate from music. A mute switch counts too.")}
          onOpen={device === "android" ? () => openAppSettings("sound") : undefined}
        />
        <Cause
          title={device === "ios" ? t("Focus") : t("Do Not Disturb")}
          text={phone.dnd ? t("It is on right now, so alerts stay silent.") : t("When it is on, alerts stay silent.")}
          onOpen={device === "android" ? () => openAppSettings("dnd") : undefined}
        />
        {device === "android" ? (
          <Cause title={t("The sound set in Android")} text={t(ALERT_SOUNDS[alerts.sound].label)} onOpen={() => void openChannelSettings(prayerChannel(alerts.sound))} />
        ) : (
          <Cause title={t("Sounds for Orbit")} text={t("In the phone's settings, under Notifications.")} onOpen={settings} />
        )}
      </>
    );
  }
  return device === "ios" ? (
    <>
      <Cause title={t("Focus")} text={t("It can hold alerts back completely.")} />
      <Cause title={t("Notifications for Orbit")} text={t("Allow them on the lock screen and as banners.")} onOpen={settings} />
    </>
  ) : (
    <>
      <Cause title={t("Your phone's list of sleeping apps")} text={t("Samsung, Xiaomi, Oppo and Huawei keep one. Take Orbit off it.")} onOpen={() => openAppSettings("battery")} />
      <Cause title={t("Battery use for Orbit")} text={t("Under Battery, choose “Unrestricted”.")} onOpen={() => openAppSettings("app")} />
    </>
  );
}

/**
 * Trying an alert: the only proof that one reaches this person. The answer and a test that is still to
 * come are kept, so whoever leaves, or comes back after an hour, finds the question again.
 */
export function AlertTry({
  phone,
  alerts,
  quiet,
  clock,
  onAnswer,
  onSound,
}: {
  phone: PhoneReport;
  alerts: NotificationSettings;
  /** Something else on the page needs doing first, so this isn't the main button. */
  quiet: boolean;
  clock: (at: Date) => string;
  /** What the last test said; null when there is none. */
  onAnswer: (answer: TestAnswer | null) => void;
  /** Opens the sounds on the page. */
  onSound: () => void;
}) {
  const [test, setTest, loaded] = useStoredState<AlertTest>("orbit:alert-test", NO_TEST);
  const [now, setNow] = useState(() => Date.now());
  const [failed, setFailed] = useState(false);
  const step = testStep(test, now);
  const running = step === "coming" || step === "waiting";
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), step === "coming" ? 250 : 5000);
    return () => clearInterval(timer);
  }, [running, step]);
  useEffect(() => {
    const onVisible = () => setNow(Date.now());
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  const answer = step === "yes" || step === "silent" || step === "nothing" ? step : null;
  useEffect(() => {
    onAnswer(answer);
  }, [answer, onAnswer]);

  if (!loaded) return null;
  const start = async (later: boolean) => {
    setFailed(false);
    const at = await tryAlert(alerts.sound, later);
    setNow(Date.now());
    if (at === null) return setFailed(true);
    setTest({ at, later, answer: null });
  };
  const stop = () => {
    void cancelTry();
    setTest(NO_TEST);
  };
  const say = (next: TestAnswer | null) => {
    setNow(Date.now());
    setTest({ ...test, answer: next });
  };
  const again = (
    <button type="button" onClick={() => say(null)} className={ALERT_LINK}>
      {t("Change my answer")}
    </button>
  );

  let body: ReactNode;
  if (step === "idle") {
    body = (
      <>
        <button type="button" onClick={() => void start(false)} className={quiet ? ALERT_SOFT : ALERT_MAIN}>
          {t("Try an alert")}
        </button>
        <p className={cn("mt-2.5 text-[0.875rem]", failed ? "text-o-danger" : "text-o-muted")}>
          {failed
            ? t("The test alert couldn't be set. Try again.")
            : alertDevice() === "web"
              ? t("Comes in 10 seconds. Keep this page open.")
              : phone.exact === false
                ? t("Comes in 10 seconds, or a few minutes late. Lock your phone and listen.")
                : t("Comes in 10 seconds. Lock your phone and listen.")}
        </p>
      </>
    );
  } else if (step === "coming" || step === "waiting") {
    body = (
      <>
        <button type="button" onClick={stop} className={ALERT_SOFT}>
          {t("Cancel")}
        </button>
        <p className="mt-2.5 text-[0.875rem] tabular-nums text-o-muted">
          {step === "coming"
            ? t("Coming in {n} s", { n: Math.max(1, Math.ceil((test.at! - now) / 1000)) })
            : t("One comes at {time}. Leave your phone alone until then.", { time: clock(new Date(test.at!)) })}
        </p>
      </>
    );
  } else if (step === "ask") {
    body = (
      <>
        <h3 className="text-lg font-medium">{t("Did the test alert reach you?")}</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => say("yes")} className={ALERT_MAIN}>
            {t("Yes, I heard it")}
          </button>
          <button type="button" onClick={() => say("silent")} className={ALERT_SOFT}>
            {t("I saw it, but no sound")}
          </button>
          <button type="button" onClick={() => say("nothing")} className={ALERT_SOFT}>
            {t("Nothing came")}
          </button>
        </div>
      </>
    );
  } else if (step === "yes") {
    body = (
      <>
        <h3 className="text-lg font-medium">{t("It works")}</h3>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-o-muted">
          {t("The test of {time} reached you.", { time: clock(new Date(test.at!)) })}{" "}
          {test.later || alertDevice() !== "android" ? null : t("Overnight, some phones still put apps to sleep.")}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-x-6">
          {test.later || alertDevice() === "web" ? null : (
            <button type="button" onClick={() => void start(true)} className={ALERT_LINK}>
              {t("Try one in an hour")}
            </button>
          )}
          {again}
        </div>
      </>
    );
  } else {
    body = (
      <>
        <h3 className="text-lg font-medium">{t("Then look at this")}</h3>
        <ul className="mt-1">
          <Causes answer={step} phone={phone} alerts={alerts} onSound={onSound} />
        </ul>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <button type="button" onClick={() => void start(test.later)} className={ALERT_MAIN}>
            {t("Try again")}
          </button>
          {again}
        </div>
      </>
    );
  }
  return (
    <div className="mt-5" aria-live={step === "coming" ? "off" : "polite"}>
      {body}
    </div>
  );
}
