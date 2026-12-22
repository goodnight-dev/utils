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
// Load: a package's repo-only `code-points.ts`, and the `http` package's
// `status-classes.ts`, hold named numbers and nothing else. tsdown inlines
// every import from them, so the shipped scanners and predicates compare
// against literals. Run natively, each use of an imported constant is instead a
// load that V8 does not fold: 6% slower in `camelCase` and 16% in `tokenize`,
// enough to reorder `tokenize`'s table. The hook does what tsdown does: it
// drops the import and writes each value in place of its name, so the
// benchmarks run the comparisons the bundle ships. It touches only modules that
// import from one of those two modules by name, and in those `no-shadow` leaves
// no other binding a name could refer to. A module of constants under another
// name needs adding to `CONSTANTS_IMPORT`.
//
// See docs/adr/0003-substantiating-performance-claims.md and
// docs/adr/0004-named-constants.md.

import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

/** One import of named numbers, as `CONSTANTS_IMPORT` matches it. */
interface ConstantsImport {
  /** The module's file name, without its extension. */
  readonly moduleName: string;
  /** The names imported, separated by commas. */
  readonly names: string;
  /** The whole import statement, with its line break. */
  readonly statement: string;
}

const require = createRequire(import.meta.url);

const RELATIVE = /^\.{1,2}\//v;
// An import from one of the modules of named numbers: the names, then the
// module's file name.
const CONSTANTS_IMPORT =
  /^import \{(?<names>[^\}]*)\} from '\.\/(?<moduleName>code-points|status-classes)';\n/gmv;
const SCRIPT_EXTENSION = /\.[cm]?[jt]s$/v;

// Drops one import of named numbers from `source` and writes each imported
// value in place of its name.
function inlineImport(
  source: string,
  url: string,
  imported: ConstantsImport,
): string {
  const { moduleName, names, statement } = imported;
  const values: unknown = require(
    fileURLToPath(new URL(`${moduleName}.ts`, url)),
  );
  let inlined = source.replace(statement, '');
  for (const entry of names.split(',')) {
    const name = entry.trim();
    if (name === '') {
      continue;
    }
    const value: unknown =
      typeof values === 'object' && values !== null
        ? Reflect.get(values, name)
        : undefined;
    if (typeof value !== 'number') {
      throw new TypeError(
        `${url}: './${moduleName}' export ${name} is not a number, so it cannot be inlined`,
      );
    }
    // Every reference to the name other than a property access is the
    // import: `no-shadow` rules out a local of the same name.
    inlined = inlined.replaceAll(
      new RegExp(String.raw`(?<![.\w$])${name}(?![\w$])`, 'gv'),
      () => String(value),
    );
  }
  return inlined;
}

// A module resolution error, as the default resolution throws one.
function isModuleNotFound(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'ERR_MODULE_NOT_FOUND'
  );
}

// Vitest imports test files with a cache-busting query (`?vitest=…`), so test
// the URL's path, not the whole URL.
function isTypeScriptFile(url: string | undefined): boolean {
  return url !== undefined && new URL(url).pathname.endsWith('.ts');
}

// The imports of named numbers in `source`, each with its parts.
function readConstantsImports(source: string): ConstantsImport[] {
  const imports: ConstantsImport[] = [];
  for (const match of source.matchAll(CONSTANTS_IMPORT)) {
    const [statement] = match;
    const moduleName = match.groups?.['moduleName'];
    const names = match.groups?.['names'];
    if (moduleName === undefined || names === undefined) {
      throw new TypeError(
        `An import of named numbers without its parts: ${statement}`,
      );
    }
    imports.push({ moduleName, names, statement });
  }
  return imports;
}

// A module's source as text: Node hands a file over as bytes, which this
// decodes as `Buffer` does, keeping a byte order mark.
function readSource(source: unknown): string {
  if (typeof source === 'string') {
    return source;
  }
  return source instanceof Uint8Array
    ? new TextDecoder('utf-8', { ignoreBOM: true }).decode(source)
    : '';
}

registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!isTypeScriptFile(url)) {
      return result;
    }
    const source = readSource(result.source);
    const imports = readConstantsImports(source);
    if (imports.length === 0) {
      return result;
    }
    let inlined = source;
    for (const imported of imports) {
      inlined = inlineImport(inlined, url, imported);
    }
    return { ...result, source: inlined };
  },
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (
        isModuleNotFound(error) &&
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
