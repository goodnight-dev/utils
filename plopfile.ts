import { compare } from 'natural-orderby';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type {
  ActionType,
  AddActionConfig,
  CustomActionFunction,
  NodePlopAPI,
} from 'plop';

const REPO_ROOT = import.meta.dirname;
const PACKAGES_DIR = path.join(REPO_ROOT, 'packages');

/** The indentation of the repository's JSON files, as Prettier writes them. */
const JSON_INDENT = 2;

/** The `natural` comparison of perfectionist: natural-orderby in its locale. */
const compareNaturally = compare({ locale: 'en-US' });

interface PackageManifest {
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly name: string;
}

interface TypedocConfig {
  readonly entryPoints: readonly string[];
}

function addTypedocEntryPoint(packageDirectory: string): string {
  const typedocPath = path.join(REPO_ROOT, 'typedoc.json');
  const typedoc: unknown = JSON.parse(readFileSync(typedocPath, 'utf8'));
  if (!isTypedocConfig(typedoc)) {
    throw new TypeError('typedoc.json has no list of entry points.');
  }
  const entryPoint = `packages/${packageDirectory}`;
  if (!typedoc.entryPoints.includes(entryPoint)) {
    // The spread keeps the file's other settings, in their order.
    const entryPoints = [...typedoc.entryPoints, entryPoint].toSorted(
      compareCodeUnits,
    );
    writeFileSync(
      typedocPath,
      `${JSON.stringify({ ...typedoc, entryPoints }, undefined, JSON_INDENT)}\n`,
    );
  }

  return `added ${entryPoint} to TypeDoc's entry points`;
}

// plop types its case helpers as `Function`. Each is called through
// `Reflect.apply`, and what it returns is checked, rather than the helper
// being asserted to a signature.
function applyCaseHelper(helper: unknown, text: string): string {
  if (typeof helper !== 'function') {
    throw new TypeError('plop returned a case helper that is not a function.');
  }
  const result: unknown = Reflect.apply(helper, undefined, [text]);
  if (typeof result !== 'string') {
    throw new TypeError(`plop's case helper returned no text for ${text}.`);
  }
  return result;
}

// The order `Array#sort` gives strings by default, by UTF-16 code unit,
// spelled out as a comparison.
function compareCodeUnits(a: string, b: string): number {
  return Number(a > b) - Number(a < b);
}

// Whether the answer to `name` is yes, after checking that it is a yes or a no.
function didAnswerYes(
  answers: Readonly<Record<string, unknown>> | undefined,
  name: string,
): boolean {
  const answer = answers?.[name];
  if (typeof answer !== 'boolean') {
    throw new TypeError(`The answer to ${name} is not a yes or a no.`);
  }
  return answer;
}

function discoverLeafPackages(): { name: string; value: string }[] {
  return readdirSync(PACKAGES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((directory) =>
      existsSync(path.join(PACKAGES_DIR, directory, 'src', 'index.ts')),
    )
    .map((directory) => ({
      directory,
      manifest: readPackageManifest(
        path.join(PACKAGES_DIR, directory, 'package.json'),
      ),
    }))
    .filter(
      ({ manifest }) => Object.keys(manifest.dependencies ?? {}).length === 0,
    )
    .map(({ directory, manifest }) => ({
      name: `${manifest.name}  (packages/${directory})`,
      value: directory,
    }));
}

function doesSourceTemplateUseInputType(packageDirectory: string): boolean {
  // A package is "typed" — and so asked for its function's input type — only
  // when its source override actually interpolates {{inputType}} (as predicate
  // does). A package with a source override that ignores it (node) is not typed,
  // so the input-type prompt is skipped.
  const override = path.join(
    REPO_ROOT,
    'templates',
    packageDirectory,
    'source.ts.hbs',
  );
  return (
    existsSync(override) &&
    readFileSync(override, 'utf8').includes('{{inputType}}')
  );
}

function functionFileActions(
  packageDirectory: string,
  options: Readonly<{ bench: boolean }>,
): ActionType[] {
  const base = `packages/${packageDirectory}/src/{{dashCase name}}`;
  const add = (file: string, target: string): AddActionConfig => ({
    path: target,
    templateFile: resolveTemplate(packageDirectory, file),
    transform: sortSiblingImports,
    type: 'add',
  });

  const actions: ActionType[] = [
    add('source.ts.hbs', `${base}.ts`),
    add('test.ts.hbs', `${base}.test.ts`),
    add('notes.md.hbs', `${base}.md`),
  ];

  if (options.bench) {
    actions.push(
      {
        path: `packages/${packageDirectory}/src/{{dashCase pkg}}.fixtures.ts`,
        skipIfExists: true,
        templateFile: resolveTemplate(packageDirectory, 'fixtures.ts.hbs'),
        type: 'add',
      },
      add('alternatives.ts.hbs', `${base}.alternatives.ts`),
      add('alternatives.test.ts.hbs', `${base}.alternatives.test.ts`),
      add('bench.ts.hbs', `${base}.bench.ts`),
    );
  }

  return actions;
}

function insertExportLine(indexPath: string, newLine: string): void {
  const statements = splitStatements(readFileSync(indexPath, 'utf8'));
  if (!statements.includes(newLine)) {
    writeFileSync(indexPath, sortStatements([...statements, newLine]));
  }
}

function isPackageManifest(value: unknown): value is PackageManifest {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    (!('dependencies' in value) || isStringRecord(value.dependencies))
  );
}

