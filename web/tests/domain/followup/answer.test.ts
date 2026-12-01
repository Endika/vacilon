import { describe, expect, it } from 'vitest';
import { readAnswer } from '../../../src/domain/followup/answer';
import { classify, type Question } from '../../../src/domain/followup/question';

describe('readAnswer', () => {
  it('finds one colour, but not two', () => {
    expect(readAnswer({ kind: 'color' }, 'Es rosa')).toEqual({ kind: 'color', color: 'rosa' });
    expect(readAnswer({ kind: 'color' }, 'marrón clarito')).toEqual({
      kind: 'color',
      color: 'marrón',
    });
    expect(readAnswer({ kind: 'color' }, 'rosa y azul')).toBeNull();
    expect(readAnswer({ kind: 'color' }, 'no lo sé')).toBeNull();
  });

  it('reads numbers in digits and words', () => {
    expect(readAnswer({ kind: 'number' }, 'tengo siete')).toEqual({ kind: 'number', value: 7 });
    expect(readAnswer({ kind: 'number' }, '12')).toEqual({ kind: 'number', value: 12 });
    expect(readAnswer({ kind: 'number' }, 'muchos')).toBeNull();
  });

  it('finds the animal with its article', () => {
    expect(readAnswer({ kind: 'animal' }, 'las tortugas no, el pingüino')).toEqual({
      kind: 'animal',
      withArticle: 'un pingüino',
    });
    expect(readAnswer({ kind: 'animal' }, 'mi gatita')).toEqual({
      kind: 'animal',
      withArticle: 'un gato',
    });
  });

  it('takes a short name, capitalized, and skips the filler before it', () => {
    const question = { kind: 'name', about: 'tu perro' } as const;
    expect(readAnswer(question, 'toby')).toEqual({ kind: 'name', name: 'Toby' });
    expect(readAnswer(question, 'Se llama Luna.')).toEqual({ kind: 'name', name: 'Luna' });
    expect(readAnswer(question, 'pues se llama Copo de Nieve')).toBeNull();
    expect(readAnswer(question, 'no sé')).toBeNull();
    expect(readAnswer(question, 'gracias')).toBeNull();
  });

  it('echoes a short favourite, never a long or unsafe one', () => {
    const question = { kind: 'favourite', about: 'comida', favourite: 'favorita' } as const;
    expect(readAnswer(question, 'Los macarrones')).toEqual({
      kind: 'favourite',
      value: 'macarrones',
    });
    expect(readAnswer(question, 'me gusta mucho la pizza')).toEqual({
      kind: 'favourite',
      value: 'pizza',
    });
    expect(
      readAnswer(question, 'pues la verdad es que no sé muy bien qué decirte ahora'),
    ).toBeNull();
  });

  it('picks one side of a choice', () => {
    const question: Question = {
      kind: 'choice',
      options: [
        { key: 'pinya', said: 'piña' },
        { key: 'fresa', said: 'fresa' },
      ],
    };
    expect(readAnswer(question, 'la piña')).toEqual({ kind: 'choice', option: 'piña' });
    expect(readAnswer(question, 'las dos')).toBeNull();
  });
});

describe('readAnswer for a mood', () => {
  const mood = { kind: 'mood' } as const;
  it.each([
    ['bien', 'good'],
    ['genial, gracias', 'good'],
    ['muy bien', 'good'],
    ['contenta', 'good'],
    ['súper feliz', 'good'],
    ['regular', 'soso'],
    ['más o menos', 'soso'],
    ['así así', 'soso'],
    ['no está mal', 'soso'],
    ['mal', 'bad'],
    ['triste', 'bad'],
    ['enfadada', 'bad'],
    ['no muy bien', 'bad'],
    ['no estoy bien', 'bad'],
    ['cansada', 'tired'],
    ['tengo sueño', 'tired'],
    ['agotado', 'tired'],
  ])('reads "%s" as %s', (text, expected) => {
    expect(readAnswer(mood, text)).toEqual({ kind: 'mood', mood: expected });
  });

  it('has nothing to read without a mood word', () => {
    expect(readAnswer(mood, 'he ido al parque')).toBeNull();
    expect(readAnswer(mood, 'hola')).toBeNull();
  });
});

