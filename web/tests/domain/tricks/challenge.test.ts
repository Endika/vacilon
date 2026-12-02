import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../src/domain/random';
import { createAnswering } from '../../../src/domain/tricks/challenge';

describe('answering', () => {
  const answering = () => createAnswering(mulberry32(1));

  it('leaves no blank at the end without a tail', () => {
    expect(answering().cheer([])).toMatch(/^¡Correcto! \S.*\S$/);
    expect(answering().cheer([], '')).toMatch(/^¡Correcto! \S.*\S$/);
  });
});
