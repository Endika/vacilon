import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../src/domain/random';
import {
  BLINK_MS,
  BORED_AFTER_MS,
  FaceMachine,
  MOUTH_MS,
  SLEEPING_VIEW,
  SLEEP_AFTER_MS,
  TICKLE_MS,
  WINK_MS,
  type SayKind,
} from '../../../src/domain/face/machine';
import { BORED_PHRASES, TICKLE_PHRASES, WAKE_PHRASES } from '../../../src/domain/face/phrases';

function setup(rng: () => number = mulberry32(7)) {
  let t = 1_000;
  const said: { kind: SayKind; text: string }[] = [];
  const machine = new FaceMachine({
    now: () => t,
    rng,
    onSay: (kind, text) => said.push({ kind, text }),
  });
  const advance = (ms: number, step = 50): void => {
    for (let spent = 0; spent < ms; spent += step) {
      t += step;
      machine.tick();
    }
  };
  return { machine, said, advance, time: () => t };
}

describe('idle, bored and asleep', () => {
  it('starts idle and keeps the idle mode until 30 s pass', () => {
    const { machine, advance } = setup();
    expect(machine.view().mode).toBe('idle');
    advance(BORED_AFTER_MS - 100);
    expect(machine.view().mode).toBe('idle');
  });

  it('gets bored after 30 s, yawns and says one bored phrase', () => {
    const { machine, said, advance } = setup();
    advance(BORED_AFTER_MS + 100);
    const view = machine.view();
    expect(view.mode).toBe('bored');
    expect(view.mouth).toBe('yawn');
    expect(said).toHaveLength(1);
    expect(said[0].kind).toBe('bored');
    expect(BORED_PHRASES).toContain(said[0].text);
  });

  it('stops yawning but stays bored, without repeating the phrase', () => {
    const { machine, said, advance } = setup();
    advance(BORED_AFTER_MS + 5_000);
    expect(machine.view().mouth).toBe('flat');
    expect(said).toHaveLength(1);
  });

  it('falls asleep after 60 s with closed eyes', () => {
    const { machine, advance } = setup();
    advance(SLEEP_AFTER_MS + 100);
    const view = machine.view();
    expect(view.mode).toBe('asleep');
    expect([view.eyeLeft, view.eyeRight]).toEqual(['closed', 'closed']);
  });

  it('wakes up on a touch with a wake phrase', () => {
    const { machine, said, advance } = setup();
    advance(SLEEP_AFTER_MS + 100);
    said.length = 0;
    machine.touch(false);
    expect(machine.view().mode).toBe('idle');
    expect(said).toHaveLength(1);
    expect(said[0].kind).toBe('wake');
    expect(WAKE_PHRASES).toContain(said[0].text);
  });

  it('wakes up on a submitted message', () => {
    const { machine, said, advance } = setup();
    advance(SLEEP_AFTER_MS + 100);
    machine.startThinking();
    expect(said.at(-1)?.kind).toBe('wake');
    expect(machine.view().mode).toBe('thinking');
  });

  it('activity postpones boredom', () => {
    const { machine, said, advance } = setup();
    advance(BORED_AFTER_MS - 1_000);
    machine.activity();
    advance(BORED_AFTER_MS - 1_000);
    expect(machine.view().mode).toBe('idle');
    expect(said).toHaveLength(0);
  });
});

