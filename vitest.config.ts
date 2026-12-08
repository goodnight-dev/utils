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
    },
    include: ['packages/*/src/**/*.test.ts'],
  },
});

export default config;
