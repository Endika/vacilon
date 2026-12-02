import { describe, expect, it } from 'vitest';
import {
  bookFrom,
  EMPTY_BOOK,
  forgetAll,
  forgetCurrent,
  MAX_NAMES,
  use,
} from '../../../src/domain/names/book';
import { greet } from '../../../src/domain/names/greeting';
import { joinNames } from '../../../src/domain/names/join';
import { fill, WELCOME_AND_ASK, WHO_IS_HERE } from '../../../src/domain/names/phrases';

describe('NameBook', () => {
  it('starts empty', () => {
    expect(EMPTY_BOOK).toEqual({ known: [], current: [] });
  });

  it('only keeps current the names that fit in the book', () => {
    const names = ['A1', 'B2', 'C3', 'D4', 'E5', 'F6', 'G7'];
    expect(use(EMPTY_BOOK, names).current).toEqual(names.slice(0, MAX_NAMES));
  });

  it('sanitizes stored names', () => {
    expect(bookFrom(['Irune', 'irune', '', 'A', 'B', 'C', 'D', 'E', 'F']).known).toEqual([
      'Irune',
      'A',
      'B',
      'C',
      'D',
      'E',
    ]);
  });

  it('forgets the current names or everything', () => {
    const book = use(bookFrom(['Mérida', 'Irune']), ['Irune']);
    expect(forgetCurrent(book)).toEqual({ known: ['Mérida'], current: [] });
    expect(forgetAll()).toEqual(EMPTY_BOOK);
  });
});

describe('joinNames', () => {
  it.each([
    [['Mérida', 'Pedro'], 'or', 'Mérida o Pedro'],
    [['Irune', 'Olga'], 'or', 'Irune u Olga'],
  ] as const)('%j (%s)', (names, conjunction, expected) => {
    expect(joinNames(names, conjunction)).toBe(expected);
  });
});

describe('greet and praise', () => {
  const pick = () => '¡Hola, {x}!';
  it('asks for a name when none is known', () => {
    expect(greet(EMPTY_BOOK, pick)).toEqual({
      book: EMPTY_BOOK,
      reply: WELCOME_AND_ASK,
      awaiting: 'name',
    });
  });
  it('greets one known name and makes it current', () => {
    const result = greet(bookFrom(['Irune']), pick);
    expect(result).toEqual({
      book: { known: ['Irune'], current: ['Irune'] },
      reply: '¡Hola, Irune!',
      awaiting: 'none',
    });
  });
  it('asks who is here with several', () => {
    const book = use(bookFrom(['Mérida', 'Irune', 'Lucía']), ['Irune']);
    expect(greet(book, pick)).toEqual({
      book: { known: book.known, current: [] },
      reply: fill(WHO_IS_HERE, 'Irune, Mérida o Lucía'),
      awaiting: 'who',
    });
  });
});
