import type { BuildResult } from 'esbuild';

import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';

// Regression guard for the whole point of the suite: importing one utility must
// not drag its siblings into a consumer's bundle. This bundles a single named
// import with esbuild (a stand-in for any consumer's bundler) across all three
// entry points and asserts the other function — name and internals — is absent
// from the output. It fails if a change couples the utilities so they can no
// longer be separated: one calling another, a shared top-level value, a
// side-effecting barrel, or a build that stops tree-shaking.
//
// Every bundle targets the browser, so it also guards the umbrella's other
// promise: it runs in any JavaScript runtime. esbuild resolves a module's
// imports before it tree-shakes, so a `node:` import anywhere in the graph
// fails the build for the browser, even under a named import that does not
// use it.
//
// It bundles the published `dist`, so the packages must be built first. `pnpm
// check` builds before it runs tests; if you run this in isolation, `pnpm
// build` once beforehand. Each bundle resolves its import from a package
// directory, relative to the repo root, which is Vitest's working directory.

// The umbrella's directory resolves the leaves (its dependencies) and the
// umbrella itself (a self-reference).
const UMBRELLA_DIRECTORY = 'packages/utils';
// A package outside the umbrella resolves itself from its own directory.
const HTTP_DIRECTORY = 'packages/http';

async function bundleNamedImport(
  specifier: string,
  name: string,
  resolveDirectory = UMBRELLA_DIRECTORY,
): Promise<string> {
  return bundleSource(
    specifier,
    `import { ${name} } from '${specifier}';\nglobalThis.__keep = ${name};`,
    resolveDirectory,
  );
}

async function bundleSource(
  specifier: string,
  source: string,
  resolveDirectory = UMBRELLA_DIRECTORY,
): Promise<string> {
  let result: BuildResult<{ write: false }>;
  try {
    result = await build({
      bundle: true,
      format: 'esm',
      logLevel: 'silent',
      platform: 'browser',
      stdin: {
        contents: source,
        loader: 'js',
        resolveDir: resolveDirectory,
      },
      treeShaking: true,
      write: false,
    });
  } catch (error) {
    throw new Error(
      `Failed to bundle '${specifier}' for the browser. Build the packages first (pnpm build), as this fixture bundles the published dist; otherwise see the cause, such as a node: import.`,
      { cause: error },
    );
  }

  const file = result.outputFiles[0];
  if (file === undefined) {
    throw new Error('esbuild produced no output');
  }
  return file.text;
}

