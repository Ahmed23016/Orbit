import { useEffect, useRef } from "react";
import { RotateCcw } from "lucide-react";

import { Panel, Segmented } from "@/components/orbit/primitives";
import { todayStamp, useStoredState, vibrate } from "@/hooks/orbit/useStoredState";
import { cn } from "@/lib/utils";
import { isRtl, showEnglishMeanings, t, tRef } from "@/lib/i18n";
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
  source: "Muslim 591",
};

const TAHLIL_100: Phrase = {
  id: "tahlil-100",
  arabic: "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
  latin: "Lā ilāha illā Allāh waḥdahu",
  short: "Tahlīl",
  shortAr: "التهليل",
  meaning: "There is no god but Allah alone, without partner. His is the dominion and His the praise, and He has power over all things. This completes the hundred.",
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
  source: "al-Baqarah 2:255 · an-Nasāʾī",
};

/**
 * The sunnah after the salām, in order: istighfār, "anta s-salām", 33 each of tasbīḥ, taḥmīd and
 * takbīr, the tahlīl that completes the hundred, and Āyat al-Kursī.
 */
const AFTER_PRAYER = [
  { phrase: PHRASES[4], target: 3 },
  { phrase: ANTA_SALAM, target: 1 },
  { phrase: PHRASES[0], target: 33 },
  { phrase: PHRASES[1], target: 33 },
  { phrase: PHRASES[2], target: 33 },
  { phrase: TAHLIL_100, target: 1 },
  { phrase: KURSI, target: 1 },
];

const FREE_TARGETS = [33, 99, 100, 0] as const;

type TasbihStore = { day: string; today: number; total: number };

const RING = 2 * Math.PI * 96;

type FreeTarget = (typeof FREE_TARGETS)[number];

/** Where you are in a count. Kept on the device so leaving the tab or the app loses nothing. */
type TasbihSession = { day: string; mode: "after" | "free"; step: number; count: number; freePhrase: string; freeTarget: FreeTarget };

const freshSession = (): TasbihSession => ({
  day: todayStamp(),
  mode: "after",
  step: 0,
  count: 0,
  freePhrase: PHRASES[3].id,
  freeTarget: 100,
});

/** The last "start after-prayer" request applied; module-level so it survives the tab remounting. */
let appliedStartToken: number | undefined;

