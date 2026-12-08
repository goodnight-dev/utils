import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type {
  ActionType,
  AddActionConfig,
  CustomActionFunction,
  NodePlopAPI,
} from 'plop';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const PACKAGES_DIR = join(REPO_ROOT, 'packages');
const UTILS_DIR = join(PACKAGES_DIR, 'utils');

/** The indentation of the repository's JSON files, as Prettier writes them. */
const JSON_INDENT = 2;

interface FunctionAnswers {
  readonly pkg: string;
  readonly name: string;
  readonly notes: boolean;
  readonly bench: boolean;
  readonly inputType?: string;
}

interface PackageAnswers {
  readonly pkg: string;
  readonly description: string;
  readonly addFunction: boolean;
  readonly name?: string;
  readonly notes?: boolean;
  readonly bench?: boolean;
  readonly inputType?: string;
}

interface PackageManifest {
  name: string;
  dependencies?: Record<string, string>;
}

interface UtilsManifest {
  dependencies?: Record<string, string>;
  exports: Record<string, unknown>;
  [key: string]: unknown;
}

function discoverLeafPackages(): { name: string; value: string }[] {
  return readdirSync(PACKAGES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((dir) => existsSync(join(PACKAGES_DIR, dir, 'src', 'index.ts')))
    .map((dir) => ({
      dir,
      pkg: JSON.parse(
        readFileSync(join(PACKAGES_DIR, dir, 'package.json'), 'utf8'),
      ) as PackageManifest,
    }))
    .filter(({ pkg }) => Object.keys(pkg.dependencies ?? {}).length === 0)
    .map(({ dir, pkg }) => ({
      name: `${pkg.name}  (packages/${dir})`,
      value: dir,
    }));
}

function resolveTemplate(pkgDir: string, file: string): string {
  const override = join(REPO_ROOT, 'templates', pkgDir, file);
  return existsSync(override)
    ? override
    : join(REPO_ROOT, 'templates', 'function', file);
}

function sourceTemplateUsesInputType(pkgDir: string): boolean {
  // A package is "typed" — and so asked for its function's input type — only
  // when its source override actually interpolates {{inputType}} (as predicate
  // does). A package with a source override that ignores it (node) is not typed,
  // so the input-type prompt is skipped.
  const override = join(REPO_ROOT, 'templates', pkgDir, 'source.ts.hbs');
  return (
    existsSync(override) &&
    readFileSync(override, 'utf8').includes('{{inputType}}')
  );
}

function sortByModulePath(statement: string): string {
  // The module path is the string literal that ends the statement:
  // `./camel-case` in `export { camelCase } from './camel-case';`.
  const match = /\bfrom\s*['"]([^'"]+)['"];$/u.exec(statement);
  return (match?.[1] ?? statement).toLowerCase();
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

  // Sort as `perfectionist/sort-exports` checks under the options
  // eslint.config.js gives it (the rule's defaults): by module path,
  // case-insensitively, with `localeCompare` in `en-US`. Keep the two in
  // step. The sort is stable, so statements from one module keep their order.
  const sorted = [...statements, newLine].toSorted((a, b) =>
    sortByModulePath(a).localeCompare(sortByModulePath(b), 'en-US'),
  );
  writeFileSync(indexPath, `${sorted.join('\n')}\n`);
}

function sortKeys(
  obj: Readonly<Record<string, string>>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(obj).sort(([a], [b]) => a.localeCompare(b)),
  );
}

