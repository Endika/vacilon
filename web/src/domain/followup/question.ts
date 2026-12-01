import { normalizeForFilter } from '../conversation/safety';
import { calculate, parseCalculation, type Calculation } from '../tricks/calculation';

/** A question Chispa asked whose answer she knows how to read. */
export type Question =
  /** A sum she asked, with its exact result. */
  | { kind: 'sum'; calculation: Calculation; result: number }
  | { kind: 'color' }
  | { kind: 'number' }
  /** "¿Qué tal estás?": how the child feels. */
  | { kind: 'mood' }
  /** Any other question led by an interrogative word that closes her reply, so a joke she answers herself is left alone. */
  | { kind: 'open' }
  | { kind: 'animal' }
  /** `about`: what is named, as she wrote it ("tu perro"), or empty. */
  | { kind: 'name'; about: string }
  /** `about`: the thing ("comida"); `favourite`: "favorito" or "favorita". */
  | { kind: 'favourite'; about: string; favourite: string }
  /** The last word of each side of "¿rosa o azul?". */
  | { kind: 'choice'; options: [Option, Option] };

/** `key` is normalized for matching; `said` is how she wrote it. */
export interface Option {
  key: string;
  said: string;
}

const MAX_OPTION_WORDS = 3;

/** Every question in the reply, the last one first. */
function questionsIn(reply: string): { text: string; closing: boolean }[] {
  return [...reply.matchAll(/¿([^¿?]+)\?/g)]
    .map((match) => ({
      text: match[1].trim(),
      closing: !/\p{L}/u.test(reply.slice((match.index ?? 0) + match[0].length)),
    }))
    .reverse();
}

function nameQuestion(question: string): Question | null {
  const match =
    /^(?:y )?c[oó]mo se llaman? ?(.*)$|^(?:y )?qu[eé] nombre (?:tiene|le pusiste|le has puesto) ?(.*)$/i.exec(
      question,
    );
  if (!match) return null;
  const about = ((match[1] ?? match[2]) as string).trim();
  return { kind: 'name', about: /^(tu|tus|su|sus)\s/i.test(about) ? about : '' };
}

function favouriteQuestion(question: string): Question | null {
  // Stryker disable next-line Regex: lazy or greedy, only one split of the words fits before "favorito"
  const match = /cu[aá]l es tu ((?:\p{L}+ ?){1,2}?) (favorit[oa])$/iu.exec(question);
  return match
    ? { kind: 'favourite', about: match[1].trim(), favourite: match[2].toLowerCase() }
    : null;
}

function optionOf(word: string): Option | null {
  const said = word.replace(/[^\p{L}\p{N}]/gu, '');
  return said ? { key: normalizeForFilter(said), said: said.toLowerCase() } : null;
}

const lastOf = (words: string[]): string => words.at(-1) as string;

function choiceQuestion(question: string): Question | null {
  const sides = question.split(/\s+o\s+/i);
  if (sides.length !== 2) return null;
  const rightWords = sides[1].split(/\s+/);
  // Stryker disable next-line Regex: the whitespace before "o" went with the split, so the last word is never empty
  const left = optionOf(lastOf(sides[0].split(/\s+/)));
  const right = optionOf(lastOf(rightWords));
  if (!left || !right || left.key === right.key || rightWords.length > MAX_OPTION_WORDS)
    return null;
  return { kind: 'choice', options: [left, right] };
}

function sumQuestion(question: string): Question | null {
  const calculation = parseCalculation(question);
  if (!calculation) return null;
  const outcome = calculate(calculation);
  return outcome.kind === 'exact' ? { kind: 'sum', calculation, result: outcome.value } : null;
}

const MOOD_TAIL = '(?: (?:hoy|el dia|tu dia|el cole|el colegio|la escuela|por ahi|esta tarde))*';
const MOOD_QUESTION = new RegExp(
  `^(?:y )?(?:tu )?(?:que tal(?: estas| te encuentras| te sientes| te va| te ha ido)?|como (?:estas|te encuentras|te sientes|te ha ido|te va|andas))${MOOD_TAIL}$`,
);

// Stryker disable next-line Regex: the text is trimmed, so a space after the interrogative always has a word behind it
const OPEN_QUESTION =
  /^(?:y )?(?:tu )?(?:(?:con|a|de|en|por|para|sobre|hacia|desde|hasta) )?(?:que|cual|cuales|donde|adonde|quien|quienes|cuando|como) \w/;
const PROPOSAL = /\b(si|vamos|jugamos|quieres que|quieres jugar)\b/;

function openQuestion(normalized: string): Question | null {
  return OPEN_QUESTION.test(normalized) && !PROPOSAL.test(normalized) ? { kind: 'open' } : null;
}

function classifyOne(question: string, closing: boolean): Question | null {
  const normalized = normalizeForFilter(question);
  if (MOOD_QUESTION.test(normalized)) return { kind: 'mood' };
  const sum = sumQuestion(question);
  if (sum) return sum;
  const named = nameQuestion(question);
  if (named) return named;
  const favourite = favouriteQuestion(question);
  if (favourite) return favourite;
  if (/\b(de )?que color\b/.test(normalized)) return { kind: 'color' };
  if (/\bque (animal|mascota)\b/.test(normalized)) return { kind: 'animal' };
  if (/\bcuant(o|a|os|as)\b/.test(normalized)) return { kind: 'number' };
  return choiceQuestion(question) ?? (closing ? openQuestion(normalized) : null);
}

/** The questions in her reply she can follow, the last one first. */
export function classify(reply: string): Question[] {
  return questionsIn(reply).flatMap(({ text, closing }) => classifyOne(text, closing) ?? []);
}
