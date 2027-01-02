import { lazy, Suspense, useEffect, useRef, useState } from "react";

import { AdhkarList } from "@/components/orbit/AdhkarList";
import { AdhkarReader, TEXT_LINK } from "@/components/orbit/AdhkarReader";
import type { HorizonLook } from "@/components/orbit/HorizonHero";
import { QadaCounter } from "@/components/orbit/QadaCounter";
import { QuietHero, type Setting } from "@/components/orbit/QuietHero";
import { TasbihCounter } from "@/components/orbit/TasbihCounter";
import type { ToolKey, ToolsContext } from "@/components/orbit/Tools";
import { NowCard, PartList, QuietLine, WorshipHome, type PartRow } from "@/components/orbit/WorshipHome";
import { useNow } from "@/hooks/orbit/useNow";
import { useWide } from "@/hooks/orbit/useScene";
import { useStoredState, worshipStamp } from "@/hooks/orbit/useStoredState";
import { t } from "@/lib/i18n";
import { adhkarFor, type AdhkarSession } from "@/lib/orbit/adhkar";
import { countsOn, type AdhkarStore } from "@/lib/orbit/adhkarCount";
import { DEFAULT_READING, leftOf, saidOf, type Reading } from "@/lib/orbit/adhkarPlace";
import { EMPTY_QADA, type QadaStore } from "@/lib/orbit/qada";
import { FARD_KEYS, getPrayerTimeline, prayerLabel, type FardKey } from "@/lib/orbit/schedule";
import type { SettingsPatch } from "@/lib/orbit/settings";
import { AFTER_STEPS, afterState, freshTasbih, type TasbihSession } from "@/lib/orbit/tasbihSession";
import { appToday, formatClock, getDateInTimeZone } from "@/lib/orbit/time";
import { worshipNow } from "@/lib/orbit/worshipNow";
import { PART_TITLES, type WorshipPart } from "@/lib/orbit/worshipSearch";
import { cn } from "@/lib/utils";
import { useBackHandler } from "@/services/native";

const DuaList = lazy(() => import("@/components/orbit/Knowledge").then((m) => ({ default: m.DuaList })));
const ToolsHub = lazy(() => import("@/components/orbit/Tools").then((m) => ({ default: m.ToolsHub })));
const NamesList = lazy(() => import("@/components/orbit/Knowledge").then((m) => ({ default: m.NamesList })));

const clock = () => Date.now();

/** "home" shows what fits now. */
export type PracticeSection = "home" | WorshipPart;

/** The adhkār someone asked for: from an alert, Today, the card or the search. */
export type AdhkarAsked = { session: AdhkarSession; /** The one that was looked for. */ place?: number };

/**
 * Worship. It opens with what fits this moment, one search and a list of everything; each part opens as
 * its own page. On a wide screen the list stays at the side.
 */
