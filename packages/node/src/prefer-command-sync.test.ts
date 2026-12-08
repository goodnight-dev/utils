import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EXECUTABLE_MODE } from './node.fixtures';
import { preferCommandSync } from './prefer-command-sync';

describe('preferCommandSync', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'prefer-command-'));
  });

  afterEach(() => {
    rmSync(directory, { force: true, recursive: true });
  });

  function writeExecutable(name: string): void {
    const file = path.join(directory, name);
    writeFileSync(file, '#!/bin/sh\n');
    chmodSync(file, EXECUTABLE_MODE);
  }

  it('returns the first candidate found on the path', () => {
    writeExecutable('python3');
    expect(preferCommandSync('python', ['python3'], { path: directory })).toBe(
      'python3',
    );
  });

  it('prefers the primary command when it is present', () => {
    writeExecutable('python');
    writeExecutable('python3');
    expect(preferCommandSync('python', ['python3'], { path: directory })).toBe(
      'python',
    );
  });

  it('returns the original command unchanged when nothing is found', () => {
    expect(preferCommandSync('python', ['python3'], { path: directory })).toBe(
      'python',
    );
  });

  it('works with no fallbacks', () => {
    writeExecutable('solo');
    expect(preferCommandSync('solo', [], { path: directory })).toBe('solo');
    expect(preferCommandSync('missing', [], { path: directory })).toBe(
      'missing',
    );
  });
});
