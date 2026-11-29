import { useState } from "react";
import { Minus, MoonStar, Plus } from "lucide-react";

import { Panel, Segmented } from "@/components/orbit/primitives";
import { showToast } from "@/components/orbit/Toast";
import { todayStamp, useStoredState, vibrate } from "@/hooks/orbit/useStoredState";
import { EMPTY_QADA, type QadaStore } from "@/lib/orbit/qada";
import { qadaPlan } from "@/lib/orbit/trackerStats";
import { appToday, formatDay } from "@/lib/orbit/time";
import { FARD_KEYS, PRAYER_LABELS, type FardKey } from "@/lib/orbit/schedule";
import { cn } from "@/lib/utils";
import { t, tn } from "@/lib/i18n";
import { RamadanFastsOffer } from "@/components/orbit/RamadanFastsOffer";
import type { HijriMethodKey } from "@/lib/orbit/types";

type QadaPlanStore = { pace: number; day: string; done: number };

/** How many days a unit of missed time stands for when estimating. */
const UNIT_DAYS = { days: 1, months: 30, years: 365 } as const;
type Unit = keyof typeof UNIT_DAYS;

export function QadaCounter({ hijriMethod = "ummalqura", hijriAdjustment = 0 }: { hijriMethod?: HijriMethodKey; hijriAdjustment?: number }) {
  const [store, setStore] = useStoredState<QadaStore>("orbit:qada", EMPTY_QADA);
  // The plan: how many to make up a day, and how many were made up today.
  const [plan, setPlan] = useStoredState<QadaPlanStore>("orbit:qada-plan", { pace: 5, day: "", done: 0 });
  const doneToday = plan.day === todayStamp() ? plan.done : 0;
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<Unit>("days");
  const totalOwed = FARD_KEYS.reduce((sum, key) => sum + (store.owed[key] ?? 0), 0);

  const addMissed = (key: FardKey) => {
    vibrate(8);
    setStore((current) => ({ ...current, owed: { ...current.owed, [key]: (current.owed[key] ?? 0) + 1 } }));
  };

  /** One made up: counts down, counts toward today's plan, and can be undone. */
  const makeUp = (key: FardKey) => {
    if ((store.owed[key] ?? 0) === 0) return;
    vibrate([15, 30, 15]);
    const before = { store, plan };
    setStore((current) => ({ ...current, owed: { ...current.owed, [key]: Math.max(0, (current.owed[key] ?? 0) - 1) }, madeUp: current.madeUp + 1 }));
    setPlan((current) => ({ ...current, day: todayStamp(), done: (current.day === todayStamp() ? current.done : 0) + 1 }));
    showToast({
      text: t("{prayer} made up. May Allah accept it.", { prayer: t(PRAYER_LABELS[key]) }),
      actionLabel: t("Undo"),
      onAction: () => {
        setStore(before.store);
        setPlan(before.plan);
      },
    });
  };

  const changeFasts = (delta: 1 | -1) => {
    if (delta < 0 && store.fastsOwed === 0) return;
    vibrate(delta < 0 ? [15, 30, 15] : 8);
    const before = store;
    setStore((current) => ({
      ...current,
      fastsOwed: Math.max(0, current.fastsOwed + delta),
      fastsMadeUp: current.fastsMadeUp + (delta < 0 ? 1 : 0),
    }));
    if (delta < 0) {
      showToast({ text: t("One fast made up. May Allah accept it."), actionLabel: t("Undo"), onAction: () => setStore(before) });
    }
  };

  const addAmount = () => {
    const count = Math.round(Number(amount));
    if (!Number.isFinite(count) || count <= 0) return;
    const days = count * UNIT_DAYS[unit];
    const before = store;
    setStore((current) => ({
      ...current,
      owed: Object.fromEntries(FARD_KEYS.map((key) => [key, (current.owed[key] ?? 0) + days])) as Record<FardKey, number>,
    }));
    setAmount("");
    showToast({
      text: tn("Added {n} day of prayers.", "Added {n} days of prayers.", days),
      actionLabel: t("Undo"),
      onAction: () => setStore(before),
    });
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      <RamadanFastsOffer hijriMethod={hijriMethod} hijriAdjustment={hijriAdjustment} />

      <Panel className="p-5 text-center">
        <div className="text-xs font-medium tracking-[0.12em] text-o-faint uppercase">{t("Prayers to make up")}</div>
        <div className="mt-1 text-[3.25rem] leading-none font-semibold tracking-tight tabular-nums">{totalOwed}</div>
        <div className="mt-2 text-sm text-o-muted">
          {store.madeUp > 0
            ? t("{n} made up so far. May Allah accept them.", { n: store.madeUp })
            : t("Track missed prayers and tick them off as you make them up.")}
        </div>
      </Panel>

      {totalOwed > 0 ? (
        <Panel className="grid gap-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">{t("Your plan")}</span>
            <span className="text-xs text-o-muted tabular-nums">
              {t("Today: {done} of {pace}", { done: doneToday, pace: plan.pace })}
            </span>
          </div>
          <Segmented
            value={String(plan.pace)}
            onChange={(value) => setPlan({ ...plan, pace: Number(value) })}
            options={[
              { value: "1", label: t("1 a day") },
              { value: "2", label: t("2 a day") },
              { value: "5", label: t("A day's worth") },
              { value: "10", label: t("Two days' worth") },
            ]}
          />
          <div className="h-2 overflow-hidden rounded-full bg-o-surface-2">
            <div
              className="h-full rounded-full bg-o-accent transition-[width] duration-500"
              style={{ width: `${Math.round((store.madeUp / (store.madeUp + totalOwed)) * 100)}%` }}
            />
          </div>
          <p className="text-xs leading-relaxed text-o-muted">
            {(() => {
              const { days, finish } = qadaPlan(totalOwed, plan.pace, appToday());
              return t("At this pace you finish in {days}, around {date}. Pray them alongside the day's prayers, for example after each farḍ.", {
                days: tn("{n} day", "{n} days", days),
                date: formatDay(finish, { day: "numeric", month: "long", year: "numeric" }),
              });
            })()}
          </p>
        </Panel>
      ) : null}

      <Panel className="divide-y divide-o-line">
        {FARD_KEYS.map((key) => {
          const owed = store.owed[key] ?? 0;
          return (
            <div key={key} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-[0.9375rem] font-medium">{t(PRAYER_LABELS[key])}</div>
                <div className="text-xs text-o-faint tabular-nums">{t("{n} remaining", { n: owed })}</div>
              </div>
              <button
                type="button"
                onClick={() => addMissed(key)}
                aria-label={t("Add a missed {prayer}", { prayer: t(PRAYER_LABELS[key]) })}
                className="grid h-9 w-9 place-items-center rounded-full bg-o-surface-2 text-o-muted transition active:scale-90"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => makeUp(key)}
                disabled={owed === 0}
                className={cn(
                  "flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition active:scale-95",
                  owed > 0 ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-faint"
                )}
              >
                <Minus className="h-3.5 w-3.5" />
                {t("Made up")}
              </button>
            </div>
          );
        })}
      </Panel>

      <Panel className="flex items-center gap-3 px-4 py-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-o-accent-soft text-o-accent">
          <MoonStar className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[0.9375rem] font-medium">{t("Fasts to make up")}</div>
          <div className="text-xs text-o-faint tabular-nums">
            {store.fastsMadeUp > 0
              ? t("{n} remaining · {done} made up", { n: store.fastsOwed, done: store.fastsMadeUp })
              : t("{n} remaining", { n: store.fastsOwed })}
          </div>
        </div>
        <button
          type="button"
          onClick={() => changeFasts(1)}
          aria-label={t("Add a missed fast")}
          className="grid h-9 w-9 place-items-center rounded-full bg-o-surface-2 text-o-muted transition active:scale-90"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => changeFasts(-1)}
          disabled={store.fastsOwed === 0}
          className={cn(
            "flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition active:scale-95",
            store.fastsOwed > 0 ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-faint"
          )}
        >
          <Minus className="h-3.5 w-3.5" />
          {t("Made up")}
        </button>
      </Panel>

      <Panel className="p-4">
        <div className="text-sm font-medium">{t("Add missed time")}</div>
        <div className="mt-0.5 text-xs leading-relaxed text-o-faint">
          {t("Not sure how many? Estimate the time you didn't pray; each day adds one of each prayer. A careful overestimate is safer than too few.")}
        </div>
        <Segmented
          className="mt-3"
          value={unit}
          onChange={setUnit}
          options={[
            { value: "days", label: t("Days") },
            { value: "months", label: t("Months") },
            { value: "years", label: t("Years") },
          ]}
        />
        <div className="mt-2 flex gap-2">
          <input
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/[^0-9]/g, ""))}
            inputMode="numeric"
            placeholder={unit === "days" ? t("Number of days") : unit === "months" ? t("Number of months") : t("Number of years")}
            aria-label={t("How much time")}
            className="h-11 min-w-0 flex-1 rounded-xl bg-o-surface-2 px-3.5 text-sm outline-none placeholder:text-o-faint focus-visible:ring-2 focus-visible:ring-o-accent"
          />
          <button
            type="button"
            onClick={addAmount}
            disabled={!amount}
            className="h-11 rounded-xl bg-o-text px-4 text-sm font-medium text-o-bg disabled:opacity-40"
          >
            {t("Add")}
          </button>
        </div>
        {amount && unit !== "days" ? (
          <p className="mt-2 text-xs text-o-muted tabular-nums">
            {tn("≈ {n} day, {p} prayers", "≈ {n} days, {p} prayers", Math.round(Number(amount)) * UNIT_DAYS[unit], {
              p: Math.round(Number(amount)) * UNIT_DAYS[unit] * 5,
            })}
          </p>
        ) : null}
      </Panel>
    </div>
  );
}
