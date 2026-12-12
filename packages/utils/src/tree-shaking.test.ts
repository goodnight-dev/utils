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
// build` once beforehand. `resolveDir` is relative to the repo root, which is
// Vitest's working directory.

async function bundleNamedImport(
  specifier: string,
  name: string,
): Promise<string> {
  return bundleSource(
    specifier,
    `import { ${name} } from '${specifier}';\nglobalThis.__keep = ${name};`,
  );
}

async function bundleSource(
  specifier: string,
  source: string,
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
        resolveDir: 'packages/utils', // resolves the leaf (dependency) and the umbrella (self-reference)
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
// A module specifier for a Node builtin, quoted as an import or a require.
const NODE_BUILTIN_SPECIFIER = /["']node:/u;
// Internal sentinels unique to one function, as a second, independent check.
const CAPITALIZE_INTERNAL = 'slice(first.length)';
const CAMEL_CASE_INTERNAL = 'UNICODE_ALPHANUMERIC_REGEX';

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
