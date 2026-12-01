import { describe, expect, it } from 'vitest';
import { classify } from '../../../src/domain/followup/question';

describe('classify', () => {
  it.each([
    ['¡Qué bien! ¿De qué color es tu mochila?', { kind: 'color' }],
    ['¿Cuántos años tienes?', { kind: 'number' }],
    ['¿Qué animal te gusta más?', { kind: 'animal' }],
    ['¡Un perrito! ¿Cómo se llama tu perro?', { kind: 'name', about: 'tu perro' }],
    ['¿Y cómo se llama?', { kind: 'name', about: '' }],
    ['¿Cómo se llama la canción?', { kind: 'name', about: '' }],
    ['¿Cuál es tu comida favorita?', { kind: 'favourite', about: 'comida', favourite: 'favorita' }],
    [
      '¿Cuál es tu dibujo animado favorito?',
      { kind: 'favourite', about: 'dibujo animado', favourite: 'favorito' },
    ],
    [
      '¿Te gusta más la piña o la fresa?',
      {
        kind: 'choice',
        options: [
          { key: 'pinya', said: 'piña' },
          { key: 'fresa', said: 'fresa' },
        ],
      },
    ],
  ])('reads %s', (reply, expected) => {
    expect(classify(reply)).toEqual([expected]);
  });

  it.each([
    ['¿Qué tal?'],
    ['¿Qué tal estás hoy?'],
    ['¿Y qué tal estás?'],
    ['¿Cómo estás?'],
    ['¿Cómo te encuentras?'],
    ['¿Cómo te sientes hoy?'],
    ['¿Qué tal el día?'],
    ['¿Y qué tal el cole?'],
    ['¿Cómo te ha ido?'],
    ['¿Cómo te ha ido el cole hoy?'],
  ])('reads %s as a mood question', (reply) => {
    expect(classify(reply)).toEqual([{ kind: 'mood' }]);
  });

  it.each([
    ['¿Qué plan tienes?', 'open'],
    ['¿Y tú, qué plan tienes?', 'open'],
    ['¿Con quién juegas?', 'open'],
    ['¿Qué le dibujas?', 'open'],
    ['¿Dónde escondes el peluche?', 'open'],
    ['¿Por qué te gusta tanto?', 'open'],
    ['¿A qué te gusta jugar?', 'open'],
    ['¿Qué has hecho hoy?', 'open'],
  ])('reads %s as an open question', (reply, kind) => {
    expect(classify(reply)).toEqual([{ kind }]);
  });

  it.each([
    '¿Jugamos a las estatuas?',
    '¿Quieres que te cuente un secreto?',
    '¿Te gusta el chocolate?',
    '¿Qué tal si jugamos al escondite?',
    '¿Y si bailamos?',
    '¿Tienes mascota?',
    '¿Cómo?',
  ])('does not take %s for an open question', (reply) => {
    expect(classify(reply)).toEqual([]);
  });

  it('keeps the earlier kinds ahead of the open one', () => {
    expect(classify('¿Qué animal te gusta más?')[0].kind).toBe('animal');
    expect(classify('¿Cómo se llama tu perro?')[0].kind).toBe('name');
    expect(classify('¿Qué color prefieres, rosa o azul?')[0].kind).toBe('color');
    expect(classify('¿Qué prefieres, la piña o la fresa?')[0].kind).toBe('choice');
    expect(classify('¿Cuál es tu juego favorito?')[0].kind).toBe('favourite');
    expect(classify('¿Cuántos hermanos tienes?')[0].kind).toBe('number');
    expect(classify('¿Qué tal estás?')[0].kind).toBe('mood');
  });

  it.each([
    '¡Qué divertido!',
    '¿Quieres que te cuente un secreto?',
    '¿Me cuentas más? Bip.',
    'Chiste: ¿qué hace un pez? Nada. Jajabip. ¡Pídeme otro si quieres!',
    '¿O no?',
  ])('leaves %s alone', (reply) => {
    expect(classify(reply)).toEqual([]);
  });
});

describe('classify, question by question', () => {
  const name = (about: string) => [{ kind: 'name', about }];

  it.each([
    ['¿Cómo se llaman tus peces?', name('tus peces')],
    ['¿Como se llama tu perro?', name('tu perro')],
    ['¿Y cómo se llama su hermano?', name('su hermano')],
    ['¿Cómo se llama  tu perro?', name('tu perro')],
    ['¿ Cómo se llama tu perro ?', name('tu perro')],
    ['¿Qué nombre tiene tu perro?', name('tu perro')],
    ['¿Y qué nombre le pusiste?', name('')],
    ['¿Que nombre le has puesto a tu gato?', name('')],
    ['¿Cómo se llama a tu gato?', name('')],
  ])('reads %s as a name question', (reply, expected) => {
    expect(classify(reply)).toEqual(expected);
  });

  it.each([
    ['¿A ver, cómo se llama tu perro?', []],
    ['¿Dime qué nombre tiene tu perro?', []],
    ['¿Cómo se llama\ntu perro?', [{ kind: 'open' }]],
    ['¿Qué nombre tiene tu\nperro?', [{ kind: 'open' }]],
    ['¿Cuál es tu comida favorita hoy?', [{ kind: 'open' }]],
    ['¿Dime qué plan tienes?', []],
    ['¿Cuánto es 7 entre 2?', [{ kind: 'number' }]],
  ])('does not read %j as a name, favourite or sum question', (reply, expected) => {
    expect(classify(reply)).toEqual(expected);
  });

  it('reads a favourite with a stray space', () => {
    expect(classify('¿Cuál es tu comida  favorita?')).toEqual([
      { kind: 'favourite', about: 'comida', favourite: 'favorita' },
    ]);
  });

  it('is open only when the question closes her reply', () => {
    expect(classify('Hoy hace sol. ¿Qué plan tienes?')).toEqual([{ kind: 'open' }]);
    expect(classify('¿Qué plan tienes? 😊')).toEqual([{ kind: 'open' }]);
    expect(classify('¿Qué plan tienes? Bip.')).toEqual([]);
    expect(classify('¿ Qué plan tienes ?')).toEqual([{ kind: 'open' }]);
  });

  const side = (key: string, said = key) => ({ key, said });
  const choice = (left: ReturnType<typeof side>, right: ReturnType<typeof side>) => [
    { kind: 'choice', options: [left, right] },
  ];

  it.each([
    ['¿Prefieres rosa, o azul?', choice(side('rosa'), side('azul'))],
    ['¿Prefieres el 2 o el 3?', choice(side('2'), side('3'))],
    ['¿Rosa  o  azul?', choice(side('rosa'), side('azul'))],
    ['¿Rosa o el azul oscuro?', choice(side('rosa'), side('oscuro'))],
    ['¿Rosa o  el  azul oscuro?', choice(side('rosa'), side('oscuro'))],
    ['¿Te gusta la Piña o la fresa?', choice(side('pinya', 'piña'), side('fresa'))],
  ])('reads %s as a choice', (reply, expected) => {
    expect(classify(reply)).toEqual(expected);
  });

  it.each([
    '¿Rosa o un azul muy claro?',
    '¿Rosa o rosa?',
    '¿Rosa o ,?',
    '¿, o azul?',
    '¿Rosa o azul o verde?',
  ])('does not read %s as a choice', (reply) => {
    expect(classify(reply)).toEqual([]);
  });
});
