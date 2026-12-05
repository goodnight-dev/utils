import type { UserConfig } from 'tsdown';

const config: UserConfig = {
  entry: ['src/index.ts'],
  format: 'esm',
  dts: true,
  clean: true,
};

export default config;
