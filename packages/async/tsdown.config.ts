import type { UserConfig } from 'tsdown';

const config: UserConfig = {
  clean: true,
  dts: true,
  entry: ['src/index.ts'],
  format: 'esm',
};

export default config;
