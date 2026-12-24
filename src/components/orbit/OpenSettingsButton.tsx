import { t } from "@/lib/i18n";
import { canOpenAppSettings, openAppSettings, type SettingsScreen } from "@/services/nativeBridge";
import { cn } from "@/lib/utils";

/**
 * After "no" to a permission the phone doesn't ask again: this opens Orbit's page in the phone's
 * settings, where it can still be allowed. Renders nothing in a browser, which has no such page.
 */
export function OpenSettingsButton({ screen = "app", className }: { screen?: SettingsScreen; className?: string }) {
  if (!canOpenAppSettings()) return null;
  return (
    <button
      type="button"
      onClick={() => openAppSettings(screen)}
      className={cn(
        "orbit-touch inline-flex h-10 items-center justify-self-start rounded-[0.625rem] bg-o-accent-soft px-3.5 text-sm font-medium text-o-accent outline-none transition focus-visible:ring-2 focus-visible:ring-o-accent active:scale-95",
        className
      )}
    >
      {t("Open phone settings")}
    </button>
  );
}
