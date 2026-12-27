/** Asks the phone what stands in the way of the alerts, opens the right screen for it, and tries one. */
import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

import { LATER_MINUTES, TEST_SECONDS, prayerChannel, type ChannelReport, type PhoneReport } from "@/lib/orbit/alertHealth";
import { alertSoundFile } from "@/lib/orbit/alertPlan";
import type { AlertSound } from "@/lib/orbit/settings";
import { t } from "@/lib/i18n";
import { logError } from "@/services/errorLog";
import { ensureChannels, getAlertStatus, getExactAlarmState, getNotificationPermission } from "@/services/prayerNotifications";

type AlertCheckPlugin = {
  getAlertReport(): Promise<{
    restricted?: boolean;
    muted: boolean;
    dnd: boolean;
    channels: Record<string, ChannelReport>;
  }>;
  openChannelSettings(options: { channel: string }): Promise<void>;
  toggleChannelSound(options: { channel: string }): Promise<void>;
  stopChannelSound(): Promise<void>;
};
const OrbitNative = registerPlugin<AlertCheckPlugin>("OrbitNative");

const isAndroid = () => Capacitor.getPlatform() === "android";

/** Which kind of device this is; each can tell something else. */
export const alertDevice = () => Capacitor.getPlatform() as "android" | "ios" | "web";

export async function getPhoneReport(): Promise<PhoneReport> {
  const [permission, exact, status] = await Promise.all([getNotificationPermission(), getExactAlarmState(), getAlertStatus()]);
  const report: PhoneReport = {
    allowed: permission === "granted",
    exact: exact === "unsupported" ? null : exact === "granted",
    restricted: null,
    muted: null,
    dnd: null,
    channels: {},
    failed: status?.ok === false,
  };
  if (!isAndroid()) return report;
  try {
    const { restricted, muted, dnd, channels } = await OrbitNative.getAlertReport();
    return { ...report, restricted: restricted ?? null, muted, dnd, channels };
  } catch (error) {
    // Without it the page says less, never something wrong.
    logError("alert report", error);
    return report;
  }
}

/** Android's page of one kind of alert: its sound is chosen there. */
export async function openChannelSettings(channel: string) {
  if (!isAndroid()) return;
  try {
    // A sound that was never used has no page yet.
    await ensureChannels();
    await OrbitNative.openChannelSettings({ channel });
  } catch (error) {
    logError("channel settings", error);
  }
}

/** Plays a sound chosen in Android, or stops it: an adhān is long. */
export const toggleChannelSound = (channel: string) =>
  void (isAndroid() ? OrbitNative.toggleChannelSound({ channel }).catch((error) => logError("own sound", error)) : undefined);
export const stopChannelSound = () => void (isAndroid() ? OrbitNative.stopChannelSound().catch(() => {}) : undefined);

/**
 * Outside the ids of the prayer alerts, so that planning those again (every time Orbit is opened)
 * leaves a test that is still to come alone.
 */
const TEST_ID = 9990;

/** One alert the way a prayer alert comes: same channel, sound and exactness. Gives its time, or null. */
export async function tryAlert(sound: AlertSound, later: boolean): Promise<number | null> {
  const at = Date.now() + (later ? LATER_MINUTES * 60 : TEST_SECONDS) * 1000;
  try {
    await ensureChannels();
    await cancelTry();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: TEST_ID,
          title: t("Test alert"),
          body: t("This is a test. A prayer alert looks and sounds like this."),
          schedule: { at: new Date(at), allowWhileIdle: true },
          channelId: prayerChannel(sound),
          sound: alertSoundFile({ kind: "prayer", sound }, Capacitor.getPlatform()),
          extra: { open: "alerts" },
          isExactNotification: (await getExactAlarmState()) !== "denied",
        },
      ],
    });
    return at;
  } catch (error) {
    logError("test alert", error);
    return null;
  }
}

export async function cancelTry() {
  await LocalNotifications.cancel({ notifications: [{ id: TEST_ID }] }).catch(() => {});
}
