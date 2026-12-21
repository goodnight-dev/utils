// Checks that every function and constant a package exports has its notes:
// `<module>.md` beside the module that defines it (CONTRIBUTING, section 3).
//
// The other things CONTRIBUTING asks of an export are checked already: TypeDoc
// (`pnpm docs:check`) fails an export without a doc comment, and the coverage
// thresholds hold the tests. Without this check, nothing would notice a
// missing notes file.
//
// A package's barrel, `src/index.ts`, names its exports. Each value it
// re-exports from a module of its own package needs that module's notes. A
// type needs none, and neither does a re-export of another package, as the
// umbrella's are. A barrel statement this cannot read, such as `export *` from
// a module of the package, fails the check, so that nothing passes unread.
//
// Run with `pnpm check:notes`; Node runs this file directly.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

/** What a barrel exports, as far as the notes go. */
export interface BarrelExports {
  /** The modules of the package that the barrel re-exports values from. */
  readonly reexports: readonly ValueReexport[];
  /** The statements this cannot read, as written. */
  readonly unreadable: readonly string[];
}

/** The values a barrel re-exports from one module of its package. */
export interface ValueReexport {
  /** The module, as the barrel names it: `./is-record`. */
  readonly module: string;
  /** The values it re-exports from the module. */
  readonly names: readonly string[];
}

/**
 * Reads each package's barrel under `root/packages`, and looks for the notes
 * of every module it re-exports values from. Returns what is missing, or
 * `undefined` when every value a package exports has its notes.
 */
export function checkNotes(root: string): string | undefined {
  const problems = listPackages(root).flatMap((directory) => {
    const barrel = `${directory}/src/index.ts`;
    const source = readBarrel(path.join(root, barrel));
    return source === undefined
      ? []
      : describeProblems(root, barrel, parseBarrel(source));
  });
  return problems.length === 0
    ? undefined
    : [
        ...problems,
        "Every function and constant a package exports has notes beside the module that defines it (CONTRIBUTING.md, section 3), and the package's barrel names each value it exports from a module of the package.",
      ].join('\n');
}

/**
 * The notes of a module that `barrel` names as `module`, by path from the
 * root: `./is-record`, in `packages/predicate/src/index.ts`, has
 * `packages/predicate/src/is-record.md`.
 */
export function notesOf(barrel: string, module: string): string {
  const modulePath = path.posix.join(path.posix.dirname(barrel), module);
  return `${modulePath.replace(/\.[cm]?[jt]s$/v, '')}.md`;
}

/** Reads what a barrel's source exports, as far as the notes go. */
export function parseBarrel(source: string): BarrelExports {
  const file = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest);
  const reexports: ValueReexport[] = [];
  const unreadable: string[] = [];
  for (const statement of file.statements) {
    const reading = readStatement(statement);
    if (reading === 'unreadable') {
      unreadable.push(statement.getText(file));
    } else if (reading !== undefined) {
      reexports.push(reading);
    }
  }
  return { reexports, unreadable };
}

// The order `Array#sort` gives strings by default, by UTF-16 code unit,
// spelled out as a comparison: the same on every machine, whatever its locale.
function compareCodeUnits(a: string, b: string): number {
  return Number(a > b) - Number(a < b);
}

// What is wrong with one barrel: the notes missing for the values it
// re-exports, and the statements this cannot read.
function describeProblems(
  root: string,
  barrel: string,
  exports: Readonly<BarrelExports>,
): string[] {
  const missing = exports.reexports.flatMap((reexport) => {
    const notes = notesOf(barrel, reexport.module);
    return existsSync(path.join(root, notes))
      ? []
      : `${notes} is missing: the notes for ${reexport.names.join(', ')}, which ${barrel} exports.`;
  });
  return [
    ...missing,
    ...exports.unreadable.map(
      (statement) => `${barrel} has a statement this cannot read: ${statement}`,
    ),
  ];
}

function isEmptyExport(statement: ts.ExportDeclaration): boolean {
  const clause = statement.exportClause;
  return (
    clause !== undefined &&
    ts.isNamedExports(clause) &&
    clause.elements.length === 0
  );
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

// Every directory under `packages/` is a package: the workspace's one glob is
// `packages/*`. Paths are relative to the root, with `/`, for the messages.
function listPackages(root: string): string[] {
  return readdirSync(path.join(root, 'packages'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `packages/${entry.name}`)
    .toSorted(compareCodeUnits);
}

// A package without a barrel exports nothing to check.
function readBarrel(file: string): string | undefined {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    if (isMissingFile(error)) {
      return undefined;
    }
    throw error;
  }
}

// What one barrel statement re-exports: values from a module of the package,
// nothing that needs notes (`undefined`), or a form this cannot read.
function readStatement(
  statement: ts.Statement,
): 'unreadable' | undefined | ValueReexport {
  if (!ts.isExportDeclaration(statement)) {
    return 'unreadable';
  }
  const specifier = statement.moduleSpecifier;
  if (specifier === undefined) {
    // `export {};` exports nothing; any other export without a module names
    // something the barrel defines or imports itself.
    return isEmptyExport(statement) ? undefined : 'unreadable';
  }
  if (!ts.isStringLiteral(specifier)) {
    return 'unreadable';
  }
  if (!specifier.text.startsWith('.') || statement.isTypeOnly) {
    return undefined;
  }
  const clause = statement.exportClause;
  if (clause === undefined || !ts.isNamedExports(clause)) {
    return 'unreadable';
  }
  const names = clause.elements
    .filter((element) => !element.isTypeOnly)
    .map((element) => element.name.text);
  return names.length === 0 ? undefined : { module: specifier.text, names };
}

if (import.meta.main) {
  const problem = checkNotes(path.join(import.meta.dirname, '..'));
  if (problem !== undefined) {
    console.error(problem);
    process.exitCode = 1;
  }
}
