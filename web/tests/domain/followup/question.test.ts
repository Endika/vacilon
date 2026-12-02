import { describe, expect, it } from 'vitest';
import { classify } from '../../../src/domain/followup/question';

describe('classify', () => {
  it.each([['¿Y cómo se llama?', { kind: 'name', about: '' }]])('reads %s', (reply, expected) => {
    expect(classify(reply)).toEqual([expected]);
  });

  it.each([['¿Qué tal estás hoy?']])('reads %s as a mood question', (reply) => {
    expect(classify(reply)).toEqual([{ kind: 'mood' }]);
  });

  it.each([])('reads %s as an open question', (reply, kind) => {
    expect(classify(reply)).toEqual([{ kind }]);
  });

  it.each([])('does not take %s for an open question', (reply) => {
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

  it.each([])('leaves %s alone', (reply) => {
    expect(classify(reply)).toEqual([]);
  });
});

describe('classify, question by question', () => {
  const name = (about: string) => [{ kind: 'name', about }];

  it.each([
    ['¿Cómo se llama  tu perro?', name('tu perro')],
    ['¿ Cómo se llama tu perro ?', name('tu perro')],
    ['¿Y qué nombre le pusiste?', name('')],
    ['¿Que nombre le has puesto a tu gato?', name('')],
  ])('reads %s as a name question', (reply, expected) => {
    expect(classify(reply)).toEqual(expected);
  });

  it.each([
    ['¿A ver, cómo se llama tu perro?', []],
    ['¿Dime qué nombre tiene tu perro?', []],
    ['¿Cómo se llama\ntu perro?', [{ kind: 'open' }]],
    ['¿Qué nombre tiene tu\nperro?', [{ kind: 'open' }]],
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
    ['¿Rosa  o  azul?', choice(side('rosa'), side('azul'))],
    ['¿Rosa o  el  azul oscuro?', choice(side('rosa'), side('oscuro'))],
  ])('reads %s as a choice', (reply, expected) => {
    expect(classify(reply)).toEqual(expected);
  });

  it.each(['¿Rosa o un azul muy claro?', '¿Rosa o rosa?', '¿, o azul?'])(
    'does not read %s as a choice',
    (reply) => {
      expect(classify(reply)).toEqual([]);
    },
  );
});