export function TasbihCounter({ startToken }: { startToken?: number }) {
  const [stored, setStored, sessionLoaded] = useStoredState<TasbihSession>("orbit:tasbih-session", freshSession());
  // A new day starts a new count (the chosen phrase and target are kept).
  const session: TasbihSession =
    stored.day === todayStamp() ? stored : { ...freshSession(), freePhrase: stored.freePhrase, freeTarget: stored.freeTarget };
  const { mode, step, count, freePhrase, freeTarget } = session;
  const update = (patch: Partial<TasbihSession> | ((current: TasbihSession) => Partial<TasbihSession>)) =>
    setStored((previous) => {
      const base = previous.day === todayStamp() ? previous : { ...freshSession(), freePhrase: previous.freePhrase, freeTarget: previous.freeTarget };
      return { ...base, ...(typeof patch === "function" ? patch(base) : patch), day: todayStamp() };
    });
  const setMode = (value: "after" | "free") => update({ mode: value });
  const setCount = (value: number | ((current: number) => number)) =>
    update((current) => ({ count: typeof value === "function" ? value(current.count) : value }));
  const setFreePhrase = (value: string) => update({ freePhrase: value });
  const setFreeTarget = (value: FreeTarget) => update({ freeTarget: value });
  const [stats, setStats] = useStoredState<TasbihStore>("orbit:tasbih", {
    day: todayStamp(),
    today: 0,
    total: 0,
  });

  const afterDone = mode === "after" && step >= AFTER_PRAYER.length;
  const current =
    mode === "after"
      ? AFTER_PRAYER[Math.min(step, AFTER_PRAYER.length - 1)]
      : { phrase: PHRASES.find((p) => p.id === freePhrase) ?? PHRASES[0], target: freeTarget };
  const target = current.target;
  const progress = afterDone ? 1 : target > 0 ? Math.min(1, count / target) : (count % 33) / 33;
  const todayCount = stats.day === todayStamp() ? stats.today : 0;

  const reset = () => update({ step: 0, count: 0 });

  const tap = () => {
    if (afterDone) {
      reset();
      return;
    }

    const next = count + 1;
    setStats((s) => ({
      day: todayStamp(),
      today: (s.day === todayStamp() ? s.today : 0) + 1,
      total: s.total + 1,
    }));

    if (target > 0 && next >= target) {
      vibrate([30, 60, 30]);
      if (mode === "after") {
        update({ step: step + 1, count: 0 });
      } else {
        setCount(next);
      }
      return;
    }

    vibrate(8);
    setCount(next);
  };

  // Android: count with the volume keys too (up counts, down undoes one), e.g. with the phone in a
  // pocket. A ref keeps the latest tap without re-registering the keys on every count.
  const [volumeCount] = useStoredState<boolean>("orbit:tasbih-volume", true);
  const tapRef = useRef(tap);
  useEffect(() => {
    tapRef.current = tap;
  });
  useEffect(() => {
    if (!volumeCount) return;
    return countWithVolumeKeys((direction) => {
      if (direction === "up") tapRef.current();
      else setCount((value) => Math.max(0, value - 1));
    });
  }, [volumeCount]);

  // Opened from "Start the after-prayer tasbīḥ" on Today: begin the sequence from the top.
  useEffect(() => {
    // Wait for the saved session to load, or loading would overwrite the fresh start.
    if (sessionLoaded && startToken !== undefined && startToken !== appliedStartToken) {
      appliedStartToken = startToken;
      update({ mode: "after", step: 0, count: 0 });
    }
  });

  const shownCount = count;

  return (
    <div className="grid grid-cols-1 gap-4">
      <Segmented
        value={mode}
        onChange={(value) => {
          setMode(value);
          reset();
        }}
        options={[
          { value: "after", label: t("After prayer") },
          { value: "free", label: t("Free dhikr") },
        ]}
      />

      {mode === "free" ? (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {PHRASES.map((phrase) => (
            <button
              key={phrase.id}
              type="button"
              onClick={() => {
                setFreePhrase(phrase.id);
                setCount(0);
              }}
              className={cn(
                "h-9 shrink-0 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition",
                freePhrase === phrase.id ? "bg-o-text text-o-bg" : "bg-o-surface-2 text-o-muted"
              )}
            >
              {phraseName(phrase)}
            </button>
          ))}
        </div>
      ) : (
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="list" aria-label={t("After-prayer steps")}>
          {AFTER_PRAYER.map((item, index) => (
            <button
              key={item.phrase.id}
              type="button"
              role="listitem"
              onClick={() => update({ step: index, count: 0 })}
              aria-current={index === step ? "step" : undefined}
              className={cn(
                "h-8 shrink-0 rounded-full px-3 text-xs font-medium whitespace-nowrap transition",
                index < step
                  ? "bg-o-accent text-o-on-accent"
                  : index === step
                    ? "bg-o-accent-soft text-o-accent ring-1 ring-o-accent/40 ring-inset"
                    : "bg-o-surface-2 text-o-faint"
              )}
            >
              {phraseName(item.phrase)}
              {item.target > 1 ? ` ${item.target}` : ""}
            </button>
          ))}
        </div>
      )}

      <Panel className="flex flex-col items-center px-4 pt-6 pb-5">
        <button
          type="button"
          onClick={tap}
          aria-label={afterDone ? t("Start again") : t("Count {phrase}", { phrase: phraseName(current.phrase) })}
          className="relative grid h-[248px] w-[248px] place-items-center rounded-full transition active:scale-[0.97] active:duration-75"
        >
          <svg viewBox="0 0 220 220" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="110" cy="110" r="96" fill="none" strokeWidth="10" className="stroke-o-surface-2" />
            {progress > 0 ? (
              <circle
                cx="110"
                cy="110"
                r="96"
                fill="none"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${RING * progress} ${RING}`}
                className="stroke-o-accent transition-[stroke-dasharray] duration-200"
              />
            ) : null}
          </svg>
          <span className="absolute inset-6 rounded-full bg-o-accent-soft" />
          <span className="relative flex flex-col items-center px-6 text-center">
            {afterDone ? (
              <>
                <span className="font-arabic text-[1.625rem] leading-snug" dir="rtl" lang="ar">
                  تَقَبَّلَ اللَّهُ
                </span>
                <span className="mt-2 text-sm font-semibold text-o-accent">{t("Complete")}</span>
                <span className="mt-1 text-xs text-o-muted">{t("Tap to start again")}</span>
              </>
            ) : (
              <>
                <span className="font-arabic text-[1.75rem] leading-snug" dir="rtl" lang="ar">
                  {current.phrase.long ? (current.phrase.shortAr ?? "") : current.phrase.arabic}
                </span>
                <span className="mt-1 text-[2.75rem] leading-none font-semibold tracking-tight tabular-nums">
                  {shownCount}
                </span>
                <span className="mt-1 text-xs text-o-muted tabular-nums">
                  {target > 0 ? t("of {n}", { n: target }) : t("no limit")}
                </span>
              </>
            )}
          </span>
        </button>

        <div className="mt-4 w-full text-center">
          {!afterDone && current.phrase.long ? (
            <p className="font-arabic text-xl leading-[1.9]" dir="rtl" lang="ar">
              {current.phrase.arabic}
            </p>
          ) : (
            <div className="text-[0.9375rem] font-semibold">{afterDone ? t("May Allah accept it from you") : phraseName(current.phrase)}</div>
          )}
          {afterDone || showEnglishMeanings() ? (
            <div className="mt-1 text-sm text-o-muted" dir="auto">
              {afterDone ? t("The after-prayer adhkār are complete.") : t(current.phrase.meaning)}
            </div>
          ) : null}
          {!afterDone && current.phrase.source ? (
            <div className="mt-1 text-[0.6875rem] text-o-faint">{tRef(current.phrase.source)}</div>
          ) : null}
          {!afterDone && current.phrase.long ? <div className="mt-1 text-xs text-o-accent">{t("Tap the circle when you've said it")}</div> : null}
        </div>

        <div className="mt-5 flex w-full items-center justify-between gap-3">
          <div className="text-xs text-o-faint tabular-nums">
            {todayCount.toLocaleString()}{" "}{t("today ·")}{" "}{stats.total.toLocaleString()}{" "}{t("all time")}
          </div>
          <div className="flex items-center gap-2">
            {mode === "free" ? (
              <div className="flex rounded-lg bg-o-surface-2 p-0.5">
                {FREE_TARGETS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setFreeTarget(value);
                      setCount(0);
                    }}
                    className={cn(
                      "h-7 rounded-md px-2 text-xs font-medium",
                      freeTarget === value ? "bg-o-surface text-o-text shadow-sm" : "text-o-muted"
                    )}
                  >
                    {value === 0 ? "∞" : value}
                  </button>
                ))}
              </div>
            ) : null}
            <button
              type="button"
              onClick={reset}
              aria-label={t("Reset counter")}
              className="grid h-8 w-8 place-items-center rounded-full bg-o-surface-2 text-o-muted transition active:scale-90"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
