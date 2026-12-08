import type { UserConfig } from 'tsdown';

const config: UserConfig = {
  clean: true,
  dts: true,
  entry: ['src/index.ts', 'src/node.ts', 'src/predicate.ts', 'src/string.ts'],
  format: 'esm',
  // Sibling @goodnight-dev/* packages are runtime `dependencies`, so tsdown
  // keeps them external by default — the umbrella re-exports them rather than
  // bundling their source, which preserves independent versioning.
};

export default config;