describe('tickles', () => {
  it('shows happy eyes, pink cheeks and a tickle phrase, then recovers', () => {
    const { machine, said, advance } = setup();
    machine.touch(true);
    const view = machine.view();
    expect(view.mode).toBe('tickled');
    expect([view.eyeLeft, view.eyeRight]).toEqual(['happy', 'happy']);
    expect(view.cheeks).toBe(true);
    expect(TICKLE_PHRASES).toContain(said[0].text);
    advance(TICKLE_MS + 100);
    expect(machine.view().mode).toBe('idle');
    expect(machine.view().cheeks).toBe(false);
  });

  it('jumps on every tickle', () => {
    const { machine } = setup();
    const before = machine.view().jumpId;
    machine.touch(true);
    machine.touch(true);
    expect(machine.view().jumpId).toBe(before + 2);
  });

  it('does not repeat the same tickle phrase twice in a row', () => {
    const { machine, said } = setup(() => 0);
    machine.touch(true);
    machine.touch(true);
    expect(said[0].text).not.toBe(said[1].text);
  });

  it('a touch elsewhere does not tickle', () => {
    const { machine, said } = setup();
    machine.touch(false);
    expect(machine.view().mode).toBe('idle');
    expect(said).toHaveLength(0);
  });

  it('stays quiet while thinking', () => {
    const { machine, said } = setup();
    machine.startThinking();
    machine.touch(true);
    expect(said).toHaveLength(0);
  });
});

describe('thinking and speaking', () => {
  it('looks up while thinking', () => {
    const { machine } = setup();
    machine.startThinking();
    const view = machine.view();
    expect(view.mode).toBe('thinking');
    expect(view.gaze.y).toBe(-1);
    expect(view.mouth).toBe('small');
  });

  it('opens and closes the mouth while speaking', () => {
    const { machine, advance } = setup();
    machine.startThinking();
    machine.startSpeaking();
    const shapes = new Set<string>();
    for (let i = 0; i < 20; i++) {
      advance(60);
      shapes.add(machine.view().mouth);
    }
    expect(machine.view().mode).toBe('speaking');
    expect(shapes).toEqual(new Set(['open', 'smile']));
  });

  it('opens the mouth on a syllable boundary and closes it when speech ends', () => {
    const { machine, advance } = setup();
    machine.startSpeaking();
    advance(140);
    machine.syllable();
    expect(machine.view().mouth).toBe('open');
    machine.stopSpeaking();
    expect(machine.view().mode).toBe('idle');
    expect(machine.view().mouth).toBe('smile');
  });

  it('ignores syllables when not speaking', () => {
    const { machine } = setup();
    machine.syllable();
    expect(machine.view().mouth).toBe('smile');
  });

  it('never gets bored or sleepy while busy', () => {
    const { machine, advance } = setup();
    machine.startThinking();
    advance(SLEEP_AFTER_MS + 1_000, 500);
    expect(machine.view().mode).toBe('thinking');
  });

  it('starts the boredom clock again after speaking ends', () => {
    const { machine, advance } = setup();
    machine.startSpeaking();
    advance(BORED_AFTER_MS + 1_000, 500);
    machine.stopSpeaking();
    advance(BORED_AFTER_MS - 1_000, 500);
    expect(machine.view().mode).toBe('idle');
  });
});

