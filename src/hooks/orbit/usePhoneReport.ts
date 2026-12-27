import { useCallback, useEffect, useState } from "react";

import type { PhoneReport } from "@/lib/orbit/alertHealth";
import { getPhoneReport } from "@/services/alertCheck";
import { ALERT_STATUS_EVENT } from "@/services/prayerNotifications";

/** What the phone reports about the alerts; asked again on coming back from its settings. Null until known. */
export function usePhoneReport() {
  const [report, setReport] = useState<PhoneReport | null>(null);
  const [asked, setAsked] = useState(0);
  const refresh = useCallback(() => setAsked((n) => n + 1), []);
  useEffect(() => {
    let active = true;
    void getPhoneReport().then((next) => active && setReport(next));
    return () => {
      active = false;
    };
  }, [asked]);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(ALERT_STATUS_EVENT, refresh);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(ALERT_STATUS_EVENT, refresh);
    };
  }, [refresh]);
  return { report, refresh };
}
