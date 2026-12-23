import { useEffect, useState } from "react";

import { getNotificationPermission } from "@/services/prayerNotifications";

/**
 * Alerts are on in Orbit but the phone doesn't let them through: after restoring a backup on a new
 * phone, or when they were switched off in the phone's settings. Checked again on coming back.
 */
export function useAlertsBlocked(enabled: boolean) {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const check = () =>
      void getNotificationPermission().then((state) => active && setBlocked(state === "denied" || state === "prompt"));
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled]);
  return { blocked: enabled && blocked, clear: () => setBlocked(false) };
}
