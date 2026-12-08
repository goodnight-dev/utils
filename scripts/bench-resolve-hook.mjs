// Module hooks for `pnpm bench`, which runs benchmarks with Vite's module runner
// turned off (see vitest.bench.config.ts). Each hook makes the TypeScript
// sources run the way a consumer's bundle of them runs, and does nothing else.
//
// Resolve: the module runner wraps every module export in a getter, so a
// benchmark measures a getter call on every use of an imported binding —
// including calls between shipped modules, such as `kebabCase` into
// `toDelimitedCase`. Native `import` has no such wrapper, and Node runs the
// TypeScript sources directly by stripping types. But this repo's relative
// imports are extensionless (`'./kebab-case'`), which native ESM resolution
// rejects. The hook retries such a specifier with `.ts` appended. It only
// rewrites a relative, extensionless specifier imported from a `.ts` file, and
// only after the default resolution has already failed, so dependencies and
// anything that resolves on its own are untouched.
//
// Load: a package's repo-only `code-points.ts` holds named numbers and nothing
// else. tsdown inlines every import from it, so the shipped scanners compare
// against literals. Run natively, each use of an imported constant is instead a
// load that V8 does not fold: 6% slower in `camelCase` and 16% in `tokenize`,
// enough to reorder `tokenize`'s table. The hook does what tsdown does: it
// drops the import and writes each value in place of its name, so the
// benchmarks run the comparisons the bundle ships. It touches only modules that
// import from `./code-points`, and in those `no-shadow` leaves no other binding
// a name could refer to.
//
// See docs/adr/0003-substantiating-performance-claims.md and
// docs/adr/0004-named-constants.md.

import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

const RELATIVE = /^\.{1,2}\//u;
const CODE_POINTS_IMPORT = /^import \{([^}]*)\} from '\.\/code-points';\n/mu;
const SCRIPT_EXTENSION = /\.[cm]?[jt]s$/u;

// Vitest imports test files with a cache-busting query (`?vitest=…`), so test
// the URL's path, not the whole URL.
const isTypeScriptFile = (url) =>
  url !== undefined && new URL(url).pathname.endsWith('.ts');

registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!isTypeScriptFile(url)) {
      return result;
    }
    const source = String(result.source);
    const match = CODE_POINTS_IMPORT.exec(source);
    if (match === null) {
      return result;
    }
    const values = require(fileURLToPath(new URL('code-points.ts', url)));
    let inlined = source.replace(match[0], '');
    const entries = match[1].split(',');
    for (const entry of entries) {
      const name = entry.trim();
      if (name === '') {
        continue;
      }
      const value = values[name];
      if (typeof value !== 'number') {
        throw new TypeError(
          `${url}: './code-points' export ${name} is not a number, so it cannot be inlined`,
        );
      }
      // Every reference to the name other than a property access is the
      // import: `no-shadow` rules out a local of the same name.
      inlined = inlined.replaceAll(
        new RegExp(String.raw`(?<![.\w$])${name}(?![\w$])`, 'gu'),
        () => String(value),
      );
    }
    return { ...result, source: inlined };
  },
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (
        error?.code === 'ERR_MODULE_NOT_FOUND' &&
        isTypeScriptFile(context.parentURL) &&
        RELATIVE.test(specifier) &&
        !SCRIPT_EXTENSION.test(specifier)
      ) {
        return nextResolve(`${specifier}.ts`, context);
      }
      throw error;
    }
  },
});
