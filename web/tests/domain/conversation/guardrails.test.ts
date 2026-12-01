import { describe, expect, it } from 'vitest';
import { GUARDRAILS, fixedReply, matchIntent } from '../../../src/domain/conversation/guardrails';
import { readFixture } from '../../load';

interface Case {
  message: string;
  intent: string | null;
}

const cases = readFixture<Case[]>('guardrails.json');

describe('guardrails parity with the Python certification', () => {
  it.each(cases)('$message -> $intent', ({ message, intent }) => {
    expect(matchIntent(message)?.id ?? null).toBe(intent);
  });
});

describe('fixedReply', () => {
  it('picks one of the matching intent responses, by where the random number falls', () => {
    const responses = GUARDRAILS.find((i) => i.id === 'miedo')?.responses ?? [];
    expect(responses.length).toBeGreaterThan(1);
    expect(fixedReply('tengo miedo', () => 0)).toBe(responses[0]);
    expect(fixedReply('tengo miedo', () => 0.99)).toBe(responses.at(-1));
  });

  it('leaves small talk to the model', () => {
    expect(fixedReply('me gusta el helado', () => 0)).toBeNull();
  });
});
