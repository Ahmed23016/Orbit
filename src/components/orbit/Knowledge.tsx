import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, BookOpenText, Check, ChevronRight, Copy, Search, Share2, X } from "lucide-react";

import { Disclosure, Panel, SectionLabel, SourceLine } from "@/components/orbit/primitives";
import { showToast } from "@/components/orbit/Toast";
import { useModal } from "@/hooks/orbit/useModal";
import { useKept, useScreen } from "@/hooks/orbit/useScreen";
import { useStoredState, vibrate } from "@/hooks/orbit/useStoredState";
import { DUA_GROUPS, NAME_DETAILS, NAMES, nameFor, reminderFor, type Dua } from "@/lib/orbit/knowledge";
import { guideFor } from "@/lib/orbit/prayerGuide";
import { isJumuah, prayerLabel, type PrayerKey } from "@/lib/orbit/schedule";
import { formatClock } from "@/lib/orbit/time";
import type { PrayerQuality } from "@/lib/orbit/trackerStats";
import { cn } from "@/lib/utils";
import { canShareText, shareText } from "@/services/backup";
import { useBackHandler } from "@/services/native";
import { DUA_LATIN } from "@/lib/orbit/pronunciation";
import { isRtl, nameMeaning, pronunciationShown, showEnglishMeanings, t, tRef } from "@/lib/i18n";
import { gradingText } from "@/lib/orbit/gradings";
import { searchDuas } from "@/lib/orbit/duaSearch";

function Arabic({ children, className }: { children: string; className?: string }) {
  return (
    <p className={cn("font-arabic text-[1.3125rem] leading-[1.9] text-o-text", className)} dir="rtl" lang="ar">
      {children}
    </p>
  );
}

/* ---------- Prayer detail sheet ---------- */

/** What is recorded about a prayer, and how to change it. Null `value`: nothing yet. */
export type PrayerRecord = {
  value: PrayerQuality | "no" | null;
  /** Its time is over: then "not prayed" is an answer, and it can have been late. */
  over: boolean;
  paused: boolean;
  onSet: (value: PrayerQuality | "no") => void;
};

