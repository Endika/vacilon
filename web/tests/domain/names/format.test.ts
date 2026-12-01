import { describe, expect, it } from 'vitest';
import { capitalize } from '../../../src/domain/names/format';

describe('capitalize', () => {
  it.each([
    ['  ana  maría ', 'Ana María'],
    ['ANA-MARÍA', 'Ana-María'],
    ["d'artagnan", "D'Artagnan"],
  ])('%j -> %s', (raw, expected) => {
    expect(capitalize(raw)).toBe(expected);
  });
});
