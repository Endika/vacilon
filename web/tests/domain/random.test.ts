import { describe, expect, it } from 'vitest';
import { cycle, mulberry32, randomNoRepeat } from '../../src/domain/random';

const sequence = (...values: number[]) => {
  let i = 0;
  return () => values[i++];
};

describe('randomNoRepeat', () => {
  it('moves on to the next item when the draw repeats, wrapping around', () => {
    const pick = randomNoRepeat(['a', 'b', 'c'], sequence(0, 0, 0.99, 0.99, 0.5));
    expect([pick(), pick(), pick(), pick(), pick()]).toEqual(['a', 'b', 'c', 'a', 'b']);
  });

  it('keeps a draw that differs from the last one', () => {
    const pick = randomNoRepeat(['a', 'b', 'c'], sequence(0.5, 0, 0.99));
    expect([pick(), pick(), pick()]).toEqual(['b', 'a', 'c']);
  });
});

describe('cycle', () => {
  it('starts at the drawn item and walks the list in order, wrapping', () => {
    const pick = cycle(['a', 'b', 'c', 'd'], sequence(0.5));
    expect([pick(), pick(), pick(), pick(), pick()]).toEqual(['c', 'd', 'a', 'b', 'c']);
  });
});

describe('mulberry32', () => {
  it('is deterministic for a seed', () => {
    expect([mulberry32(1)(), mulberry32(1)()]).toEqual([mulberry32(1)(), mulberry32(1)()]);
  });
});
