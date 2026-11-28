// Lets Node run the app's TypeScript directly: resolves extensionless relative imports and the
// "@/" alias (both handled by Vite in the app) to the .ts files on disk.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { register } from "node:module";

const srcDir = new URL("../src/", import.meta.url);

export async function resolve(specifier, context, nextResolve) {
  let target = null;
  if (specifier.startsWith("@/")) {
    target = new URL(specifier.slice(2), srcDir);
  } else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL) {
    target = new URL(specifier, context.parentURL);
  }

  if (target && !/\.[cm]?[jt]sx?$/.test(target.pathname)) {
    for (const extension of [".ts", ".tsx", "/index.ts"]) {
      const candidate = new URL(target.href + extension);
      if (existsSync(fileURLToPath(candidate))) {
        return nextResolve(candidate.href, context);
      }
    }
  }
  return nextResolve(specifier, context);
}

if (!globalThis.__orbitResolverRegistered) {
  globalThis.__orbitResolverRegistered = true;
  register(import.meta.url, pathToFileURL("./"));
}
