import { describe, expect, it } from 'vitest';
import { parseCalculation } from '../../../src/domain/tricks/calculation';

describe('parseCalculation', () => {
  it('reads only its own operator words, never names inherited from Object', () => {
    expect(parseCalculation('tres constructor dos')).toBeNull();
    expect(parseCalculation('el constructor 3 y 2 casas')).toBeNull();
    expect(parseCalculation('tres más dos')).toEqual({ left: 3, operator: 'plus', right: 2 });
  });
});
