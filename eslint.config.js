import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import eslint from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import prettier from 'eslint-config-prettier';
import functional from 'eslint-plugin-functional';
import perfectionist from 'eslint-plugin-perfectionist';
import regexp from 'eslint-plugin-regexp';
import unicorn from 'eslint-plugin-unicorn';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Unused bindings, for `no-unused-vars` in its TypeScript and core forms.
// Every parameter counts, so one held only for its position starts with `_`,
// and a `_` name that is used after all is reported. A caught error is used or
// left unbound (`catch {}`).
const UNUSED_VARIABLES = {
  args: 'all',
  argsIgnorePattern: '^_',
  caughtErrors: 'all',
  ignoreRestSiblings: false,
  reportUsedIgnorePattern: true,
  vars: 'all',
};

// Names, for `naming-convention`: camelCase by default, and PascalCase for
// types. A module-level `const` may also be UPPER_CASE, the form of the named
// numbers that `no-magic-numbers` asks for, or PascalCase, as a frozen table
// such as `HttpStatus` is. An object key or a type property may also be
// UPPER_CASE or snake_case, as a data format names its fields, and a name that
// needs quotes is left as it is. A parameter held only for its position starts
// with `_`, as `UNUSED_VARIABLES` asks.
const NAMING_CONVENTION = [
  { format: ['camelCase'], selector: 'default' },
  { format: ['PascalCase'], selector: 'typeLike' },
  { format: ['camelCase', 'PascalCase'], selector: 'import' },
  {
    format: ['camelCase', 'PascalCase', 'UPPER_CASE'],
    modifiers: ['const', 'global'],
    selector: 'variable',
  },
  { format: ['camelCase'], leadingUnderscore: 'allow', selector: 'parameter' },
  {
    format: ['camelCase', 'snake_case', 'UPPER_CASE'],
    selector: ['objectLiteralProperty', 'typeProperty'],
  },
  {
    // eslint-disable-next-line unicorn/no-null -- `naming-convention` skips the format check for a `null` format
    format: null,
    modifiers: ['requiresQuotes'],
    selector: ['objectLiteralMethod', 'objectLiteralProperty', 'typeProperty'],
  },
];

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/docs/api/**',
      // Local working folders: ESLint reads no ignore file, and `.claude/`
      // holds full copies of the repository in agent worktrees.
      '.claude/',
      '.planning/',
      '**/.tmp/**',
    ],
  },
  {
    // A disable comment or inline config that no longer suppresses anything is
    // stale, and stale suppressions hide the next real finding. Fail on them.
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
      reportUnusedInlineConfigs: 'error',
    },
  },
  {
    // A directive that turns a rule off names the rule, covers a bounded span
    // (an `eslint-disable` needs its `eslint-enable`), and says why after
    // ` -- `, so the reason is reviewed with the code it excuses.
    extends: [comments.recommended],
    rules: {
      '@eslint-community/eslint-comments/require-description': 'error',
    },
  },
  eslint.configs.recommended,
  // Sorted code, in natural order (`item2` before `item10`): imports,
  // exports, object keys, interface and union members, and top-level
  // declarations. The rules autofix (`eslint --fix`), so an import, key, or
  // re-export added by hand or by the `pnpm new` scaffold lands in one
  // deterministic place. Where an order carries meaning (the conditions of a
  // package.json `exports` entry), a directive at that site keeps it.
  perfectionist.configs['recommended-natural'],
  {
    // Imports in one order, with a blank line between groups and none inside:
    // side effects, in the order written; packages, Node's built-ins among
    // them; internal modules (`@/`, `#`); parents; siblings and the index. The
    // preset gives type imports groups of their own. Here a type import stays
    // in its module's group, as a statement right before the module's values:
    //
    //   import type { Stats } from 'node:fs';
    //   import { statSync } from 'node:fs';
    //
    // `no-duplicate-imports`, below, allows a module that pair and no more. No
    // other rule here reports a type named inside the braces of a value import
    // (`import { type Stats, statSync }`), so `no-restricted-syntax` does.
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          message:
            'Import types in a statement of their own: import type { ... }.',
          selector:
            'ImportDeclaration[importKind!="type"] > ImportSpecifier[importKind="type"]',
        },
      ],
      'perfectionist/sort-imports': [
        'error',
        {
          fallbackSort: { type: 'type-import-first' },
          groups: [
            ['side-effect', 'side-effect-style'],
            ['builtin', 'external'],
            'internal',
            'parent',
            ['sibling', 'index'],
            'ts-equals-import',
            'unknown',
          ],
          order: 'asc',
          type: 'natural',
        },
      ],
    },
  },
  {
    // Every rule of eslint-plugin-regexp, for every file: a pattern that cannot
    // match, that can backtrack or move super-linearly, or that says more than
    // it means. With the `all` config, a rule that an update adds is on from
    // that update's first run. The config turns off three core rules
    // (`no-invalid-regexp`, `no-useless-backreference`,
    // `no-empty-character-class`) in favor of its own versions of them, and it
    // ships six rules as warnings, which are errors here like every other rule.
    // This block sets those six, and the options of the two rules that write
    // escapes as unicorn's escape rules do. The block after it turns off the
    // two that repeat a core rule.
    extends: [regexp.configs['flat/all']],
    rules: {
      'regexp/confusing-quantifier': 'error',
      // `unicorn/prefer-unicode-code-point-escapes` asks for `\u{A0}` where
      // this rule's default asks for `\xA0`, so no escape of a code point up to
      // U+00FF could pass both. `never` agrees with unicorn, and this rule also
      // reads a pattern passed to `new RegExp` as a string, where unicorn sees
      // no escape.
      'regexp/hexadecimal-escape': ['error', 'never'],
      // Hexadecimal and Unicode escapes in uppercase (`\xA0`, `\u{1F600}`), as
      // `unicorn/escape-case` writes them in strings and patterns. This rule
      // also reads a pattern passed to `new RegExp` as a string, where unicorn
      // sees plain text. An escape in a regex literal can draw a report from
      // each, with the same fix.
      'regexp/letter-case': [
        'error',
        { hexadecimalEscape: 'uppercase', unicodeEscape: 'uppercase' },
      ],
      'regexp/no-empty-alternative': 'error',
      'regexp/no-lazy-ends': 'error',
      'regexp/no-potentially-useless-backreference': 'error',
      'regexp/no-useless-flag': 'error',
      'regexp/optimal-lookaround-quantifier': 'error',
    },
  },
  {
    // The regexp rules that repeat a core rule.
    rules: {
      // Asks for the `u` or `v` flag, which core `require-unicode-regexp`,
      // below, requires too.
      'regexp/require-unicode-regexp': 'off',
      // Asks for the `v` flag, which core `require-unicode-regexp`, below,
      // requires wherever the code may use it.
      'regexp/require-unicode-sets-regexp': 'off',
    },
  },
  {
    // Every rule of eslint-plugin-unicorn, for every file. With the `all`
    // preset, a rule that an update adds is on from that update's first run.
    // The preset ships no warnings, and it turns off five core rules for its
    // own versions of them (`id-match`, `logical-assignment-operators`,
    // `no-negated-condition`, `no-nested-ternary`, `no-process-exit`).
    // eslint-config-prettier turns off `empty-brace-spaces` and
    // `number-literal-case`, which are Prettier's to decide, and unicorn's
    // `no-nested-ternary`, so the core rules block below turns the core version
    // back on. This block sets the options of the rules that take them, the
    // blocks after it turn off the rules that do not fit and those the code or
    // its platform is not ready for, and the last block of the file sets
    // `template-indent`.
    extends: [unicorn.configs.all],
    rules: {
      // A name in a comment takes the case its owner gives it (`JSON`,
      // `TypeScript`, `Unicode`), where the comment has it all lowercase or
      // all uppercase too. A name that means code goes in backticks, which the
      // rule skips, as in the `http` package. `git` keeps its case: in these
      // comments it is the command.
      'unicorn/comment-content': [
        'error',
        { replacements: { '\\bgit\\b': false } },
      ],
      // Each kind of function in one form: an exported function is a
      // declaration, and a callback, a function stored in a variable, and any
      // other function expression is an arrow function. Named functions and
      // object-literal methods take either form for now; both forms appear.
      'unicorn/consistent-function-style': [
        'error',
        {
          callbacks: 'arrow-function',
          default: 'arrow-function',
          defaultExport: 'declaration',
          namedExports: 'declaration',
          namedFunctions: 'ignore',
          objectProperties: 'ignore',
          reassignedVariables: 'arrow-function',
          typedVariables: 'arrow-function',
        },
      ],
      // A work-in-progress marker in a comment fails unless it names the issue
      // that tracks it, as in `TODO(#123)`, which `ignore` passes. The rule
      // checks the rest through core `no-warning-comments`, which on its own
      // would fail that form too. The `pnpm new` scaffold seeds its output
      // with bare markers for the steps it cannot do for you, so `pnpm check`
      // stays red until each one is resolved. A marker that gives a date
      // instead fails once the date passes, in every run.
      'unicorn/expiring-todo-comments': [
        'error',
        {
          allowWarningComments: false,
          checkDates: true,
          checkDatesOnPullRequests: true,
          ignore: [/\b(?:fixme|todo|x{3})\(#\d+\)/iv],
        },
      ],
      // `a ||= b`, not `a = a || b` or an `if` that means the same.
      'unicorn/logical-assignment-operators': [
        'error',
        'always',
        { enforceForIfStatements: true },
      ],
      // Decimal numbers of four or more digits group in threes (`1_024`).
      // Hexadecimal groups in fours, so a code point keeps its U+ form
      // (`0xd800`) and only a longer value takes a separator (`0x10_ffff`).
      'unicorn/numeric-separators-style': [
        'error',
        {
          hexadecimal: { groupLength: 4 },
          number: { groupLength: 3, minimumDigits: 4 },
        },
      ],
      'unicorn/single-line-block-comment-style': ['error', 'single-line'],
      // At most three paths through a `try` block, so it stays clear which
      // call it guards. The default, one, reports a single `if` or ternary.
      'unicorn/try-complexity': ['error', { max: 3 }],
    },
  },
  {
    // The unicorn rules that do not fit this code.
    rules: {
      // Goes by where Prettier breaks a line, so reformatting a file can change
      // what it reports.
      'unicorn/consistent-arrow-return-style': 'off',
      // Orders a class's members by kind in an order that perfectionist's
      // `sort-classes`, which runs, contradicts, so a class that mixes static,
      // private, and public members could not pass both.
      'unicorn/consistent-class-member-order': 'off',
      // Holds every identifier to one pattern, where names here follow one for
      // each kind, which `naming-convention` checks (`NAMING_CONVENTION`).
      'unicorn/id-match': 'off',
      // Doc comments keep the TSDoc form used here, with ` * ` on each line of
      // a multi-line comment; a one-line comment stays on one line.
      'unicorn/no-asterisk-prefix-in-documentation-comments': 'off',
      // Each package's entry point re-exports its modules by design.
      'unicorn/no-barrel-files': 'off',
      // Names such as `newLine` are idiomatic.
      'unicorn/no-keyword-prefix': 'off',
      // Comments here are wrapped by hand.
      'unicorn/no-manually-wrapped-comments': 'off',
      // Reports plain code, such as `new Set(codes).size`.
      'unicorn/no-unreadable-new-expression': 'off',
    },
  },
  {
    // The unicorn rules that ask for more than the code can use yet. The
    // packages are checked against ES2023, whose types have no `Error.isError`
    // or `RegExp.escape`, and Node 24, the oldest version supported, has no
    // `Iterator.concat`, `Temporal`, or base64 and hexadecimal methods on
    // `Uint8Array`.
    rules: {
      'unicorn/prefer-error-is-error': 'off',
      'unicorn/prefer-iterator-concat': 'off',
      'unicorn/prefer-regexp-escape': 'off',
      'unicorn/prefer-temporal': 'off',
      'unicorn/prefer-uint8array-base64': 'off',
      'unicorn/prefer-uint8array-hex': 'off',
    },
  },
  {
    // `using`, which this rule asks for, needs `Symbol.dispose`. Node 24 has it,
    // so the rule stays on for the code that runs only on Node: the `node`
    // package, the scripts, the plopfile, and the config files. The other
    // packages run in any JavaScript runtime and rely on ES2023 alone, which
    // does not have it.
    files: ['packages/*/src/**/*.ts'],
    ignores: ['packages/node/**'],
    rules: {
      'unicorn/prefer-dispose': 'off',
    },
  },
  {
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Type-aware rules beyond the strict and stylistic presets. Each makes a
      // class of mistake unrepresentable rather than merely discouraged: a
      // `switch` that silently misses a union member, a shadowed binding, a
      // function that returns a value on only some paths, or a type import
      // that leaves a side-effect import behind under `verbatimModuleSyntax`.
      // A method that reads no `this` is a function, not a method.
      '@typescript-eslint/class-methods-use-this': 'error',
      '@typescript-eslint/consistent-return': 'error',
      // `as` never shapes an object or array literal: a literal is annotated
      // or checked with `satisfies`, so a missing or misspelled property is an
      // error rather than an assertion.
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        {
          arrayLiteralTypeAssertions: 'never',
          assertionStyle: 'as',
          objectLiteralTypeAssertions: 'never',
        },
      ],
      '@typescript-eslint/consistent-type-exports': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/default-param-last': 'error',
      // Every function an export exposes, down to one inside an exported
      // array, declares its return type. None of the rule's allowances apply:
      // a typed variable, an enclosing function's return type, or an
      // `as const` body does not stand in for it.
      '@typescript-eslint/explicit-module-boundary-types': [
        'error',
        {
          allowArgumentsExplicitlyTypedAsAny: false,
          allowDirectConstAssertionInArrowFunctions: false,
          allowHigherOrderFunctions: false,
          allowOverloadFunctions: false,
          allowTypedFunctionExpressions: false,
        },
      ],
      // At most three parameters. A function that needs more takes an options
      // object, which counts as one. A hot path whose forms that fit three
      // measure slower keeps its parameters, and so does a rejected
      // alternative kept as it was benchmarked: each carries a directive at
      // that site whose reason cites the benchmark, as `complexity` does.
      '@typescript-eslint/max-params': ['error', { max: 3 }],
      '@typescript-eslint/method-signature-style': 'error',
      // Names by kind, as `NAMING_CONVENTION` lists them.
      '@typescript-eslint/naming-convention': ['error', ...NAMING_CONVENTION],
      // A value typed `unknown` can print as `[object Object]` too.
      '@typescript-eslint/no-base-to-string': ['error', { checkUnknown: true }],
      // A thenable that is not a `Promise` is handled like one, and `void`
      // does not drop a promise, since it gives no reason: a promise that is
      // safe to leave is named in this rule's options, with its reason.
      '@typescript-eslint/no-floating-promises': [
        'error',
        { checkThenables: true, ignoreVoid: false },
      ],
      '@typescript-eslint/no-import-type-side-effects': 'error',
      // A closure made in a loop does not capture a binding the loop changes.
      '@typescript-eslint/no-loop-func': 'error',
      // A number gets a name: a `const`, or the key of an object literal. Only
      // -1, 0, 1, and 0n go without (`.at(-1)` is the last element). Tests
      // too: a sample value is named for what it stands in for. See
      // docs/adr/0004-named-constants.md.
      '@typescript-eslint/no-magic-numbers': [
        'error',
        { enforceConst: true, ignore: [-1, 0, 1, '0n'] },
      ],
      // No binding shadows another, one declared later in the enclosing scope
      // included, and no value takes the name of a type in scope. A name in a
      // function type stays exempt: it binds nothing at run time.
      '@typescript-eslint/no-shadow': [
        'error',
        {
          hoist: 'all',
          ignoreFunctionTypeParameterNameValueShadow: true,
          ignoreTypeValueShadow: false,
        },
      ],
      // A boolean is never compared with `true` or `false`, a nullable one
      // included. With `strict-boolean-expressions` below, a nullable boolean
      // resolves through `??` (`!(stats?.isFile() ?? false)`). The autofix
      // leaves the bare nullable boolean, which that rule rejects, so such a
      // site is fixed by hand.
      '@typescript-eslint/no-unnecessary-boolean-literal-compare': [
        'error',
        {
          allowComparingNullableBooleansToFalse: false,
          allowComparingNullableBooleansToTrue: false,
        },
      ],
      // A type guard whose argument's type already decides it is reported,
      // as any other condition whose result cannot change is.
      '@typescript-eslint/no-unnecessary-condition': [
        'error',
        { checkTypePredicates: true },
      ],
      '@typescript-eslint/no-unnecessary-qualifier': 'error',
      // `as const` on a literal that already has its literal type is noise.
      '@typescript-eslint/no-unnecessary-type-assertion': [
        'error',
        { checkLiteralConstAssertions: true },
      ],
      '@typescript-eslint/no-unused-vars': ['error', UNUSED_VARIABLES],
      '@typescript-eslint/no-useless-empty-export': 'error',
      // Only an `Error` is thrown, never a value typed `any` or `unknown`. A
      // caught error may still be rethrown as it is.
      '@typescript-eslint/only-throw-error': [
        'error',
        {
          allowRethrowing: true,
          allowThrowingAny: false,
          allowThrowingUnknown: false,
        },
      ],
      // `??` for a fallback, in a condition too.
      '@typescript-eslint/prefer-nullish-coalescing': [
        'error',
        { ignoreConditionalTests: false },
      ],
      '@typescript-eslint/prefer-readonly': 'error',
      // Parameters are read-only by contract, checked deeply. Inferred types
      // (callback parameters typed by a library) are exempt because their
      // shape is not ours to change, and so are the Node and tooling types that
      // have no read-only form: a `Buffer` is a mutable byte view by design.
      '@typescript-eslint/prefer-readonly-parameter-types': [
        'error',
        {
          allow: [
            { from: 'package', name: 'Buffer', package: 'buffer' },
            { from: 'package', name: 'Stats', package: 'node:fs' },
            { from: 'package', name: 'NodePlopAPI', package: 'node-plop' },
            {
              from: 'package',
              name: ['ExportDeclaration', 'Statement'],
              package: 'typescript',
            },
          ],
          ignoreInferredTypes: true,
        },
      ],
      '@typescript-eslint/promise-function-async': 'error',
      // unicorn's `require-array-sort-compare`, which runs for every file,
      // reports the same calls on an array of any element type, strings
      // included.
      '@typescript-eslint/require-array-sort-compare': 'off',
      // A returned promise is awaited, so the function stays in an async stack
      // trace and a `try` around the `return` catches its rejection.
      '@typescript-eslint/return-await': ['error', 'always'],
      // Conditions must be booleans: no truthiness on strings, numbers, or
      // nullable values, where `0`, `''`, and `undefined` collapse together.
      '@typescript-eslint/strict-boolean-expressions': [
        'error',
        {
          allowNullableObject: false,
          allowNumber: false,
          allowString: false,
        },
      ],
      '@typescript-eslint/strict-void-return': 'error',
      // A `switch` over a union names every member and has no `default`, so a
      // new member fails each `switch` until it is handled there. A `switch`
      // over any other type needs its `default`.
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        {
          allowDefaultCaseForExhaustiveSwitch: false,
          considerDefaultExhaustiveForUnions: false,
          requireDefaultForNonUnion: true,
        },
      ],
      // The TypeScript extensions above replace the core rules.
      'class-methods-use-this': 'off',
      'max-params': 'off',
      'no-loop-func': 'off',
    },
  },
  {
    // Every type a declaration names is read-only all the way down
    // (`ReadonlyDeep`), as `prefer-readonly-parameter-types` holds parameters:
    // no field, element, or nested object can be changed through it. A type
    // with no read-only form, such as one that holds a `Buffer`, keeps a
    // directive at that site.
    files: ['**/*.ts'],
    plugins: { functional },
    rules: {
      'functional/type-declaration-immutability': [
        'error',
        {
          rules: [
            {
              comparator: 'AtLeast',
              identifiers: '.+',
              immutability: 'ReadonlyDeep',
            },
          ],
        },
      ],
    },
  },
  {
    extends: [tseslint.configs.disableTypeChecked],
    files: ['**/*.{js,cjs,mjs}'],
    languageOptions: { globals: globals.node },
    rules: {
      // The core forms of the TypeScript rules above, for the scripts.
      'class-methods-use-this': 'error',
      'max-params': ['error', { max: 3 }],
      'no-loop-func': 'error',
      'no-magic-numbers': [
        'error',
        { enforceConst: true, ignore: [-1, 0, 1, '0n'] },
      ],
      'no-shadow': ['error', { hoist: 'all' }],
      'no-unused-vars': ['error', UNUSED_VARIABLES],
    },
  },
  {
    // Strict equality only, with no `null` carve-out. `x == null` is a common
    // idiom for "null or undefined", but loose equality also matches
    // `document.all` (an object the language deliberately makes `== null`), and
    // it hides which of the two nullish values the code expects. Spelling out
    // `=== null || === undefined` keeps every comparison exact.
    rules: {
      eqeqeq: ['error', 'always'],
    },
  },
  {
    // Core rules beyond `eslint:recommended`, for every file. They target
    // implicit behavior (coercion, parameter mutation, comma sequences,
    // assignment in a return or a chain, a callback that forgets to return),
    // legacy hazards (`__proto__`, `eval`, labels, wrapper objects, extending
    // built-ins), and dead or redundant code.
    rules: {
      // A setter has its getter, in type declarations too. A getter alone is
      // a read-only property, so `getWithoutSet` stays off.
      'accessor-pairs': ['error', { enforceForTSTypes: true }],
      // `forEach` included: a value returned from its callback is discarded.
      'array-callback-return': ['error', { checkForEach: true }],
      // At most 10 paths through a function (cyclomatic complexity, classic
      // variant), so each can be tested path by path. A function over the cap
      // is split. A hot path whose split measures slower stays whole, and so
      // does a rejected alternative kept as it was benchmarked: each carries an
      // `eslint-disable-next-line complexity` directive whose reason cites its
      // `<name>.bench.ts` (CONTRIBUTING.md §1, "Breaking a lint rule").
      complexity: ['error', { max: 10, variant: 'classic' }],
      'default-case-last': 'error',
      'grouped-accessor-pairs': ['error', 'getBeforeSet'],
      'guard-for-in': 'error',
      'max-classes-per-file': ['error', 1],
      // Nesting, which the complexity cap does not measure: blocks at most
      // three deep and callbacks at most four, so a deeper branch moves into a
      // named function. Broken only as the cap is, at one site with a reason.
      'max-depth': ['error', { max: 3 }],
      'max-nested-callbacks': ['error', { max: 4 }],
      'no-alert': 'error',
      'no-await-in-loop': 'error',
      'no-caller': 'error',
      'no-constructor-return': 'error',
      // One import and one re-export statement per module. A type-only import
      // stays a statement of its own, as `consistent-type-imports` writes it.
      'no-duplicate-imports': [
        'error',
        { allowSeparateTypeImports: true, includeExports: true },
      ],
      'no-else-return': ['error', { allowElseIf: false }],
      'no-eval': 'error',
      'no-extend-native': 'error',
      'no-extra-bind': 'error',
      'no-implicit-coercion': 'error',
      'no-iterator': 'error',
      'no-labels': 'error',
      'no-lone-blocks': 'error',
      'no-lonely-if': 'error',
      'no-multi-assign': 'error',
      'no-multi-str': 'error',
      'no-nested-ternary': 'error',
      'no-new': 'error',
      'no-new-wrappers': 'error',
      'no-object-constructor': 'error',
      'no-octal-escape': 'error',
      'no-param-reassign': ['error', { props: true }],
      'no-promise-executor-return': 'error',
      'no-proto': 'error',
      'no-return-assign': ['error', 'always'],
      'no-script-url': 'error',
      'no-self-compare': 'error',
      'no-sequences': 'error',
      'no-template-curly-in-string': 'error',
      'no-undef-init': 'error',
      'no-unmodified-loop-condition': 'error',
      'no-unneeded-ternary': ['error', { defaultAssignment: false }],
      'no-unreachable-loop': 'error',
      'no-useless-call': 'error',
      'no-useless-computed-key': 'error',
      'no-useless-concat': 'error',
      'no-useless-rename': 'error',
      'no-useless-return': 'error',
      'object-shorthand': 'error',
      'operator-assignment': ['error', 'always'],
      // A function expression that uses `this` is reported too, so `this` in
      // a callback is always the enclosing one.
      'prefer-arrow-callback': ['error', { allowUnboundThis: false }],
      'prefer-exponentiation-operator': 'error',
      'prefer-numeric-literals': 'error',
      'prefer-object-has-own': 'error',
      'prefer-object-spread': 'error',
      'prefer-regex-literals': ['error', { disallowRedundantWrapping: true }],
      'prefer-template': 'error',
      radix: 'error',
      // Every regex parses in Unicode sets mode, the `v` flag: the stricter
      // syntax of `u` and more (a stray `{` or an unknown escape is an error,
      // not a literal, and punctuation inside a class is escaped), code-point
      // semantics, and set operations in classes. The block after this one
      // lets code that ships keep `u`.
      'require-unicode-regexp': ['error', { requireFlag: 'v' }],
      'symbol-description': 'error',
      'unicode-bom': ['error', 'never'],
      yoda: ['error', 'never'],
    },
  },
  {
    // Code that ships from the packages that run in any JavaScript runtime may
    // keep the `u` flag, and so may the rejected alternatives benchmarked
    // against it: a module with a `v` pattern fails to parse on a runtime older
    // than ES2024. The empty options drop `requireFlag`, which a severity alone
    // would keep, so either flag passes.
    files: ['packages/*/src/**/*.ts'],
    ignores: [
      'packages/node/**',
      '**/*.bench.ts',
      '**/*.fixtures.ts',
      '**/*.test.ts',
    ],
    rules: {
      'require-unicode-regexp': ['error', {}],
    },
  },
  {
    // Shipped package code: no console output, and no type assertion that is
    // narrower than what the checker can prove. (Tooling such as the plopfile
    // and release scripts logs by design and casts parsed JSON.)
    files: ['packages/*/src/**/*.ts'],
    rules: {
      '@typescript-eslint/no-unsafe-type-assertion': 'error',
      'no-console': 'error',
    },
  },
  {
    extends: [vitest.configs.recommended],
    // The test suites. Benchmarks (`*.bench.ts`) are not tests: they call
    // Vitest's `test` for its `bench` fixture and assert nothing.
    //
    // Every rule of @vitest/eslint-plugin, the ones beyond `recommended`
    // listed here by name, so a rule that an update adds is weighed then. Left
    // out: the padding rules, which set blank lines, as Prettier does;
    // `no-restricted-matchers` and `no-restricted-vi-methods`, which restrict
    // only what a list names; `no-done-callback`, which is deprecated; and the
    // rules that contradict one that runs: `no-importing-vitest-globals`
    // (`prefer-importing-vitest-globals`), `prefer-to-be-truthy` and
    // `prefer-to-be-falsy` (`prefer-strict-boolean-matchers`),
    // `prefer-called-once` (`prefer-called-times`), `no-hooks`
    // (`require-hook`), and `prefer-describe-function-title` (`valid-title`,
    // which takes a string title here). `require-test-timeout` is off, as in
    // the plugin's own `all` config: Vitest's default timeout applies to every
    // test. `prefer-expect-assertions` is off: it would have every test state
    // how many assertions it makes, where `expect-expect` checks that each
    // makes one.
    files: ['**/*.test.ts'],
    rules: {
      // `.each`, the form the suites use, for `describe`, `it`, and the rest.
      'vitest/consistent-each-for': [
        'error',
        { describe: 'each', it: 'each', suite: 'each', test: 'each' },
      ],
      'vitest/consistent-test-filename': 'error',
      'vitest/consistent-test-it': [
        'error',
        { fn: 'it', withinDescribe: 'it' },
      ],
      'vitest/consistent-vitest-vi': 'error',
      // Every test asserts something. `expectTypeOf` counts: each package's
      // tsconfig includes its tests, so `pnpm typecheck` fails a type-level
      // assertion that does not hold.
      'vitest/expect-expect': [
        'error',
        { assertFunctionNames: ['assert', 'expect', 'expectTypeOf'] },
      ],
      'vitest/hoisted-apis-on-top': 'error',
      'vitest/max-expects': 'error',
      'vitest/max-nested-describe': 'error',
      'vitest/no-alias-methods': 'error',
      'vitest/no-conditional-in-test': 'error',
      'vitest/no-conditional-tests': 'error',
      // A skipped test passes as quietly as a working one.
      'vitest/no-disabled-tests': 'error',
      'vitest/no-duplicate-hooks': 'error',
      // A focused test quietly skips every other test in its file. Without the
      // autofix, the commit hook fails on a `.only` instead of deleting it.
      'vitest/no-focused-tests': ['error', { fixable: false }],
      'vitest/no-large-snapshots': 'error',
      'vitest/no-test-prefixes': 'error',
      'vitest/no-test-return-statement': 'error',
      'vitest/prefer-called-times': 'error',
      'vitest/prefer-called-with': 'error',
      'vitest/prefer-comparison-matcher': 'error',
      'vitest/prefer-each': 'error',
      'vitest/prefer-equality-matcher': 'error',
      'vitest/prefer-expect-resolves': 'error',
      'vitest/prefer-expect-type-of': 'error',
      'vitest/prefer-hooks-in-order': 'error',
      'vitest/prefer-hooks-on-top': 'error',
      'vitest/prefer-import-in-mock': 'error',
      'vitest/prefer-importing-vitest-globals': 'error',
      // A top-level `describe` names its subject as the code does, a
      // PascalCase table such as `HttpStatus` included.
      'vitest/prefer-lowercase-title': [
        'error',
        { ignoreTopLevelDescribe: true },
      ],
      'vitest/prefer-mock-promise-shorthand': 'error',
      'vitest/prefer-mock-return-shorthand': 'error',
      'vitest/prefer-snapshot-hint': 'error',
      'vitest/prefer-spy-on': 'error',
      'vitest/prefer-strict-boolean-matchers': 'error',
      'vitest/prefer-strict-equal': 'error',
      'vitest/prefer-to-be': 'error',
      'vitest/prefer-to-be-object': 'error',
      'vitest/prefer-to-contain': 'error',
      'vitest/prefer-to-have-been-called-times': 'error',
      'vitest/prefer-to-have-length': 'error',
      'vitest/prefer-todo': 'error',
      'vitest/prefer-vi-mocked': 'error',
      'vitest/require-awaited-expect-poll': 'error',
      'vitest/require-hook': 'error',
      'vitest/require-mock-type-parameters': 'error',
      'vitest/require-to-throw-message': 'error',
      'vitest/require-top-level-describe': 'error',
      'vitest/unbound-method': 'error',
      // Allows the second argument of `expect(value, message)`, which names
      // the failing input when one assertion runs over a whole corpus.
      'vitest/valid-expect': ['error', { maxArgs: 2 }],
      'vitest/warn-todo': 'error',
    },
  },
  prettier,
  {
    // After `eslint-config-prettier`, which turns both of these off.
    rules: {
      // The `all` form never conflicts with Prettier, and braces on every block
      // keep a one-line `if` from growing a second statement outside its body.
      curly: ['error', 'all'],
      // The text of an indented template lines up with the code around it. The
      // options are the ones eslint-config-prettier gives for running the rule
      // beside Prettier, which formats HTML, CSS, GraphQL, and Markdown
      // templates itself.
      'unicorn/template-indent': [
        'error',
        {
          comments: ['indent'],
          functions: ['dedent', 'stripIndent'],
          selectors: [],
          tags: ['outdent', 'dedent', 'sql', 'styled'],
        },
      ],
    },
  },
);
