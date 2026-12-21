import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Packer } from './check-packed-files';

import {
  checkPackedFiles,
  comparePackedFiles,
  PACKED_FILES_LIST,
  parseList,
  parsePackOutput,
} from './check-packed-files';

/** The files a leaf package's tarball holds. */
const LEAF_FILES = [
  'LICENSE',
  'README.md',
  'dist/index.d.mts',
  'dist/index.mjs',
  'package.json',
];

const FOOTER = `Each package's ${PACKED_FILES_LIST} lists exactly the files its tarball holds. When a change to a tarball is intended, change the list with it.`;

/** Packs each package as `tarballs` says, by its directory's name. */
function packerOf(
  tarballs: Readonly<Record<string, readonly string[]>>,
): Packer {
  return (directory) => packOutput(tarballs[path.basename(directory)] ?? []);
}

/** What `pnpm pack --json` prints for a tarball of `files`. */
function packOutput(files: readonly string[]): string {
  return JSON.stringify({
    filename: 'goodnight-dev-leaf-0.1.0.tgz',
    files: files.map((file) => ({ path: file })),
    name: '@goodnight-dev/leaf',
    version: '0.1.0',
  });
}

describe('comparePackedFiles', () => {
  it('finds no difference between a list and its files in another order', () => {
    expect(
      comparePackedFiles(LEAF_FILES, LEAF_FILES.toReversed()),
    ).toBeUndefined();
  });

  it('finds a packed file that the list does not name', () => {
    expect(
      comparePackedFiles(LEAF_FILES, [...LEAF_FILES, 'dist/chunk.mjs']),
    ).toStrictEqual({ extra: ['dist/chunk.mjs'], missing: [] });
  });

  it('finds a listed file that the tarball does not hold', () => {
    expect(
      comparePackedFiles(
        LEAF_FILES,
        LEAF_FILES.filter((file) => file !== 'LICENSE'),
      ),
    ).toStrictEqual({ extra: [], missing: ['LICENSE'] });
  });

  it('sorts what differs', () => {
    expect(
      comparePackedFiles(
        ['package.json', 'LICENSE', 'README.md'],
        ['package.json', 'dist/b.mjs', 'dist/a.mjs'],
      ),
    ).toStrictEqual({
      extra: ['dist/a.mjs', 'dist/b.mjs'],
      missing: ['LICENSE', 'README.md'],
    });
  });
});

describe('parseList', () => {
  it('reads one path per line, ignoring blank lines', () => {
    expect(parseList('LICENSE\n\npackage.json\n')).toStrictEqual([
      'LICENSE',
      'package.json',
    ]);
  });

  it('reads a list with Windows line endings', () => {
    expect(parseList('LICENSE\r\npackage.json\r\n')).toStrictEqual([
      'LICENSE',
      'package.json',
    ]);
  });
});

describe('parsePackOutput', () => {
  it('reads the paths of the packed files', () => {
    expect(parsePackOutput(packOutput(LEAF_FILES))).toStrictEqual(LEAF_FILES);
  });

  it.each([
    ['no list of files', '{}'],
    ['a file without a path', '{"files":[{}]}'],
    ['a path that is not a string', '{"files":[{"path":1}]}'],
    ['a result that is not an object', '[]'],
  ])('rejects a result with %s', (_, output) => {
    expect(() => parsePackOutput(output)).toThrow(TypeError);
  });
});

describe('checkPackedFiles', () => {
  let root: string;

  function writeList(name: string, files: readonly string[]): void {
    writeFileSync(
      path.join(root, 'packages', name, PACKED_FILES_LIST),
      `${files.join('\n')}\n`,
    );
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'packed-files-'));
    mkdirSync(path.join(root, 'packages', 'leaf'), { recursive: true });
    mkdirSync(path.join(root, 'packages', 'other'), { recursive: true });
  });

  afterEach(() => {
    rmSync(root, { force: true, recursive: true });
  });

  it('passes when every tarball holds exactly the files its list names', () => {
    writeList('leaf', LEAF_FILES);
    writeList('other', LEAF_FILES.toReversed());
    expect(
      checkPackedFiles(root, packerOf({ leaf: LEAF_FILES, other: LEAF_FILES })),
    ).toBeUndefined();
  });

  it('fails a tarball that holds a file its list does not name', () => {
    writeList('leaf', LEAF_FILES);
    writeList('other', LEAF_FILES);
    expect(
      checkPackedFiles(
        root,
        packerOf({
          leaf: [...LEAF_FILES, 'dist/index.test.mjs'],
          other: LEAF_FILES,
        }),
      ),
    ).toBe(
      [
        'packages/leaf packs files that packages/leaf/packed-files.txt does not list:',
        '  dist/index.test.mjs',
        FOOTER,
      ].join('\n'),
    );
  });

  it('fails a tarball that lacks a file its list names', () => {
    writeList('leaf', LEAF_FILES);
    writeList('other', LEAF_FILES);
    const pack = packerOf({
      leaf: LEAF_FILES,
      other: LEAF_FILES.filter((file) => file !== 'README.md'),
    });
    expect(checkPackedFiles(root, pack)).toBe(
      [
        'packages/other does not pack files that packages/other/packed-files.txt lists:',
        '  README.md',
        FOOTER,
      ].join('\n'),
    );
  });

  it('fails a package with no list, and names the files its tarball holds', () => {
    writeList('leaf', LEAF_FILES);
    const pack = packerOf({ leaf: LEAF_FILES, other: LEAF_FILES.toReversed() });
    expect(checkPackedFiles(root, pack)).toBe(
      [
        'packages/other has no packed-files.txt. Its tarball holds:',
        ...LEAF_FILES.map((file) => `  ${file}`),
        FOOTER,
      ].join('\n'),
    );
  });

  it('packs each package from its own directory', () => {
    writeList('leaf', LEAF_FILES);
    writeList('other', LEAF_FILES);
    const packed: string[] = [];
    checkPackedFiles(root, (directory) => {
      packed.push(directory);
      return packOutput(LEAF_FILES);
    });
    expect(packed).toStrictEqual([
      path.join(root, 'packages', 'leaf'),
      path.join(root, 'packages', 'other'),
    ]);
  });
});