describe('readAnswer for a sum', () => {
  const sum = classify('¿Cuánto es 7 menos 4?')[0] as Question;

  it.each([
    ['3', 3],
    ['son 3', 3],
    ['7 menos 4 son 3', 3],
    ['siete menos cuatro es tres', 3],
    ['7 menos 4 da 3', 3],
    ['7 menos 4 dan 3', 3],
    ['7 menos 4 igual 3', 3],
  ])('reads "%s" as %s', (text, value) => {
    expect(readAnswer(sum, text)).toEqual({ kind: 'sum', value });
  });

  it('has nothing to read without a number', () => {
    expect(readAnswer(sum, 'no lo sé')).toBeNull();
  });
});

describe('readAnswer for a colour or an animal', () => {
  it('does not mix up the question kinds', () => {
    expect(readAnswer({ kind: 'animal' }, 'rosa')).toBeNull();
    expect(readAnswer({ kind: 'color' }, 'un perro')).toBeNull();
  });
});

describe('readAnswer for a name', () => {
  const question = { kind: 'name', about: '' } as const;
  const name = (text: string) => readAnswer(question, text);

  it.each([
    ['Ana María', 'Ana María'],
    ["O'Brien", "O'Brien"],
    ['Mary-Jo', 'Mary-Jo'],
    ['Z', 'Z'],
    ['  luna  ', 'Luna'],
    ['¡Luna!', 'Luna'],
    ['la Luna', 'Luna'],
    ['se llama Luna', 'Luna'],
    ['llaman Luna', 'Luna'],
    ['le llamo Luna', 'Luna'],
  ])('reads "%s" as %s', (text, expected) => {
    expect(name(text)).toEqual({ kind: 'name', name: expected });
  });

  it.each([
    ['pues', 'only fillers'],
    ['Ana María Luisa', 'three words'],
    ['Luna gracias', 'a common word beside a name'],
    ['Ana2', 'a digit'],
    ['2Ana', 'a digit first'],
    ['Ana!!5', 'a digit after punctuation'],
    ['Ana @', 'a symbol'],
    ['mierda', 'an unsafe word'],
    ['', 'nothing'],
  ])('does not take "%s" (%s) for a name', (text) => {
    expect(name(text)).toBeNull();
  });
});

describe('readAnswer for a favourite', () => {
  const question = { kind: 'favourite', about: 'comida', favourite: 'favorita' } as const;
  const favourite = (text: string) => readAnswer(question, text);

  it('takes up to four words and thirty characters', () => {
    expect(favourite('pizza con queso y tomate')).toBeNull();
    expect(favourite('pizza con queso tomate')).toEqual({
      kind: 'favourite',
      value: 'pizza con queso tomate',
    });
    expect(favourite('a'.repeat(30))).toEqual({ kind: 'favourite', value: 'a'.repeat(30) });
    expect(favourite('a'.repeat(31))).toBeNull();
    expect(favourite('pizza con queso tomaaaaaaaaaaaaate')).toBeNull();
  });

  it('refuses unsafe answers and answers without letters', () => {
    expect(favourite('mierda')).toBeNull();
    expect(favourite('12 34')).toBeNull();
    expect(favourite('...')).toBeNull();
    expect(favourite('')).toBeNull();
  });

  it('keeps the words apart whatever the punctuation', () => {
    expect(favourite('pizza,queso')).toEqual({ kind: 'favourite', value: 'pizza queso' });
    expect(favourite('la  pizza')).toEqual({ kind: 'favourite', value: 'pizza' });
  });
});

