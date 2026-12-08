import type {
  ActionType,
  AddActionConfig,
  CustomActionFunction,
  NodePlopAPI,
} from 'plop';

import { compare } from 'natural-orderby';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.dirname(fileURLToPath(import.meta.url));
const PACKAGES_DIR = path.join(REPO_ROOT, 'packages');
const UTILS_DIR = path.join(PACKAGES_DIR, 'utils');

/** The indentation of the repository's JSON files, as Prettier writes them. */
const JSON_INDENT = 2;

/** perfectionist's `natural` comparison: natural-orderby in the rule's locale. */
const compareNaturally = compare({ locale: 'en-US' });

interface FunctionAnswers {
  readonly bench: boolean;
  readonly inputType?: string;
  readonly name: string;
  readonly notes: boolean;
  readonly pkg: string;
}

interface PackageAnswers {
  readonly addFunction: boolean;
  readonly bench?: boolean;
  readonly description: string;
  readonly inputType?: string;
  readonly name?: string;
  readonly notes?: boolean;
  readonly pkg: string;
}

interface PackageManifest {
  dependencies?: Record<string, string>;
  name: string;
}

interface UmbrellaManifest {
  [key: string]: unknown;
  dependencies?: Record<string, string>;
  exports: Record<string, unknown>;
}

// The order `Array#sort` gives strings by default, by UTF-16 code unit,
// spelled out as a comparison.
function compareCodeUnits(a: string, b: string): number {
  return Number(a > b) - Number(a < b);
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
      manifest: JSON.parse(
        readFileSync(
          path.join(PACKAGES_DIR, directory, 'package.json'),
          'utf8',
        ),
      ) as PackageManifest,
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
  options: Readonly<{ bench: boolean; notes: boolean }>,
): ActionType[] {
  const base = `packages/${packageDirectory}/src/{{dashCase name}}`;
  const add = (file: string, target: string): AddActionConfig => ({
    path: target,
    templateFile: resolveTemplate(packageDirectory, file),
    type: 'add',
  });

  const actions: ActionType[] = [
    add('source.ts.hbs', `${base}.ts`),
    add('test.ts.hbs', `${base}.test.ts`),
  ];

  if (options.notes) {
    actions.push(add('notes.md.hbs', `${base}.md`));
  }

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
  // Split the barrel into statements, not lines: Prettier wraps a long
  // re-export over several lines, so a statement ends only at a `;` that ends
  // a line.
  const statements = readFileSync(indexPath, 'utf8')
    .split(/(?<=;)\r?\n/u)
    .map((statement) => statement.trim())
    .filter((statement) => statement !== '');
  if (statements.includes(newLine)) {
    return;
  }

  // Sort as `perfectionist/sort-exports` checks under the `natural` type
  // eslint.config.js gives it: by module path, lowercased, and compared the
  // way the rule compares, with natural-orderby. Keep the two in step. The
  // sort is stable, so statements from one module keep their order.
  const sorted = [...statements, newLine].toSorted((a, b) =>
    compareNaturally(sortByModulePath(a), sortByModulePath(b)),
  );
  writeFileSync(indexPath, `${sorted.join('\n')}\n`);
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
    add('index.ts.hbs', `${directory}/src/index.ts`),
    add('index.test.ts.hbs', `${directory}/src/index.test.ts`),
    add('umbrella-subpath.ts.hbs', `packages/utils/src/{{dashCase pkg}}.ts`),
  ];
}

function packageTemplateAction(file: string, target: string): AddActionConfig {
  return {
    path: target,
    templateFile: path.join(REPO_ROOT, 'templates', 'package', file),
    type: 'add',
  };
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
  const match = /\bfrom\s*['"]([^'"]+)['"];$/u.exec(statement);
  return (match?.[1] ?? statement).toLowerCase();
}

function sortKeys(
  record: Readonly<Record<string, string>>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(record).toSorted(([a], [b]) => a.localeCompare(b)),
  );
}

