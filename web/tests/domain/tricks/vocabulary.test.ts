import { describe, expect, it } from 'vitest';
import type { Word } from '../../../src/domain/tricks/content/words';
import {
  bare,
  createVocabulary,
  foreignForms,
  languageIn,
  mentionsAny,
} from '../../../src/domain/tricks/vocabulary';

const word = (over: Partial<Word>): Word => ({ es: ['x'], en: ['x'], eu: ['x'], ...over });

describe('bare', () => {
  it.each([
    ['el perro', 'perro'],
    ['mi la palabra casa', 'casa'],
    ['palabra casa', 'casa'],
    ['perro el gato', 'perro el gato'],
    ['el  perro', 'perro'],
    ['elefante', 'elefante'],
  ])('%s -> %s', (text, expected) => {
    expect(bare(text)).toBe(expected);
  });
});

describe('languageIn', () => {
  it.each([
    ['en ingles', 'en'],
    ['en vasco', 'eu'],
    ['en euskara', 'eu'],
    ['en castellano', null],
  ])('%s -> %s', (text, expected) => {
    expect(languageIn(text)).toBe(expected);
  });
});

describe('foreignForms', () => {
  it('adds the Basque form without the article only for longer words ending in a', () => {
    const forms = foreignForms(word({ eu: ['etxea', 'ama', 'txakur', 'Aita'] }), 'eu');
    expect(forms).toEqual(['etxea', 'etxe', 'ama', 'txakur', 'aita', 'ait']);
  });

  it('adds how an English word sounds, when it has a sound', () => {
    expect(foreignForms(word({ en: ['House'], sounds: 'jaus' }), 'en')).toEqual(['house', 'jaus']);
    expect(foreignForms(word({ en: ['dog'] }), 'en')).toEqual(['dog']);
  });
});

describe('vocabulary index', () => {
  const first = word({ es: ['uno'], en: ['one'], eu: ['bat'] });
  const second = word({ es: ['uno'], en: ['one'], eu: ['bat', 'bi'] });
  const vocabulary = createVocabulary([first, second]);

  it('keeps the first word that has a form', () => {
    expect(vocabulary.fromSpanish('uno')).toBe(first);
    expect(vocabulary.fromForeign('one', 'en')).toBe(first);
    expect(vocabulary.fromForeign('bi', 'eu')).toBe(second);
  });

  it('ignores a leading article and unknown words', () => {
    expect(vocabulary.fromSpanish('el uno')).toBe(first);
    expect(vocabulary.fromSpanish('dos')).toBeNull();
    expect(vocabulary.fromForeign('two', 'en')).toBeNull();
  });

  it('lists foreign words longest first', () => {
    const list = createVocabulary([word({ en: ['a', 'abc', 'ab'] })]).foreignWords('en');
    expect(list).toEqual(['abc', 'ab', 'a']);
  });
});

describe('mentionsAny', () => {
  it('matches whole words only', () => {
    expect(mentionsAny('es un gato', ['gato'])).toBe(true);
    expect(mentionsAny('es un gatos', ['gato'])).toBe(false);
    expect(mentionsAny('es un gato', [])).toBe(false);
  });
});