function wireUmbrella(pkg: string): string {
  const depName = `@goodnight-dev/${pkg}`;

  const manifestPath = join(UTILS_DIR, 'package.json');
  const manifest = JSON.parse(
    readFileSync(manifestPath, 'utf8'),
  ) as UtilsManifest;
  manifest.dependencies = sortKeys({
    ...manifest.dependencies,
    [depName]: 'workspace:*',
  });
  const subpath = `./${pkg}`;
  if (!(subpath in manifest.exports)) {
    const current = manifest.exports;
    const rebuilt: Record<string, unknown> = { '.': current['.'] };
    const subpaths = Object.keys(current)
      .filter((key) => key !== '.' && key !== './package.json')
      .concat(subpath)
      .sort();
    for (const key of subpaths) {
      rebuilt[key] =
        key === subpath
          ? { types: `./dist/${pkg}.d.mts`, import: `./dist/${pkg}.mjs` }
          : current[key];
    }
    rebuilt['./package.json'] = current['./package.json'];
    manifest.exports = rebuilt;
  }
  writeFileSync(
    manifestPath,
    `${JSON.stringify(manifest, null, JSON_INDENT)}\n`,
  );

  const tsdownPath = join(UTILS_DIR, 'tsdown.config.ts');
  const tsdown = readFileSync(tsdownPath, 'utf8');
  const entry = `'src/${pkg}.ts'`;
  if (!tsdown.includes(entry)) {
    writeFileSync(
      tsdownPath,
      tsdown.replace(/entry:\s*\[([^\]]*)\]/u, (_match, inner: string) => {
        const items = inner
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
          .concat(entry);
        const index = items.filter((item) => item.includes('index.ts'));
        const rest = items.filter((item) => !item.includes('index.ts')).sort();
        return `entry: [${[...index, ...rest].join(', ')}]`;
      }),
    );
  }

  insertExportLine(
    join(UTILS_DIR, 'src', 'index.ts'),
    `export * from '${depName}';`,
  );

  const typedocPath = join(REPO_ROOT, 'typedoc.json');
  const typedoc = JSON.parse(readFileSync(typedocPath, 'utf8')) as {
    entryPoints: string[];
    [key: string]: unknown;
  };
  const entryPoint = `packages/${pkg}`;
  if (!typedoc.entryPoints.includes(entryPoint)) {
    typedoc.entryPoints = [...typedoc.entryPoints, entryPoint].sort();
    writeFileSync(
      typedocPath,
      `${JSON.stringify(typedoc, null, JSON_INDENT)}\n`,
    );
  }

  return `wired ${depName} into the umbrella and TypeDoc`;
}

function functionFileActions(
  pkg: string,
  opts: Readonly<{ notes: boolean; bench: boolean }>,
): ActionType[] {
  const base = `packages/${pkg}/src/{{dashCase name}}`;
  const add = (file: string, target: string): AddActionConfig => ({
    type: 'add',
    path: target,
    templateFile: resolveTemplate(pkg, file),
  });

  const actions: ActionType[] = [
    add('source.ts.hbs', `${base}.ts`),
    add('test.ts.hbs', `${base}.test.ts`),
  ];

  if (opts.notes) {
    actions.push(add('notes.md.hbs', `${base}.md`));
  }

  if (opts.bench) {
    actions.push(
      {
        type: 'add',
        path: `packages/${pkg}/src/{{dashCase pkg}}.fixtures.ts`,
        templateFile: resolveTemplate(pkg, 'fixtures.ts.hbs'),
        skipIfExists: true,
      },
      add('alternatives.ts.hbs', `${base}.alternatives.ts`),
      add('alternatives.test.ts.hbs', `${base}.alternatives.test.ts`),
      add('bench.ts.hbs', `${base}.bench.ts`),
    );
  }

  return actions;
}

function packageFileActions(): ActionType[] {
  const dir = `packages/{{dashCase pkg}}`;
  const add = (file: string, target: string): AddActionConfig => ({
    type: 'add',
    path: target,
    templateFile: join(REPO_ROOT, 'templates', 'package', file),
  });

  return [
    add('package.json.hbs', `${dir}/package.json`),
    add('tsconfig.json.hbs', `${dir}/tsconfig.json`),
    add('tsdown.config.ts.hbs', `${dir}/tsdown.config.ts`),
    add('typedoc.json.hbs', `${dir}/typedoc.json`),
    add('README.md.hbs', `${dir}/README.md`),
    add('LICENSE.hbs', `${dir}/LICENSE`),
    add('index.ts.hbs', `${dir}/src/index.ts`),
    add('index.test.ts.hbs', `${dir}/src/index.test.ts`),
    add('umbrella-subpath.ts.hbs', `packages/utils/src/{{dashCase pkg}}.ts`),
  ];
}

