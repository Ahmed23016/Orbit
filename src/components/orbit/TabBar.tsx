import { CalendarDays, Compass, HandHeart, Settings2, Sun, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

export type TabKey = "today" | "calendar" | "practice" | "qibla" | "settings";

const TABS: Array<{ key: TabKey; label: string; icon: LucideIcon }> = [
  { key: "today", label: "Today", icon: Sun },
  { key: "calendar", label: "Calendar", icon: CalendarDays },
  { key: "practice", label: "Worship", icon: HandHeart },
  { key: "qibla", label: "Qibla", icon: Compass },
  { key: "settings", label: "Settings", icon: Settings2 },
];

/** The main menu: along the bottom on a phone, along the top (words only) on a wide screen. */
export function TabBar({
  value,
  onChange,
  overSky = false,
}: {
  value: TabKey;
  onChange: (tab: TabKey) => void;
  /** Today's sky is behind the menu on a wide screen, so its words are white. */
  overSky?: boolean;
}) {
  return (
    <nav data-tab-bar aria-label={t("Main")} className="orbit-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-o-line lg:pointer-events-none lg:absolute lg:top-0 lg:bottom-auto lg:border-0">
      <div className="mx-auto grid max-w-xl grid-cols-5 px-1 pt-1 lg:flex lg:max-w-none lg:gap-1 lg:ps-[max(2rem,calc(50%-42rem))] lg:pt-6 lg:*:pointer-events-auto">
        {TABS.map(({ key, label, icon: Icon }) => {
          const active = key === value;

          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors",
                "outline-none focus-visible:ring-2 focus-visible:ring-current lg:h-11 lg:rounded-lg lg:px-3 lg:text-base",
                active ? "text-o-text lg:font-semibold" : "text-o-faint hover:text-o-muted lg:font-normal",
                overSky && "lg:text-white lg:hover:text-white"
              )}
            >
              <span
                className={cn(
                  "grid h-8 w-12 place-items-center rounded-full transition-all duration-300 lg:hidden",
                  active ? "bg-o-accent-soft text-o-accent" : "group-active:scale-90"
                )}
              >
                <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.2 : 1.8} />
              </span>
              {t(label)}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
