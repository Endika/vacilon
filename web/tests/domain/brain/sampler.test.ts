import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../src/domain/random';
import { bannedByNgram, penalize, sampleNext } from '../../../src/domain/brain/sampler';

describe('bannedByNgram', () => {
  it('blocks the token that would repeat a trigram', () => {
    expect(bannedByNgram([5, 6, 7, 5, 6], 3)).toEqual(new Set([7]));
    expect(bannedByNgram([5, 6, 7], 3)).toEqual(new Set());
    expect(bannedByNgram([5], 3)).toEqual(new Set());
  });

  it('blocks a repeat in the very first window', () => {
    expect(bannedByNgram([5, 5, 5], 3)).toEqual(new Set([5]));
    expect(bannedByNgram([5, 5], 2)).toEqual(new Set([5]));
  });

  it('bans nothing when n is zero or negative', () => {
    expect(bannedByNgram([1, 2], 0)).toEqual(new Set());
    expect(bannedByNgram([1, 2], -1)).toEqual(new Set());
  });
});

describe('penalize', () => {
  it('lowers seen tokens and bans repeated n-grams', () => {
    const logits = Float32Array.from([2, -2, 2, 1, 0, 0, 0, 0]);
    const out = penalize(logits, [0, 1, 7, 0, 1], 2, 3);
    expect(out[0]).toBe(1);
    expect(out[1]).toBe(-4);
    expect(out[2]).toBe(2);
    expect(out[7]).toBe(-Infinity);
    expect(logits[0]).toBe(2);
  });

  it('leaves the logits alone when there is nothing to penalize', () => {
    const logits = Float32Array.from([2, -2, 1]);
    expect(Array.from(penalize(logits, [], 2, 3))).toEqual([2, -2, 1]);
    expect(Array.from(penalize(logits, [0, 1], 1, 3))).toEqual([2, -2, 1]);
  });
});

describe('sampleNext', () => {
  const opts = { temperature: 0.5, topK: 2, topP: 0 };

  it('is greedy at temperature 0', () => {
    const logits = Float32Array.from([0, 3, 1]);
    expect(sampleNext(logits, mulberry32(1), { ...opts, temperature: 0 })).toBe(1);
  });

  it('takes the first of equal maxima when greedy', () => {
    expect(
      sampleNext(Float32Array.from([3, 3, 1]), mulberry32(1), { ...opts, temperature: 0 }),
    ).toBe(0);
  });

  const fixed = (r: number) => () => r;
  const plain = { temperature: 1, topK: 0, topP: 0 };

  it.each([
    [0, 0],
    [0.4999, 0],
    [0.5, 1],
    [0.9, 1],
    [1, 1],
  ])('draws from equal odds at r=%s -> %s', (r, expected) => {
    expect(sampleNext(Float32Array.from([0, 0]), fixed(r), plain)).toBe(expected);
  });

  it('samples instead of going greedy above temperature zero', () => {
    expect(sampleNext(Float32Array.from([1, 0]), fixed(0.9), plain)).toBe(1);
  });

  it('divides the logits by the temperature', () => {
    expect(sampleNext(Float32Array.from([0, 1]), fixed(0.2), { ...plain, temperature: 0.5 })).toBe(
      1,
    );
  });

  it('survives logits whose exponential would overflow', () => {
    const logits = Float32Array.from([1000, 999]);
    expect(sampleNext(logits, fixed(0), plain)).toBe(0);
    expect(sampleNext(logits, fixed(0.9), plain)).toBe(1);
  });

  it('keeps the k-th best token itself', () => {
    expect(sampleNext(Float32Array.from([5, 4, 3]), fixed(0.9), { ...plain, topK: 2 })).toBe(1);
  });

  it('skips tokens of zero probability, falling back to the last one that has some', () => {
    expect(sampleNext(Float32Array.from([0, -Infinity]), fixed(1), plain)).toBe(0);
    expect(sampleNext(Float32Array.from([-Infinity, 0]), fixed(0), plain)).toBe(1);
  });

  it('top-p sorts by probability, not by position', () => {
    const logits = Float32Array.from([0, 0, 10, 0]);
    expect(sampleNext(logits, fixed(0), { ...plain, topP: 0.5 })).toBe(2);
  });

  it('top-p drops a token once the kept mass reaches p, and renormalizes', () => {
    const topP = { ...plain, topP: 0.5 };
    expect(sampleNext(Float32Array.from([0, 0]), fixed(0.9), topP)).toBe(0);
    expect(sampleNext(Float32Array.from([0, 0, 0]), fixed(0.4), topP)).toBe(0);
  });

  it('ignores a top-p of zero', () => {
    expect(sampleNext(Float32Array.from([0, 0]), fixed(0.1), plain)).toBe(0);
  });

  it('never picks outside the top-k', () => {
    const logits = Float32Array.from([5, 4, 3, 2, 1]);
    const rng = mulberry32(7);
    for (let i = 0; i < 200; i++) expect(sampleNext(logits, rng, opts)).toBeLessThan(2);
  });

  it('top-p keeps only the head of the distribution', () => {
    const logits = Float32Array.from([10, 0, 0, 0]);
    const rng = mulberry32(3);
    for (let i = 0; i < 50; i++) {
      expect(sampleNext(logits, rng, { temperature: 1, topK: 0, topP: 0.5 })).toBe(0);
    }
  });

  it('is deterministic for a seed', () => {
    const logits = Float32Array.from([1, 1, 1, 1]);
    const draw = (): number[] => {
      const rng = mulberry32(42);
      return Array.from({ length: 10 }, () => sampleNext(logits, rng, { ...opts, topK: 0 }));
    };
    expect(draw()).toEqual(draw());
  });
});
