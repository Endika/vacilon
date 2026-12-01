import type { NameStore } from '../../application/ports';
import { readItem, writeItem } from '../voice/storage';

export const NAMES_KEY = 'vacilon.names';

type Backing = Pick<Storage, 'getItem' | 'setItem'>;

export class LocalNameStore implements NameStore {
  constructor(private readonly storage: Backing | null) {}

  load(): string[] {
    try {
      // Stryker disable next-line StringLiteral: an empty fallback throws in JSON.parse and the catch returns [] just the same
      const parsed: unknown = JSON.parse(readItem(this.storage, NAMES_KEY) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter((n): n is string => typeof n === 'string') : [];
    } catch {
      return [];
    }
  }

  save(names: readonly string[]): void {
    writeItem(this.storage, NAMES_KEY, JSON.stringify(names));
  }
}
