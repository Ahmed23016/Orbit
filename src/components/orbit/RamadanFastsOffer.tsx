import { useMemo } from "react";
import { MoonStar } from "lucide-react";

import { Panel } from "@/components/orbit/primitives";
import { showToast } from "@/components/orbit/Toast";
import { useStoredState } from "@/hooks/orbit/useStoredState";
import { t, tn } from "@/lib/i18n";
import type { FastStore } from "@/lib/orbit/ramadan";
import { EMPTY_QADA, unmarkedRamadanFasts, type QadaStore } from "@/lib/orbit/qada";
import { dayKey } from "@/lib/orbit/schedule";
import { appToday, getHijriParts } from "@/lib/orbit/time";
import type { HijriMethodKey } from "@/lib/orbit/types";

/**
 * After Ramadan: "You marked 26 fasts; add the other 4 to fasts to make up?" Shown once per
 * Ramadan, only if the fast tracker was used. On Today (`seasonal`) it appears only in Shawwal and
 * Dhuʻl-Qaʿdah; on the qaḍāʾ screen whenever it applies.
 */
export function RamadanFastsOffer({
  hijriMethod,
  hijriAdjustment,
  seasonal = false,
}: {
  hijriMethod: HijriMethodKey;
  hijriAdjustment: number;
  seasonal?: boolean;
}) {
  const [fasts, , fastsLoaded] = useStoredState<FastStore>("orbit:fasts", { kept: [] });
  const [qada, setQada, qadaLoaded] = useStoredState<QadaStore>("orbit:qada", EMPTY_QADA);
  const today = appToday();
  const todayKey = dayKey(today);
  const offer = useMemo(
    () => (fastsLoaded && qadaLoaded ? unmarkedRamadanFasts(today, fasts.kept, qada.ramadanChecked, hijriMethod, hijriAdjustment, fasts.missed) : null),
    // today is derived from todayKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayKey, fasts.kept, fasts.missed, qada.ramadanChecked, hijriMethod, hijriAdjustment, fastsLoaded, qadaLoaded]
  );
  if (!offer) return null;
  if (seasonal) {
    const month = getHijriParts(today, hijriMethod, hijriAdjustment).month;
    if (month !== 10 && month !== 11) return null;
  }

  const settle = (add: boolean) => {
    const before = qada;
    setQada((current) => ({
      ...current,
      fastsOwed: current.fastsOwed + (add ? offer.days : 0),
      ramadanChecked: [...current.ramadanChecked, offer.year],
    }));
    showToast({
      text: add ? tn("{n} fast added to make up", "{n} fasts added to make up", offer.days) : t("Noted. May Allah accept your fasts."),
      actionLabel: t("Undo"),
      onAction: () => setQada(before),
    });
  };

  return (
    <Panel className="p-4">
      <div className="flex items-start gap-3.5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-o-accent-soft text-o-accent">
          <MoonStar className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[0.9375rem] font-semibold">{t("Ramadan {year}: fasts to make up?", { year: offer.year })}</div>
          <p className="mt-0.5 text-sm leading-relaxed text-o-muted">
            {tn(
              "You marked {kept} fasts; {n} day wasn't marked. If you missed it, it is owed before next Ramadan.",
              "You marked {kept} fasts; {n} days weren't marked. If you missed them, they are owed before next Ramadan.",
              offer.days,
              { kept: offer.kept }
            )}
          </p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => settle(true)}
          className="orbit-touch h-10 rounded-xl bg-o-accent text-sm font-semibold text-o-on-accent transition active:scale-[0.98]"
        >
          {tn("Add {n} fast", "Add {n} fasts", offer.days)}
        </button>
        <button
          type="button"
          onClick={() => settle(false)}
          className="orbit-touch h-10 rounded-xl bg-o-surface-2 text-sm font-medium text-o-muted transition active:scale-[0.98]"
        >
          {t("I fasted them")}
        </button>
      </div>
    </Panel>
  );
}
