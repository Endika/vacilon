import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../src/domain/random';
import { createAnswering } from '../../../src/domain/tricks/challenge';

describe('answering', () => {
  const answering = () => createAnswering(mulberry32(1));

  it('cheers by name, or with a plain "correct", then adds the tail', () => {
    expect(answering().cheer(['Ana'], 'Otra?')).toMatch(/^¡Has acertado, Ana! .+ Otra\?$/);
    expect(answering().cheer([], 'Otra?')).toMatch(/^¡Correcto! .+ Otra\?$/);
  });

  it('leaves no blank at the end without a tail', () => {
    expect(answering().cheer([])).toMatch(/^¡Correcto! \S.*\S$/);
    expect(answering().cheer([], '')).toMatch(/^¡Correcto! \S.*\S$/);
  });
});
