import type { KnipConfiguration } from 'knip';

const config: KnipConfiguration = {
  // Every issue type knip has, in its own order. Three are off by default:
  // import cycles and the two kinds of namespace member. `rules` can only turn
  // a type off, and `include` lists the types to report, so it names them all.
  include: [
    'files',
    'subpaths',
    'dependencies',
    'devDependencies',
    'optionalPeerDependencies',
    'unlisted',
    'binaries',
    'unresolved',
    'exports',
    'nsExports',
    'types',
    'nsTypes',
    'enumMembers',
    'namespaceMembers',
    'duplicates',
    'catalog',
    'catalogReferences',
    'cycles',
  ],
  // A hint about the configuration, such as an entry that matches nothing, or
  // about a tag, such as `@public` on an export that is used anyway, fails the
  // run as a finding does.
  treatConfigHintsAsErrors: true,
  treatTagHintsAsErrors: true,
};

export default config;
