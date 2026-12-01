import { describe, expect, it, vi } from 'vitest';
import { PRE_TOKENIZE, Tokenizer, type TokenizerJson } from '../../../src/domain/brain/tokenizer';
import { readFixture, readModel } from '../../load';

interface Case {
  text: string;
  ids: number[];
  decoded: string;
}

const tokenizer = new Tokenizer(readModel().tokenizer);
const cases = readFixture<Case[]>('tokenizer.json');

describe('tokenizer parity with the Python tokenizer', () => {
  it('has 200 fixtures', () => expect(cases).toHaveLength(200));

  it.each(cases.map((c, i) => [i, JSON.stringify(c.text), c] as const))(
    'fixture %i %s',
    (_i, _label, c) => {
      const ids = tokenizer.encode(c.text);
      expect(ids).toEqual(c.ids);
      expect(tokenizer.decode(ids)).toBe(c.decoded);
    },
  );

  it('recognizes special tokens as single units', () => {
    expect(tokenizer.encode('<u>hola<b>')[0]).toBe(1);
    expect(tokenizer.encode('<eos>')).toEqual([3]);
  });
});

describe('pre-tokenization', () => {
  it.each([
    ["it's", ['it', "'s"]],
    ["don't", ['don', "'t"]],
    ["we're", ['we', "'re"]],
    ["I've", ['I', "'ve"]],
    ["I'm", ['I', "'m"]],
    ["I'll", ['I', "'ll"]],
    ["he'd", ['he', "'d"]],
    ['hola mundo', ['hola', ' mundo']],
    ['año 2024', ['año', ' 2024']],
    ['a1b', ['a', '1', 'b']],
    ['½ ٣', ['½', ' ٣']],
    ['¿qué?!', ['¿', 'qué', '?!']],
    ['hola ¿ok', ['hola', ' ¿', 'ok']],
    ['a  b', ['a', ' ', ' b']],
    ['a   ', ['a', '   ']],
    ['a \n b', ['a', ' \n', ' b']],
    ['\n\nhola', ['\n', '\n', 'hola']],
    ['   ', ['   ']],
  ])('splits %j into %j', (text, pieces) => {
    expect(text.match(PRE_TOKENIZE)).toEqual(pieces);
  });
});

describe('tokenizer on a tiny vocabulary', () => {
  const vocab = (...tokens: string[]): Record<string, number> =>
    Object.fromEntries(tokens.map((token, i) => [token, i + 1]));
  const make = (
    tokens: string[],
    merges: TokenizerJson['model']['merges'] = [],
    added: TokenizerJson['added_tokens'] = [],
  ): Tokenizer =>
    new Tokenizer({ added_tokens: added, model: { vocab: vocab(...tokens), merges } });

  it('merges the best ranked pair first, and the leftmost of equal ones', () => {
    expect(
      make(
        ['a', 'b', 'c', 'ab', 'bc'],
        [
          ['a', 'b'],
          ['b', 'c'],
        ],
      ).encode('abc'),
    ).toEqual([4, 3]);
    expect(
      make(
        ['a', 'b', 'c', 'ab', 'bc'],
        [
          ['b', 'c'],
          ['a', 'b'],
        ],
      ).encode('abc'),
    ).toEqual([1, 5]);
    expect(make(['a', 'aa'], [['a', 'a']]).encode('aaa')).toEqual([2, 1]);
  });

  it('reads merges written as a pair or as one line', () => {
    const tokenizer = make(['a', 'b', 'c', 'ab', 'abc'], ['a b', 'ab c']);
    expect(tokenizer.encode('abc')).toEqual([5]);
    expect(make(['a', 'b', 'ab'], [['a', 'b']]).encode('ab')).toEqual([3]);
  });

  it('keeps a vocabulary entry no merge reaches in pieces', () => {
    expect(make(['c', 'a', 'ca']).encode('ca')).toEqual([1, 2]);
  });

  it('encodes without special tokens', () => {
    expect(make(['a', 'Ġ']).encode('a a')).toEqual([1, 2, 1]);
  });

  describe('special tokens', () => {
    const tokenizer = make(
      ['c', 'a', 'ca'],
      [],
      [
        { id: 10, content: '<a>' },
        { id: 11, content: '<a><b>' },
        { id: 12, content: '<|x|>' },
      ],
    );

    it('takes the longest special first and matches them literally', () => {
      expect(tokenizer.encode('<a><b>')).toEqual([11]);
      expect(tokenizer.encode('<|x|>')).toEqual([12]);
      expect(tokenizer.encode('c<|x|>a')).toEqual([1, 12, 2]);
      expect(tokenizer.encode('c<a>a')).toEqual([1, 10, 2]);
      expect(tokenizer.encode('')).toEqual([]);
    });

    it('knows their ids and the vocabulary size', () => {
      expect(tokenizer.tokenId('<a>')).toBe(10);
      expect(tokenizer.tokenId('ca')).toBe(3);
      expect(tokenizer.vocabSize).toBe(13);
      expect(() => tokenizer.tokenId('zzz')).toThrow('unknown token zzz');
    });

    it('decodes them back', () => {
      expect(tokenizer.decode([10, 11])).toBe('<a><a><b>');
    });
  });

  describe('decode', () => {
    const tokenizer = make(['Ġa', 'ÿ', 'ń']);

    it('turns byte characters back into bytes', () => {
      expect(tokenizer.decode([1])).toBe(' a');
      expect(tokenizer.decode([2])).toBe('\uFFFD');
    });

    it('keeps a character outside the byte alphabet as it is', () => {
      expect(tokenizer.decode([3])).toBe('ń');
    });

    it('skips ids it does not know', () => {
      expect(tokenizer.decode([0, 99, 1])).toBe(' a');
    });
  });

  it('does not tokenize the same word twice', () => {
    const tokenizer = make(['a', 'b']);
    const tokenId = vi.spyOn(tokenizer, 'tokenId');
    tokenizer.encode('ab');
    const first = tokenId.mock.calls.length;
    tokenizer.encode('ab');
    expect(tokenId.mock.calls).toHaveLength(first);
  });
});
