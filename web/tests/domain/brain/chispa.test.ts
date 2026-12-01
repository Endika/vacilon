import { describe, expect, it } from 'vitest';
import {
  Chispa,
  normalize,
  type ChispaOptions,
  type Generator,
} from '../../../src/domain/brain/chispa';
import type { GPT } from '../../../src/domain/brain/model';
import type { Tokenizer } from '../../../src/domain/brain/tokenizer';
import { readModel } from '../../load';

const scripted = (answers: string[]): Generator => {
  let i = 0;
  return () => answers[i++] as string;
};

const bot = (generator: Generator): Chispa => new Chispa(null, null, { generator });

describe('responde', () => {
  it('answers serious topics and identity with fixed phrases before the model', () => {
    const v = bot(() => 'respuesta del modelo');
    expect(v.reply('¿cómo te llamas?')).toContain('Chispa');
    expect(v.reply('me gusta el helado')).toBe('respuesta del modelo');
  });

  it('retries empty and echoed answers', () => {
    expect(bot(scripted(['', '  ¡HOLA, qué tal!', 'ya ves'])).reply('hola qué tal')).toBe('ya ves');
  });

  it('retries answers equal to one of the recent ones', () => {
    const v = bot(scripted(['uno', 'uno', 'dos', 'Uno.', 'tres']));
    expect([v.reply('a'), v.reply('b'), v.reply('c')]).toEqual(['uno', 'dos', 'tres']);
  });

  it('gives up after four retries', () => {
    let calls = 0;
    const v = bot(() => {
      calls++;
      return '';
    });
    expect(v.reply('hola')).toBe('');
    expect(calls).toBe(5);
  });

  it('still remembers the fifth last answer', () => {
    const v = bot(scripted(['a1', 'b2', 'c3', 'd4', 'e5', 'a1', 'z9']));
    const replies = ['m0', 'm1', 'm2', 'm3', 'm4', 'm5'].map((m) => v.reply(m));
    expect(replies.at(-1)).toBe('z9');
  });

  it('forgets answers older than the last five', () => {
    const answers = ['a1', 'b2', 'c3', 'd4', 'e5', 'f6', 'a1'];
    const v = bot(scripted(answers));
    expect(answers.map((_, i) => v.reply(`m${i}`))).toEqual(answers);
  });
});

describe('generation loop', () => {
  const USER_ID = 1;
  const BOT_ID = 2;
  const EOS = 3;
  const A = 65;

  function scripted(script: number[], blockSize = 4, options: Partial<ChispaOptions> = {}) {
    const calls: string[] = [];
    const prompts: string[] = [];
    const tokens: { text: string; count: number }[] = [];
    let next = 0;
    const logits = (): Float32Array => {
      const out = new Float32Array(512);
      out[script[next++] ?? EOS] = 100;
      return out;
    };
    const model = {
      cfg: { block_size: blockSize },
      newCache: () => ({ length: 0 }),
      feed: (ids: number[], cache: { length: number }) => {
        calls.push(`feed:${ids.join(',')}`);
        cache.length = ids.length;
        return logits();
      },
      step: (token: number, cache: { length: number }) => {
        calls.push(`step:${token}`);
        cache.length++;
        return logits();
      },
    } as unknown as GPT;
    const tokenizer = {
      encode: (text: string) => {
        prompts.push(text);
        return [...text.replace('<u>', '\u0001').replace('<b>', '\u0002')].map((c) =>
          c.charCodeAt(0),
        );
      },
      decode: (ids: number[]) => ids.map((id) => String.fromCharCode(id)).join(''),
    } as unknown as Tokenizer;
    const chispa = new Chispa(model, tokenizer, { seed: 1, repetitionPenalty: 1, ...options });
    return {
      chispa,
      calls,
      prompts,
      tokens,
      onToken: (t: (typeof tokens)[number]) => tokens.push(t),
    };
  }

  it('wraps the message in the user and bot markers and stops at the end token', () => {
    const { chispa, prompts, tokens, onToken } = scripted([A, A + 1, EOS]);
    expect(chispa.reply('hola', onToken)).toBe('AB');
    expect(prompts).toEqual(['<u>hola<b>']);
    expect(tokens).toEqual([
      { text: 'A', count: 1 },
      { text: 'AB', count: 2 },
    ]);
  });

  it('trims what it decoded', () => {
    expect(scripted([32, A, 32, EOS]).chispa.reply('hola')).toBe('A');
  });

  it('feeds the last block of the prompt, then steps, then refeeds the latest block once full', () => {
    const { chispa, calls } = scripted([A, A + 1, A + 2, EOS]);
    chispa.reply('a');
    expect(calls).toEqual([
      `feed:${USER_ID},97,${BOT_ID}`,
      `step:${A}`,
      `feed:97,${BOT_ID},${A},${A + 1}`,
      `feed:${BOT_ID},${A},${A + 1},${A + 2}`,
    ]);
  });

  it('keeps only the tail of a prompt longer than the block', () => {
    const { chispa, calls } = scripted([A, EOS]);
    chispa.reply('abcdef');
    expect(calls).toEqual([`feed:100,101,102,${BOT_ID}`, `feed:101,102,${BOT_ID},${A}`]);
  });

  it('stops after the maximum number of new tokens', () => {
    const { chispa, tokens, onToken } = scripted([A, A + 1, A + 2, A + 3, A + 4], 8, {
      maxNewTokens: 3,
    });
    expect(chispa.reply('hola', onToken)).toBe('ABC');
    expect(tokens).toHaveLength(3);
  });

  it('keeps going up to sixty tokens by default', () => {
    const script = Array.from({ length: 80 }, (_, i) => A + i);
    const { chispa, tokens, onToken } = scripted(script, 128);
    chispa.reply('hola', onToken);
    expect(tokens).toHaveLength(60);
  });
});

describe('normalize', () => {
  it('folds case, accents and punctuation', () => {
    expect(normalize('¡Qué TAL, Ñu!')).toBe('que tal nu');
  });
});

describe('real generation', () => {
  const { manifest, weights, tokenizer } = readModel();
  const run = (seed: number): string =>
    Chispa.fromBuffers(manifest, weights, tokenizer, { seed, maxNewTokens: 12 }).reply('hola');

  it('is reproducible for a seed and reports tokens', () => {
    expect(run(3)).toBe(run(3));
    const counts: number[] = [];
    Chispa.fromBuffers(manifest, weights, tokenizer, { seed: 1, maxNewTokens: 5 }).reply(
      'hola',
      (t) => counts.push(t.count),
    );
    expect(counts.length).toBeGreaterThan(0);
  });
});
