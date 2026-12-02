import { describe, expect, it } from 'vitest';
import { findNumber, parseNumberWords } from '../../../src/domain/tricks/number-words';
import { spell } from './spell';

describe('number words', () => {
  it('reads every number from 0 to 999 back from its words', () => {
    for (let n = 0; n <= 999; n++) expect(findNumber(spell(n)), spell(n)).toBe(n);
  });

  it.each([
    ['ciento'],
    ['cien tres'],
    ['treinta dos uno'],
    ['treinta y dos tres'],
    ['uno y dos'],
    ['treinta y cero'],
    ['treinta y diez'],
    ['constructor'],
    ['ciento toString'],
  ])('rejects %s', (words) => {
    expect(parseNumberWords(words.split(' '))).toBeNull();
  });

  it('finds the number inside a sentence, with digits or words', () => {
    expect(findNumber('creo que son ciento cuarenta y seis')).toBe(146);
    expect(findNumber('es 146 seguro')).toBe(146);
    expect(findNumber('son cincuenta y dos manzanas')).toBe(52);
    expect(findNumber('hay cien gatos')).toBe(100);
  });

  it('prefers digits and returns null when there is no number', () => {
    expect(findNumber('son 12 doce')).toBe(12);
    expect(findNumber('no tengo ni idea')).toBeNull();
    expect(findNumber('')).toBeNull();
  });
});
