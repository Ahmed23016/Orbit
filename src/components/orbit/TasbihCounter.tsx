import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { ChevronLeft, Minus, RotateCcw } from "lucide-react";

import { BeadScene } from "@/components/orbit/BeadScene";
import { CountHeld, HeldTapsSpoken, HeldTapsText } from "@/components/orbit/HeldTaps";
import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { PlaceAndDate, type Setting } from "@/components/orbit/QuietHero";
import { useNow } from "@/hooks/orbit/useNow";
import { useSize, useSkyAtTop, useWide } from "@/hooks/orbit/useScene";
import { SourceLine } from "@/components/orbit/primitives";
import { showToast } from "@/components/orbit/Toast";
import { worshipStamp, useStoredState, vibrate } from "@/hooks/orbit/useStoredState";
import { beadsFor, skyAt } from "@/lib/orbit/horizon";
import { countHeldTaps, heldHere, oneBack, runAt, tapAfter, undoBatch, type AfterChange, type AfterRun } from "@/lib/orbit/afterTaps";
import { readsSlowly } from "@/lib/orbit/stepGuard";
import { AFTER_TARGETS, freshTasbih, inMode, tally, undoStartOver, untally, withAfterPlace, type TasbihMode, type TasbihSession, type TasbihStore } from "@/lib/orbit/tasbihSession";
import { cn } from "@/lib/utils";
import { isRtl, showEnglishMeanings, t, tn } from "@/lib/i18n";
import { countWithVolumeKeys } from "@/services/nativeBridge";

type Phrase = {
  id: string;
  arabic: string;
  latin: string;
  meaning: string;
  /** For long texts: a short name for the step chips (English, Arabic) and the full text shown below. */
  short?: string;
  shortAr?: string;
  long?: boolean;
  source?: string;
};

const PHRASES: Phrase[] = [
  { id: "subhan", arabic: "سُبْحَانَ اللَّهِ", latin: "SubḥānAllāh", meaning: "Glory be to Allah" },
  { id: "hamd", arabic: "الْحَمْدُ لِلَّهِ", latin: "Alḥamdulillāh", meaning: "All praise is for Allah" },
  { id: "akbar", arabic: "اللَّهُ أَكْبَرُ", latin: "Allāhu akbar", meaning: "Allah is the Greatest" },
  { id: "tahlil", arabic: "لَا إِلَهَ إِلَّا اللَّهُ", latin: "Lā ilāha illā Allāh", meaning: "There is no god but Allah" },
  { id: "istighfar", arabic: "أَسْتَغْفِرُ اللَّهَ", latin: "Astaghfirullāh", meaning: "I seek Allah's forgiveness" },
  {
    id: "salawat",
    arabic: "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ",
    latin: "Allāhumma ṣalli ʿalā Muḥammad",
    meaning: "O Allah, send blessings upon Muhammad",
  },
];

/** The phrase as the interface reads it: Arabic script in Arabic, transliteration otherwise. */
const phraseName = (phrase: Phrase) => (isRtl() ? (phrase.shortAr ?? phrase.arabic) : (phrase.short ?? phrase.latin));

const ANTA_SALAM: Phrase = {
  id: "salam",
  arabic: "اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ",
  latin: "Allāhumma anta s-salām",
  short: "Anta s-salām",
  shortAr: "أنت السلام",
  meaning: "O Allah, You are Peace and from You is peace. Blessed are You, Owner of majesty and honour.",
  long: true,
  source: "Muslim 591, 592",
};

const TAHLIL_100: Phrase = {
  id: "tahlil-100",
  arabic: "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
  latin: "Lā ilāha illā Allāh waḥdahu",
  short: "Tahlīl",
  shortAr: "التهليل",
  meaning:
    "There is no god but Allah alone, without partner. His is the dominion and His the praise, and He has power over all things. This completes the hundred.",
  long: true,
  source: "Muslim 597",
};