describe('readAnswer for a mood, every way of saying it', () => {
  const mood = { kind: 'mood' } as const;

  it.each([
    [
      'bad',
      [
        'mal',
        'malo',
        'mala',
        'triste',
        'enfadado',
        'enfadada',
        'enfadadísima',
        'fatal',
        'aburrida',
        'fastidiado',
        'fastidiada',
        'pena',
        'nada bien',
        'no genial',
        'no feliz',
        'no contenta',
        'no contento',
        'no guay',
        'no soy super',
        'ono mal',
        'no malo',
        'no bien',
        'no me siento bien',
        'no estoy muy bien',
      ],
    ],
    [
      'tired',
      [
        'cansado',
        'cansada',
        'cansadísimo',
        'agotado',
        'agotada',
        'sueño',
        'sueno',
        'dormir',
        'sin energía',
      ],
    ],
    [
      'soso',
      [
        'regular',
        'normal',
        'normalito',
        'regulero',
        'así así',
        'más o menos',
        'no mal',
        'no está mal',
      ],
    ],
    [
      'good',
      [
        'bien',
        'bienn',
        'biennnn',
        'genial',
        'super',
        'feliz',
        'contenta',
        'contento',
        'guay',
        'fenomenal',
        'estupendo',
        'estupenda',
        'alegre',
        'chachi',
        'de maravilla',
        'muy bien',
      ],
    ],
  ] as const)('reads %s', (expected, texts) => {
    for (const text of texts)
      expect(readAnswer(mood, text), text).toEqual({ kind: 'mood', mood: expected });
  });

  it.each(['descansado', 'bosin energia', 'abnormal', 'así', 'más', 'sin energiazo'])(
    'does not find a mood inside "%s"',
    (text) => {
      expect(readAnswer(mood, text)).toBeNull();
    },
  );

  it('keeps a negation from turning into a compliment', () => {
    expect(readAnswer(mood, 'no me siento nada bien')).toEqual({ kind: 'mood', mood: 'bad' });
  });
});

describe('readAnswer for an open question', () => {
  const open = { kind: 'open' } as const;
  const answer = (text: string) => readAnswer(open, text);

  it('hands her words to the second person, without the punctuation', () => {
    expect(answer('¡con mi mamá!')).toEqual({ kind: 'open', echo: 'con tu mamá' });
    expect(answer('con mi hermana')).toEqual({ kind: 'open', echo: 'con tu hermana' });
    expect(answer('he ido al parque')).toEqual({ kind: 'open', echo: null });
  });

  it('joins the words even when they come apart by punctuation or by several spaces', () => {
    expect(answer('ir,al.parque')).toEqual({ kind: 'open', echo: 'ir al parque' });
    expect(answer('  ir   al  parque ')).toEqual({ kind: 'open', echo: 'ir al parque' });
    expect(answer('uno¡dos!tres¿cuatro?cinco')).toEqual({
      kind: 'open',
      echo: 'uno dos tres cuatro cinco',
    });
    expect(answer('a.b,c;d:e')).toEqual({ kind: 'open', echo: 'a b c d e' });
    expect(answer('a"b«c»d')).toEqual({ kind: 'open', echo: 'a b c d' });
  });

  it.each([
    'no sé',
    'No lo sé',
    'ni idea',
    'no me acuerdo',
    'pues no sé',
    'eh no sé',
    'yo qué sé',
    'no se, la verdad',
  ])('reads "%s" as not knowing', (text) => {
    expect(answer(text)).toEqual({ kind: 'dontknow' });
  });

  it('does not take "no seguro" for "no sé"', () => {
    expect(answer('no seguro')).toMatchObject({ kind: 'open' });
  });

  it('does not take a "no sé" in the middle for not knowing', () => {
    expect(answer('creo que no sé')).toMatchObject({ kind: 'open' });
  });

  it('takes five words and forty characters, no more', () => {
    expect(answer('ir al parque con mamá')).toMatchObject({ kind: 'open' });
    expect(answer('ir al parque con mamá hoy')).toBeNull();
    expect(answer('a'.repeat(40))).toMatchObject({ kind: 'open' });
    expect(answer('a'.repeat(41))).toBeNull();
    expect(answer('ir al parquecitoooooooooooooooooooooooooo')).toBeNull();
  });

  it('gives up on empty, letterless or unsafe answers', () => {
    for (const text of ['   ', '...', '12 34', 'una mierda']) expect(answer(text), text).toBeNull();
    expect(answer('bailar')).toMatchObject({ kind: 'open' });
  });
});
