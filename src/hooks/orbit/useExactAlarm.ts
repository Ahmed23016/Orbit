import { useEffect, useState } from "react";

import { getExactAlarmState, openExactAlarmSettings, type ExactAlarmState } from "@/services/prayerNotifications";

/** Whether Android lets alerts fire on the minute; checked again when the app comes back into view. */
export function useExactAlarm(needed: boolean) {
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

  return { mayBeLate: needed && state === "denied", allow: () => void openExactAlarmSettings().then(setState) };
}