// `\b` word boundaries so `shouldCapitalizeNext` (a local inside camelCase) is not
// mistaken for the `capitalize` function being present.
const CAPITALIZE_FN = /\bcapitalize\b/u;
const CAMEL_CASE_FN = /\bcamelCase\b/u;
const ASCII_STRING_PREDICATE_FN = /\bisAsciiString\b/u;
const SUCCESSFUL_PREDICATE_FN = /\bisSuccessful\b/u;
const SERVER_ERROR_PREDICATE_FN = /\bisServerError\b/u;
// A module specifier for a Node builtin, quoted as an import or a require.
const NODE_BUILTIN_SPECIFIER = /["']node:/u;
// Internal sentinels unique to one function, as a second, independent check.
const CAPITALIZE_INTERNAL = 'slice(first.length)';
const CAMEL_CASE_INTERNAL = 'UNICODE_ALPHANUMERIC_REGEX';
// The `HttpStatus` table's call and one of its entries, as esbuild prints them.
const FREEZE_CALL = 'Object.freeze(';
const HTTP_STATUS_ENTRY = 'NETWORK_AUTHENTICATION_REQUIRED: 511';

const specifiers = [
  { label: 'leaf (@goodnight-dev/string)', specifier: '@goodnight-dev/string' },
  {
    label: 'umbrella subpath (@goodnight-dev/utils/string)',
    specifier: '@goodnight-dev/utils/string',
  },
  {
    label: 'umbrella barrel (@goodnight-dev/utils)',
    specifier: '@goodnight-dev/utils',
  },
];

describe('tree-shaking', () => {
  for (const { label, specifier } of specifiers) {
    it(`${label}: importing capitalize excludes camelCase`, async () => {
      const bundle = await bundleNamedImport(specifier, 'capitalize');

      expect(bundle).toMatch(CAPITALIZE_FN);
      expect(bundle).toContain(CAPITALIZE_INTERNAL);
      expect(bundle).not.toMatch(CAMEL_CASE_FN);
      expect(bundle).not.toContain(CAMEL_CASE_INTERNAL);
    });

    it(`${label}: importing camelCase excludes capitalize`, async () => {
      const bundle = await bundleNamedImport(specifier, 'camelCase');

      expect(bundle).toMatch(CAMEL_CASE_FN);
      expect(bundle).toContain(CAMEL_CASE_INTERNAL);
      expect(bundle).not.toMatch(CAPITALIZE_FN);
      expect(bundle).not.toContain(CAPITALIZE_INTERNAL);
    });
  }
});

// Cross-package: importing one leaf's function through the umbrella must not drag
// in another leaf. This is the guarantee that lets the umbrella re-export every
// package without coupling them — the leaves stay independently shakable even
// when consumed as one dependency.
describe('tree-shaking across packages', () => {
  const crossPackage = [
    { label: 'predicate leaf', specifier: '@goodnight-dev/predicate' },
    {
      label: 'umbrella subpath (@goodnight-dev/utils/predicate)',
      specifier: '@goodnight-dev/utils/predicate',
    },
    {
      label: 'umbrella barrel (@goodnight-dev/utils)',
      specifier: '@goodnight-dev/utils',
    },
  ];

  for (const { label, specifier } of crossPackage) {
    it(`${label}: importing isAsciiString excludes the string package`, async () => {
      const bundle = await bundleNamedImport(specifier, 'isAsciiString');

      expect(bundle).toMatch(ASCII_STRING_PREDICATE_FN);
      expect(bundle).not.toMatch(CAMEL_CASE_FN);
      expect(bundle).not.toMatch(CAPITALIZE_FN);
      expect(bundle).not.toContain(CAMEL_CASE_INTERNAL);
      expect(bundle).not.toContain(CAPITALIZE_INTERNAL);
    });
  }

  it('umbrella barrel: importing camelCase excludes the predicate package', async () => {
    const bundle = await bundleNamedImport('@goodnight-dev/utils', 'camelCase');

    expect(bundle).toMatch(CAMEL_CASE_FN);
    expect(bundle).not.toMatch(ASCII_STRING_PREDICATE_FN);
  });
});

// The umbrella re-exports only packages that run in any JavaScript runtime;
// `@goodnight-dev/node` stands outside it. Keeping the whole namespace leaves
// tree-shaking nothing to drop, so every module the suite ships is in this
// bundle, and none of them may import a Node builtin.
describe('runtime neutrality', () => {
  it('umbrella barrel: the whole suite bundles for the browser with no node: import', async () => {
    const bundle = await bundleSource(
      '@goodnight-dev/utils',
      "import * as suite from '@goodnight-dev/utils';\nglobalThis.__keep = suite;",
    );

    expect(bundle).toMatch(CAMEL_CASE_FN);
    expect(bundle).toMatch(ASCII_STRING_PREDICATE_FN);
    expect(bundle).not.toMatch(NODE_BUILTIN_SPECIFIER);
  });
});

// `@goodnight-dev/http` stays outside the umbrella until its own 1.0.0, so it is
// bundled from its own directory. Its `HttpStatus` table is a frozen object,
// and a bundler drops the `Object.freeze` call, and the object it freezes,
// only if the call carries the `/* @__PURE__ */` annotation the source gives it
// and the tsdown build keeps (docs/adr/0004-named-constants.md).
describe('the http package', () => {
  it('importing isSuccessful drops the HttpStatus table and the other predicates', async () => {
    const bundle = await bundleNamedImport(
      '@goodnight-dev/http',
      'isSuccessful',
      HTTP_DIRECTORY,
    );

    expect(bundle).toMatch(SUCCESSFUL_PREDICATE_FN);
    expect(bundle).not.toContain(FREEZE_CALL);
    expect(bundle).not.toContain(HTTP_STATUS_ENTRY);
    expect(bundle).not.toMatch(SERVER_ERROR_PREDICATE_FN);
  });

  it('importing HttpStatus keeps the frozen table and drops the predicates', async () => {
    const bundle = await bundleNamedImport(
      '@goodnight-dev/http',
      'HttpStatus',
      HTTP_DIRECTORY,
    );

    expect(bundle).toContain(FREEZE_CALL);
    expect(bundle).toContain(HTTP_STATUS_ENTRY);
    expect(bundle).not.toMatch(SUCCESSFUL_PREDICATE_FN);
    expect(bundle).not.toMatch(SERVER_ERROR_PREDICATE_FN);
  });

  it('the whole package bundles for the browser with no node: import', async () => {
    const bundle = await bundleSource(
      '@goodnight-dev/http',
      "import * as http from '@goodnight-dev/http';\nglobalThis.__keep = http;",
      HTTP_DIRECTORY,
    );

    expect(bundle).toMatch(SUCCESSFUL_PREDICATE_FN);
    expect(bundle).toContain(HTTP_STATUS_ENTRY);
    expect(bundle).not.toMatch(NODE_BUILTIN_SPECIFIER);
  });
});
