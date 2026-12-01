import { describe, expect, it } from 'vitest';
import { splitSentences } from '../../../src/infrastructure/piper/sentences';

describe('splitSentences', () => {
  it('splits on . ! ? and keeps the opening ¡ and ¿ with their sentence', () => {
    expect(splitSentences('¡Hola, mi niña! ¿Qué tal estás? Muy bien.')).toEqual([
      '¡Hola, mi niña!',
      '¿Qué tal estás?',
      'Muy bien.',
    ]);
  });

  it('splits after an ellipsis and keeps it with the previous part', () => {
    expect(splitSentences('Bueno... casi nunca me mareo… Pero a veces sí.')).toEqual([
      'Bueno...',
      'casi nunca me mareo…',
      'Pero a veces sí.',
    ]);
  });

  it('treats repeated marks as one terminator', () => {
    expect(splitSentences('¡¡Qué susto!! ¿¿En serio??')).toEqual(['¡¡Qué susto!!', '¿¿En serio??']);
  });

  it('does not split after an abbreviation wrapped in several closing marks', () => {
    expect(splitSentences('Trae fruta (peras, uvas, «etc.») y la guardamos.')).toEqual([
      'Trae fruta (peras, uvas, «etc.») y la guardamos.',
    ]);
  });

  it('does not split after common abbreviations', () => {
    expect(splitSentences('La Sra. López vive con el Dr. Gómez. Se llevan bien.')).toEqual([
      'La Sra. López vive con el Dr. Gómez.',
      'Se llevan bien.',
    ]);
    expect(splitSentences('Me gustan los gatos, p. ej. los negros. Y tú?')).toEqual([
      'Me gustan los gatos, p. ej. los negros.',
      'Y tú?',
    ]);
    expect(splitSentences('Viaja a EE. UU. en avión. Qué guay.')).toEqual([
      'Viaja a EE. UU. en avión.',
      'Qué guay.',
    ]);
  });

  it('splits after etc. only when a capital follows', () => {
    expect(splitSentences('Tengo lápices, gomas, etc. y más cosas.')).toEqual([
      'Tengo lápices, gomas, etc. y más cosas.',
    ]);
    expect(splitSentences('Tengo lápices, gomas, etc. Luego juego.')).toEqual([
      'Tengo lápices, gomas, etc.',
      'Luego juego.',
    ]);
  });

  it('keeps initials and decimals inside the sentence', () => {
    expect(splitSentences('Me lo dijo J. R. Pérez ayer.')).toEqual([
      'Me lo dijo J. R. Pérez ayer.',
    ]);
    expect(splitSentences('Pesa 3.5 kilos. Es mucho.')).toEqual(['Pesa 3.5 kilos.', 'Es mucho.']);
  });

  it('splits a long sentence at commas into chunks of about 60 characters', () => {
    const long =
      'Primero me fui al salón, luego miré debajo del sofá, después flote hasta la cocina, ' +
      'más tarde choqué con la lámpara, y al final me quedé quieta mirando la luna.';
    const parts = splitSentences(long);
    expect(parts.length).toBeGreaterThan(2);
    expect(parts.join(' ')).toBe(long);
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(90);
    for (const part of parts.slice(0, -1)) expect(part.endsWith(',')).toBe(true);
  });

  it('leaves a short sentence with commas whole', () => {
    expect(splitSentences('Pues, mira, no sé.')).toEqual(['Pues, mira, no sé.']);
  });

  it('keeps text without any terminator and drops chunks with no letters', () => {
    expect(splitSentences('hola chispa')).toEqual(['hola chispa']);
    expect(splitSentences('¿Sí? ... !!')).toEqual(['¿Sí?']);
    expect(splitSentences('   ')).toEqual([]);
    expect(splitSentences('')).toEqual([]);
  });

  const NEVER_END = [
    'sr',
    'sra',
    'srta',
    'dr',
    'dra',
    'd',
    'dña',
    'ud',
    'uds',
    'vd',
    'vds',
    'prof',
  ];
  const NEVER_END_2 = [
    'lic',
    'ing',
    'arq',
    'sto',
    'sta',
    'av',
    'avda',
    'núm',
    'pág',
    'págs',
    'tel',
  ];
  it.each([...NEVER_END, ...NEVER_END_2, 'aprox', 'ee'])(
    'never ends a sentence at "%s."',
    (abbr) => {
      const text = `Hola ${abbr}. Pérez vino.`;
      expect(splitSentences(text)).toEqual([text]);
    },
  );

  it.each(['etc', 'ej', 'p', 'uu', 'cía', 'máx', 'mín'])(
    'ends at "%s." unless lowercase or digit follows',
    (abbr) => {
      expect(splitSentences(`Mira ${abbr}. luego va.`)).toEqual([`Mira ${abbr}. luego va.`]);
      expect(splitSentences(`Mira ${abbr}. 5 más.`)).toEqual([`Mira ${abbr}. 5 más.`]);
      expect(splitSentences(`Mira ${abbr}. Luego 5.`)).toEqual([`Mira ${abbr}.`, 'Luego 5.']);
      expect(splitSentences(`Mira ${abbr}.luego`)).toEqual([`Mira ${abbr}.luego`]);
    },
  );

  it.each([
    ['A. Pérez vino', ['A. Pérez vino']],
    ['Vino A. Pérez', ['Vino A. Pérez']],
    ['Vino (A. Pérez)', ['Vino (A. Pérez)']],
    ['Vino «A. Pérez»', ['Vino «A. Pérez»']],
    ['Vino xA. Pérez', ['Vino xA.', 'Pérez']],
    ['Vino a. Pérez', ['Vino a.', 'Pérez']],
    ['Hola Ab. Pérez', ['Hola Ab.', 'Pérez']],
    ['No. Sí', ['No.', 'Sí']],
    ['1. 2. 3', ['1.', '2.', '3']],
    ['Dime Sr... Pérez dijo', ['Dime Sr...', 'Pérez dijo']],
    ['Dime Dr… Pérez dijo', ['Dime Dr…', 'Pérez dijo']],
    ['¿Era el Dr? Pérez dijo', ['¿Era el Dr?', 'Pérez dijo']],
    ['Hola...mundo. Vale', ['Hola...mundo.', 'Vale']],
    ['Hola.\nQué tal', ['Hola.', 'Qué tal']],
    ['Dijo "hola." Luego', ['Dijo "hola."', 'Luego']],
    ['Fin.', ['Fin.']],
    ['¿Qué?¿Cómo?', ['¿Qué?¿Cómo?']],
    ['Hola 😀. Adiós 😀! Vale', ['Hola 😀.', 'Adiós 😀!', 'Vale']],
    ['Mira etc.5', ['Mira etc.5']],
  ])('splits %j into %j', (text, expected) => {
    expect(splitSentences(text)).toEqual(expected);
  });

  const a = (n: number) => 'a'.repeat(n);
  it.each([
    [a(90), [a(90)]],
    [a(91), [a(91)]],
    [`${a(50)}, ${a(38)}`, [`${a(50)}, ${a(38)}`]],
    [`${a(50)}, ${a(39)}`, [`${a(50)},`, a(39)]],
    [`${a(4)}, ${a(40)}, ${a(40)}`, [`${a(4)}, ${a(40)}, ${a(40)}`]],
    [`${a(29)}, ${a(28)}, ${a(40)}`, [`${a(29)}, ${a(28)},`, a(40)]],
    [`${a(29)}, ${a(29)}, ${a(40)}`, [`${a(29)},`, `${a(29)},`, a(40)]],
    [`${a(30)},   ${a(30)}, ${a(40)}`, [`${a(30)},`, `${a(30)},`, a(40)]],
    [`${a(59)}, ${a(10)}, ${a(40)}`, [`${a(59)},`, `${a(10)}, ${a(40)}`]],
  ])('chunks a long sentence of %j at commas', (text, expected) => {
    expect(splitSentences(text)).toEqual(expected);
  });
});
