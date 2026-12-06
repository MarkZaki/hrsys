import { describe, expect, it } from 'vitest';
import { multiBranchEnabled } from '../config';

describe('single-branch deployment defaults', () => {
  it('keeps multi-branch UI disabled unless explicitly enabled at build time', () => {
    expect(multiBranchEnabled).toBe(false);
  });
});