describe('blinks, winks and gaze', () => {
  it('blinks at intervals between 2 and 5 seconds', () => {
    const { machine, advance } = setup(() => 0.5);
    const starts: number[] = [];
    let closed = false;
    let t = 0;
    for (let i = 0; i < 400; i++) {
      advance(50);
      t += 50;
      const isClosed = machine.view().eyeLeft === 'closed';
      if (isClosed && !closed) starts.push(t);
      closed = isClosed;
    }
    expect(starts.length).toBeGreaterThan(3);
    for (let i = 1; i < starts.length; i++) {
      const gap = starts[i] - starts[i - 1];
      expect(gap).toBeGreaterThanOrEqual(BLINK_MS);
      expect(gap).toBeLessThanOrEqual(5_200);
      expect(gap).toBeGreaterThanOrEqual(3_000);
    }
  });

  it('closes both eyes on a normal blink', () => {
    const { machine, advance } = setup(() => 0.5);
    advance(3_600, 20);
    const eyes: string[] = [];
    for (let i = 0; i < 20; i++) {
      advance(20);
      const v = machine.view();
      if (v.eyeLeft === 'closed') eyes.push(v.eyeRight);
    }
    expect(eyes.length).toBeGreaterThan(0);
    expect(new Set(eyes)).toEqual(new Set(['closed']));
  });

  it('winks one eye when the rng falls under 12 %', () => {
    const { machine, advance } = setup(() => 0.05);
    let sides = new Set<string>();
    for (let n = 0; n < 200; n++) {
      advance(50);
      const v = machine.view();
      if (v.eyeLeft !== v.eyeRight) sides = new Set([v.eyeLeft, v.eyeRight]);
    }
    expect(sides).toEqual(new Set(['open', 'closed']));
  });

  it('winks about 12 % of the time with a seeded rng', () => {
    const { machine, advance } = setup(mulberry32(123));
    let winks = 0;
    let blinks = 0;
    let busy = false;
    for (let n = 0; n < 6_000; n++) {
      advance(50);
      machine.activity();
      const v = machine.view();
      const closedCount = Number(v.eyeLeft === 'closed') + Number(v.eyeRight === 'closed');
      if (closedCount > 0 && !busy) {
        blinks++;
        if (closedCount === 1) winks++;
      }
      busy = closedCount > 0;
    }
    expect(blinks).toBeGreaterThan(50);
    expect(winks / blinks).toBeGreaterThan(0.05);
    expect(winks / blinks).toBeLessThan(0.25);
    expect(WINK_MS).toBeGreaterThan(BLINK_MS);
  });

  it('follows the pointer, clamped, and then goes back to wandering', () => {
    const { machine, advance } = setup();
    machine.pointer(5, -3);
    expect(machine.view().gaze).toEqual({ x: 1, y: -1 });
    advance(1_000);
    expect(machine.view().gaze).toEqual({ x: 1, y: -1 });
    advance(6_000);
    const { x, y } = machine.view().gaze;
    expect(Math.abs(x)).toBeLessThanOrEqual(1);
    expect(Math.abs(y)).toBeLessThanOrEqual(0.4);
  });

  it('looks around by itself within limits', () => {
    const { machine, advance } = setup();
    const seen = new Set<number>();
    for (let i = 0; i < 100; i++) {
      advance(200);
      const { x, y } = machine.view().gaze;
      seen.add(x);
      expect(Math.abs(x)).toBeLessThanOrEqual(1);
      expect(Math.abs(y)).toBeLessThanOrEqual(0.4);
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it('does not blink while asleep', () => {
    const { machine, advance } = setup();
    advance(SLEEP_AFTER_MS + 100);
    const eyes = new Set<string>();
    for (let i = 0; i < 100; i++) {
      advance(100);
      eyes.add(machine.view().eyeLeft);
    }
    expect(eyes).toEqual(new Set(['closed']));
  });
});

describe('dancing', () => {
  it('dances with happy eyes and an open mouth', () => {
    const { machine } = setup();
    machine.startDancing();
    const view = machine.view();
    expect(view.mode).toBe('dancing');
    expect([view.eyeLeft, view.eyeRight, view.mouth]).toEqual(['happy', 'happy', 'open']);
  });

  it('never gets bored or sleepy while dancing, and idles afterwards', () => {
    const { machine, advance } = setup();
    machine.startDancing();
    advance(SLEEP_AFTER_MS + 1_000, 500);
    expect(machine.view().mode).toBe('dancing');
    machine.stopDancing();
    expect(machine.view().mode).toBe('idle');
  });

  it('wakes Chispa up when the dance starts', () => {
    const { machine, advance } = setup();
    advance(SLEEP_AFTER_MS + 1_000, 500);
    expect(machine.view().mode).toBe('asleep');
    machine.startDancing();
    expect(machine.view().mode).toBe('dancing');
  });

  it('is tickled over dancing, and dancing wins over thinking and speaking', () => {
    const { machine } = setup();
    machine.startThinking();
    machine.startDancing();
    expect(machine.view().mode).toBe('dancing');
    machine.touch(true);
    expect(machine.view().mode).toBe('tickled');
  });

  it('lets the mouth follow syllables when singing', () => {
    const { machine } = setup();
    machine.startSpeaking();
    machine.syllable();
    expect(machine.view().mouth).toBe('open');
  });
});

describe('listening', () => {
  it('looks straight ahead with a small mouth', () => {
    const { machine } = setup();
    machine.pointer(0.8, -0.5);
    machine.startListening();
    const view = machine.view();
    expect(view.mode).toBe('listening');
    expect(view.gaze).toEqual({ x: 0, y: 0 });
    expect(view.mouth).toBe('small');
  });

  it('never gets bored or sleepy while listening, and idles afterwards', () => {
    const { machine, advance } = setup();
    machine.startListening();
    advance(SLEEP_AFTER_MS + 1_000, 500);
    expect(machine.view().mode).toBe('listening');
    machine.stopListening();
    expect(machine.view().mode).toBe('idle');
  });

  it('wakes Chispa up', () => {
    const { machine, advance } = setup();
    advance(SLEEP_AFTER_MS + 1_000, 500);
    machine.startListening();
    expect(machine.view().mode).toBe('listening');
  });

  it('is tickled over listening, and listening wins over dancing, thinking and speaking', () => {
    const { machine } = setup();
    machine.startThinking();
    machine.startDancing();
    machine.startListening();
    expect(machine.view().mode).toBe('listening');
    machine.touch(true);
    expect(machine.view().mode).toBe('tickled');
  });
});

describe('exact timings', () => {
  const T0 = 1_000;

  function rig(...seed: number[]) {
    let t = T0;
    // the first draw feeds the bored phrase cycle
    const queue = [0, ...seed];
    let rest = 0.75;
    const said: SayKind[] = [];
    const machine = new FaceMachine({
      now: () => t,
      rng: () => queue.shift() ?? rest,
      onSay: (kind) => said.push(kind),
    });
    const view = (ms: number) => {
      t = T0 + ms;
      return machine.view();
    };
    const at = (ms: number) => {
      t = T0 + ms;
      machine.tick();
    };
    return { machine, said, queue, view, at, setRest: (value: number) => (rest = value) };
  }

  it('opens the mouth when tickled and ignores audio levels while asleep', () => {
    const { machine, at, view } = rig();
    machine.touch(true);
    expect(view(0).mouth).toBe('open');
    at(SLEEP_AFTER_MS);
    machine.startSpeaking();
    machine.setMouthLevel(0.9);
    at(SLEEP_AFTER_MS + 1);
    expect(view(SLEEP_AFTER_MS + 1)).toMatchObject({ mode: 'asleep', mouth: 'smile' });
  });

  it('has a fixed sleeping view', () => {
    expect(SLEEPING_VIEW).toEqual({
      mode: 'asleep',
      eyeLeft: 'closed',
      eyeRight: 'closed',
      mouth: 'smile',
      gaze: { x: 0, y: 0 },
      cheeks: false,
      jumpId: 0,
    });
  });

  it('blinks and looks around exactly when their delays run out', () => {
    const { at, view, setRest } = rig(0, 0.99);
    at(0);
    expect(view(0)).toMatchObject({ eyeLeft: 'open', gaze: { x: 0, y: 0 } });
    at(1_999);
    expect(view(1_999).eyeLeft).toBe('open');
    at(2_000);
    expect(view(2_000)).toMatchObject({ eyeLeft: 'closed', eyeRight: 'closed' });
    expect(view(2_000 + BLINK_MS - 1).eyeLeft).toBe('closed');
    expect(view(2_000 + BLINK_MS).eyeLeft).toBe('open');
    at(3_476);
    expect(view(3_476).gaze).toEqual({ x: 0, y: 0 });
    at(3_477);
    expect(view(3_477).gaze.x).toBeCloseTo(0.5);
    expect(view(3_477).gaze.y).toBeCloseTo(0.2);
    setRest(0.25);
    at(3_478);
    expect(view(3_478).gaze.x).toBeCloseTo(0.5);
  });

  it.each([
    [[0.2], ['closed', 'closed']],
    [[0.12], ['closed', 'closed']],
    [
      [0.05, 0.3],
      ['closed', 'open'],
    ],
    [
      [0.05, 0.5],
      ['open', 'closed'],
    ],
    [
      [0.05, 0.7],
      ['open', 'closed'],
    ],
  ])('blinks with rng %j as %j', (seed, eyes) => {
    const { queue, at, view } = rig(0, 0.99);
    queue.push(...seed);
    at(2_000);
    const shown = view(2_000);
    expect([shown.eyeLeft, shown.eyeRight]).toEqual(eyes);
  });

  it('gets bored, yawns and falls asleep exactly on the thresholds', () => {
    const { said, at, view } = rig();
    at(BORED_AFTER_MS - 1);
    expect(view(BORED_AFTER_MS - 1).mode).toBe('idle');
    expect(said).toEqual([]);
    at(BORED_AFTER_MS);
    expect(view(BORED_AFTER_MS)).toMatchObject({ mode: 'bored', mouth: 'yawn' });
    expect(said).toEqual(['bored']);
    expect(view(BORED_AFTER_MS + 2_599).mouth).toBe('yawn');
    expect(view(BORED_AFTER_MS + 2_600).mouth).toBe('flat');
    at(SLEEP_AFTER_MS - 1);
    expect(view(SLEEP_AFTER_MS - 1).mode).toBe('bored');
    at(SLEEP_AFTER_MS);
    expect(view(SLEEP_AFTER_MS).mode).toBe('asleep');
  });

  it('stays asleep, silently, when a busy state ends while sleeping', () => {
    const { machine, said, at, view } = rig();
    at(SLEEP_AFTER_MS);
    machine.stopListening();
    at(SLEEP_AFTER_MS + BORED_AFTER_MS);
    expect(view(SLEEP_AFTER_MS + BORED_AFTER_MS).mode).toBe('asleep');
    expect(said).toEqual([]);
  });

  it('jumps once when waking up', () => {
    const { machine, at, view } = rig();
    at(SLEEP_AFTER_MS);
    machine.touch(false);
    expect(view(SLEEP_AFTER_MS).jumpId).toBe(1);
  });

  it('stops being tickled exactly after TICKLE_MS', () => {
    const { machine, view } = rig();
    machine.touch(true);
    expect(view(TICKLE_MS - 1).mode).toBe('tickled');
    expect(view(TICKLE_MS).mode).toBe('idle');
  });

  it('looks up and keeps a fraction of the pointer x while thinking', () => {
    const { machine, view } = rig();
    machine.pointer(0.5, 0.3);
    machine.startThinking();
    expect(view(0).gaze).toEqual({ x: 0.2, y: -1 });
  });

  it('opens the mouth when speech starts and toggles it every MOUTH_MS', () => {
    const { machine, at, view } = rig();
    machine.startSpeaking();
    expect(view(0).mouth).toBe('open');
    at(1);
    expect(view(1).mouth).toBe('open');
    at(MOUTH_MS - 1);
    expect(view(MOUTH_MS - 1).mouth).toBe('open');
    at(MOUTH_MS);
    expect(view(MOUTH_MS).mouth).toBe('smile');
  });

  it.each([
    ['before speaking', (machine: FaceMachine) => machine.setMouthLevel(0.9)],
    [
      'while thinking',
      (machine: FaceMachine) => {
        machine.startSpeaking();
        machine.startThinking();
        machine.setMouthLevel(0.9);
      },
    ],
  ])('ignores audio levels %s', (_, prelude) => {
    const { machine, at, view } = rig();
    prelude(machine);
    machine.startSpeaking();
    at(1);
    machine.setMouthLevel(0);
    at(2);
    expect(view(2).mouth).toBe('smile');
  });
});
