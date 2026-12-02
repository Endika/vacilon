import { describe, expect, it } from 'vitest';
import { createQuestionFollowing } from '../../../src/domain/followup/follow-her-question';
import {
  MOOD_BAD,
  MOOD_TIRED,
  OPEN_ECHO,
  OPEN_PLAIN,
  ZERO_REACTIONS,
} from '../../../src/domain/followup/content';
import { classify } from '../../../src/domain/followup/question';
import { mulberry32 } from '../../../src/domain/random';
import { PASS } from '../../../src/domain/tricks/types';
import { fakeStage, said } from '../tricks/stage';

describe('createQuestionFollowing', () => {
  const follow = createQuestionFollowing(mulberry32(5));

  it('reacts to an answer that fits, with a capital and an open question', async () => {
    const followUp = follow('¿De qué color es tu mochila?');
    const { stage, calls } = fakeStage();
    expect(await followUp?.('rosa', stage)).toBeNull();
    const [reply] = said(calls);
    expect(reply).toMatch(/^¡?Rosa|^Rosa/);
    expect(reply).toMatch(/\?$/);
  });

  it('answers an earlier question in the same reply when the last one does not fit', async () => {
    const { stage, calls } = fakeStage();
    const reply = '¡Un peluche! ¿Cómo se llama? Los peluches dan abrazos. ¿Qué animal es?';
    expect(classify(reply).map((question) => question.kind)).toEqual(['animal', 'name']);
    await follow(reply)?.('Pelusa', stage);
    expect(said(calls)[0]).toContain('Pelusa');
  });

  it('checks the answer to a sum she asked', async () => {
    const reply = 'Ocho más cinco son veinte. ¿Y cuánto es 7 menos 4?';
    expect(classify(reply)[0]).toMatchObject({ kind: 'sum', result: 3 });

    const right = fakeStage();
    await follow(reply)?.('son 3', right.stage);
    expect(said(right.calls)[0]).toMatch(/^¡(Correcto|Bien|Exacto)/);

    const repeated = fakeStage();
    await follow(reply)?.('7 menos 4 son 3', repeated.stage);
    expect(said(repeated.calls)[0]).toMatch(/^¡(Correcto|Bien|Exacto)/);

    const wrong = fakeStage();
    await follow(reply)?.('12', wrong.stage);
    expect(said(wrong.calls)[0]).toContain('7 menos 4 son 3');
    expect(said(wrong.calls)[0]).not.toMatch(/Correcto|Bien!|Exacto/);
  });

  describe('filling in what she heard', () => {
    const first = createQuestionFollowing(() => 0);
    const reaction = async (question: string, answer: string): Promise<string> => {
      const { stage, calls } = fakeStage();
      await first(question)?.(answer, stage);
      return said(calls)[0];
    };

    it.each([
      ['¿Cuántos años tienes?', 'siete', '7'],
      ['¿Qué animal te gusta más?', 'un perro', 'un perro'],
      ['¿Cuál es tu comida favorita?', 'pizza', 'pizza'],
      ['¿Te gusta más la piña o la fresa?', 'la piña', 'piña'],
      ['¿Cómo se llama tu perro?', 'Toby', 'tu perro'],
    ])('puts the answer to %s in the reply', async (question, answer, expected) => {
      const reply = await reaction(question, answer);
      expect(reply.toLowerCase()).toContain(expected);
      expect(reply).not.toMatch(/undefined|[{}]/);
    });

    it('has its own reactions for a zero, and not for other numbers', async () => {
      expect(ZERO_REACTIONS).toContain(await reaction('¿Cuántos años tienes?', 'cero'));
      expect(ZERO_REACTIONS).not.toContain(await reaction('¿Cuántos años tienes?', 'uno'));
    });
  });

  it('leaves no follow-up after a reply she cannot follow', () => {
    expect(follow('¿Quieres que te cuente un secreto?')).toBeNull();
  });

  it.each([['¿Qué tal el cole?', 'cansada', /despacito|cansancio|largo/]])(
    'reacts to the mood in %s / %s',
    async (question, answer, expected) => {
      const { stage, calls } = fakeStage();
      expect(await follow(question)?.(answer, stage)).toBeNull();
      expect(said(calls)[0]).toMatch(expected);
    },
  );

  it('offers something after a bad mood and does not hold the tired child', () => {
    expect(MOOD_TIRED.every((reaction) => !reaction.includes('?'))).toBe(true);
    expect(MOOD_BAD.every((reaction) => reaction.endsWith('?'))).toBe(true);
  });

  it.each([['¿Y tú, qué plan tienes?', 'ir al parque', 'ir al parque']])(
    'repeats the answer to %s in second person',
    async (question, answer, echo) => {
      const echoing = createQuestionFollowing(() => 0.1);
      const { stage, calls } = fakeStage();
      expect(await echoing(question)?.(answer, stage)).toBeNull();
      expect(said(calls)[0].toLowerCase()).toContain(echo);
    },
  );

  it('reacts to not knowing, and never repeats a lot of words', async () => {
    const dontKnow = fakeStage();
    expect(await follow('¿Qué le dibujas?')?.('no sé', dontKnow.stage)).toBeNull();
    expect(said(dontKnow.calls)[0]).toMatch(/No pasa nada|Tranquilidad|Vale, no pasa/);

    const long = fakeStage();
    const twelve = 'lo escondo debajo de la cama de mi hermana para que no lo vea';
    expect(await follow('¿Dónde escondes el peluche?')?.(twelve, long.stage)).toBe(PASS);
    expect(long.calls).toEqual([]);
  });

  it('has enough open reactions, a third of them without the echo, and does not repeat in a row', async () => {
    expect(OPEN_ECHO.length + OPEN_PLAIN.length).toBeGreaterThanOrEqual(10);
    expect(OPEN_PLAIN.length / (OPEN_ECHO.length + OPEN_PLAIN.length)).toBeGreaterThan(0.3);
    const followUp = createQuestionFollowing(mulberry32(9))('¿Qué plan tienes?');
    const { stage, calls } = fakeStage();
    for (let i = 0; i < 40; i++) await followUp?.('ir al parque', stage);
    const replies = said(calls);
    replies.slice(1).forEach((reply, i) => expect(reply).not.toBe(replies[i]));
  });
});