const KURSI: Phrase = {
  id: "kursi",
  arabic:
    "اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ",
  latin: "Āyat al-Kursī",
  short: "Āyat al-Kursī",
  shortAr: "آية الكرسي",
  meaning: "Whoever recites it after every prescribed prayer, nothing stands between him and Paradise but death.",
  long: true,
  source: "al-Baqarah 2:255 · an-Nasāʾī (al-Kubrā) 9848",
};

/**
 * The sunnah after the salām, in order: istighfār, "anta s-salām", 33 each of tasbīḥ, taḥmīd and
 * takbīr, the tahlīl that completes the hundred, and Āyat al-Kursī.
 */
const AFTER_PRAYER = [PHRASES[4], ANTA_SALAM, PHRASES[0], PHRASES[1], PHRASES[2], TAHLIL_100, KURSI].map((phrase, index) => ({
  phrase,
  target: AFTER_TARGETS[index],
}));

const FREE_TARGETS = [33, 99, 100, 0];

/** A dhikr someone added themselves. `target` 0 counts without a limit. */
type OwnPhrase = { id: string; text: string; target: number };
const MAX_OWN = 20;
const HAS_ARABIC = /[\u0600-\u06FF]/;
const ownToPhrase = ({ id, text }: OwnPhrase): Phrase => ({ id, arabic: text, latin: text, meaning: "", long: text.length > 40 });
const clip = (text: string) => (text.length > 24 ? `${text.slice(0, 23)}…` : text);

/** Adding or changing a dhikr of your own. */
function OwnForm({ own, onSave, onRemove, onCancel }: { own: OwnPhrase | null; onSave: (text: string, target: number) => void; onRemove: () => void; onCancel: () => void }) {
  const [text, setText] = useState(own?.text ?? "");
  const [target, setTarget] = useState(own?.target ? String(own.target) : "");
  const field =
    "w-full rounded-xl bg-o-surface-2 px-3.5 text-base text-o-text outline-none placeholder:text-o-faint focus-visible:ring-2 focus-visible:ring-o-accent";
  return (
    <form
      className="mx-auto mt-4 grid max-w-2xl gap-3 text-start"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) onSave(text.trim(), Number(target || 0));
      }}
    >
      <label className="grid gap-1 text-[0.875rem] text-o-muted">
        {t("Your own dhikr")}
        <textarea rows={2} maxLength={300} dir="auto" value={text} onChange={(event) => setText(event.target.value)} className={cn(field, "py-2.5")} />
      </label>
      <label className="grid gap-1 text-[0.875rem] text-o-muted">
        {t("How many times (empty for no limit)")}
        <input
          inputMode="numeric"
          value={target}
          onChange={(event) => setTarget(event.target.value.replace(/[^0-9]/g, "").slice(0, 5))}
          className={cn(field, "h-11")}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!text.trim()} className="orbit-touch min-h-10 rounded-[0.625rem] bg-o-accent px-3.5 text-sm font-medium text-o-on-accent disabled:opacity-40">
          {t("Save")}
        </button>
        <button type="button" onClick={onCancel} className="orbit-touch min-h-10 rounded-[0.625rem] bg-o-surface-2 px-3.5 text-sm font-medium">
          {t("Cancel")}
        </button>
        {own ? (
          <button type="button" onClick={onRemove} className="orbit-touch min-h-10 px-3.5 text-sm font-medium text-o-muted">
            {t("Remove")}
          </button>
        ) : null}
      </div>
    </form>
  );
}

const clock = () => Date.now();
/** For the time between taps: the same clock as `event.timeStamp`. */
const tick = () => performance.now();

/** The last "start after-prayer" request applied; module-level so it survives the tab remounting. */
let appliedStartToken: number | undefined;
/** Takes the Undo of counted held taps away. Module-level: it can still be there when the counter is opened again. */
let withdraw: (() => void) | undefined;
const offerUndo = (toast: Parameters<typeof showToast>[0]) => {
  withdraw = showToast(toast);
};
const withdrawUndo = () => {
  withdraw?.();
  withdraw = undefined;
};

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-o-accent";

