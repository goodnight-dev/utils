import { format } from 'node:util';
import { afterAll, afterEach } from 'vitest';

// A test that writes to the console fails, and so does one during which Node
// emits a process warning: output nobody reads is a leftover from debugging or
// a sign that something went wrong. The output is recorded rather than thrown,
// so a `catch` or an `expect(...).toThrow()` in the test cannot swallow it, and
// the failure lists everything that was written.

// The console methods that write. The others (`trace`, `assert`, `count`,
// `group`, `table`, and the `time` family) write through these.
const CONSOLE_METHODS = [
  'debug',
  'dir',
  'dirxml',
  'error',
  'info',
  'log',
  'warn',
] as const;

const output: string[] = [];

for (const method of CONSOLE_METHODS) {
  console[method] = (...data: readonly unknown[]): void => {
    output.push(`console.${method}: ${format(...data)}`);
  };
}

// In a Vitest worker, Node writes a process warning (a deprecation, an
// experimental feature) to stderr directly, not through the console.
process.on('warning', (warning) => {
  output.push(`${warning.name}: ${warning.message}`);
});

/**
 * Empties the record of what tests wrote.
 *
 * @returns The output recorded since the last call, oldest first.
 */
export function takeOutput(): readonly string[] {
  return output.splice(0);
}

function failOnOutput(): void {
  const written = takeOutput();
  if (written.length > 0) {
    throw new Error(`Unexpected output:\n${written.join('\n')}`);
  }
}

afterEach(failOnOutput);
// Output outside any test, such as from a test file's own `afterAll` hook.
afterAll(failOnOutput);
