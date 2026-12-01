import { describe, expect, it } from 'vitest';
import { bookFrom, EMPTY_BOOK, use } from '../../../src/domain/names/book';
import {
  COMPANY_MANY,
  COMPANY_TWO,
  fill,
  FORGOT_ALL,
  FORGOT_MINE,
  LEARNED,
  MISSED,
  UNKNOWN_NAME,
  UNSAFE_NAME,
  YOU_ARE,
  YOU_ARE_MANY,
} from '../../../src/domain/names/phrases';
import { transition } from '../../../src/domain/names/transition';

const known = bookFrom(['Irune', 'Mérida', 'Lucía']);

describe('transition on a present intent', () => {
  it.each([
    ['learns a new name', EMPTY_BOOK, ['Ana'], fill(LEARNED, 'Ana')],
    ['welcomes back one known name', known, ['Irune'], fill(MISSED, 'Irune')],
    ['welcomes two names', EMPTY_BOOK, ['Ana', 'Bea'], fill(COMPANY_TWO, 'Ana y Bea')],
    [
      'welcomes many names',
      EMPTY_BOOK,
      ['Ana', 'Bea', 'Cira'],
      fill(COMPANY_MANY, 'Ana, Bea y Cira'),
    ],
  ])('%s', (_, book, names, reply) => {
    expect(transition(book, { kind: 'present', names })).toEqual({
      book: use(book, names),
      reply,
      awaiting: 'none',
    });
  });
});

describe('transition on the other intents', () => {
  const talking = use(known, ['Irune']);
  const together = use(known, ['Irune', 'Mérida']);

  it.each([
    ['unsafe', EMPTY_BOOK, { kind: 'unsafe' }, EMPTY_BOOK, UNSAFE_NAME, 'name'],
    [
      'forgetMine',
      talking,
      { kind: 'forgetMine' },
      bookFrom(['Mérida', 'Lucía']),
      FORGOT_MINE,
      'none',
    ],
    ['forgetAll', talking, { kind: 'forgetAll' }, EMPTY_BOOK, FORGOT_ALL, 'none'],
    ['whoAmI with nobody', known, { kind: 'whoAmI' }, known, UNKNOWN_NAME, 'name'],
    ['whoAmI with one', talking, { kind: 'whoAmI' }, talking, fill(YOU_ARE, 'Irune'), 'none'],
    [
      'whoAmI with two',
      together,
      { kind: 'whoAmI' },
      together,
      fill(YOU_ARE_MANY, 'Irune y Mérida'),
      'none',
    ],
  ] as const)('%s', (_, book, intent, nextBook, reply, awaiting) => {
    expect(transition(book, intent)).toEqual({ book: nextBook, reply, awaiting });
  });
});
