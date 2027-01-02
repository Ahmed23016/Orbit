import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Check, ChevronDown, ChevronLeft, Minus, Plus, X } from "lucide-react";

import { CountHeld, HeldTapsSpoken, HeldTapsText } from "@/components/orbit/HeldTaps";
import { Segmented, SourceLine, Switch } from "@/components/orbit/primitives";
import { useAdhkar } from "@/hooks/orbit/useAdhkar";
import { useStoredState, worshipStamp } from "@/hooks/orbit/useStoredState";
import type { AdhkarSession } from "@/lib/orbit/adhkar";
import { ARABIC_SIZES, arabicSize, isNewVisit, leftOf, placeAfter, placeToOpen, saidOf, type Reading } from "@/lib/orbit/adhkarPlace";
import { backFrom, type Said } from "@/lib/orbit/adhkarTrail";
import { adhkarLatin } from "@/lib/orbit/pronunciation";
import { finishedAt, OPEN_GUARD, press, readsSlowly, takeHeld } from "@/lib/orbit/stepGuard";
import { isRtl, pronunciationShown, showEnglishMeanings, t, tn } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useBackHandler } from "@/services/native";
import { countWithVolumeKeys } from "@/services/nativeBridge";

/** How long "Marked" shows before the next one comes. */
const PAUSE = 650;
const clock = () => Date.now();
/** For the time between taps: the same clock as `event.timeStamp`. */
const tick = () => performance.now();
const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-o-accent";
const WORD = `orbit-touch min-h-11 rounded-lg px-2 text-[0.9375rem] font-medium disabled:opacity-35 ${FOCUS}`;
export const TEXT_LINK = `orbit-touch min-h-11 text-start text-[0.9375rem] font-medium text-o-accent underline decoration-o-accent/40 underline-offset-4 ${FOCUS}`;
const STEP = `grid h-11 w-11 place-items-center rounded-xl bg-o-surface-2 disabled:opacity-35 ${FOCUS}`;

/** The text, which scrolls when it doesn't fit, with a fade as long as there is more. `note` lies over its foot, so the text stays where it is. */
function Page({ label, note, children }: { label: string; note?: ReactNode; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const look = () => setMore(element.scrollHeight - element.scrollTop - element.clientHeight > 12);
    const sizes = new ResizeObserver(look);
    sizes.observe(element);
    if (element.firstElementChild) sizes.observe(element.firstElementChild);
    element.addEventListener("scroll", look, { passive: true });
    return () => {
      sizes.disconnect();
      element.removeEventListener("scroll", look);
    };
  }, []);
  return (
    <div className="relative min-h-0 flex-1">
      {/* Can have the focus, so the arrow keys scroll a long text. */}
      <div ref={box} tabIndex={0} role="group" aria-label={label} className={cn("h-full overflow-y-auto overscroll-contain px-5", FOCUS)}>
        {children}
        {note ? <div className="h-12" aria-hidden /> : null}
      </div>
      {more ? <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-o-bg to-transparent" /> : null}
      {note ? <div className="absolute inset-x-0 bottom-0 flex justify-center px-4">{note}</div> : null}
    </div>
  );
}

/**
 * The morning and evening adhkār one at a time: the text, and the count under the thumb. It opens where
 * someone stopped. On a phone it covers the menu; on a wide screen it stands beside the list of Worship.
 */
