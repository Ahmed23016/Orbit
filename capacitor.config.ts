import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.orbit.prayertimes",
  appName: "Orbit",
  webDir: "dist",
  bundledWebRuntime: false,
  // Dark like the app's sky, so the web view never flashes white while it loads.
  backgroundColor: "#0b0d12",
  server: {
    androidScheme: "https",
  },
  plugins: {
    // Tops up prayer alerts about twice a day so they keep coming even if the app isn't opened
    // (see public/runners/background.js and saveBackgroundPlan in prayerNotifications.ts).
    BackgroundRunner: {
      label: "com.orbit.prayertimes.background",
      src: "runners/background.js",
      event: "topUp",
      repeat: true,
      interval: 720,
      autoStart: true,
    },
    SplashScreen: {
      // Hidden from JS once settings have loaded (see hideSplash); main.tsx has a fallback timer.
      launchAutoHide: false,
      backgroundColor: "#0b0d12",
      showSpinner: false,
    },
  },
};

export default config;