export function PracticeView({
  look,
  onSkyAtTop,
  setting,
  section,
  onSectionChange,
  adhkarAsked,
  onAskAdhkar,
  adhkarNow,
  marked = null,
  onUpdate,
  tools,
  initialTool,
  simple = false,
  tasbihStart = 0,
}: {
  look: HorizonLook;
  onSkyAtTop?: (atTop: boolean) => void;
  setting: Setting;
  section: PracticeSection;
  onSectionChange: (section: PracticeSection) => void;
  /** Null for the ones that fit the time of day. */
  adhkarAsked: AdhkarAsked | null;
  onAskAdhkar: (asked: AdhkarAsked | null) => void;
  adhkarNow: () => AdhkarSession;
  /** The prayer that was just marked in its own time, and when. */
  marked?: { prayer: FardKey; at: number } | null;
  onUpdate: (patch: SettingsPatch) => void;
  tools?: ToolsContext;
  /** Opens this tool straight away. */
  initialTool?: ToolKey | null;
  /** Simple mode hides the tools. */
  simple?: boolean;
  /** Changes when Today starts the after-prayer sequence, so it begins from the first step. */
  tasbihStart?: number;
}) {
  const wide = useWide();
  const now = useNow(30000);
  const [adhkar, , adhkarLoaded] = useStoredState<AdhkarStore>("orbit:adhkar", { day: "", counts: {} });
  const [tasbih, , tasbihLoaded] = useStoredState<TasbihSession>("orbit:tasbih-session", freshTasbih(worshipStamp()));
  const [favourites] = useStoredState<string[]>("orbit:dua-favourites", []);
  const [learned] = useStoredState<number[]>("orbit:names-learned", []);
  const [qada] = useStoredState<QadaStore>("orbit:qada", EMPTY_QADA);
  const owed = FARD_KEYS.reduce((sum, key) => sum + (qada.owed[key] ?? 0), 0);
  const [reading, setReading, readingLoaded] = useStoredState<Reading>("orbit:reading", DEFAULT_READING);
  const [query, setQuery] = useState("");
  /** Starts the steps after the prayer from the top, like `tasbihStart`. */
  const [again, setAgain] = useState(0);

  const isHome = section === "home";
  const leave = () => onSectionChange("home");
  useBackHandler(isHome ? (query ? () => setQuery("") : null) : wide ? null : leave);

  // A part starts at its top; coming back, the first screen is where it was left.
  const shown = useRef(section);
  const homeAt = useRef(0);
  const open = (next: PracticeSection) => {
    if (isHome) homeAt.current = window.scrollY;
    onSectionChange(next);
  };
  // The page with every dhikr goes to the one that was looked for by itself.
  const lookedFor = section === "adhkar" && reading.list && adhkarAsked?.place !== undefined;
  useEffect(() => {
    if (shown.current === section) return;
    shown.current = section;
    if (lookedFor) return;
    window.scrollTo({ top: section === "home" ? homeAt.current : 0 });
  }, [section, lookedFor]);

  // Reading has no sky, so the status bar follows the page.
  const reads = section === "adhkar" && !reading.list;
  useEffect(() => {
    if (reads && !wide) onSkyAtTop?.(false);
  }, [reads, wide, onSkyAtTop]);

  const day = worshipStamp();
  const today = getDateInTimeZone(now, setting.timeZone);
  const progress = (session: AdhkarSession) => {
    const items = adhkarFor(session);
    const said = saidOf(countsOn(adhkar, day), session, items);
    const left = leftOf(items, said).length;
    return {
      begun: said.some((count) => count > 0),
      done: left === 0,
      said: items.length - left,
      total: items.length,
      parts: items.map(({ repeat }, index) => said[index] / repeat),
    };
  };
  const sets = { morning: progress("morning"), evening: progress("evening") };
  // Said before the prayer was marked counts too, so it is measured from the start of the prayer.
  const running = getPrayerTimeline(now, today, setting.calc).current;
  const since = marked && running.key !== marked.prayer ? marked.at : running.time.getTime();
  const after = afterState(tasbih, day, marked ? Math.min(since, marked.at) : since);

  const openAdhkar = (asked: AdhkarAsked) => {
    onAskAdhkar(asked);
    open("adhkar");
  };
  const openAfter = () => {
    // What is left of an earlier prayer isn't the place to go on.
    if (!after.begun) setAgain(clock());
    open("after");
  };

  const session = adhkarNow();
  const fits = worshipNow({ now, today, calc: setting.calc, hijriMethod: setting.hijriMethod, hijriAdjustment: setting.hijriAdjustment, marked, after, adhkar: sets });
  const nowBlock =
    fits.kind === "after" ? (
      <NowCard
        title={t("After {prayer}", { prayer: prayerLabel(fits.prayer, today) })}
        line={after.begun ? t("Step {n} of {total}", { n: after.step + 1, total: AFTER_STEPS }) : t("The tasbīḥ, in {n} steps", { n: AFTER_STEPS })}
        begun={after.begun}
        parts={Array.from({ length: AFTER_STEPS }, (_, index) => (index < after.step ? 1 : 0))}
        onClick={openAfter}
      />
    ) : fits.kind === "adhkar" ? (
      <NowCard
        title={fits.session === "morning" ? t("Morning adhkār") : t("Evening adhkār")}
        line={
          sets[fits.session].begun
            ? t("{n} of {total} marked", { n: sets[fits.session].said, total: sets[fits.session].total })
            : t("{n} adhkār", { n: sets[fits.session].total })
        }
        begun={sets[fits.session].begun}
        parts={sets[fits.session].parts}
        onClick={() => openAdhkar({ session: fits.session })}
      />
    ) : (
      <QuietLine complete={fits.complete} evening={fits.evening ? formatClock(fits.evening, setting.timeZone, tools?.hour12) : null} />
    );

  const set = sets[session];
  const name = session === "morning" ? t("Morning") : t("Evening");
  const values: Record<WorshipPart, string> = {
    adhkar: set.done
      ? session === "morning"
        ? t("Morning, all marked")
        : t("Evening, all marked")
      : set.begun
        ? // The numbers stay together when the line breaks.
          `${name}${t(", ")}${t("{n} of {total}", { n: set.said, total: set.total }).replaceAll(" ", "\u00a0")}`
        : name,
    after: t("{n} steps", { n: AFTER_STEPS }),
    duas: favourites.length ? t("By occasion, and your favourites") : t("By occasion"),
    tasbih: t("Your own count"),
    qada: owed > 0 ? t("{n} left", { n: owed }) : t("Nothing left"),
    names: t("{n}/99 learned", { n: learned.length }),
    more: t("Zakāt, eclipses, mosques"),
  };
  const rows: PartRow[] = (Object.keys(PART_TITLES) as WorshipPart[])
    .filter((part) => !(simple && part === "more" && section !== "more"))
    .map((part) => ({ part, value: values[part], active: part === section }));
  const openPart = (part: WorshipPart) => {
    if (part === "adhkar") openAdhkar({ session });
    else if (part === "after") openAfter();
    else open(part);
  };
  const title = isHome ? t("Worship") : t(PART_TITLES[section]);

  const home = (
    // What was counted decides what comes first; until that is read, nothing jumps into view.
    <div className={adhkarLoaded && tasbihLoaded ? undefined : "invisible"}>
      <WorshipHome now={nowBlock} query={query} onQuery={setQuery} session={session} rows={rows} onOpenPart={openPart} onOpenAdhkar={(which, place) => openAdhkar({ session: which, place })}>
        {wide ? null : (
          <nav aria-label={t("Worship")} className="mt-2 pb-4">
            <PartList rows={rows} onOpen={openPart} />
          </nav>
        )}
      </WorshipHome>
    </div>
  );

  const asked = adhkarAsked?.session ?? session;
  const place = adhkarAsked?.place ?? null;
  const content = (
    <Suspense fallback={null}>
      {section === "adhkar" ? (
        reading.list ? (
          <>
            <button type="button" onClick={() => setReading({ ...reading, list: false })} className={cn(TEXT_LINK, "mb-3")}>
              {t("Read one at a time")}
            </button>
            <AdhkarList key={`${asked}:${place}`} initialSession={asked} initialPlace={place} />
          </>
        ) : (
          // Keyed by what was asked for, not by the time of day: at Asr nobody is taken out of the morning's.
          <AdhkarReader
            key={adhkarAsked ? `${asked}:${place}` : "now"}
            initialSession={asked}
            initialPlace={place}
            sessionNow={adhkarNow}
            reading={reading}
            onReading={setReading}
            onPronunciation={(showPronunciation) => onUpdate({ showPronunciation })}
            onMeanings={(showMeanings) => onUpdate({ showMeanings })}
            onLeave={leave}
            wide={wide}
            ready={readingLoaded}
          />
        )
      ) : null}
      {section === "duas" ? <DuaList /> : null}
      {section === "names" ? <NamesList today={appToday()} /> : null}
      {section === "qada" ? (
        <QadaCounter hijriMethod={setting.hijriMethod} hijriAdjustment={setting.hijriAdjustment} />
      ) : null}
      {section === "more" && tools ? <ToolsHub {...tools} initialTool={initialTool} /> : null}
    </Suspense>
  );
  const counter =
    section === "after" || section === "tasbih" ? (
      <TasbihCounter
        key={section}
        mode={section === "after" ? "after" : "free"}
        title={title}
        onBack={wide ? undefined : leave}
        look={look}
        onSkyAtTop={onSkyAtTop}
        setting={setting}
        startToken={section === "after" ? Math.max(again, tasbihStart) || undefined : undefined}
      />
    ) : null;

  if (wide) {
    return (
      <div className="orbit-fade grid min-h-dvh grid-cols-[minmax(20rem,30rem)_1fr] ps-[max(0px,calc(50%-44rem))]">
        <div className="order-2 min-w-0">
          {counter ?? (
            <div className="orbit-flat max-w-[46rem] pt-[6.75rem] pe-11">
              <h1 className="mb-6 text-[2.75rem] leading-none font-medium tracking-[-0.03em]">{title}</h1>
              {isHome ? home : content}
            </div>
          )}
        </div>
        <nav aria-label={t("Worship")} className="order-1 ps-11 pt-[6.75rem]">
          <button
            type="button"
            aria-current={isHome ? "page" : undefined}
            onClick={leave}
            className={cn(
              "block min-h-11 w-full py-3 text-start text-[1.1875rem] font-medium outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70",
              isHome && "text-o-accent",
            )}
          >
            {t("Now")}
          </button>
          <PartList rows={rows} onOpen={openPart} />
        </nav>
      </div>
    );
  }
  return (
    <div className="orbit-fade flex flex-col">
      {counter ??
        (reads ? (
          content
        ) : isHome ? (
          <>
            <QuietHero low look={look} onSkyAtTop={onSkyAtTop} setting={setting} title={title} />
            <div className="px-[1.375rem] pt-4">{home}</div>
          </>
        ) : (
          <>
            <QuietHero look={look} onSkyAtTop={onSkyAtTop} setting={setting} title={title} back={{ label: t("Worship"), onClick: leave }} />
            <div className="orbit-page orbit-flat pt-2">{content}</div>
          </>
        ))}
    </div>
  );
}
