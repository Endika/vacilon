import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../src/domain/random';
import {
  BIGGEST,
  calculate,
  parseCalculation,
  type Calculation,
} from '../../../src/domain/tricks/calculation';
import {
  CALC_BY_ZERO,
  CALC_NEGATIVE,
  CALC_TOO_BIG,
} from '../../../src/domain/tricks/content/calculator';
import { createCalculator } from '../../../src/domain/tricks/calculator';
import { createTricks, matchTrick } from '../../../src/domain/tricks/registry';
import { fakeStage, said } from './stage';

const QUESTIONS: Array<[string, Calculation]> = [
  ['¿8 - 3?', { left: 8, operator: 'minus', right: 3 }],
  ['12*2', { left: 12, operator: 'times', right: 2 }],
  ['10/2', { left: 10, operator: 'divided', right: 2 }],
  ['cuánto es 5 multiplicado por 6', { left: 5, operator: 'times', right: 6 }],
  ['cuanto es 30 partido por 3', { left: 30, operator: 'divided', right: 3 }],
  ['tres veces cuatro', { left: 3, operator: 'times', right: 4 }],
  ['tres x cuatro', { left: 3, operator: 'times', right: 4 }],
  ['8-3', { left: 8, operator: 'minus', right: 3 }],
  ['ciento dos mas tres', { left: 102, operator: 'plus', right: 3 }],
  ['tres mas hola dos por cinco', { left: 2, operator: 'times', right: 5 }],
  ['cuanto es 3 mas 4 es mejor', { left: 3, operator: 'plus', right: 4 }],
  ['tres mas cuatro hoy siete', { left: 3, operator: 'plus', right: 4 }],
];

const NOT_CALCULATIONS = [
  '3 más 4 son 7',
  'siete más cinco es doce',
  '2 + 2 = 4',
  'tres mas cuatro da siete',
  'dos por dos dan cuatro',
  '7a mas 5',
  'a7 mas 5',
];

describe('parseCalculation', () => {
  it.each(QUESTIONS)('reads %s', (text, expected) => {
    expect(parseCalculation(text)).toEqual(expected);
  });

  it.each(NOT_CALCULATIONS)('ignores %s', (text) => {
    expect(parseCalculation(text)).toBeNull();
  });
});

describe('calculate', () => {
  it('adds, subtracts, multiplies and divides exactly', () => {
    expect(calculate({ left: 7, operator: 'plus', right: 5 })).toEqual({
      kind: 'exact',
      value: 12,
    });
    expect(calculate({ left: 7, operator: 'minus', right: 5 })).toEqual({
      kind: 'exact',
      value: 2,
    });
    expect(calculate({ left: 7, operator: 'minus', right: 7 })).toEqual({
      kind: 'exact',
      value: 0,
    });
    expect(calculate({ left: 7, operator: 'times', right: 5 })).toEqual({
      kind: 'exact',
      value: 35,
    });
    expect(calculate({ left: 35, operator: 'divided', right: 5 })).toEqual({
      kind: 'exact',
      value: 7,
    });
  });

  it('flags negatives, division by zero and huge results', () => {
    expect(calculate({ left: 3, operator: 'minus', right: 5 })).toEqual({ kind: 'negative' });
    expect(calculate({ left: 3, operator: 'divided', right: 0 })).toEqual({ kind: 'by-zero' });
    expect(calculate({ left: BIGGEST, operator: 'plus', right: 1 })).toEqual({ kind: 'too-big' });
    expect(calculate({ left: BIGGEST, operator: 'plus', right: 0 })).toEqual({
      kind: 'exact',
      value: BIGGEST,
    });
  });
});

describe('calculator trick', () => {
  const tricks = createTricks(mulberry32(1));

  it('is the trick chosen for a question with symbols the filter would drop', () => {
    expect(matchTrick('7+5', tricks)?.id).toBe('calculator');
    expect(matchTrick('¿cuánto es 7 más 5?', tricks)?.id).toBe('calculator');
  });

  it('tells what is left over in an uneven division', async () => {
    const { stage, calls } = fakeStage();
    await createCalculator(mulberry32(3)).run(stage, '7 entre 2');
    expect(said(calls)[0]).toMatch(/toca a 3.*sobran 1/);
  });

  it('answers negatives, division by zero and huge results, and ignores other text', async () => {
    const lines = async (text: string) => {
      const { stage, calls } = fakeStage();
      await createCalculator(mulberry32(3)).run(stage, text);
      return said(calls);
    };
    expect(CALC_NEGATIVE).toContain((await lines('3 menos 5'))[0]);
    expect(CALC_BY_ZERO).toContain((await lines('3 entre 0'))[0]);
    expect(CALC_TOO_BIG).toContain((await lines('100000 por 100000'))[0]);
    expect(await lines('hola')).toEqual([]);
  });

  it('never states a wrong result', async () => {
    const rng = mulberry32(9);
    const calculator = createCalculator(rng);
    for (let i = 0; i < 300; i++) {
      const left = Math.floor(rng() * 200);
      const right = Math.floor(rng() * 50) + 1;
      const [symbol, spoken, value] = (
        [
          ['+', 'más', left + right],
          ['x', 'por', left * right],
        ] as const
      )[i % 2];
      const { stage, calls } = fakeStage();
      await calculator.run(stage, `${left}${symbol}${right}`);
      const numbers = said(calls)[0].match(/\d+/g)?.map(Number);
      expect(said(calls)[0]).toContain(`${left} ${spoken} ${right}`);
      expect(numbers).toEqual([left, right, value]);
    }
  });
});
