import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserTimer } from '../../src/infrastructure/timer';

afterEach(() => vi.unstubAllGlobals());

describe('browserTimer', () => {
  it('runs the callback after the delay and cancels it on demand', () => {
    vi.useFakeTimers();
    vi.stubGlobal('window', globalThis);
    const run = vi.fn();
    browserTimer(run, 100);
    vi.advanceTimersByTime(99);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);

    const cancelled = vi.fn();
    browserTimer(cancelled, 100)();
    vi.advanceTimersByTime(200);
    expect(cancelled).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
