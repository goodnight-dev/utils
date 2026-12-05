// Resolve hook for `pnpm bench`, which runs benchmarks with Vite's module runner
// turned off (see vitest.bench.config.ts).
//
// Why it exists: the module runner wraps every module export in a getter, so a
// benchmark measures a getter call on every use of an imported binding —
// including calls between shipped modules, such as `kebabCase` into
// `toDelimitedCase`. Native `import` has no such wrapper, and Node runs the
// TypeScript sources directly by stripping types. But this repo's relative
// imports are extensionless (`'./kebab-case'`), which native ESM resolution
// rejects. This hook retries such a specifier with `.ts` appended, and does
// nothing else.
//
// Scoped tightly: it only rewrites a relative, extensionless specifier imported
// from a `.ts` file, and only after the default resolution has already failed,
// so dependencies and anything that resolves on its own are untouched.
//
// See docs/adr/0003-substantiating-performance-claims.md.

import { registerHooks } from 'node:module';

const RELATIVE = /^\.{1,2}\//u;
const HAS_EXTENSION = /\.[cm]?[jt]s$/u;

// Vitest imports test files with a cache-busting query (`?vitest=…`), so test
// the URL's path, not the whole URL.
const isTypeScriptFile = (url) =>
  url !== undefined && new URL(url).pathname.endsWith('.ts');

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (
        error?.code === 'ERR_MODULE_NOT_FOUND' &&
        isTypeScriptFile(context.parentURL) &&
        RELATIVE.test(specifier) &&
        !HAS_EXTENSION.test(specifier)
      ) {
        return nextResolve(`${specifier}.ts`, context);
      }
      throw error;
    }
  },
});
