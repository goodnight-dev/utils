import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EXECUTABLE_MODE } from './node.fixtures';
import { preferCommandSync } from './prefer-command-sync';

describe('preferCommandSync', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'prefer-command-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  function writeExecutable(name: string): void {
    const file = join(dir, name);
    writeFileSync(file, '#!/bin/sh\n');
    chmodSync(file, EXECUTABLE_MODE);
  }

  it('returns the first candidate found on the path', () => {
    writeExecutable('python3');
    expect(preferCommandSync('python', ['python3'], { path: dir })).toBe(
      'python3',
    );
  });

  it('prefers the primary command when it is present', () => {
    writeExecutable('python');
    writeExecutable('python3');
    expect(preferCommandSync('python', ['python3'], { path: dir })).toBe(
      'python',
    );
  });

  it('returns the original command unchanged when nothing is found', () => {
    expect(preferCommandSync('python', ['python3'], { path: dir })).toBe(
      'python',
    );
  });

  it('works with no fallbacks', () => {
    writeExecutable('solo');
    expect(preferCommandSync('solo', [], { path: dir })).toBe('solo');
    expect(preferCommandSync('missing', [], { path: dir })).toBe('missing');
  });
});
