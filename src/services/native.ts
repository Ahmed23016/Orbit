import { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

import { setBarColors } from "@/services/nativeBridge";

const isNative = () => Capacitor.isNativePlatform();

/* ---------- Back button ---------- */

// Open overlays (sheets, full-screen views) register here; the newest one closes first.
const backStack: Array<{ close: () => void }> = [];

/**
 * Lets the Android back button (and Escape on the web) close an overlay instead of leaving the app.
 * Pass `null` while the overlay is closed.
 */
export function useBackHandler(close: (() => void) | null) {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });

  const open = close !== null;
  useEffect(() => {
    if (!open) return;
    const entry = { close: () => latest.current?.() };
    backStack.push(entry);
    return () => {
      const index = backStack.lastIndexOf(entry);
      if (index >= 0) backStack.splice(index, 1);
    };
  }, [open]);
}

/** Closes the newest overlay. Returns false when nothing was open. */
export function closeTopOverlay() {
  const top = backStack[backStack.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

/**
 * Wires the hardware back button: close an overlay, else run `fallback` (e.g. go back to Today),
 * else send the app to the background like other Android apps do. On the web Escape does the same, but it
 * never leaves a first page: `fallback` is told which of the two it is.
 */
export function installBackButton(fallback: (escape: boolean) => boolean) {
  if (!isNative()) {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && (closeTopOverlay() || fallback(true))) event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }

  const handle = App.addListener("backButton", () => {
    if (closeTopOverlay() || fallback(false)) return;
    void App.minimizeApp().catch(() => App.exitApp());
  });
  return () => {
    void handle.then((h) => h.remove()).catch(() => {});
  };
}

/* ---------- Haptics ---------- */

/**
 * One haptic call for the whole app. Small numbers are a light tick, larger ones a firmer tap and
 * patterns a "done" pulse. Native haptics also work on iPhone, where `navigator.vibrate` does not.
 */
export function haptic(pattern: number | number[]) {
  if (isNative()) {
    const run = Array.isArray(pattern)
      ? Haptics.notification({ type: NotificationType.Success })
      : pattern <= 10
        ? Haptics.impact({ style: ImpactStyle.Light })
        : Haptics.impact({ style: ImpactStyle.Medium });
    void run.catch(() => {});
    return;
  }
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Not supported.
  }
}

/* ---------- Status bar & splash ---------- */

export function applyNativeTheme(theme: "dark" | "light", background: string, bottom: string) {
  if (!isNative()) return;
  // Style.Dark = light text for a dark background.
  void StatusBar.setStyle({ style: theme === "dark" ? Style.Dark : Style.Light }).catch(() => {});
  if (Capacitor.getPlatform() === "android") {
    // The status bar takes the palette's background, so it blends into the app.
    void StatusBar.setBackgroundColor({ color: background }).catch(() => {});
    // Android 15 and up ignores that; there the app paints the strips itself.
    setBarColors(background, bottom);
  }
}

let splashHidden = false;

/** Hides the launch screen once the first real frame is on screen. */
export function hideSplash() {
  if (splashHidden || !isNative()) return;
  splashHidden = true;
  requestAnimationFrame(() => {
    void SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {});
  });
}
