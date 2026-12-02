import { describe, expect, it } from 'vitest';
import { MAX_MESSAGE, clampMessage } from '../../../src/domain/conversation/message';

describe('clampMessage', () => {
  it('limits messages to 200 characters', () => {
    expect(MAX_MESSAGE).toBe(200);
    expect(clampMessage('a'.repeat(500))).toHaveLength(200);
  });

  it('returns an empty string for blank input', () => {
    expect(clampMessage('    ')).toBe('');
  });
});
