import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { checkNotes, notesOf, parseBarrel } from './check-notes';

const FOOTER =
  "Every function and constant a package exports has notes beside the module that defines it (CONTRIBUTING.md, section 3), and the package's barrel names each value it exports from a module of the package.";

describe('parseBarrel', () => {
  it('reads the values a barrel re-exports from each module', () => {
    expect(
      parseBarrel(
        [
          "export { isAsciiString } from './is-ascii-string';",
          "export { isDefined, isRecord } from './guards';",
        ].join('\n'),
      ),
    ).toStrictEqual({
      reexports: [
        { module: './is-ascii-string', names: ['isAsciiString'] },
        { module: './guards', names: ['isDefined', 'isRecord'] },
      ],
      unreadable: [],
    });
  });

  it('reads an export that spans lines', () => {
    expect(
      parseBarrel(
        "export {\n  fingerprintDirSync,\n} from './fingerprint-dir-sync';",
      ).reexports,
    ).toStrictEqual([
      { module: './fingerprint-dir-sync', names: ['fingerprintDirSync'] },
    ]);
  });

  it('needs no notes for types', () => {
    expect(
      parseBarrel(
        [
          "export type { AsciiString } from './is-ascii-string';",
          "export { type FindUpType } from './find-up-sync';",
        ].join('\n'),
      ),
    ).toStrictEqual({ reexports: [], unreadable: [] });
  });

  it('reads the values beside a type in one export', () => {
    expect(
      parseBarrel(
        "export { type FindUpType, findUpSync } from './find-up-sync';",
      ).reexports,
    ).toStrictEqual([{ module: './find-up-sync', names: ['findUpSync'] }]);
  });

  it("needs no notes for another package's exports, as the umbrella re-exports them", () => {
    expect(
      parseBarrel(
        [
          "export * from '@goodnight-dev/predicate';",
          "export { capitalize } from '@goodnight-dev/string';",
        ].join('\n'),
      ),
    ).toStrictEqual({ reexports: [], unreadable: [] });
  });

  it('reads an empty barrel, as the package template writes it', () => {
    expect(parseBarrel('')).toStrictEqual({ reexports: [], unreadable: [] });
  });

  it('reads `export {}`, which exports nothing', () => {
    expect(parseBarrel('export {};')).toStrictEqual({
      reexports: [],
      unreadable: [],
    });
  });

  it.each([
    ['everything from a module of the package', "export * from './tokenize';"],
    ['a namespace', "export * as string from './tokenize';"],
    ['a declaration', "export const VERSION = '1';"],
    ['an import', "import { tokenize } from './tokenize';"],
    ['a local name', 'export { tokenize };'],
  ])('cannot read %s', (_, statement) => {
    expect(parseBarrel(statement)).toStrictEqual({
      reexports: [],
      unreadable: [statement],
    });
  });
});

describe('notesOf', () => {
  it.each([
    ['./is-record', 'packages/predicate/src/is-record.md'],
    ['./is-record.ts', 'packages/predicate/src/is-record.md'],
    ['./is-record.js', 'packages/predicate/src/is-record.md'],
    ['./guards/is-record', 'packages/predicate/src/guards/is-record.md'],
  ])('finds the notes of %s beside the module', (module, notes) => {
    expect(notesOf('packages/predicate/src/index.ts', module)).toBe(notes);
  });
});

describe('checkNotes', () => {
  let root: string;

  function write(file: string, content: string): void {
    const target = path.join(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'notes-'));
    write(
      'packages/leaf/src/index.ts',
      [
        "export { isDefined } from './is-defined';",
        "export type { AsciiString } from './is-ascii-string';",
      ].join('\n'),
    );
    write('packages/leaf/src/is-defined.md', '# `isDefined`\n');
    write(
      'packages/umbrella/src/index.ts',
      "export * from '@goodnight-dev/leaf';",
    );
  });

  afterEach(() => {
    rmSync(root, { force: true, recursive: true });
  });

  it('passes when every value a package exports has its notes', () => {
    expect(checkNotes(root)).toBeUndefined();
  });

  it('passes a package without a barrel', () => {
    mkdirSync(path.join(root, 'packages', 'empty'));
    expect(checkNotes(root)).toBeUndefined();
  });

  it('fails an export whose module has no notes, and names both', () => {
    write(
      'packages/leaf/src/index.ts',
      [
        "export { isDefined } from './is-defined';",
        "export { isIterable, isRecord } from './guards';",
      ].join('\n'),
    );
    expect(checkNotes(root)).toBe(
      [
        'packages/leaf/src/guards.md is missing: the notes for isIterable, isRecord, which packages/leaf/src/index.ts exports.',
        FOOTER,
      ].join('\n'),
    );
  });

  it('fails a barrel statement it cannot read', () => {
    write('packages/leaf/src/index.ts', "export * from './is-defined';");
    expect(checkNotes(root)).toBe(
      [
        "packages/leaf/src/index.ts has a statement this cannot read: export * from './is-defined';",
        FOOTER,
      ].join('\n'),
    );
  });
});
