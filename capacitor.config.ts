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
  android: {
    // Every plugin except the background runner: Android plans two months of alerts itself. The runner
    // read their times in the wrong time zone and asked for the location in the background.
    includePlugins: [
      "@capacitor/app",
      "@capacitor/geolocation",
      "@capacitor/haptics",
      "@capacitor/local-notifications",
      "@capacitor/preferences",
      "@capacitor/splash-screen",
      "@capacitor/status-bar",
    ],
  },
  plugins: {
    LocalNotifications: {
      smallIcon: "ic_stat_orbit",
      iconColor: "#e3bd72",
    },
    // iOS only: adds the alerts that don't fit in the phone's own list, whenever iOS lets it run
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
