/**
 * Conventional Commits, checked on the `commit-msg` git hook (see lefthook.yml)
 * and, for every commit of a pull request, by CI's `commits` job (ci.yml).
 *
 * Commit messages are for history hygiene only — they do NOT drive version
 * numbers. Version bumps are declared explicitly with Changesets. See
 * docs/adr/0001-versioning-and-commit-conventions.md.
 */

// commitlint's level for a rule that fails the commit.
const ERROR = 2;

// The longest header: the width that git and GitHub show on one line.
const HEADER_MAX_LENGTH = 72;

// Dependabot writes its own messages: a header that can run past the limit,
// release notes in the body, and no issue reference. Each one ends with
// Dependabot's sign-off, which a person's `chore(deps)` commit does not carry,
// so that commit still needs the trailer.
const DEPENDABOT_HEADER = /^chore\(deps(?:-dev)?\): /v;
const DEPENDABOT_SIGN_OFF =
  'Signed-off-by: dependabot[bot] <support@github.com>';

// The version commit of the release pull request, written by changesets/action,
// releases the changes of several issues and so names none. It is not a
// Conventional Commit either. Only this exact message is exempt.
const RELEASE_COMMIT_MESSAGE = 'Version Packages';

const isDependabotCommit = (message) =>
  DEPENDABOT_HEADER.test(message) &&
  message.trimEnd().endsWith(DEPENDABOT_SIGN_OFF);

const isReleaseCommit = (message) => message.trim() === RELEASE_COMMIT_MESSAGE;

export default {
  extends: ['@commitlint/config-conventional'],
  // Merges, reverts, and fixups stay exempt through commitlint's default
  // ignores.
  ignores: [isDependabotCommit, isReleaseCommit],
  rules: {
    // config-conventional only warns about these two, and a warning lets the
    // commit through.
    'body-leading-blank': [ERROR, 'always'],
    'footer-leading-blank': [ERROR, 'always'],
    'header-max-length': [ERROR, 'always', HEADER_MAX_LENGTH],
    // Every commit references its issue, in a trailer spelled `refs: #<issue>`
    // at the end of the message. `references-empty` alone would also pass
    // `Refs: #12`, or an issue number mentioned anywhere in the body, so
    // `trailer-exists` asks for the lowercase trailer itself.
    'references-empty': [ERROR, 'never'],
    'trailer-exists': [ERROR, 'always', 'refs: #'],
  },
};