function wireUmbrella(packageDirectory: string): string {
  const dependencyName = `@goodnight-dev/${packageDirectory}`;

  const manifestPath = path.join(UTILS_DIR, 'package.json');
  const manifest = JSON.parse(
    readFileSync(manifestPath, 'utf8'),
  ) as UmbrellaManifest;
  manifest.dependencies = sortKeys({
    ...manifest.dependencies,
    [dependencyName]: 'workspace:*',
  });
  const subpath = `./${packageDirectory}`;
  if (!Object.hasOwn(manifest.exports, subpath)) {
    const current = manifest.exports;
    const rebuilt: Record<string, unknown> = { '.': current['.'] };
    const subpaths = [
      ...Object.keys(current).filter(
        (key) => key !== '.' && key !== './package.json',
      ),
      subpath,
    ].toSorted(compareCodeUnits);
    // The built entry's path without its extension.
    const stem = `./dist/${packageDirectory}`;
    // eslint-disable-next-line perfectionist/sort-objects -- exports conditions are matched in order, so types must precede import
    const conditions = { types: `${stem}.d.mts`, import: `${stem}.mjs` };
    for (const key of subpaths) {
      rebuilt[key] = key === subpath ? conditions : current[key];
    }
    rebuilt['./package.json'] = current['./package.json'];
    manifest.exports = rebuilt;
  }
  writeFileSync(
    manifestPath,
    `${JSON.stringify(manifest, undefined, JSON_INDENT)}\n`,
  );

  const tsdownPath = path.join(UTILS_DIR, 'tsdown.config.ts');
  const tsdown = readFileSync(tsdownPath, 'utf8');
  const entry = `'src/${packageDirectory}.ts'`;
  if (!tsdown.includes(entry)) {
    writeFileSync(
      tsdownPath,
      tsdown.replace(/entry:\s*\[([^\]]*)\]/u, (_match, inner: string) => {
        const items = [
          ...inner
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
          entry,
        ];
        const index = items.filter((item) => item.includes('index.ts'));
        const rest = items
          .filter((item) => !item.includes('index.ts'))
          .toSorted(compareCodeUnits);
        return `entry: [${[...index, ...rest].join(', ')}]`;
      }),
    );
  }

  insertExportLine(
    path.join(UTILS_DIR, 'src', 'index.ts'),
    `export * from '${dependencyName}';`,
  );

  const typedocPath = path.join(REPO_ROOT, 'typedoc.json');
  const typedoc = JSON.parse(readFileSync(typedocPath, 'utf8')) as {
    [key: string]: unknown;
    entryPoints: string[];
  };
  const entryPoint = `packages/${packageDirectory}`;
  if (!typedoc.entryPoints.includes(entryPoint)) {
    typedoc.entryPoints = [...typedoc.entryPoints, entryPoint].toSorted(
      compareCodeUnits,
    );
    writeFileSync(
      typedocPath,
      `${JSON.stringify(typedoc, undefined, JSON_INDENT)}\n`,
    );
  }

  return `wired ${dependencyName} into the umbrella and TypeDoc`;
}

const wire: CustomActionFunction = (answers) =>
  wireUmbrella((answers as PackageAnswers).pkg);

// inquirer types `when` with its loose Answers map (Record<string, any>),
// which is not assignable to our answer interfaces — so these predicates take
// the loose map and narrow it.
const isTypedPackage = (answers: Readonly<Record<string, unknown>>): boolean =>
  doesSourceTemplateUseInputType((answers as unknown as FunctionAnswers).pkg);
const isAddingFunction = (
  answers: Readonly<Record<string, unknown>>,
): boolean => (answers as unknown as PackageAnswers).addFunction;

export default function registerGenerators(plop: NodePlopAPI): void {
  const dashCase = plop.getHelper('dashCase') as (text: string) => string;
  const properCase = plop.getHelper('properCase') as (text: string) => string;

  const addBarrel: CustomActionFunction = (answers) => {
    const { name, pkg } = answers as FunctionAnswers;
    insertExportLine(
      path.join(PACKAGES_DIR, pkg, 'src', 'index.ts'),
      `export { ${name} } from './${dashCase(name)}';`,
    );
    return `wired '${name}' into packages/${pkg}/src/index.ts`;
  };

  const functionNamePrompt = {
    filter: (input: string) => input.trim(),
    message: 'Function name (camelCase, e.g. snakeCase):',
    name: 'name',
    type: 'input' as const,
    validate: (input: string) =>
      /^[a-z][a-zA-Z0-9]*$/u.test(input.trim()) ||
      'Use a camelCase identifier, e.g. snakeCase',
  };
  const inputTypePrompt = {
    default: 'string',
    filter: (input: string) => input.trim(),
    message: 'Input type the function takes (e.g. string, number, unknown):',
    name: 'inputType',
    type: 'input' as const,
  };
  const notesPrompt = {
    default: true,
    message: 'Add an implementation-notes .md?',
    name: 'notes',
    type: 'confirm' as const,
  };
  const benchPrompt = {
    default: false,
    message:
      'Scaffold the benchmark harness (alternatives + parity test + bench + fixtures)?',
    name: 'bench',
    type: 'confirm' as const,
  };

  plop.setGenerator('function', {
    actions: (data) => {
      const { bench, notes, pkg } = data as FunctionAnswers;
      return [...functionFileActions(pkg, { bench, notes }), addBarrel];
    },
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
      notesPrompt,
      benchPrompt,
    ],
  });

  plop.setGenerator('package', {
    actions: (data) => {
      const answers = data as PackageAnswers;
      const actions: ActionType[] = [...packageFileActions(), wire];
      if (answers.addFunction) {
        actions.push(
          ...functionFileActions(answers.pkg, {
            bench: answers.bench ?? false,
            notes: answers.notes ?? true,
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
          if (!/^[a-z][a-z0-9-]*$/u.test(value)) {
            return 'Use a lowercase name, e.g. predicate';
          }
          return existsSync(path.join(PACKAGES_DIR, value))
            ? `packages/${value} already exists`
            : true;
        },
      },
      {
        default: (answers: PackageAnswers) =>
          `${properCase(answers.pkg)} utilities — part of the @goodnight-dev utility suite.`,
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
      { ...notesPrompt, when: isAddingFunction },
      { ...benchPrompt, when: isAddingFunction },
    ],
  });
}