function isStringRecord(
  value: unknown,
): value is Readonly<Record<string, string>> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((entry: unknown) => typeof entry === 'string')
  );
}

function isTypedocConfig(value: unknown): value is TypedocConfig {
  return (
    typeof value === 'object' &&
    value !== null &&
    'entryPoints' in value &&
    Array.isArray(value.entryPoints) &&
    value.entryPoints.every((entry: unknown) => typeof entry === 'string')
  );
}

function packageFileActions(): ActionType[] {
  const directory = `packages/{{dashCase pkg}}`;
  const add = packageTemplateAction;

  return [
    add('package.json.hbs', `${directory}/package.json`),
    add('tsconfig.json.hbs', `${directory}/tsconfig.json`),
    add('tsdown.config.ts.hbs', `${directory}/tsdown.config.ts`),
    add('typedoc.json.hbs', `${directory}/typedoc.json`),
    add('README.md.hbs', `${directory}/README.md`),
    add('LICENSE.hbs', `${directory}/LICENSE`),
    add('packed-files.txt.hbs', `${directory}/packed-files.txt`),
    add('index.ts.hbs', `${directory}/src/index.ts`),
    add('index.test.ts.hbs', `${directory}/src/index.test.ts`),
  ];
}

function packageTemplateAction(file: string, target: string): AddActionConfig {
  return {
    path: target,
    templateFile: path.join(REPO_ROOT, 'templates', 'package', file),
    type: 'add',
  };
}

function readPackageManifest(manifestPath: string): PackageManifest {
  const manifest: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (!isPackageManifest(manifest)) {
    throw new TypeError(
      `${manifestPath} is not a package manifest with a name.`,
    );
  }
  return manifest;
}

// Reads a text answer, and checks that it is one.
function readText(
  answers: Readonly<Record<string, unknown>> | undefined,
  name: string,
): string {
  const answer = answers?.[name];
  if (typeof answer !== 'string') {
    throw new TypeError(`The answer to ${name} is not text.`);
  }
  return answer;
}

function resolveTemplate(packageDirectory: string, file: string): string {
  const override = path.join(REPO_ROOT, 'templates', packageDirectory, file);
  return existsSync(override)
    ? override
    : path.join(REPO_ROOT, 'templates', 'function', file);
}

function sortByModulePath(statement: string): string {
  // The module path is the string literal that ends the statement:
  // `./camel-case` in `export { camelCase } from './camel-case';`.
  const match = /\bfrom\s*["'](?<modulePath>[^"']+)["'];$/v.exec(statement);
  return (match?.groups?.['modulePath'] ?? statement).toLowerCase();
}

