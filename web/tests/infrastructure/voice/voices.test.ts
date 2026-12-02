import { describe, expect, it } from 'vitest';
import { pickVoice, type VoiceInfo } from '../../../src/infrastructure/voice/voices';

const v = (name: string, lang: string, localService = true): VoiceInfo => ({
  name,
  lang,
  localService,
});

describe('pickVoice', () => {
  it('accepts Android style es_ES codes', () => {
    expect(pickVoice([v('Google', 'en_US'), v('Google español', 'es_ES')])?.name).toBe(
      'Google español',
    );
  });

  it('prefers a local es-ES voice over a remote one', () => {
    const voices = [v('Remota', 'es-ES', false), v('Local', 'es-ES', true)];
    expect(pickVoice(voices)?.name).toBe('Local');
  });

  it('takes a local es-MX voice over a remote es-ES one', () => {
    const voices = [v('Remota ES', 'es-ES', false), v('Local MX', 'es-MX', true)];
    expect(pickVoice(voices)?.name).toBe('Local MX');
  });

  it('never picks a remote voice', () => {
    expect(pickVoice([v('Remota ES', 'es-ES', false)])).toBeNull();
  });

  it('is case insensitive and keeps the first of equals', () => {
    expect(pickVoice([v('Primera', 'ES-es'), v('Segunda', 'es-ES')])?.name).toBe('Primera');
  });

  it.each([['Voz', '']])('rejects %s (%s)', (name, lang) => {
    expect(pickVoice([v(name, lang)])).toBeNull();
  });

  it('only rejects voices named Microsoft at the start', () => {
    expect(pickVoice([v('Voz Microsoft ', 'es-ES')])?.name).toBe('Voz Microsoft ');
  });

  it('accepts a bare es code and ranks it like any other Spanish variant', () => {
    expect(pickVoice([v('Genérica', 'es')])?.name).toBe('Genérica');
    expect(pickVoice([v('Genérica', 'es'), v('Monica', 'es-ES')])?.name).toBe('Monica');
  });
});