function RecordChoice({ record, prayer, day }: { record: PrayerRecord; prayer: PrayerKey; day: Date }) {
  const { value, over, paused, onSet } = record;
  const options: Array<[PrayerQuality | "no", string]> = isJumuah(prayer, day)
    ? // Always in congregation and in its time.
      [["ontime", t("Prayed")], ["no", over ? t("Not prayed") : t("Not marked")]]
    : [
        ["ontime", t("On time")],
        ["jamaah", t("In jamāʿah")],
        ...(over || value === "late" ? ([["late", t("Late")]] as Array<[PrayerQuality, string]>) : []),
        ["no", over ? t("Not prayed") : t("Not marked")],
      ];
  return (
    <>
      <SectionLabel className="mt-5">{t("Your record")}</SectionLabel>
      <div role="group" aria-label={t("Your record")} className="flex flex-wrap gap-2">
        {options.map(([option, label]) => {
          const chosen = value === option || (option === "no" && value === null && !over);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={chosen}
              onClick={() => {
                vibrate(8);
                onSet(option);
              }}
              className={cn(
                "orbit-touch min-h-10 rounded-[0.625rem] px-3.5 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent active:scale-95",
                chosen ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-text"
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
      {paused && (value === null || value === "no") ? <p className="mt-2 text-sm text-o-muted">{t("Your prayers are paused here, so nothing is asked or owed.")}</p> : null}
    </>
  );
}

export function PrayerSheet({
  prayer,
  day,
  start,
  end,
  timeZone,
  hour12,
  record,
  onClose,
}: {
  prayer: PrayerKey;
  day: Date;
  start: Date;
  end?: Date;
  timeZone: string;
  hour12: boolean;
  /** Leave out while its time hasn't come, or when prayers aren't tracked. */
  record?: PrayerRecord;
  onClose: () => void;
}) {
  useBackHandler(onClose);
  const guide = guideFor(prayer, day);
  // Swipe down to close, like a native sheet.
  const [drag, setDrag] = useState(0);
  const dragStart = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const clock = (date: Date) => formatClock(date, timeZone, hour12);

  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModal(dialogRef, closeRef);

  return (
    <div ref={dialogRef} className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={prayerLabel(prayer, day)}>
      <button type="button" aria-label={t("Close")} onClick={onClose} className="orbit-fade absolute inset-0 bg-black/50" />
      <div
        className="orbit-sheet relative max-h-[86vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-o-line bg-o-bg px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+24px)] shadow-2xl"
        style={{ transform: drag ? `translateY(${drag}px)` : undefined, transition: dragging ? "none" : "transform 0.25s cubic-bezier(0.2, 0.9, 0.3, 1)" }}
        onTouchStart={(event) => {
          // Only from the top of the sheet's content, so scrolling up inside it still works.
          dragStart.current = event.currentTarget.scrollTop <= 0 ? event.touches[0].clientY : null;
        }}
        onTouchMove={(event) => {
          if (dragStart.current === null) return;
          const distance = event.touches[0].clientY - dragStart.current;
          setDragging(distance > 0);
          setDrag(Math.max(0, distance));
        }}
        onTouchEnd={() => {
          setDragging(false);
          dragStart.current = null;
          if (drag > 110) onClose();
          else setDrag(0);
        }}
        onTouchCancel={() => {
          // A call, or the edge of the screen: nobody let go of it.
          setDragging(false);
          dragStart.current = null;
          setDrag(0);
        }}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-o-line" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{prayerLabel(prayer, day)}</h2>
            <p className="mt-0.5 text-sm text-o-muted tabular-nums">
              {clock(start)}
              {end ? ` – ${clock(end)}` : ""}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("Close")}
            className="orbit-touch grid h-9 w-9 place-items-center rounded-full bg-o-surface-2 text-o-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {record && prayer !== "sunrise" ? <RecordChoice record={record} prayer={prayer} day={day} /> : null}

        {guide.rakahs ? (
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {(
              [
                [t("Sunnah before"), guide.rakahs.before],
                [t("Farḍ"), guide.rakahs.fard],
                [t("Sunnah after"), guide.rakahs.after],
              ] as const
            ).map(([label, count], index) => (
              <div
                key={label}
                className={cn(
                  "rounded-2xl px-2 py-3",
                  index === 1 ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2"
                )}
              >
                <div className="text-2xl font-semibold tabular-nums">{count || "–"}</div>
                <div className={cn("mt-0.5 text-[0.6875rem]", index === 1 ? "opacity-80" : "text-o-muted")}>{label}</div>
              </div>
            ))}
          </div>
        ) : null}
        {guide.rakahs?.note ? <p className="mt-2 text-xs leading-relaxed text-o-muted" dir="auto">{t(guide.rakahs.note)}</p> : null}

        <SectionLabel className="mt-5">{t("Its time")}</SectionLabel>
        <p className="text-sm leading-relaxed" dir="auto">{t(guide.window)}</p>
        <ul className="mt-2 grid gap-1.5">
          {guide.notes.map((note) => (
            <li key={note} dir="auto" className="flex gap-2 text-sm leading-relaxed text-o-muted">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-o-accent" />
              {t(note)}
            </li>
          ))}
        </ul>

        <SectionLabel className="mt-5">{t("Virtue")}</SectionLabel>
        <Panel className="p-4">
          <Arabic>{guide.virtue.arabic}</Arabic>
          {showEnglishMeanings() ? (<p className="mt-2 text-sm leading-relaxed text-o-muted" dir="auto">“{guide.virtue.meaning}”</p>) : null}
          <SourceLine source={guide.virtue.source} className="mt-2" />
        </Panel>
      </div>
    </div>
  );
}

/* ---------- Daily reminder on Today ---------- */

export function DailyReminderCard({ day, onOpenNames }: { day: Date; onOpenNames: () => void }) {
  const reminder = useMemo(() => reminderFor(day), [day]);
  const name = useMemo(() => nameFor(day), [day]);

  return (
    <Panel className="overflow-hidden">
      <div className="px-5 pt-4">
        <div className="flex items-center gap-2 text-xs font-medium tracking-[0.12em] text-o-faint uppercase">
          <BookOpenText className="h-3.5 w-3.5" />
          {reminder.kind === "ayah" ? t("Today's āyah") : t("Today's ḥadīth")}
        </div>
        <Arabic className="mt-3">{reminder.arabic}</Arabic>
        {showEnglishMeanings() ? (<p className="mt-2 text-[0.9375rem] leading-relaxed" dir="auto">{reminder.meaning}</p>) : null}
        <SourceLine source={reminder.source} className="mt-1.5 pb-4" />
      </div>
      <button
        type="button"
        onClick={onOpenNames}
        className="flex w-full items-center gap-3 border-t border-o-line px-5 py-3 text-start transition active:bg-o-surface-2"
      >
        <span className="font-arabic text-2xl leading-none text-o-accent" dir="rtl" lang="ar">
          {name.arabic}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">
            {isRtl() ? (
              nameMeaning(name.index, name.meaning)
            ) : (
              <>
                {name.name} <span className="font-normal text-o-muted">· {name.meaning}</span>
              </>
            )}
          </span>
          <span className="block text-[0.6875rem] text-o-faint">{t("Name of the day · {n} of 99", { n: name.index + 1 })}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-o-faint" />
      </button>
    </Panel>
  );
}

/* ---------- Everyday duʿāʾs ---------- */

const DUA_BUTTON =
  "orbit-touch flex min-h-10 items-center gap-1.5 rounded-[0.625rem] bg-o-surface-2 px-3 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent active:scale-95";

function DuaRow({
  dua,
  favourite,
  onFavourite,
  defaultOpen = false,
  keep,
}: {
  dua: Dua;
  favourite: boolean;
  onFavourite: () => void;
  /** The name under which the page remembers whether it was open. */
  keep?: string;
  defaultOpen?: boolean;
}) {
  // What is shown is what is copied.
  const text = [
    dua.arabic,
    pronunciationShown() ? DUA_LATIN[dua.id] : "",
    showEnglishMeanings() ? dua.meaning : "",
    [tRef(dua.source), gradingText(dua.source)].filter(Boolean).join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      showToast({ text: t("Copied") });
    } catch {
      showToast({ text: t("Couldn't copy it here.") });
    }
  };
  return (
    <Disclosure title={t(dua.title)} defaultOpen={defaultOpen} keep={keep}>
      <Arabic>{dua.arabic}</Arabic>
      {pronunciationShown() ? <p className="mt-2 text-[1rem] leading-relaxed italic">{DUA_LATIN[dua.id]}</p> : null}
      {showEnglishMeanings() ? <p className="mt-2 text-[0.9375rem] leading-relaxed text-o-muted" dir="auto">{dua.meaning}</p> : null}
      {dua.note ? <p className="mt-2 text-[0.875rem] leading-relaxed text-o-muted" dir="auto">{t(dua.note)}</p> : null}
      <SourceLine source={dua.source} className="mt-2" />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" aria-pressed={favourite} onClick={onFavourite} className={cn(DUA_BUTTON, favourite && "text-o-accent")}>
          <Bookmark className="h-4 w-4" fill={favourite ? "currentColor" : "none"} />
          {t("Favourite")}
        </button>
        <button type="button" onClick={() => void copy()} className={DUA_BUTTON}>
          <Copy className="h-4 w-4" />
          {t("Copy")}
        </button>
        {canShareText() ? (
          <button type="button" onClick={() => void shareText(text, t(dua.title))} className={DUA_BUTTON}>
            <Share2 className="h-4 w-4" />
            {t("Share")}
          </button>
        ) : null}
      </div>
    </Disclosure>
  );
}

function useDuaFavourites() {
  const [favourites, setFavourites] = useStoredState<string[]>("orbit:dua-favourites", []);
  const toggle = (id: string) => {
    const before = favourites;
    const has = before.includes(id);
    setFavourites(has ? before.filter((item) => item !== id) : [...before, id]);
    showToast({
      text: has ? t("Taken out of your favourites") : t("Added to your favourites, at the top"),
      actionLabel: t("Undo"),
      onAction: () => setFavourites(before),
    });
  };
  return { favourites, toggle };
}

/** The duʿāʾs found by the search of Worship. */
export function DuaHits({ duas }: { duas: Dua[] }) {
  const { favourites, toggle } = useDuaFavourites();
  return (
    <Panel className="orbit-flat divide-y divide-o-line overflow-hidden">
      {duas.map((dua) => (
        <DuaRow key={dua.id} dua={dua} favourite={favourites.includes(dua.id)} onFavourite={() => toggle(dua.id)} />
      ))}
    </Panel>
  );
}

export function DuaList() {
  const { favourites, toggle } = useDuaFavourites();
  const all = DUA_GROUPS.flatMap((group) => group.duas);
  // One that is taken out stays in the list while the page is open, so the next one doesn't come under the finger.
  const [listed, setListed] = useState<string[]>([]);
  const added = favourites.filter((id) => !listed.includes(id));
  if (added.length > 0) setListed([...listed, ...added]);
  const saved = listed.flatMap((id) => all.find((dua) => dua.id === id) ?? []);
  const [query, setQuery] = useKept("query", "");
  useBackHandler(query ? () => setQuery("") : null);
  const q = query.trim();
  const groups = searchDuas(q, t);

  return (
    <div className="grid grid-cols-1 gap-7">
      <label className="flex h-11 items-center gap-2 rounded-xl bg-o-surface-2 px-3.5">
        <Search className="h-4 w-4 shrink-0 text-o-faint" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("Search: sleep, travel, rain…")}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-o-faint"
        />
      </label>

      {groups.length === 0 ? <p className="px-1 text-sm text-o-muted">{t("No duʿāʾ matches “{query}”.", { query })}</p> : null}

      {!q && saved.length > 0 ? (
        <div>
          <SectionLabel>{t("Your favourites")}</SectionLabel>
          <Panel className="divide-y divide-o-line overflow-hidden">
            {saved.map((dua) => (
              <DuaRow key={dua.id} keep={`saved-${dua.id}`} dua={dua} favourite={favourites.includes(dua.id)} onFavourite={() => toggle(dua.id)} />
            ))}
          </Panel>
        </div>
      ) : null}

      {groups.map((group) => (
        <div key={group.id}>
          <SectionLabel>{t(group.title)}</SectionLabel>
          <Panel className="divide-y divide-o-line overflow-hidden">
            {group.duas.map((dua) => (
              <DuaRow
                key={`${dua.id}-${q.length > 0}`}
                keep={`${dua.id}-${q.length > 0}`}
                dua={dua}
                defaultOpen={q.length > 0}
                favourite={favourites.includes(dua.id)}
                onFavourite={() => toggle(dua.id)}
              />
            ))}
          </Panel>
        </div>
      ))}
      <p className="text-[0.8125rem] leading-relaxed text-o-muted">
        {t("A selection from Ḥiṣn al-Muslim. Translations give the meaning, not a word-for-word rendering.")}
      </p>
    </div>
  );
}

/* ---------- The 99 Names ---------- */

function NameExplanation({ index }: { index: number }) {
  const detail = NAME_DETAILS[index];
  if (!detail) return null;
  return (
    <div className="grid gap-3 text-[0.9375rem] leading-relaxed">
      {showEnglishMeanings() ? (
        <>
          <p dir="auto">{detail.about}</p>
          <div>
            <div className="font-medium">{t("Living by it")}</div>
            <p className="mt-0.5 text-o-muted" dir="auto">{detail.live}</p>
          </div>
        </>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-o-muted">
        <span>
          {t("Root")}{" "}
          <span className="font-arabic text-sm text-o-muted" dir="rtl" lang="ar">
            {detail.root}
          </span>
        </span>
        {detail.ref ? <span>{tRef(detail.ref)}</span> : null}
      </div>
    </div>
  );
}

export function NamesList({ today, atToday = false }: { today: Date; /** Asked for today's Name: it comes into view. */ atToday?: boolean }) {
  const todays = nameFor(today).index;
  const [learned, setLearned] = useStoredState<number[]>("orbit:names-learned", []);
  // Opening one leaves the others as they are: closing one above it would pull it from under the finger.
  const [open, setOpen] = useKept<number[]>("open", [todays]);
  const returning = useScreen()?.returning;

  useEffect(() => {
    if (atToday && !returning) document.getElementById(`name-${todays}`)?.scrollIntoView({ block: "center" });
  }, [atToday, returning, todays]);

  const toggleLearned = (index: number) => {
    const has = learned.includes(index);
    vibrate(has ? 8 : [12, 30, 12]);
    setLearned(has ? learned.filter((value) => value !== index) : [...learned, index].sort((a, b) => a - b));
  };

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex items-center justify-between text-[0.9375rem] text-o-muted">
        <span>
          {t("{n}/99 learned", { n: learned.length })}
        </span>
        <span>{t("Tap a Name to open it")}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-o-surface-2">
        <div
          className="h-full rounded-full bg-o-accent transition-[width] duration-500"
          style={{ width: `${(learned.length / 99) * 100}%` }}
        />
      </div>

      <Panel className="divide-y divide-o-line overflow-hidden">
        {NAMES.map((name, index) => {
          const isLearned = learned.includes(index);
          const isToday = index === todays;
          return (
            <div key={name.name} id={`name-${index}`} className={"scroll-mt-24"}>
              <button
                type="button"
                onClick={() => setOpen(open.includes(index) ? open.filter((other) => other !== index) : [...open, index])}
                className="flex w-full items-center gap-3 py-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-o-accent"
                aria-expanded={open.includes(index)}
              >
                <span className="w-6 shrink-0 text-[0.8125rem] text-o-muted tabular-nums">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-medium">
                    {isRtl() ? nameMeaning(index, name.meaning) : name.name}
                    {isToday ? <span className="ms-2 text-[0.6875rem] font-normal text-o-accent">{t("Today")}</span> : null}
                  </span>
                  {isRtl() ? null : <span className="block text-[0.875rem] leading-snug text-o-muted">{name.meaning}</span>}
                </span>
                <span className="font-arabic text-[1.375rem] leading-none text-o-accent" dir="rtl" lang="ar">
                  {name.arabic}
                </span>
                {isLearned ? <Check className="h-4 w-4 shrink-0 text-o-accent" strokeWidth={3} /> : null}
              </button>
              {open.includes(index) ? (
                <div className="grid gap-3 pb-5 ps-9">
                  <NameExplanation index={index} />
                  <button
                    type="button"
                    onClick={() => toggleLearned(index)}
                    className={cn(
                      "orbit-touch h-10 justify-self-start rounded-xl px-3.5 text-[0.9375rem] font-medium transition active:scale-95",
                      isLearned ? "bg-o-accent text-o-on-accent" : "bg-o-surface-2 text-o-muted"
                    )}
                  >
                    {isLearned ? t("Learned ✓") : t("Mark as learned")}
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}
      </Panel>
      <p className="text-[0.8125rem] leading-relaxed text-o-muted">
        {t("“Allah has ninety-nine Names; whoever preserves them will enter Paradise.” al-Bukhārī 2736, Muslim 2677. The list follows the order commonly recited.")}
      </p>
    </div>
  );
}
