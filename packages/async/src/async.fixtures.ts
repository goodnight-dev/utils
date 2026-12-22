// Shared inputs for the async package's tests, parity checks, and benchmarks.
// Repo-only: not re-exported from the barrel, so it never reaches `dist`. One
// corpus for the package, so every function runs over the same sources.

/**
 * A named source of numbers for the parity checks and benchmarks. `items` makes
 * a fresh source for each run, since a generator can be iterated only once.
 */
export interface SequenceInput {
  readonly items: () => Readonly<AsyncIterable<number> | Iterable<number>>;
  readonly name: string;
}

/** What {@link traced} records and hands back. */
export interface Traced {
  /**
   * What happened, in order: `pull a` when the source hands out `a`, `start a`
   * and `end a` around its step, and `close` when the source finishes or is
   * closed. A test adds its own, such as the results it takes, with
   * {@link Traced.record}.
   */
  readonly events: readonly string[];
  /** The source, synchronous or async as asked. */
  readonly items: Readonly<AsyncIterable<string> | Iterable<string>>;
  /** Adds an event of the test's own to {@link Traced.events}. */
  readonly record: (event: string) => void;
  /** A step that records its start and end and resolves to {@link label}. */
  readonly step: (item: string, index: number) => Promise<string>;
}

/** How a {@link traced} source and its step behave. */
export interface TraceOptions {
  /** The item whose step rejects, with {@link STEP_ERROR}. */
  readonly failingItem?: string;
  /** An async generator in place of a synchronous one. */
  readonly isAsync?: boolean;
  /** The item the source throws {@link SOURCE_ERROR} at, in place of it. */
  readonly sourceFailsAt?: string;
}

/**
 * How many items the longer sources hold: enough that the cost per item
 * outweighs the cost per call.
 */
const MANY_ITEMS = 100;

const NUMBERS: readonly number[] = Array.from(
  { length: MANY_ITEMS },
  (_, index) => index,
);

const NUMBER_SET: ReadonlySet<number> = new Set(NUMBERS);

/** The items most tests step through. */
export const ITEMS: readonly string[] = ['a', 'b', 'c'];

/**
 * An already-settled promise, for a step or a source to await as a real one
 * awaits I/O.
 */
export const SETTLED: Promise<void> = Promise.resolve();

/** The error a {@link traced} step rejects with. */
export const STEP_ERROR: Error = new Error('step failed');

/** The error a {@link traced} source throws. */
export const SOURCE_ERROR: Error = new Error('source failed');

function* countUp(): Generator<number, void, undefined> {
  yield* NUMBERS;
}

async function* countUpAsync(): AsyncGenerator<number, void, undefined> {
  // An async source, as a stream or a paged API is.
  await SETTLED;
  for (const number of NUMBERS) {
    yield number;
  }
}

/**
 * The corpus: every kind of source the functions accept, empty and short ones
 * for the cost per call, and long ones for the cost per item.
 */
export const ASYNC_INPUTS: readonly SequenceInput[] = [
  { items: () => [], name: 'empty array' },
  { items: () => NUMBERS.slice(0, 1), name: 'one-item array' },
  { items: () => NUMBERS, name: 'array' },
  { items: () => NUMBER_SET, name: 'Set' },
  { items: countUp, name: 'generator' },
  { items: countUpAsync, name: 'async generator' },
];

/**
 * The step the parity checks and benchmarks run: it awaits once, as a step
 * that does I/O does, then sums its item and index, so a wrong item or index
 * changes the result.
 *
 * @param item - A number from the corpus.
 * @param index - The item's index.
 * @returns The item plus its index.
 */
export async function addIndex(item: number, index: number): Promise<number> {
  await SETTLED;
  return item + index;
}

/**
 * Every value an async iterable yields, in order: what `Array.fromAsync` does,
 * which TypeScript 6.0 declares only in its esnext library.
 *
 * @param iterable - The async iterable to drain.
 * @returns The values, in the order they were yielded.
 */
export async function collect<R>(
  iterable: Readonly<AsyncIterable<R>>,
): Promise<R[]> {
  const results: R[] = [];
  // eslint-disable-next-line unicorn/prefer-array-from-async -- TypeScript 6.0 declares Array.fromAsync only in its esnext library, which this project does not load
  for await (const result of iterable) {
    results.push(result);
  }
  return results;
}

/**
 * The result a {@link traced} step resolves to: the item followed by its index.
 *
 * @param item - The step's item, which the label starts with.
 * @param index - The item's index.
 * @returns `item` and `index` joined, as in `a0`.
 */
export function label(item: string, index: number): string {
  return `${item}${String(index)}`;
}

/**
 * A step that throws {@link STEP_ERROR} before it returns a promise, as a
 * function that is not `async` can.
 *
 * @throws {Error} The step's error, {@link STEP_ERROR}, every time.
 */
// eslint-disable-next-line @typescript-eslint/promise-function-async -- the step must throw synchronously, which an async function cannot
export function throwingStep(): Promise<string> {
  throw STEP_ERROR;
}

/**
 * A source over `items` and a step for it, both recording what they do in
 * `events`, so a test can check what was pulled, when each step ran, and
 * whether the source was closed.
 *
 * @param items - The items the source hands out, in order.
 * @param options - {@link TraceOptions}.
 * @returns The {@link Traced} source, step, and events.
 */
export function traced(
  items: readonly string[],
  options: TraceOptions = {},
): Traced {
  const { failingItem, isAsync = false, sourceFailsAt } = options;
  const events: string[] = [];

  function* source(): Generator<string, void, undefined> {
    try {
      for (const item of items) {
        if (item === sourceFailsAt) {
          throw SOURCE_ERROR;
        }
        events.push(`pull ${item}`);
        yield item;
      }
    } finally {
      events.push('close');
    }
  }

  async function* asyncSource(): AsyncGenerator<string, void, undefined> {
    await SETTLED;
    yield* source();
  }

  async function step(item: string, index: number): Promise<string> {
    events.push(`start ${item}`);
    await SETTLED;
    if (item === failingItem) {
      throw STEP_ERROR;
    }
    events.push(`end ${item}`);
    return label(item, index);
  }

  return {
    events,
    items: isAsync ? asyncSource() : source(),
    record: (event) => {
      events.push(event);
    },
    step,
  };
}
