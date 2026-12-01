import { describe, expect, it } from 'vitest';
import { toSecondPerson } from '../../../src/domain/followup/person';

const echo = (text: string): string | null => toSecondPerson(text.split(' '));

describe('toSecondPerson', () => {
  it.each([
    ['mi', 'tu'],
    ['mis', 'tus'],
    ['conmigo', 'contigo'],
    ['yo', 'tú'],
    ['voy', 'vas'],
    ['tengo', 'tienes'],
    ['hago', 'haces'],
    ['estoy', 'estás'],
    ['soy', 'eres'],
    ['juego', 'juegas'],
    ['quiero', 'quieres'],
    ['puedo', 'puedes'],
    ['vivo', 'vives'],
    ['prefiero', 'prefieres'],
    ['veo', 'ves'],
    ['vengo', 'vienes'],
    ['salgo', 'sales'],
    ['duermo', 'duermes'],
  ])('swaps %s for %s', (word, swapped) => {
    expect(echo(`ya ${word} ok`)).toBe(`ya ${swapped} ok`);
  });

  it('keeps her words when there is nothing to swap', () => {
    expect(echo('ir al parque')).toBe('ir al parque');
    expect(echo('uno al parque')).toBe('uno al parque');
    expect(echo('colocar al mismo')).toBe('colocar al mismo');
  });

  it.each(['gusta', 'gustan', 'encanta', 'encantan'])('turns "me %s" into "te %s"', (verb) => {
    expect(echo(`me ${verb} bailar`)).toBe(`te ${verb} bailar`);
  });

  it('gives up on a "me" that is not followed by a liking', () => {
    expect(echo('me duele la tripa')).toBeNull();
    expect(echo('ya me')).toBeNull();
  });

  it('turns "mí" into "ti" but gives up on a "mi" with nothing after it', () => {
    expect(echo('es para mí')).toBe('es para ti');
    expect(echo('es para MÍ')).toBe('es para ti');
    expect(echo('es para mi')).toBeNull();
  });

  it('capitalizes a swapped first word only when she did', () => {
    expect(echo('Soy Luna')).toBe('Eres Luna');
    expect(echo('Mi casa')).toBe('Tu casa');
    expect(echo('sOy Luna')).toBe('eres Luna');
    expect(echo('con Mi casa')).toBe('con tu casa');
  });

  it.each([
    'he ido al parque',
    'fui al cole',
    'nos vamos',
    'vamos al parque',
    'comemos pizza',
    'cocino al horno',
    'cocino con mamá',
    'canté una canción',
    'salí al patio',
  ])('does not say back "%s"', (text) => {
    expect(echo(text)).toBeNull();
  });

  it('only doubts the first word, unless it is a known noun or swap', () => {
    expect(echo('ya canté')).toBe('ya canté');
    expect(echo('cocino pizza')).toBe('cocino pizza');
    expect(echo('también voy')).toBe('también vas');
    expect(echo('bebé duerme')).toBe('bebé duerme');
    expect(echo('café frío')).toBe('café frío');
    expect(echo('té caliente')).toBe('té caliente');
    expect(echo('voy al parque')).toBe('vas al parque');
    expect(echo('tengo un gato')).toBe('tienes un gato');
  });
});
