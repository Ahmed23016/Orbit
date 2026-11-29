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

// .tsx (components) can't be stripped by Node: compile them with the project's TypeScript.
let ts = null;
export async function load(url, context, nextLoad) {
  if (url.startsWith("file:") && url.endsWith(".tsx")) {
    ts ??= (await import("typescript")).default;
    const { readFile } = await import("node:fs/promises");
    const source = await readFile(fileURLToPath(url), "utf8");
    const output = ts.transpileModule(source, {
      fileName: fileURLToPath(url),
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        verbatimModuleSyntax: false,
      },
    });
    return { format: "module", source: output.outputText, shortCircuit: true };
  }
  return nextLoad(url, context);
}

if (!globalThis.__orbitResolverRegistered) {
  globalThis.__orbitResolverRegistered = true;
  register(import.meta.url, pathToFileURL("./"));
}