export default function (plop: NodePlopAPI): void {
  const dashCase = plop.getHelper('dashCase') as (text: string) => string;
  const properCase = plop.getHelper('properCase') as (text: string) => string;

  const addBarrel: CustomActionFunction = (answers) => {
    const { pkg, name } = answers as FunctionAnswers;
    insertExportLine(
      join(PACKAGES_DIR, pkg, 'src', 'index.ts'),
      `export { ${name} } from './${dashCase(name)}';`,
    );
    return `wired '${name}' into packages/${pkg}/src/index.ts`;
  };

  const wire: CustomActionFunction = (answers) =>
    wireUmbrella((answers as PackageAnswers).pkg);

  // inquirer types `when` with its loose Answers map (Record<string, any>),
  // which is not assignable to our answer interfaces — so these predicates take
  // the loose map and narrow it.
  const isTypedPackage = (
    answers: Readonly<Record<string, unknown>>,
  ): boolean =>
    sourceTemplateUsesInputType((answers as unknown as FunctionAnswers).pkg);
  const whenAddingFunction = (
    answers: Readonly<Record<string, unknown>>,
  ): boolean => (answers as unknown as PackageAnswers).addFunction;

  const functionName = {
    type: 'input' as const,
    name: 'name',
    message: 'Function name (camelCase, e.g. snakeCase):',
    validate: (input: string) =>
      /^[a-z][a-zA-Z0-9]*$/u.test(input.trim()) ||
      'Use a camelCase identifier, e.g. snakeCase',
    filter: (input: string) => input.trim(),
  };
  const inputType = {
    type: 'input' as const,
    name: 'inputType',
    message: 'Input type the function takes (e.g. string, number, unknown):',
    default: 'string',
    filter: (input: string) => input.trim(),
  };
  const addNotes = {
    type: 'confirm' as const,
    name: 'notes',
    message: 'Add an implementation-notes .md?',
    default: true,
  };
  const addBench = {
    type: 'confirm' as const,
    name: 'bench',
    message:
      'Scaffold the benchmark harness (alternatives + parity test + bench + fixtures)?',
    default: false,
  };

  plop.setGenerator('function', {
    description: 'Add a utility function to an existing leaf package',
    prompts: [
      {
        type: 'list',
        name: 'pkg',
        message: 'Which package?',
        choices: discoverLeafPackages(),
      },
      functionName,
      { ...inputType, when: isTypedPackage },
      addNotes,
      addBench,
    ],
    actions: (data) => {
      const { pkg, notes, bench } = data as FunctionAnswers;
      return [...functionFileActions(pkg, { notes, bench }), addBarrel];
    },
  });

  plop.setGenerator('package', {
    description:
      'Scaffold a new leaf package, optionally with a first function',
    prompts: [
      {
        type: 'input',
        name: 'pkg',
        message: 'Package area name (lowercase, e.g. predicate):',
        validate: (input: string) => {
          const value = input.trim();
          if (!/^[a-z][a-z0-9-]*$/u.test(value)) {
            return 'Use a lowercase name, e.g. predicate';
          }
          return existsSync(join(PACKAGES_DIR, value))
            ? `packages/${value} already exists`
            : true;
        },
        filter: (input: string) => input.trim(),
      },
      {
        type: 'input',
        name: 'description',
        message: 'package.json description:',
        default: (answers: PackageAnswers) =>
          `${properCase(answers.pkg)} utilities — part of the @goodnight-dev utility suite.`,
      },
      {
        type: 'confirm',
        name: 'addFunction',
        message: 'Add a first function now?',
        default: true,
      },
      { ...functionName, when: whenAddingFunction },
      {
        ...inputType,
        when: (answers: Readonly<Record<string, unknown>>) =>
          whenAddingFunction(answers) && isTypedPackage(answers),
      },
      { ...addNotes, when: whenAddingFunction },
      { ...addBench, when: whenAddingFunction },
    ],
    actions: (data) => {
      const answers = data as PackageAnswers;
      const actions: ActionType[] = [...packageFileActions(), wire];
      if (answers.addFunction) {
        actions.push(
          ...functionFileActions(answers.pkg, {
            notes: answers.notes ?? true,
            bench: answers.bench ?? false,
          }),
          addBarrel,
        );
      }
      return actions;
    },
  });
}
