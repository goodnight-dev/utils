import type { ViteUserConfig } from 'vitest/config';

import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig } from 'vitest/config';

import baseConfig from './vitest.config';

// `pnpm bench` runs with this config, `pnpm test` with vitest.config.ts. It is a
// separate file because Vitest resolves the config with `mode: 'test'` for
// `vitest bench` too, so one config cannot tell the two runs apart.
//
// Benchmarks bypass Vite's module runner. The runner wraps every module export
// in a getter, which a hot loop pays on each use of an imported binding —
// including calls between shipped modules — and it shifted results by 10–25%.
// Native `import` measures what a consumer's bundle runs. The resolve hook lets
// Node load this repo's extensionless relative imports. See
// docs/adr/0003-substantiating-performance-claims.md.
// The module hooks every benchmark runs with; see the script for why.
const BENCH_RESOLVE_HOOK = fileURLToPath(
  new URL('scripts/bench-resolve-hook.mjs', import.meta.url),
);

const config: ViteUserConfig = mergeConfig(
  baseConfig,
  defineConfig({
    test: {
      execArgv: ['--import', BENCH_RESOLVE_HOOK],
      experimental: { viteModuleRunner: false },
      // Benchmarks run in the order they are written, files and blocks alike,
      // where tests run shuffled: order shifts the results (the first task in
      // a comparison gains 1–3%), and the notes record runs made in a chosen
      // order.
      sequence: { shuffle: false },
    },
  }),
);

export default config;
