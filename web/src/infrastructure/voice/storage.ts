export function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readItem(storage: Pick<Storage, 'getItem'> | null, key: string): string | null {
  try {
    // Stryker disable next-line OptionalChaining: a null storage throws and the catch returns the same null
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Storage may be blocked; the value then just won't persist. */
export function writeItem(
  storage: Pick<Storage, 'setItem'> | null,
  key: string,
  value: string,
): void {
  try {
    // Stryker disable next-line OptionalChaining: a null storage throws and the catch swallows it
    storage?.setItem(key, value);
  } catch {
    // ignored on purpose
  }
}
