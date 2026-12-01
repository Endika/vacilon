import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../src/domain/random';
import { shuffleBag } from '../../../src/domain/tricks/bag';

describe('shuffleBag', () => {
  it('shuffles with a fixed order for a seeded rng', () => {
    const next = shuffleBag([1, 2, 3, 4], mulberry32(5));
    expect(Array.from({ length: 12 }, next)).toEqual([3, 4, 1, 2, 3, 1, 2, 4, 3, 2, 4, 1]);
  });

  it('gives every item once per round and never repeats across rounds', () => {
    const next = shuffleBag(['a', 'b', 'c'], mulberry32(9));
    const draws = Array.from({ length: 300 }, next);
    for (let i = 0; i < draws.length; i += 3) {
      expect(new Set(draws.slice(i, i + 3))).toEqual(new Set(['a', 'b', 'c']));
    }
    for (let i = 1; i < draws.length; i++) expect(draws[i]).not.toBe(draws[i - 1]);
  });

  it('keeps giving the only item of a one-item list', () => {
    const next = shuffleBag(['a'], mulberry32(1));
    expect([next(), next()]).toEqual(['a', 'a']);
  });
});