export function TasbihCounter({
  mode,
  title,
  onBack,
  backLabel,
  look,
  onSkyAtTop,
  setting,
  startToken,
}: {
  /** The steps after the prayer, or a count of your own. */
  mode: TasbihMode;
  title: string;
  /** The way back on a phone; a wide screen has the menu. */
  onBack?: () => void;
  /** What Back leads to, if that isn't Worship. */
  backLabel?: string;
  look: HorizonLook;
  onSkyAtTop?: (atTop: boolean) => void;
  setting: Setting;
  startToken?: number;
}) {
  const [ref, { width, height }] = useSize({ width: 375, height: 440 });
  useSkyAtTop(ref, onSkyAtTop);
  const wide = useWide();
  const now = useNow(60000);
  const [stored, setStored, sessionLoaded, changeSession] = useStoredState<TasbihSession>("orbit:tasbih-session", freshTasbih(worshipStamp()));
  // A new day starts a new count (the chosen phrase and target are kept).
  const ofToday = (kept: TasbihSession) =>
    inMode(kept.day === worshipStamp() ? kept : { ...freshTasbih(worshipStamp()), freePhrase: kept.freePhrase, freeTarget: kept.freeTarget }, mode);
  const session = ofToday(stored);
  const { step, count, freePhrase, freeTarget } = session;
  const update = (patch: Partial<TasbihSession> | ((current: TasbihSession) => Partial<TasbihSession>)) =>
    setStored((previous) => {
      const base = ofToday(previous);
      return {
        ...base,
        ...(typeof patch === "function" ? patch(base) : patch),
        ...(mode === "after" ? { afterAt: clock() } : {}),
      };
    });
  const setCount = (value: number | ((current: number) => number)) =>
    update((current) => ({ count: typeof value === "function" ? value(current.count) : value }));
  const [stats, setStats, , changeStats] = useStoredState<TasbihStore>("orbit:tasbih", {
    day: worshipStamp(),
    today: 0,
    total: 0,
  });

  const [own, setOwn, , changeOwn] = useStoredState<OwnPhrase[]>("orbit:tasbih-own", []);
  const phrases = [...PHRASES, ...own.map(ownToPhrase)];
  const currentOwn = own.find((item) => item.id === freePhrase);
  // The form is open for a new dhikr ("new") or for the one with this id.
  const [editing, setEditing] = useState<string | null>(null);
  const targets = FREE_TARGETS.includes(freeTarget) ? FREE_TARGETS : [freeTarget, ...FREE_TARGETS];

  const afterDone = mode === "after" && step >= AFTER_PRAYER.length;
  const current =
    mode === "after"
      ? AFTER_PRAYER[Math.min(step, AFTER_PRAYER.length - 1)]
      : { phrase: phrases.find((p) => p.id === freePhrase) ?? PHRASES[0], target: freeTarget };
  const target = current.target;
  const todayCount = stats.day === worshipStamp() ? stats.today : 0;

  // Taps that run on after a finished step: held for the next one, not counted. Only as long as the count
  // is where they left it.
  const [kept, setRun] = useState<AfterRun | null>(null);
  const run = runAt(kept, session.day, session);
  const held = mode === "after" ? heldHere(run) : 0;
  const countStats = (by: number) => setStats((s) => tally(s, worshipStamp(), by));
  // Undo can come after more taps, so it asks where the count is by then.
  const latestRun = useRef(run);
  useEffect(() => {
    latestRun.current = run;
    // Nothing left that it could take back by itself: then it isn't offered any more.
    if (mode !== "after" || !sessionLoaded || run.batch) return;
    withdrawUndo();
  });

  /** Starting over loses a count that may have taken a while, so it can be taken back. */
  const startOver = (patch: Partial<TasbihSession>) => {
    const before = session;
    const beforeRun = { ...run, batch: null };
    update({ count: 0, ...patch });
    setRun(null);
    const inSequence = before.mode === "after" && before.step > 0;
    // Held taps are lost with it as well, also when nothing was counted yet.
    if (before.count === 0 && held === 0 && !(inSequence && patch.step === 0)) return;
    showToast({
      text: t("Counter started over"),
      actionLabel: t("Undo"),
      onAction: () => {
        changeSession((now) => undoStartOver(before, now));
        // What was held there is offered again, if the count is back where it was.
        setRun(beforeRun);
      },
    });
  };
  const reset = () => startOver({ step: 0 });

  const saveOwn = (text: string, wanted: number) => {
    const id = editing === "new" || !editing ? `own-${clock()}` : editing;
    const item = { id, text, target: wanted };
    setOwn((list) => (list.some((other) => other.id === id) ? list.map((other) => (other.id === id ? item : other)) : [...list, item]));
    setEditing(null);
    if (id === freePhrase) update({ freeTarget: wanted });
    else startOver({ freePhrase: id, freeTarget: wanted });
  };
  const removeOwn = () => {
    const before = session;
    const index = own.findIndex((item) => item.id === editing);
    const removed = own[index];
    setOwn(own.filter((item) => item.id !== editing));
    update({ freePhrase: PHRASES[3].id, freeTarget: 100, count: 0 });
    setEditing(null);
    showToast({
      text: t("Dhikr removed"),
      actionLabel: t("Undo"),
      onAction: () => {
        if (removed) changeOwn((now) => (now.some(({ id }) => id === removed.id) ? now : [...now.slice(0, index), removed, ...now.slice(index)]));
        changeSession((now) => undoStartOver(before, now));
      },
    });
  };

  /** Saves what a tap or one back did in the steps after the prayer. */
  const apply = ({ run: next, by }: AfterChange) => {
    setRun({ ...next, day: by === 0 ? next.day : worshipStamp() });
    if (by === 0) return;
    update({ step: next.place.step, count: next.place.count });
    countStats(by);
    vibrate(next.place.step > step ? [30, 60, 30] : 8);
  };

  /** One tap too many: one back, also across the end of a step. */
  const takeBack = () => {
    if (mode === "after") return apply(oneBack(run));
    if (count === 0) return;
    vibrate(8);
    setCount((value) => Math.max(0, value - 1));
    countStats(-1);
  };

  /** `at` is the moment of the tap, `began` when the finger went down. */
  const tap = (at = tick(), began = at) => {
    // All of them are marked: nothing left to count. "Start again" is a button of its own.
    if (afterDone) return;
    if (mode === "free") {
      const next = count + 1;
      countStats(1);
      vibrate(target > 0 && next >= target ? [30, 60, 30] : 8);
      setCount(next);
      return;
    }
    apply(tapAfter(run, { at, began, slow: readsSlowly(target, current.phrase.arabic) }));
  };

  const countHeld = () => {
    const counted = countHeldTaps(run, tick());
    if (counted.by === 0) return;
    apply(counted);
    offerUndo({
      text: tn("One more counted", "{n} more counted", counted.by),
      actionLabel: t("Undo"),
      onAction: () => {
        const back = undoBatch(latestRun.current);
        if (back.by === 0) return;
        changeSession((now) => (now.day === back.run.day ? { ...withAfterPlace(now, back.run.place), afterAt: clock() } : now));
        changeStats((now) => untally(now, back.day, -back.by));
        setRun(back.run);
      },
    });
  };

  // Where the finger went down: a press that began on the finished step isn't for the next one.
  const down = useRef<number | undefined>(undefined);
  const tapSky = (event: MouseEvent) => {
    tap(event.timeStamp, event.detail > 0 ? down.current : undefined);
    down.current = undefined;
  };

  // Android: count with the volume keys too (up counts, down undoes one), e.g. with the phone in a
  // pocket. A ref keeps the latest tap without re-registering the keys on every count.
  const [volumeCount] = useStoredState<boolean>("orbit:tasbih-volume", true);
  const tapRef = useRef(tap);
  useEffect(() => {
    tapRef.current = tap;
  });
  const undoRef = useRef(() => {});
  useEffect(() => {
    undoRef.current = takeBack;
  });
  useEffect(() => {
    if (!volumeCount) return;
    return countWithVolumeKeys((direction) => {
      // At once: of several quick presses each has to see the count of the one before.
      flushSync(() => {
        if (direction === "up") tapRef.current();
        else undoRef.current();
      });
    });
  }, [volumeCount]);

  // On a computer the space bar counts, unless a button or field has the focus and uses it itself.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      if (event.target instanceof Element && event.target.closest("button, a, input, select, textarea, summary"))
        return;
      event.preventDefault();
      tapRef.current(event.timeStamp);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Opened after a prayer: begin the sequence from the top.
  useEffect(() => {
    // Wait for the saved session to load, or loading would overwrite the fresh start.
    if (sessionLoaded && startToken !== undefined && startToken !== appliedStartToken) {
      appliedStartToken = startToken;
      update({ step: 0, count: 0 });
    }
  });

  // The step you are at stays in view as the row moves on.
  const showStep = useCallback((element: HTMLButtonElement | null) => {
    const row = element?.parentElement;
    if (element && row) row.scrollLeft += element.getBoundingClientRect().left - row.getBoundingClientRect().left - 60;
  }, []);

  const plain = look.style === "plain";
  const horizon = height - (wide ? 44 : 30);
  const top = wide ? 176 : 116;
  const { beads, counted } = afterDone ? { beads: 33, counted: 33 } : beadsFor(count, target);
  const phrase = current.phrase;
  /** Said once: then a number says nothing. */
  const once = mode === "after" && target === 1;
  const next = mode === "after" && !afterDone ? AFTER_PRAYER[step + 1] : undefined;
  const chip = "orbit-touch h-10 shrink-0 rounded-xl px-3.5 text-[0.9375rem] whitespace-nowrap transition";

  return (
    // Another dhikr starts at its beginning: the page doesn't scroll along with a longer text.
    <div data-own-place>
      <section
        ref={ref}
        className={cn(
          "orbit-horizon relative h-[27.5rem] touch-manipulation overflow-hidden select-none lg:h-[36rem]",
          plain ? "text-o-text" : "text-white",
        )}
      >
        <BeadScene
          look={look}
          sky={skyAt(now, setting.latitude, setting.longitude)}
          width={width}
          height={height}
          horizon={horizon}
          top={top}
          radius={Math.min(width * 0.42, wide ? 330 : 210)}
          beads={beads}
          counted={counted}
          scale={wide ? 1.35 : 1}
        />
        {/* The whole sky counts, until there is nothing left to count. */}
        {afterDone ? null : (
          <button
            type="button"
            onPointerDown={(event) => {
              down.current = event.timeStamp;
            }}
            onClick={tapSky}
            aria-label={once ? `${phraseName(phrase)}: ${t("I've said it")}` : t("Count {phrase}", { phrase: phraseName(phrase) })}
            className="absolute inset-0 h-full w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-inset"
          />
        )}
                <div className="orbit-page pointer-events-none relative flex flex-wrap items-start justify-between gap-x-4 text-[0.9375rem]">
          <div className="flex min-h-11 items-center">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label={backLabel ?? t("Worship")}
                className="pointer-events-auto -ms-3 grid h-11 w-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-current active:opacity-70"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : null}
            <h1 className="text-lg font-medium">{title}</h1>
          </div>
          {wide ? (
            <PlaceAndDate setting={setting} now={now} className="pt-2.5" />
          ) : mode === "after" && !afterDone ? (
            <p className="pt-2.5 whitespace-nowrap tabular-nums">
              {t("Step {n} of {total}", { n: step + 1, total: AFTER_PRAYER.length })}
            </p>
          ) : null}
          <HeldTapsText held={held} className="basis-full text-center" />
        </div>
        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-x-0 flex -translate-y-1/2 flex-col items-center px-6 text-center"
          style={{ top: horizon - (horizon - top) * 0.52 }}
        >
          {afterDone ? (
            <span className="font-arabic text-[2.25rem] leading-snug" dir="rtl" lang="ar">
              تَقَبَّلَ اللَّهُ
            </span>
          ) : once ? (
            <span className="text-[1.625rem] font-medium lg:text-[2.25rem]">
              <span className="sr-only">{phraseName(phrase)}: </span>
              {t("I've said it")}
            </span>
          ) : (
            <>
              {mode === "after" ? <span className="sr-only">{phraseName(phrase)}</span> : null}
              <span className="text-[5.25rem] leading-none font-medium tracking-[-0.04em] tabular-nums lg:text-[8rem]">
                {count}
              </span>
              <span className="mt-1.5 text-[1.0625rem] tabular-nums lg:text-[1.25rem]">
                {target > 0 ? t("of {n}", { n: target }) : t("no limit")}
              </span>
            </>
          )}
        </div>
      </section>

      <div className="orbit-page pt-3 lg:pt-2">
        <div className="mx-auto max-w-2xl text-center">
          {afterDone || (currentOwn && mode === "free" && !HAS_ARABIC.test(phrase.arabic)) ? null : (
            <p
              className={cn(
                "font-arabic",
                phrase.long ? "text-[1.375rem] leading-[1.95]" : "text-[2.25rem] leading-snug lg:text-[2.75rem]",
              )}
              dir="rtl"
              lang="ar"
            >
              {phrase.arabic}
            </p>
          )}
          {afterDone || (mode === "free" && currentOwn ? !HAS_ARABIC.test(phrase.arabic) : !isRtl()) ? (
            <p className="mt-2 text-[1.0625rem] font-medium" dir="auto">
              {afterDone ? t("May Allah accept it from you") : phraseName(phrase)}
            </p>
          ) : null}
          {afterDone || (showEnglishMeanings() && phrase.meaning) ? (
            <p className="mt-1 text-[0.9375rem] leading-relaxed text-o-muted" dir="auto">
              {afterDone ? t("All the adhkār after the prayer are marked.") : t(phrase.meaning)}
            </p>
          ) : null}
          {!afterDone && phrase.source ? (
            <SourceLine source={phrase.source} className="mt-1" />
          ) : null}
          {afterDone ? (
            <button type="button" onClick={reset} className={cn("mt-5 min-h-12 rounded-2xl bg-o-surface-2 px-6 font-medium", FOCUS)}>
              {t("Start again")}
            </button>
          ) : (
            // Counting the extra taps is offered in the place of the hint, which keeps its room: nothing moves.
            <div className="mt-1.5 grid min-h-11 items-center text-[0.9375rem] text-o-muted">
              <p className={cn("col-start-1 row-start-1", held > 0 && !once && "invisible")}>
                {phrase.long
                  ? t("Tap the sky when you've said it.")
                  : wide
                    ? t("Click the sky or press space to count.")
                    : t("Tap the sky to count.")}
                {next ? ` ${t("Next: {name}", { name: phraseName(next.phrase) })}` : ""}
              </p>
              {held > 0 && !once ? <CountHeld alone onCount={countHeld} className="col-start-1 row-start-1 justify-self-center px-3" /> : null}
            </div>
          )}
          <HeldTapsSpoken held={held} />
        </div>

        <div
          className="-mx-[1.375rem] mt-5 flex gap-2 overflow-x-auto px-[1.375rem] py-0.5 [scrollbar-width:none] lg:mx-auto lg:max-w-2xl lg:flex-wrap lg:justify-center lg:px-0"
          role="group"
          aria-label={mode === "after" ? t("After-prayer steps") : t("Tasbīḥ")}
        >
          {mode === "after"
            ? AFTER_PRAYER.map((item, index) => (
                <button
                  key={item.phrase.id}
                  ref={index === step ? showStep : undefined}
                  type="button"
                  onClick={() => {
                    if (index !== step) startOver({ step: index });
                  }}
                  aria-current={index === step ? "step" : undefined}
                  className={cn(
                    chip,
                    FOCUS,
                    index === step
                      ? "bg-o-accent font-medium text-o-on-accent"
                      : index < step
                        ? "bg-o-accent-soft text-o-accent"
                        : "bg-o-surface-2 text-o-text",
                  )}
                >
                  {phraseName(item.phrase)}
                  {item.target > 1 ? ` ${item.target}` : ""}
                </button>
              ))
            : phrases.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={freePhrase === item.id}
                  onClick={() => {
                    if (freePhrase === item.id) return;
                    const mine = own.find((other) => other.id === item.id);
                    setEditing(null);
                    startOver({ freePhrase: item.id, ...(mine ? { freeTarget: mine.target } : {}) });
                  }}
                  className={cn(
                    chip,
                    FOCUS,
                    freePhrase === item.id ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-text",
                  )}
                >
                  {clip(phraseName(item))}
                </button>
              ))}
          {mode === "free" && own.length < MAX_OWN ? (
            <button type="button" onClick={() => setEditing("new")} className={cn(chip, FOCUS, "text-o-accent")}>
              {t("Add your own")}
            </button>
          ) : null}
        </div>
        {mode === "free" && editing ? (
          <OwnForm
            key={editing}
            own={own.find((item) => item.id === editing) ?? null}
            onSave={saveOwn}
            onRemove={removeOwn}
            onCancel={() => setEditing(null)}
          />
        ) : mode === "free" && currentOwn ? (
          <div className="mt-2 text-center">
            <button type="button" onClick={() => setEditing(currentOwn.id)} className={cn("orbit-touch min-h-10 rounded-lg px-2 text-sm font-medium text-o-accent", FOCUS)}>
              {t("Change this dhikr")}
            </button>
          </div>
        ) : null}

        <div className="mx-auto mt-4 flex max-w-2xl flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[0.9375rem] text-o-muted">
          <p className="tabular-nums">
            {todayCount.toLocaleString()} {t("today ·")} {stats.total.toLocaleString()} {t("all time")}
          </p>
          <div className="-me-2 flex max-w-full flex-wrap items-center">
            {mode === "free"
              ? targets.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={freeTarget === value}
                    aria-label={value === 0 ? t("no limit") : t("of {n}", { n: value })}
                    onClick={() => {
                      // A new target keeps the count: you may want to go on past it.
                      update({ freeTarget: value });
                    }}
                    className={cn(
                      "h-11 min-w-10 rounded-lg px-1.5 tabular-nums",
                      FOCUS,
                      freeTarget === value && "font-semibold text-o-accent",
                    )}
                  >
                    {value === 0 ? "∞" : value}
                  </button>
                ))
              : null}
            <button
              type="button"
              onClick={takeBack}
              disabled={count === 0 && (mode === "free" || step === 0)}
              aria-label={t("Take back one")}
              className={cn("grid h-11 w-11 place-items-center rounded-full active:scale-90 disabled:opacity-30", FOCUS)}
            >
              <Minus className="h-[1.125rem] w-[1.125rem]" />
            </button>
            <button
              type="button"
              onClick={reset}
              aria-label={t("Reset counter")}
              className={cn("grid h-11 w-11 place-items-center rounded-full active:scale-90", FOCUS)}
            >
              <RotateCcw className="h-[1.125rem] w-[1.125rem]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
