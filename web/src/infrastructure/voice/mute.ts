import { readItem, writeItem } from './storage';

const KEY = 'chispa.muted';

export function loadMuted(storage: Pick<Storage, 'getItem'> | null): boolean {
  return readItem(storage, KEY) === '1';
}

export function saveMuted(storage: Pick<Storage, 'setItem'> | null, muted: boolean): void {
  writeItem(storage, KEY, muted ? '1' : '0');
}
