import type { ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { t, tRef } from "@/lib/i18n";
import { gradingText } from "@/lib/orbit/gradings";
import { useNow } from "@/hooks/orbit/useNow";
import { useKept } from "@/hooks/orbit/useScreen";
import { formatCountdown } from "@/lib/orbit/time";

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section
      className={cn(
        "orbit-panel rounded-3xl border border-o-line bg-o-surface shadow-[0_1px_2px_rgba(20,20,40,0.04),0_8px_24px_-12px_rgba(20,20,40,0.08)] dark:shadow-none",
        className
      )}
    >
      {children}
    </section>
  );
}

export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "orbit-label px-1 pb-2 text-xs font-medium uppercase tracking-[0.12em] text-o-faint",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Disclosure({
  title,
  children,
  defaultOpen = false,
  keep = null,
}: {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  /** The name under which the page remembers whether it was open. */
  keep?: string | null;
}) {
  const [touched, setTouched] = useKept<boolean | null>(keep === null ? null : `fold:${keep}`, null);
  const open = touched ?? defaultOpen;
  return (
    <details
      open={open}
      onToggle={(event) => {
        if (event.currentTarget.open !== open) setTouched(event.currentTarget.open);
      }}
      className="group"
    >
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-4 text-base text-o-text">
        {title}
        <ChevronDown className="orbit-chevron h-4 w-4 text-o-faint transition-transform" />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}

const LINE_ROW =
  "flex min-h-14 w-full items-center justify-between gap-4 text-start outline-none focus-visible:ring-2 focus-visible:ring-o-accent active:opacity-70";

/** A plain row that opens in place. What's inside only runs while it is open. */
export function Fold({
  id,
  title,
  value,
  open,
  onToggle,
  children,
}: {
  id?: string;
  title: string;
  /** A short summary at the end of the row. */
  value?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-4 border-b border-o-line">
      <h3>
        <button type="button" onClick={onToggle} aria-expanded={open} className={LINE_ROW}>
          <span className="text-base font-medium">{title}</span>
          {/* Wraps rather than being cut: with the largest text even "Off" didn't fit beside a long title. */}
          <span className="flex items-center gap-2 py-1.5 text-end text-[0.9375rem] text-o-muted">
            <span className="tabular-nums">{value}</span>
            <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} />
          </span>
        </button>
      </h3>
      {open ? <div className="orbit-fade pt-1 pb-6">{children}</div> : null}
    </section>
  );
}

/** The same row, but it goes to another screen. */
export function LinkRow({
  title,
  value,
  whole = false,
  onClick,
}: {
  title: string;
  value?: string;
  /** A short value, such as a count, that is never cut: the title wraps instead. */
  whole?: boolean;
  onClick: () => void;
}) {
  return (
    <div className="border-b border-o-line">
      <button type="button" onClick={onClick} className={LINE_ROW}>
        <span className="text-base font-medium">{title}</span>
        <span className={cn("flex min-w-0 items-center gap-2 text-[0.9375rem] text-o-muted", whole && "shrink-0")}>
          <span className={cn("tabular-nums", whole ? "whitespace-nowrap" : "truncate")}>{value}</span>
          <ChevronRight className="h-4 w-4 shrink-0" />
        </span>
      </button>
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "orbit-touch relative h-7 w-12 shrink-0 rounded-full transition-colors",
        checked ? "bg-o-accent" : "bg-o-surface-2 ring-1 ring-o-line ring-inset"
      )}
    >
      <span
        className={cn(
          "absolute top-1 start-1 h-5 w-5 rounded-full bg-white shadow transition-transform",
          checked && "translate-x-5 rtl:-translate-x-5"
        )}
      />
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  label,
  mark = false,
}: {
  value: T;
  onChange: (value: T) => void;
  /** With an icon, it stands in for the word where the nearest container is narrow. */
  options: Array<{ value: T; label: string; icon?: LucideIcon }>;
  className?: string;
  /** What is chosen here, for screen readers. */
  label?: string;
  /** A tick with the chosen one, where it has to show without colour. */
  mark?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("flex max-w-full overflow-x-auto rounded-xl bg-o-surface-2 p-1 [scrollbar-width:none]", className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "orbit-touch h-9 flex-auto rounded-lg px-1 text-sm min-[360px]:flex-1 min-[360px]:px-2 font-medium whitespace-nowrap transition",
            value === option.value
              ? "bg-o-surface text-o-text shadow-sm"
              : "text-o-muted hover:text-o-text"
          )}
        >
          {mark && value === option.value ? <Check className="me-1 inline h-3.5 w-3.5 align-[-0.125em]" strokeWidth={2.6} /> : null}
          {option.icon ? <option.icon aria-hidden className="inline h-[1.125rem] w-[1.125rem] align-[-0.25em] @min-[21rem]:hidden" /> : null}
          {option.icon ? <span className="@max-[21rem]:sr-only">{t(option.label)}</span> : t(option.label)}
        </button>
      ))}
    </div>
  );
}

/** A labelled row inside a settings-style list. */
export function Row({
  label,
  hint,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-14 items-center justify-between gap-4 px-4 py-2.5", className)}>
      <div className="min-w-0">
        <div className="text-base text-o-text">{label}</div>
        {hint ? <div className="mt-0.5 text-[0.8125rem] leading-snug text-o-muted">{hint}</div> : null}
      </div>
      {children}
    </div>
  );
}

export function NativeSelect<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("relative max-w-[60%]", className)}>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="orbit-touch-field w-full appearance-none truncate bg-o-surface-2 pe-8 ps-3 text-end text-sm text-o-text outline-none focus-visible:ring-2 focus-visible:ring-o-accent"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.label)}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 end-2.5 h-4 w-4 -translate-y-1/2 text-o-faint" />
    </div>
  );
}

/** A friendly empty state: an icon, one sentence and (optionally) one action. */
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-6 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-o-accent-soft text-o-accent">
        <Icon className="h-6 w-6" />
      </span>
      <div className="text-sm font-semibold">{title}</div>
      {body ? <p className="max-w-xs text-xs leading-relaxed text-o-muted">{body}</p> : null}
      {action ? (
        <button
          type="button"
          onClick={action.onClick}
          className="orbit-touch mt-1 h-9 rounded-full bg-o-accent px-4 text-sm font-medium text-o-on-accent transition active:scale-95"
        >
          {action.label}
        </button>
      ) : null}
    </div>
  );
}

/**
 * A countdown that ticks every second on its own, so the screen around it can update far less
 * often (Today re-renders every 15 s instead of every second).
 */
export function LiveCountdown({ target }: { target: Date }) {
  const now = useNow(1000);
  return <>{formatCountdown(target, now)}</>;
}

/** Where a text comes from, and who graded it how. Scholars who differ are both named. */
export function SourceLine({ source, className }: { source: string; className?: string }) {
  const grading = gradingText(source);
  return (
    <p className={cn("text-[0.8125rem] leading-relaxed text-o-muted", className)} dir="auto">
      {tRef(source)}
      {grading ? <span className="block">{grading}</span> : null}
    </p>
  );
}
