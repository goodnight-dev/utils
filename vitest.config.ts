import type { ViteUserConfig } from 'vitest/config';

import { defineConfig } from 'vitest/config';

const config: ViteUserConfig = defineConfig({
  test: {
    benchmark: {
      include: ['packages/*/src/**/*.bench.ts'],
    },
    coverage: {
      // Exclude entry barrels and repo-only files (tests, benchmark inputs, and
      // the rejected alternatives) — none of them ship in `dist`.
      exclude: [
        '**/*.test.ts',
        '**/index.ts',
        '**/*.bench.ts',
        '**/*.alternatives.ts',
        '**/*.fixtures.ts',
      ],
      include: ['packages/*/src/**/*.ts'],
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      // `pnpm check` fails when coverage falls below these: each package's
      // own, and the packages' together, which hold a new package until it has
      // its own. Each number is the coverage measured when it was set, rounded
      // down. Raise one when the tests improve; never lower one.
      thresholds: {
        branches: 88,
        functions: 95,
        lines: 93,
        'packages/async/**': {
          branches: 100,
          functions: 100,
          lines: 100,
          statements: 100,
        },
        'packages/http/**': {
          branches: 100,
          functions: 100,
          lines: 100,
          statements: 100,
        },
        'packages/node/**': {
          branches: 82,
          functions: 92,
          lines: 91,
          statements: 91,
        },
        'packages/predicate/**': {
          branches: 100,
          functions: 100,
          lines: 100,
          statements: 100,
        },
        'packages/string/**': {
          branches: 93,
          functions: 100,
          lines: 94,
          statements: 94,
        },
        statements: 93,
      },
    },
    include: [
      'packages/*/src/**/*.test.ts',
      'scripts/**/*.test.ts',
      'vitest.setup.test.ts',
    ],
    // Every spy is reset, and every `vi.spyOn` restored, before each test, so
    // no test sees calls or an implementation an earlier test left behind.
    mockReset: true,
    restoreMocks: true,
    // Files, and the tests in each file, run in a random order, so no test
    // can depend on running after another. A run prints its seed, and
    // `pnpm test --sequence.seed=<seed>` replays that order.
    sequence: { shuffle: { files: true, tests: true } },
    // A test that writes to the console, or during which Node emits a process
    // warning, fails.
    setupFiles: ['./vitest.setup.ts'],
    // A global or environment variable stubbed with `vi.stubGlobal` or
    // `vi.stubEnv` is put back before each test.
    unstubEnvs: true,
    unstubGlobals: true,
  },
});

export default config;