export function AdhkarReader({
  initialSession,
  initialPlace = null,
  sessionNow,
  reading,
  onReading,
  onPronunciation,
  onMeanings,
  onLeave,
  backLabel,
  wide,
  ready,
}: {
  initialSession: AdhkarSession;
  /** Found by searching; otherwise it opens where someone stopped. */
  initialPlace?: number | null;
  /** What fits the time of day, for whoever comes back later. Asked at that moment: the last render can be hours old. */
  sessionNow: () => AdhkarSession;
  reading: Reading;
  onReading: (next: Reading) => void;
  onPronunciation: (show: boolean) => void;
  /** English meanings while the app is in Arabic. */
  onMeanings: (show: boolean) => void;
  onLeave: () => void;
  /** What leaving leads to, if that isn't Worship. */
  backLabel?: string;
  wide: boolean;
  /** `reading` has been loaded. */
  ready: boolean;
}) {
  const [session, setSession] = useState(initialSession);
  const [day, setDay] = useState(() => worshipStamp());
  const { items, countOf, counts, loaded, started, say, takeBack, restart } = useAdhkar(session, day);
  const said = saidOf(counts, session, items);
  const left = leftOf(items, said);
  /** Null until someone does something: then it follows from what was counted. */
  const [place, setPlace] = useState<number | null>(initialPlace);
  const at = place ?? placeToOpen(items, said);
  /** What was counted here, for Undo: also over the border between two. */
  const [trail, setTrail] = useState<Said[]>([]);
  const [sheet, setSheet] = useState<"list" | "text" | null>(null);
  useBackHandler(sheet ? () => setSheet(null) : null);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Whoever is counting fast taps once or twice too often: that isn't the next dhikr. */
  const [guard, setGuard] = useState(OPEN_GUARD);
  /** The one the held taps ran on into. They are shown and offered only there. */
  const [heldFor, setHeldFor] = useState(0);
  const lastTouch = useRef(0);
  useEffect(() => {
    lastTouch.current = clock();
    return () => clearTimeout(timer.current);
  }, []);

  const open = useCallback((next: AdhkarSession) => {
    clearTimeout(timer.current);
    setGuard(OPEN_GUARD);
    setSession(next);
    setDay(worshipStamp());
    setPlace(null);
    setTrail([]);
  }, []);
  // Away for an hour, also past Asr, someone finds the one they were reading. On a new prayer day these begin anew.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (isNewVisit(lastTouch.current, clock()) && day !== worshipStamp()) {
        open(sessionNow());
        setSheet(null);
      }
      lastTouch.current = clock();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [sessionNow, day, open]);

  const item = items[at];
  const count = item ? countOf(item.id) : 0;
  const done = item ? count >= item.repeat : false;
  const held = heldFor === at && !done ? guard.held : 0;
  const go = (to: number) => {
    clearTimeout(timer.current);
    // What is held stays with the one it ran on into.
    setGuard({ ...OPEN_GUARD, held: guard.held });
    lastTouch.current = clock();
    setPlace(Math.min(items.length, Math.max(0, to)));
  };
  /** `n` more of this one. `left` is what stays held when they finish it. */
  const advance = (n: number, wasHeld: boolean, left = 0) => {
    lastTouch.current = clock();
    setPlace(at);
    say(item.id, n);
    setTrail([...trail.slice(-200), { id: item.id, index: at, n, held: wasHeld }]);
    if (count + n < item.repeat) return;
    const next = placeAfter(items, said, at);
    // Gone back and finished again: what was held for the next one is still there.
    setGuard(finishedAt(tick(), tick() + PAUSE, left + (heldFor === next ? guard.held : 0)));
    setHeldFor(next);
    timer.current = setTimeout(() => {
      setPlace(next);
      if (next >= items.length) setGuard(OPEN_GUARD);
    }, PAUSE);
  };
  /** `at` is the moment of the tap, `began` when the finger went down. */
  const tap = (moment = tick(), began = moment) => {
    if (!item) return;
    const after = press(guard, { at: moment, began, slow: readsSlowly(item.repeat, item.arabic) });
    setGuard(after.guard);
    if (!after.counts) return;
    if (done) return go(at + 1);
    advance(1, false);
  };
  const countHeld = () => {
    const { taken, guard: rest } = takeHeld({ ...guard, held }, item.repeat - count);
    if (taken === 0) return;
    setGuard(rest);
    advance(taken, true, rest.held);
  };
  /** The last thing counted, or only `one` of it. Held taps that were counted are held again. */
  const undo = (one = false) => {
    const back = backFrom(trail, item && count > 0 ? { id: item.id, index: at, n: 1, held: false } : null, one);
    if (!back) return;
    go(back.index);
    takeBack(back.id, back.n);
    setTrail(back.trail);
    if (back.hold === 0) return;
    setGuard({ ...OPEN_GUARD, held: guard.held + back.hold });
    setHeldFor(back.index);
  };
  // A press that began on the finished one isn't for the next one.
  const down = useRef<number | undefined>(undefined);
  const tapButton = (event: MouseEvent) => {
    tap(event.timeStamp, event.detail > 0 ? down.current : undefined);
    down.current = undefined;
  };

  // The space bar counts, unless a button has the focus and uses it itself.
  const tapRef = useRef(tap);
  const undoRef = useRef(undo);
  const openNow = useRef({ session, trail });
  useEffect(() => {
    tapRef.current = tap;
    undoRef.current = undo;
    openNow.current = { session, trail };
  });
  // Android: the volume keys count here as in the counter (up counts, down takes one back), unless a sheet is open.
  const [volumeCount] = useStoredState<boolean>("orbit:tasbih-volume", true);
  const counting = volumeCount && loaded && ready && !sheet;
  useEffect(() => {
    if (!counting) return;
    return countWithVolumeKeys((direction) => {
      // At once: of several quick presses each has to see the count of the one before.
      flushSync(() => {
        if (direction === "up") tapRef.current();
        else undoRef.current(true);
      });
    });
  }, [counting]);
  useEffect(() => {
    if (sheet) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      if (event.target instanceof Element && event.target.closest("button, a, input, select, textarea, summary")) return;
      event.preventDefault();
      tapRef.current(event.timeStamp);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);

  // "Undo" after starting again comes over the text, not over the place that is tapped.
  useEffect(() => {
    if (wide) return;
    const root = document.documentElement.style;
    root.setProperty("--orbit-toast", "auto");
    root.setProperty("--orbit-toast-top", "calc(env(safe-area-inset-top) + 4.5rem)");
    return () => {
      root.removeProperty("--orbit-toast");
      root.removeProperty("--orbit-toast-top");
    };
  }, [wide]);

  const long = (item?.arabic.length ?? 0) > 190;
  const centred = !long && "text-center text-balance";
  const meaning = isRtl() ? showEnglishMeanings() : reading.meaning;
  const sheetButton = (which: "list" | "text") => ({
    onClick: () => setSheet(sheet === which ? null : which),
    "aria-expanded": sheet === which,
  });

  const list = (
    <>
      <Segmented
        value={session}
        onChange={open}
        options={[
          { value: "morning", label: t("Morning") },
          { value: "evening", label: t("Evening") },
        ]}
      />
      <ul className="mt-3">
        {items.map((entry, index) => (
          <li key={entry.id} className="border-b border-o-line">
            <button
              type="button"
              aria-current={index === at ? "step" : undefined}
              onClick={() => {
                go(index);
                setSheet(null);
              }}
              className={cn("flex min-h-13 w-full items-center justify-between gap-4 py-2 text-start", FOCUS)}
            >
              <span className={cn("text-base", index === at && "font-semibold text-o-accent")}>{t(entry.title)}</span>
              <span className="flex shrink-0 items-center text-[0.9375rem] text-o-muted tabular-nums">
                {said[index] >= entry.repeat ? (
                  <Check className="h-4 w-4 text-o-accent" strokeWidth={2.5} role="img" aria-label={t("Marked")} />
                ) : entry.repeat > 1 ? (
                  t("{n} of {total}", { n: said[index], total: entry.repeat })
                ) : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6">
        <button type="button" onClick={() => onReading({ ...reading, list: true })} className={TEXT_LINK}>
          {t("Show everything on one page")}
        </button>
        {started ? (
          <button
            type="button"
            onClick={() => {
              const back = { place: at, trail };
              restart(() => {
                // The other session was opened since: its place has nothing to do with this.
                if (openNow.current.session !== session) return;
                setPlace(back.place);
                setTrail([...back.trail, ...openNow.current.trail]);
              });
              setTrail([]);
              go(0);
              setGuard(OPEN_GUARD);
              setSheet(null);
            }}
            className={cn(WORD, "px-0 text-o-muted")}
          >
            {t("Start again")}
          </button>
        ) : null}
      </div>
    </>
  );

  const text = (
    <>
      <div className="flex min-h-14 items-center justify-between gap-4 border-b border-o-line">
        <span>{t("Arabic size")}</span>
        <span className="flex gap-2">
          <button type="button" aria-label={t("Smaller")} disabled={reading.size <= 0} onClick={() => onReading({ ...reading, size: reading.size - 1 })} className={STEP}>
            <Minus className="h-4 w-4" />
          </button>
          <button type="button" aria-label={t("Larger")} disabled={reading.size >= ARABIC_SIZES.length - 1} onClick={() => onReading({ ...reading, size: reading.size + 1 })} className={STEP}>
            <Plus className="h-4 w-4" />
          </button>
        </span>
      </div>
      <p className="py-5 text-center font-arabic leading-[1.95]" dir="rtl" lang="ar" style={{ fontSize: `${arabicSize(reading.size)}rem` }}>
        {(items.find(({ id }) => id === "subhan100") ?? items[0]).arabic}
      </p>
      {isRtl() ? null : (
        <div className="flex min-h-14 items-center justify-between gap-4 border-t border-o-line">
          <span>{t("Pronunciation")}</span>
          <Switch label={t("Pronunciation")} checked={pronunciationShown()} onChange={onPronunciation} />
        </div>
      )}
      <div className="flex min-h-14 items-center justify-between gap-4 border-t border-o-line">
        <span>{isRtl() ? t("English meanings") : t("Meaning")}</span>
        <Switch
          label={isRtl() ? t("English meanings") : t("Meaning")}
          checked={meaning}
          onChange={(show) => (isRtl() ? onMeanings(show) : onReading({ ...reading, meaning: show }))}
        />
      </div>
    </>
  );

  return (
    <section
      data-reader={wide ? undefined : ""}
      aria-label={t("Morning and evening")}
      className={cn(
        "flex flex-col bg-o-bg text-o-text",
        wide ? "h-[calc(100dvh-12.5rem)] min-h-[26rem]" : "fixed inset-0 z-40 pt-[env(safe-area-inset-top)]",
        // What was counted decides where it opens; until that is read, nothing jumps into view.
        !(loaded && ready) && "invisible"
      )}
    >
      <header className="px-4">
        <div className="grid min-h-14 grid-cols-[1fr_auto_1fr] items-center gap-2">
          {wide ? (
            <span />
          ) : (
            <button type="button" onClick={onLeave} aria-label={backLabel ?? t("Worship")} className={cn("-ms-2 grid h-11 w-11 place-items-center rounded-full", FOCUS)}>
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          <button type="button" {...sheetButton("list")} className={cn(WORD, "flex items-center gap-1.5")}>
            <span>
              {session === "morning" ? t("Morning") : t("Evening")}
              {item ? (
                <span className="font-normal text-o-muted tabular-nums">
                  {t(", ")}
                  {t("{n} of {total}", { n: at + 1, total: items.length })}
                </span>
              ) : null}
            </span>
            <ChevronDown className={cn("h-4 w-4 shrink-0 text-o-muted transition-transform", sheet === "list" && "rotate-180")} />
          </button>
          <button type="button" {...sheetButton("text")} aria-label={t("How the text looks")} className={cn(WORD, "-me-1 min-w-11 justify-self-end text-lg")}>
            {isRtl() ? "أأ" : "Aa"}
          </button>
        </div>
        <div className="flex gap-1" aria-hidden>
          {items.map((entry, index) => (
            <span key={entry.id} className="h-1 flex-1 overflow-hidden rounded-full bg-o-line">
              <span className="block h-full rounded-full bg-o-accent transition-[width] duration-300" style={{ width: `${(said[index] / entry.repeat) * 100}%` }} />
            </span>
          ))}
        </div>
      </header>

      {sheet ? (
        <div key={sheet} className="orbit-fade min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-[36rem]">
            {sheet === "list" ? list : text}
            <button type="button" onClick={() => setSheet(null)} className={cn("mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-o-surface-2 font-medium", FOCUS)}>
              <X className="h-4 w-4" />
              {t("Close")}
            </button>
          </div>
        </div>
      ) : item ? (
        <>
          {/* Keyed, so each one starts at its top. */}
          <Page
            key={`${session}:${item.id}`}
            label={t(item.title)}
            note={
              held > 0 ? (
                <div className="flex min-h-11 items-center gap-x-4 rounded-2xl bg-o-surface-2 px-4 text-[0.9375rem] text-o-muted">
                  <HeldTapsText held={held} />
                  {item.repeat > 1 ? <CountHeld onCount={countHeld} /> : null}
                </div>
              ) : null
            }
          >
            <div className="orbit-fade mx-auto flex min-h-full max-w-[42rem] flex-col justify-center py-5">
              <h2 className={cn("text-[0.9375rem] font-medium text-o-muted", centred)}>{t(item.title)}</h2>
              <p className={cn("mt-3 font-arabic leading-[1.95] whitespace-pre-line", centred)} dir="rtl" lang="ar" style={{ fontSize: `${arabicSize(reading.size)}rem` }}>
                {item.arabic}
              </p>
              {pronunciationShown() ? <p className={cn("mt-4 text-base leading-relaxed whitespace-pre-line italic", centred)}>{adhkarLatin(item.id, session)}</p> : null}
              {meaning ? (
                <p className={cn("mt-3 text-[0.9375rem] leading-relaxed text-o-muted", centred)} dir="auto">
                  {item.meaning}
                </p>
              ) : null}
              <div className={cn("mt-6 border-t border-o-line pt-3", centred)}>
                {item.virtue ? (
                  <p className="text-[0.875rem] leading-relaxed text-o-accent" dir="auto">
                    {t(item.virtue)}
                  </p>
                ) : null}
                <SourceLine source={item.source} className="mt-1.5" />
              </div>
            </div>
          </Page>
          <p className="sr-only" aria-live="polite">
            {t("{n} of {total}", { n: at + 1, total: items.length })}: {t(item.title)}
          </p>
          <HeldTapsSpoken held={held} />
          <footer className="mx-auto w-full max-w-[42rem] px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onPointerDown={(event) => {
                down.current = event.timeStamp;
              }}
              onClick={tapButton}
              aria-label={
                item.repeat > 1 ? t("{title}, {count} of {total}", { title: t(item.title), count, total: item.repeat }) : done ? t("Next one") : t("I've said it")
              }
              className={cn(
                "flex h-[clamp(4.75rem,15dvh,8rem)] w-full touch-manipulation items-center justify-center rounded-3xl select-none active:opacity-80",
                FOCUS,
                done ? "bg-o-accent text-o-on-accent" : "bg-o-accent-soft"
              )}
            >
              {done ? (
                <span className="flex items-center gap-2.5 text-lg font-medium">
                  <Check className="h-6 w-6" strokeWidth={2.5} />
                  {t("Marked")}
                </span>
              ) : item.repeat === 1 ? (
                <span className="text-lg font-medium">{t("I've said it")}</span>
              ) : (
                <span className="flex items-baseline gap-2 tabular-nums">
                  <span className="text-[2.75rem] leading-none font-medium">{count}</span>
                  <span className="text-base text-o-muted">{t("of {n}", { n: item.repeat })}</span>
                </span>
              )}
            </button>
            <div className="grid grid-cols-[1fr_auto_1fr] pt-1">
              <button type="button" onClick={() => go(at - 1)} disabled={at === 0} className={cn(WORD, "justify-self-start")}>
                {t("Previous")}
              </button>
              <button type="button" onClick={() => undo()} disabled={trail.length === 0 && count === 0} className={WORD}>
                {t("Undo")}
              </button>
              <button type="button" onClick={() => go(at + 1)} className={cn(WORD, "justify-self-end")}>
                {done ? t("Next one") : t("Skip")}
              </button>
            </div>
          </footer>
        </>
      ) : (
        <div className="orbit-fade mx-auto flex min-h-0 w-full max-w-[36rem] flex-1 flex-col overflow-y-auto px-5 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="my-auto" role="status">
            {left.length === 0 ? (
              <div className="text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-o-accent text-o-on-accent">
                  <Check className="h-7 w-7" strokeWidth={2.5} />
                </span>
                <h2 className="mt-5 text-2xl font-medium">{session === "morning" ? t("All morning adhkār are marked") : t("All evening adhkār are marked")}</h2>
              </div>
            ) : (
              <>
                <h2 className="text-2xl font-medium">{tn("One is left", "{n} are left", left.length)}</h2>
                <p className="mt-1 text-[0.9375rem] text-o-muted">{t("Now, or later: Orbit keeps your place.")}</p>
                <ul className="mt-4 border-t border-o-line">
                  {left.map((index) => (
                    <li key={items[index].id} className="border-b border-o-line">
                      <button type="button" onClick={() => go(index)} className={cn("flex min-h-14 w-full items-center justify-between gap-4 py-2 text-start", FOCUS)}>
                        <span className="font-medium">{t(items[index].title)}</span>
                        {items[index].repeat > 1 ? <span className="shrink-0 text-[0.9375rem] text-o-muted tabular-nums">{t("{n} of {total}", { n: said[index], total: items[index].repeat })}</span> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          {wide ? null : (
            <button type="button" onClick={onLeave} className={cn("mt-6 min-h-14 w-full shrink-0 rounded-2xl font-medium", FOCUS, left.length ? "bg-o-surface-2" : "bg-o-accent text-o-on-accent")}>
              {left.length ? t("Later") : t("Done")}
            </button>
          )}
          <div className="mt-1 flex shrink-0 justify-between">
            <button type="button" onClick={() => go(items.length - 1)} className={WORD}>
              {t("Previous")}
            </button>
            {trail.length ? (
              <button type="button" onClick={() => undo()} className={WORD}>
                {t("Undo")}
              </button>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
