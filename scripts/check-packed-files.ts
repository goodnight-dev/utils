// Checks that each package's tarball holds exactly the files its list names:
// `packed-files.txt` in the package's directory, one path per line.
//
// publint and are-the-types-wrong (`pnpm check:exports`) check the `exports`
// map and the types, not the whole file list, so a stray file in a tarball, or
// a missing one, would ship without failing either. With a list, every change
// to what a package publishes is a change to a checked-in file, which review
// sees.
//
// Each package is packed as the release packs it, with `pnpm pack`, but with
// `--dry-run`, which lists the files without writing the tarball, and with
// `--ignore-scripts`, so that nothing runs but the listing. The tarball holds
// the built `dist`, so `pnpm check` builds the packages before this check runs.
//
// Run with `pnpm check:packed`; Node runs this file directly.

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** How one package's packed files differ from its list. */
export interface PackedFilesDifference {
  /** Files in the tarball that the list does not name. */
  readonly extra: readonly string[];
  /** Files the list names that are not in the tarball. */
  readonly missing: readonly string[];
}

/**
 * Lists the files `pnpm pack` puts in the tarball of the package in
 * `directory`, as the JSON `pnpm pack --json` prints.
 */
export type Packer = (directory: string) => string;

/** The part of the result of `pnpm pack --json` that this reads. */
interface PackResult {
  /** The files the tarball holds, by path from the package's directory. */
  readonly files: readonly { readonly path: string }[];
}

/** The file, in each package's directory, that lists its packed files. */
export const PACKED_FILES_LIST = 'packed-files.txt';

/**
 * Packs each package under `root/packages` with `pack` and compares its files
 * with its list. Returns what differs, or `undefined` when every tarball holds
 * exactly the files its list names.
 */
export function checkPackedFiles(
  root: string,
  pack: Packer = packDryRun,
): string | undefined {
  const problems = listPackages(root).flatMap((directory) => {
    const packed = parsePackOutput(pack(path.join(root, directory)));
    const listed = readList(path.join(root, directory, PACKED_FILES_LIST));
    if (listed === undefined) {
      return describeMissingList(directory, packed);
    }
    const difference = comparePackedFiles(listed, packed);
    return difference === undefined
      ? []
      : describeDifference(directory, difference);
  });
  return problems.length === 0
    ? undefined
    : [
        ...problems,
        `Each package's ${PACKED_FILES_LIST} lists exactly the files its tarball holds. When a change to a tarball is intended, change the list with it.`,
      ].join('\n');
}

/**
 * Compares the files a list names with the files a tarball holds, in any
 * order. Returns what differs, or `undefined` when they are the same files.
 */
export function comparePackedFiles(
  listed: readonly string[],
  packed: readonly string[],
): PackedFilesDifference | undefined {
  const inList = new Set(listed);
  const inTarball = new Set(packed);
  const extra = packed
    .filter((file) => !inList.has(file))
    .toSorted(compareCodeUnits);
  const missing = listed
    .filter((file) => !inTarball.has(file))
    .toSorted(compareCodeUnits);
  return extra.length === 0 && missing.length === 0
    ? undefined
    : { extra, missing };
}

/** Reads a list of files: one path per line, blank lines ignored. */
export function parseList(text: string): string[] {
  return text.split(/\r?\n/v).filter((line) => line !== '');
}

/** Reads the paths of the packed files from the output of `pnpm pack --json`. */
export function parsePackOutput(output: string): string[] {
  const result: unknown = JSON.parse(output);
  if (!isPackResult(result)) {
    throw new TypeError(
      'pnpm pack --json printed a result without a list of files.',
    );
  }
  return result.files.map((file) => file.path);
}

// The order `Array#sort` gives strings by default, by UTF-16 code unit,
// spelled out as a comparison: the same on every machine, whatever its locale.
function compareCodeUnits(a: string, b: string): number {
  return Number(a > b) - Number(a < b);
}

function describeDifference(
  directory: string,
  difference: Readonly<PackedFilesDifference>,
): string {
  const list = `${directory}/${PACKED_FILES_LIST}`;
  return [
    ...describeFiles(
      `${directory} packs files that ${list} does not list:`,
      difference.extra,
    ),
    ...describeFiles(
      `${directory} does not pack files that ${list} lists:`,
      difference.missing,
    ),
  ].join('\n');
}

function describeFiles(heading: string, files: readonly string[]): string[] {
  return files.length === 0
    ? []
    : [heading, ...files.map((file) => `  ${file}`)];
}

function describeMissingList(
  directory: string,
  packed: readonly string[],
): string {
  return describeFiles(
    `${directory} has no ${PACKED_FILES_LIST}. Its tarball holds:`,
    packed.toSorted(compareCodeUnits),
  ).join('\n');
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

function isPackResult(value: unknown): value is PackResult {
  return (
    typeof value === 'object' &&
    value !== null &&
    'files' in value &&
    Array.isArray(value.files) &&
    value.files.every(
      (file: unknown) =>
        typeof file === 'object' &&
        file !== null &&
        'path' in file &&
        typeof file.path === 'string',
    )
  );
}

// Every directory under `packages/` is a package: the workspace's one glob is
// `packages/*`. Paths are relative to the root, with `/`, for the messages.
function listPackages(root: string): string[] {
  return readdirSync(path.join(root, 'packages'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `packages/${entry.name}`)
    .toSorted(compareCodeUnits);
}

function packDryRun(directory: string): string {
  return execFileSync(
    'pnpm',
    ['pack', '--dry-run', '--ignore-scripts', '--json'],
    { cwd: directory, encoding: 'utf8' },
  );
}

function readList(file: string): string[] | undefined {
  try {
    return parseList(readFileSync(file, 'utf8'));
  } catch (error) {
    if (isMissingFile(error)) {
      return undefined;
    }
    throw error;
  }
}

if (import.meta.main) {
  const problem = checkPackedFiles(path.join(import.meta.dirname, '..'));
  if (problem !== undefined) {
    console.error(problem);
    process.exitCode = 1;
  }
}
