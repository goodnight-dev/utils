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
      // `pnpm check` fails when any file of any package, a new one included,
      // falls short of 100% of its lines, branches, functions, or statements.
      thresholds: { 100: true, perFile: true },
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
