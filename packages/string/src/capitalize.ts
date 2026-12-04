/**
 * Capitalize the first character of a string and lowercase the rest. The first
 * character is a full Unicode code point, so a cased letter outside the Basic
 * Multilingual Plane (Deseret, Osage, Adlam, …) is uppercased too, not skipped
 * as half of a surrogate pair.
 *
 * @param value - The string to capitalize.
 * @returns The capitalized string. An empty string is returned unchanged.
 *
 * @example
 * ```ts
 * capitalize('hELLO') // => 'Hello'
 * capitalize('world') // => 'World'
 * capitalize('éCOLE') // => 'École'
 * ```
 */
export function capitalize(value: string): string {
  // Destructuring iterates by code point, so a letter outside the Basic
  // Multilingual Plane — a surrogate pair, two UTF-16 units — comes out whole.
  // `charAt(0)` would take half of it, and uppercasing half a pair is a no-op.
  const [first = ''] = value;
  return first.toUpperCase() + value.slice(first.length).toLowerCase();
}
