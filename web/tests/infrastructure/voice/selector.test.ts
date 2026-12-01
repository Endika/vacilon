import { describe, expect, it, vi } from 'vitest';
import { VoiceSelector } from '../../../src/infrastructure/voice/selector';
import type { SpeakHandlers, Speaker } from '../../../src/application/ports';

class FakeSpeaker implements Speaker {
  spoken: string[] = [];
  cancels = 0;
  unlocks = 0;
  failWith: 'before-start' | 'after-start' | 'later' | null = null;
  pending: SpeakHandlers | null = null;
  canSpeak = true;

  constructor(
    readonly name: string,
    readonly startsWithAudio = false,
  ) {}

  unlock(): void {
    this.unlocks++;
  }

  cancel(): void {
    this.cancels++;
  }

  speak(text: string, handlers: SpeakHandlers): void {
    this.spoken.push(text);
    if (this.failWith === 'later') {
      this.pending = handlers;
      return;
    }
    if (this.failWith === 'before-start') return handlers.onFail?.();
    handlers.onStart?.();
    if (this.failWith === 'after-start') return handlers.onFail?.();
    handlers.onEnd();
  }
}

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

function setup() {
  const system = new FakeSpeaker('speechSynthesis');
  const logs: string[] = [];
  const details: unknown[] = [];
  const storage = memoryStorage();
  const voice = new VoiceSelector(system, storage, (message, detail) => {
    logs.push(message);
    details.push(detail);
  });
  const events: string[] = [];
  const handlers: SpeakHandlers = {
    onStart: () => events.push('start'),
    onEnd: () => events.push('end'),
  };
  return { system, voice, logs, details, storage, events, handlers };
}

describe('choosing the engine', () => {
  it('starts with the system voice', () => {
    const { voice, system, handlers } = setup();
    voice.speak('hola', handlers);
    expect(voice.name).toBe('speechSynthesis');
    expect(system.spoken).toEqual(['hola']);
  });

  it('switches to the neural voice by itself once it is ready', async () => {
    const { voice, system, handlers } = setup();
    const neural = new FakeSpeaker('piper', true);
    expect(await voice.prepare(() => Promise.resolve(neural))).toBe(true);
    voice.speak('hola', handlers);
    expect(voice.name).toBe('piper');
    expect(voice.startsWithAudio).toBe(true);
    expect(neural.spoken).toEqual(['hola']);
    expect(system.spoken).toEqual([]);
  });

  it('keeps speaking with the system voice while the neural one is still loading', async () => {
    const { voice, system, handlers } = setup();
    let release: (speaker: Speaker) => void = () => undefined;
    const pending = voice.prepare(() => new Promise<Speaker>((resolve) => (release = resolve)));
    voice.speak('uno', handlers);
    expect(system.spoken).toEqual(['uno']);
    release(new FakeSpeaker('piper', true));
    await pending;
    expect(voice.name).toBe('piper');
  });

  it('stays with the system voice and logs when the neural one cannot load', async () => {
    const { voice, system, handlers, logs, details } = setup();
    const error = new Error('wasm: out of memory');
    const ok = await voice.prepare(() => Promise.reject(error));
    expect(ok).toBe(false);
    expect(logs).toEqual(['The neural voice is not available, keeping the system voice.']);
    expect(details).toEqual([error]);
    voice.speak('hola', handlers);
    expect(system.spoken).toEqual(['hola']);
  });

  it('falls back and retries the same text when the neural voice fails before any sound', async () => {
    const { voice, system, handlers, logs, events } = setup();
    const neural = new FakeSpeaker('piper', true);
    neural.failWith = 'before-start';
    await voice.prepare(() => Promise.resolve(neural));
    voice.speak('hola', handlers);
    expect(system.spoken).toEqual(['hola']);
    expect(events).toEqual(['start', 'end']);
    expect(voice.name).toBe('speechSynthesis');
    expect(logs).toEqual(['The piper voice failed.']);
    voice.speak('otra', handlers);
    expect(neural.spoken).toEqual(['hola']);
    expect(system.spoken).toEqual(['hola', 'otra']);
  });

  it('ends cleanly, without repeating the text, when it fails after sound started', async () => {
    const { voice, system, handlers, events } = setup();
    const neural = new FakeSpeaker('piper', true);
    neural.failWith = 'after-start';
    await voice.prepare(() => Promise.resolve(neural));
    voice.speak('hola', handlers);
    expect(system.spoken).toEqual([]);
    expect(events).toEqual(['start', 'end']);
    expect(voice.name).toBe('speechSynthesis');
  });

  it('works with handlers that have no onStart', () => {
    const { voice, system } = setup();
    const onEnd = vi.fn();
    voice.speak('hola', { onEnd });
    expect(system.spoken).toEqual(['hola']);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('warns on the console by default', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const system = new FakeSpeaker('speechSynthesis');
    const error = new Error('boom');
    await new VoiceSelector(system, null).prepare(() => Promise.reject(error));
    expect(warn).toHaveBeenCalledWith(
      'The neural voice is not available, keeping the system voice.',
      error,
    );
    warn.mockRestore();
  });

  it('does not change the active voice when an old engine fails after a switch', async () => {
    const { voice, system, handlers } = setup();
    system.failWith = 'later';
    voice.speak('uno', handlers);
    const neural = new FakeSpeaker('piper', true);
    await voice.prepare(() => Promise.resolve(neural));
    system.pending?.onFail?.();
    expect(voice.name).toBe('piper');

    neural.failWith = 'later';
    voice.speak('dos', handlers);
    const second = new FakeSpeaker('piper2', true);
    await voice.prepare(() => Promise.resolve(second));
    neural.pending?.onFail?.();
    expect(voice.name).toBe('piper2');
  });

  it('ends when even the system voice fails', () => {
    const { voice, system, handlers, events } = setup();
    system.failWith = 'before-start';
    voice.speak('hola', handlers);
    expect(system.spoken).toEqual(['hola']);
    expect(events).toEqual(['end']);
  });
});

describe('mute applies to both voices', () => {
  it('cancels whatever is playing and cannot speak while muted', async () => {
    const { voice, system } = setup();
    const neural = new FakeSpeaker('piper', true);
    await voice.prepare(() => Promise.resolve(neural));
    voice.setMuted(true);
    expect(voice.canSpeak).toBe(false);
    expect(neural.cancels).toBe(1);
    expect(system.cancels).toBe(1);
    voice.setMuted(false);
    expect(voice.canSpeak).toBe(true);
  });

  it('only cancels the system voice once when it is the only engine', () => {
    const { voice, system } = setup();
    voice.setMuted(false);
    expect(system.cancels).toBe(0);
    voice.setMuted(true);
    expect(system.cancels).toBe(1);
  });

  it('only unlocks the system voice once when it is the only engine', () => {
    const { voice, system } = setup();
    voice.unlock();
    expect(system.unlocks).toBe(1);
  });

  it('remembers the choice in storage', () => {
    const { voice, storage, system } = setup();
    voice.setMuted(true);
    const again = new VoiceSelector(system, storage);
    expect(again.muted).toBe(true);
  });

  it('cannot speak when the active engine cannot', () => {
    const { voice, system } = setup();
    system.canSpeak = false;
    expect(voice.canSpeak).toBe(false);
  });

  it('unlocks both engines inside the gesture', async () => {
    const { voice, system } = setup();
    const neural = new FakeSpeaker('piper', true);
    await voice.prepare(() => Promise.resolve(neural));
    voice.unlock();
    expect(neural.unlocks).toBe(1);
    expect(system.unlocks).toBe(1);
  });
});
