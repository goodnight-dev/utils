// The code points the predicate package's tests and alternatives compare
// against. (`isAsciiString` itself bounds ASCII with the regex property
// `\p{ASCII}`, not a number.) Repo-only: never re-exported from the barrel.
// `pnpm bench` inlines its values into each importing module, as tsdown does
// (scripts/bench-resolve-hook.mjs), so keep it to `export const` numbers. See
// docs/adr/0004-named-constants.md.

/** The last ASCII code point, U+007F. */
export const MAX_ASCII_CODE_POINT = 0x7f;