// The function templates import the package's corpus after the function's own
// modules, which is out of order when the function's file name sorts after the
// corpus file's, as `truncate` does after `string.fixtures`.
function sortSiblingImports(source: string): string {
  return source.replace(/(?:^import [^';]+'\.\/[^']+';\n)+/mv, (imports) =>
    sortStatements(splitStatements(imports)),
  );
}

// Sorts as `perfectionist/sort-imports` and `sort-exports` check under the
// `natural` type eslint.config.js gives them: by module path, lowercased, and
// compared the way the rules compare, with natural-orderby. Keep them in step.
// The sort is stable, so statements from one module keep their order.
function sortStatements(statements: readonly string[]): string {
  const sorted = statements.toSorted((a, b) =>
    compareNaturally(sortByModulePath(a), sortByModulePath(b)),
  );
  return `${sorted.join('\n')}\n`;
}

// Splits into statements, not lines: Prettier wraps a long import or re-export
// over several lines, so a statement ends only at a `;` that ends a line.
function splitStatements(source: string): string[] {
  return source
    .split(/(?<=;)\r?\n/v)
    .map((statement) => statement.trim())
    .filter((statement) => statement !== '');
}

// A new package is published on its own, and joins the umbrella in a minor
// after its own 1.0.0, if it runs in any JavaScript runtime. So the generator
// leaves `packages/utils/` alone; docs/recipes/adding-a-package.md says how to
// wire a package in later.
const addToTypedoc: CustomActionFunction = (answers) =>
  addTypedocEntryPoint(readText(answers, 'pkg'));

// inquirer passes the answers to `when`, `default`, and the actions as a map
// of `any`. Each answer is read with `didAnswerYes` or `readText`, which check
// its type, rather than the map being asserted to a shape the prompts may not
// have given.
const isTypedPackage = (answers: Readonly<Record<string, unknown>>): boolean =>
  doesSourceTemplateUseInputType(readText(answers, 'pkg'));
const isAddingFunction = (
  answers: Readonly<Record<string, unknown>>,
): boolean => didAnswerYes(answers, 'addFunction');

/**
 * Registers the repo's two generators with plop: `function`, which adds a
 * function to a leaf package, and `package`, which scaffolds a leaf package.
 *
 * @param plop - The plop API the generators are registered with.
 */
export default function registerGenerators(plop: NodePlopAPI): void {
  const dashCaseHelper = plop.getHelper('dashCase');
  const properCaseHelper = plop.getHelper('properCase');
  const dashCase = (text: string): string =>
    applyCaseHelper(dashCaseHelper, text);
  const properCase = (text: string): string =>
    applyCaseHelper(properCaseHelper, text);

  const addBarrel: CustomActionFunction = (answers) => {
    const name = readText(answers, 'name');
    const packageDirectory = readText(answers, 'pkg');
    insertExportLine(
      path.join(PACKAGES_DIR, packageDirectory, 'src', 'index.ts'),
      `export { ${name} } from './${dashCase(name)}';`,
    );
    return `wired '${name}' into packages/${packageDirectory}/src/index.ts`;
  };

  const functionNamePrompt = {
    filter: (input: string) => input.trim(),
    message: 'Function name (camelCase, e.g. snakeCase):',
    name: 'name',
    type: 'input' as const,
    validate: (input: string) =>
      /^[a-z][0-9A-Za-z]*$/v.test(input.trim()) ||
      'Use a camelCase identifier, e.g. snakeCase',
  };
  const inputTypePrompt = {
    default: 'string',
    filter: (input: string) => input.trim(),
    message: 'Input type the function takes (e.g. string, number, unknown):',
    name: 'inputType',
    type: 'input' as const,
  };
  const benchPrompt = {
    default: false,
    message:
      'Scaffold the benchmark harness (alternatives + parity test + bench + fixtures)?',
    name: 'bench',
    type: 'confirm' as const,
  };

  plop.setGenerator('function', {
    actions: (data) => [
      ...functionFileActions(readText(data, 'pkg'), {
        bench: didAnswerYes(data, 'bench'),
      }),
      addBarrel,
    ],
    description: 'Add a utility function to an existing leaf package',
    prompts: [
      {
        choices: discoverLeafPackages(),
        message: 'Which package?',
        name: 'pkg',
        type: 'list',
      },
      functionNamePrompt,
      { ...inputTypePrompt, when: isTypedPackage },
      benchPrompt,
    ],
  });

  plop.setGenerator('package', {
    actions: (data) => {
      const actions: ActionType[] = [...packageFileActions(), addToTypedoc];
      if (didAnswerYes(data, 'addFunction')) {
        // The bench prompt is asked whenever a function is added.
        actions.push(
          ...functionFileActions(readText(data, 'pkg'), {
            bench: didAnswerYes(data, 'bench'),
          }),
          addBarrel,
        );
      }
      return actions;
    },
    description:
      'Scaffold a new leaf package, optionally with a first function',
    prompts: [
      {
        filter: (input: string) => input.trim(),
        message: 'Package area name (lowercase, e.g. predicate):',
        name: 'pkg',
        type: 'input',
        validate: (input: string) => {
          const value = input.trim();
          if (!/^[a-z][\-0-9a-z]*$/v.test(value)) {
            return 'Use a lowercase name, e.g. predicate';
          }
          return existsSync(path.join(PACKAGES_DIR, value))
            ? `packages/${value} already exists`
            : true;
        },
      },
      {
        default: (answers: Readonly<Record<string, unknown>>) =>
          `${properCase(readText(answers, 'pkg'))} utilities — part of the @goodnight-dev utility suite.`,
        message: 'package.json description:',
        name: 'description',
        type: 'input',
      },
      {
        default: true,
        message: 'Add a first function now?',
        name: 'addFunction',
        type: 'confirm',
      },
      { ...functionNamePrompt, when: isAddingFunction },
      {
        ...inputTypePrompt,
        when: (answers: Readonly<Record<string, unknown>>) =>
          isAddingFunction(answers) && isTypedPackage(answers),
      },
      { ...benchPrompt, when: isAddingFunction },
    ],
  });
}
