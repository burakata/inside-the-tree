// A small music box, made with the browser's own oscillators. Each bulb that lights plays the next note.
import type { StarEvent } from '../rules/star.ts';
import { playOn } from './band.ts';

// "Deck the Halls" (traditional), as steps of the major scale. 4s is a half tone above 4.
const LINE = '5 4 3 2 1 2 3 1 2 3 4 2 3 2 1 0 1';
const CAROL = [LINE, LINE, '2 3 4 2 3 4 5 2 3 4s 5 6 7 8 7 6 5', '5 4 3 2 1 2 3 1 6 6 6 6 5 4 3 2 1'].join(' ').split(' ')
  .map((step) => [-1, 0, 2, 4, 5, 7, 9, 11, 12][Number(step[0])]! + (step.endsWith('s') ? 1 : 0));
const FIVE = [0, 2, 4, 7, 9]; // five notes of the scale that never rub against each other
const F4 = 349.23, LOUD = 0.55;

export type Sound = {
  wake(): void;
  hush(quiet: boolean): void;
  map(open: boolean): void; // paper, and while it is open everything is quieter
  note(bulb: number, after: number): void;
  shine(): void;
  moves(events: StarEvent[]): void;
  bounces(roof: number, freed: boolean): void; // the star bounces on a roof, each with a note of its own. freed: the snow has just come off its chimney
  opens(cover: 'snow' | 'dark'): void; // snow slides off, or a cone lights up
  found(count: number): void; // the first, second or third thing for a wish
  chirp(): void; // the robin
  door(n: number): void; // a little door is opened: a knock, a hinge, and a few notes of its own
  sings(note: number): void; // the next note of the carol, by very small voices
  rings(which: number, string: number | undefined, whole: boolean): void; // something high has been lit: a bulb of a string, or a large bauble. whole: now all of its string are lit
  chimes(r: number, hard: number): void; // a small bauble has been touched. r: how big it is, in metres. hard: from 0 to 1
  rustles(hard: number, fell: number): void; // a fir branch has been shaken. fell: how much snow slid off it, from 0 to 1
  bulb(note: number, robin: boolean): void; // a bulb beside the garland, lit by the star or by the robin
  rides(speed: number): void; // the wind of a ride, in metres a second. 0: there is none
  squeak(how: 'afraid' | 'glad'): void; // the mouse
  joy(): void; // a wish has come true
  sweep(): void; // the lights run through the whole neighbourhood
  band(): void; // from now on there is music
};

export function createSound(): Sound {
  // Built while the game loads, because building it takes a quarter of a second or more.
  let box: ReturnType<typeof openBox> | null = null;
  try {
    box = openBox();
  } catch {
    // A computer without sound plays in silence.
  }
  let tired = 0, rang = 0; // how much the small baubles have rung lately, and when they last did
  return {
    // Browsers allow sound only after the first key or click.
    wake() {
      void box?.context.resume();
    },
    // Nothing plays on behind another tab.
    hush(quiet) {
      if (box) void (quiet ? box.context.suspend() : box.context.resume());
    },
    map(open) {
      box?.soften(open);
      box?.crunch(1.4, 0.16);
      box?.ping(open ? 12 : 7, 0.07, 0.04);
    },
    note(bulb, after) {
      const step = CAROL[bulb % CAROL.length]!;
      box?.ping(step + 12, 0.17, after);
      if (bulb % 4 === 0) box?.ping(step - 12, 0.07, after, 2.2);
    },
    shine: () => [19, 24].forEach((step, i) => box?.ping(step, 0.11, i * 0.07)),
    bounces(roof, freed) {
      const step = [0, 4, 7][roof] ?? 0;
      box?.spring(step - 5, 0.2);
      box?.ping(step + 12, 0.1, 0.03);
      box?.crunch(1.2, 0.12);
      if (!freed) return;
      box?.crunch(3.4, 0.5);
      [0, 4, 7].forEach((more, i) => box?.ping(step + 12 + more, 0.12, 0.22 + i * 0.1, 2));
    },
    opens(cover) {
      if (cover === 'snow') box?.crunch(3, 0.35);
      else [7, 12, 16].forEach((step, i) => box?.ping(step, 0.07, i * 0.09, 2));
    },
    found: (count) => [0, 4, 7, 12].slice(0, count + 1).forEach((step, i) => box?.ping(step + 12, 0.15, i * 0.1, 2)),
    chirp: () => [[0, 31, 38], [0.13, 36, 29], [0.24, 33, 40], [0.36, 38, 34]].forEach(([after, from, to], i) => box?.tweet(from! + Math.random(), to!, i === 1 ? 0.05 : 0.038, after!)),
    door(n) {
      [0, 0.09].forEach((after) => box?.knock(after));
      box?.creak(0.12);
      [0, 4, 7, 12, 16].forEach((step, i) => box?.ping(step + 7 + (n % 3) * 2, 0.1, 0.3 + i * 0.09, 2));
    },
    sings(note) {
      const step = CAROL[note % CAROL.length]!;
      [24, 24.12, 31].forEach((more, i) => box?.tweet(step + more, step + more, [0.02, 0.018, 0.006][i]!, i * 0.02));
    },
    // Flying along a string plays a run. Every string begins on another note of the same five, so whatever is touched, in whatever order, sounds good together.
    rings(which, string, whole) {
      const note = (n: number) => FIVE[n % 5]! + 12 * Math.floor(n / 5);
      if (string === undefined) return [0, 7, 12].forEach((step, i) => box?.bell(note(which % 5) + step - 12, 0.15 / (i + 1), i * 0.05, 4.5));
      const first = 5 + [0, 2, 1, 3][string % 4]!;
      box?.bell(note(first + (which % 5)), 0.13, 0, 2.6);
      if (whole) [0, 1, 2, 3, 4, 5].forEach((n) => box?.bell(note(first + n) + (n === 5 ? 12 : 0), 0.07, 0.22 + n * 0.075, 2.8));
    },
    // The smaller the higher, on the same five notes. Struck harder it is brighter, not only louder. One that has just rung rings more softly, so that
    // walking to and fro under it stays pleasant.
    chimes(r, hard) {
      const n = Math.max(0, Math.round(3 - 7.5 * Math.log2(r))), step = FIVE[n % 5]! + 12 * Math.floor(n / 5), now = box?.context.currentTime ?? 0;
      tired = Math.min(1, tired * Math.exp((rang - now) / 6) + 0.22);
      rang = now;
      const loud = (0.025 + 0.075 * hard) * (1.1 - 0.7 * tired);
      box?.bell(step, loud, 0, 1.8 + r);
      if (hard > 0.45) box?.bell(step + 12, loud * 0.3 * hard, 0.012, 1.2);
    },
    rustles(hard, fell) {
      box?.brush(0.16 + 0.14 * hard, 0.03 + 0.05 * hard);
      if (fell) [0, 0.09, 0.2].forEach((after, i) => box?.plop(after + 0.24, fell * [0.16, 0.12, 0.08][i]!));
    },
    // The tune, an octave higher when the robin plays it, so that both can be heard.
    bulb(note, robin) {
      const step = CAROL[note % CAROL.length]!;
      if (robin) return box?.bell(step + 12, 0.12, 0, 2.4);
      box?.ping(step + 12, 0.19, 0, 1.8);
      box?.ping(step, 0.09, 0, 2.2);
    },
    rides: (speed) => box?.wind(speed / 26),
    squeak: (how) => (how === 'glad' ? [[0, 40, 45], [0.12, 42, 47], [0.26, 43, 50]] : [[0, 44, 41], [0.17, 43, 39]]).forEach(([after, from, to]) => box?.tweet(from! + Math.random(), to!, 0.04, after!)),
    joy: () => [12, 16, 19, 24, 19, 24, 28].forEach((step, i) => box?.ping(step, 0.15, i * 0.11, 2)),
    sweep() {
      for (let i = 0; i < 16; i++) box?.ping([0, 4, 7, 9][i % 4]! + 12 * Math.floor(i / 4) - 12, 0.09, i * 0.16, 2.4);
      box?.ping(-24, 0.3, 0, 4);
    },
    band() {
      if (box) playOn(CAROL, box.voice);
    },
    moves(events) {
      for (const event of events) {
        if (event === 'step') box?.crunch(1);
        else if (event === 'land') box?.crunch(1.6);
        else if (event === 'jump') box?.ping(12, 0.05);
      }
    },
  };
}

function openBox() {
  const context = new AudioContext(), out = context.createGain(), echo = context.createConvolver(), echoes = context.createGain();
  out.gain.value = LOUD;
  out.connect(context.createDynamicsCompressor()).connect(context.destination);
  echo.buffer = noise(2.6, 2, 3.2);
  echoes.gain.value = 0.55;
  echo.connect(echoes).connect(out);
  hum();

  function noise(seconds: number, channels: number, fade: number): AudioBuffer {
    const length = Math.floor(context.sampleRate * seconds), buffer = context.createBuffer(channels, length, context.sampleRate);
    for (let c = 0; c < channels; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** fade;
    }
    return buffer;
  }

  // A soft chord underneath everything that breathes slowly.
  function hum() {
    const all = context.createGain(), dull = context.createBiquadFilter();
    all.gain.value = 0;
    all.gain.setTargetAtTime(0.85, context.currentTime, 2.5);
    dull.type = 'lowpass';
    dull.frequency.value = 620;
    all.connect(dull);
    dull.connect(out);
    dull.connect(echo);
    [-24, -17, -12, -8, -5].forEach((step, i) => {
      for (const detune of [-4, 4]) {
        const tone = context.createOscillator(), loud = context.createGain(), breath = context.createOscillator(), deep = context.createGain();
        tone.type = 'triangle';
        tone.frequency.value = F4 * 2 ** (step / 12);
        tone.detune.value = detune;
        loud.gain.value = 0.055;
        breath.frequency.value = 0.05 + i * 0.023;
        deep.gain.value = 0.03;
        breath.connect(deep).connect(loud.gain);
        tone.connect(loud).connect(all);
        tone.start();
        breath.start();
      }
    });
  }

  function grains(long: number, pitch: number, loud: number, at = 0, type: BiquadFilterType = 'bandpass') {
    const source = context.createBufferSource(), band = context.createBiquadFilter(), volume = context.createGain();
    source.buffer = noise(long, 1, 2);
    band.type = type;
    band.frequency.value = pitch;
    volume.gain.value = loud;
    source.connect(band).connect(volume).connect(out);
    source.start(at);
  }

  function strike(step: number, loud: number, start: number, long: number, tones: [number, number][], type: OscillatorType) {
    for (const [times, part] of tones) {
      const tone = context.createOscillator(), volume = context.createGain();
      tone.type = type;
      tone.frequency.value = F4 * 2 ** (step / 12) * times;
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(loud * part, start + 0.004);
      volume.gain.exponentialRampToValueAtTime(0.0002, start + long / Math.sqrt(times));
      tone.connect(volume);
      volume.connect(out);
      volume.connect(echo);
      tone.start(start);
      tone.stop(start + long);
    }
  }

  // Air that rushes past. It is always there, and mostly not to be heard.
  const breeze = context.createBiquadFilter(), blows = context.createGain();
  let calls = 1; // how loud the music plays. During a ride the bulbs play it
  breeze.type = 'bandpass';
  breeze.Q.value = 0.6;
  blows.gain.value = 0;
  const air = context.createBufferSource();
  air.buffer = noise(3.1, 1, 0);
  air.loop = true;
  air.connect(breeze).connect(blows).connect(out);
  air.start();

  return {
    context,
    wind(much: number) {
      calls = much > 0 ? 0.12 : 1;
      blows.gain.setTargetAtTime(much * much * 0.2, context.currentTime, 0.12);
      breeze.frequency.setTargetAtTime(260 + 1150 * much, context.currentTime, 0.12);
    },
    // One struck metal tongue: the note and three quieter ones above it.
    ping(step: number, loud: number, after = 0, long = 1.5) {
      strike(step, loud, context.currentTime + after, long, [[1, 1], [2, 0.32], [4.01, 0.16], [6.2, 0.05]], 'sine');
    },
    // A soft spring: a round note that slides up.
    spring(step: number, loud: number) {
      const start = context.currentTime, tone = context.createOscillator(), volume = context.createGain(), low = F4 * 2 ** (step / 12);
      tone.type = 'triangle';
      tone.frequency.setValueAtTime(low * 0.75, start);
      tone.frequency.exponentialRampToValueAtTime(low * 1.5, start + 0.2);
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(loud, start + 0.012);
      volume.gain.exponentialRampToValueAtTime(0.0002, start + 0.32);
      tone.connect(volume);
      volume.connect(out);
      volume.connect(echo);
      tone.start(start);
      tone.stop(start + 0.33);
    },
    // A small bell of glass: its upper tones lie further apart than those of the music box, and it rings for longer.
    bell(step: number, loud: number, after: number, long: number) {
      strike(step, loud, context.currentTime + after, long, [[1, 1], [2.76, 0.36], [5.4, 0.16], [8.93, 0.05]], 'sine');
    },
    // Knuckles on wood.
    knock(after: number) {
      strike(-14, 0.32, context.currentTime + after, 0.16, [[1, 1], [2.7, 0.4]], 'triangle');
    },
    // A small dry hinge.
    creak(after: number) {
      const start = context.currentTime + after, tone = context.createOscillator(), band = context.createBiquadFilter(), volume = context.createGain();
      tone.type = 'sawtooth';
      tone.frequency.setValueAtTime(95, start);
      tone.frequency.linearRampToValueAtTime(150, start + 0.16);
      tone.frequency.linearRampToValueAtTime(110, start + 0.34);
      band.type = 'bandpass';
      band.frequency.value = 1250;
      band.Q.value = 7;
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(0.09, start + 0.05);
      volume.gain.linearRampToValueAtTime(0, start + 0.36);
      tone.connect(band).connect(volume).connect(out);
      tone.start(start);
      tone.stop(start + 0.37);
    },
    // A small bird: a note that slides to another, and trembles.
    tweet(from: number, to: number, loud: number, after: number) {
      const start = context.currentTime + after, tone = context.createOscillator(), volume = context.createGain(), tremble = context.createOscillator(), much = context.createGain();
      tone.frequency.setValueAtTime(F4 * 2 ** (from / 12), start);
      tone.frequency.exponentialRampToValueAtTime(F4 * 2 ** (to / 12), start + 0.09);
      tremble.frequency.value = 42;
      much.gain.value = 70;
      tremble.connect(much).connect(tone.frequency);
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(loud, start + 0.012);
      volume.gain.exponentialRampToValueAtTime(0.0002, start + 0.12);
      tone.connect(volume);
      volume.connect(out);
      volume.connect(echo);
      for (const it of [tone, tremble]) {
        it.start(start);
        it.stop(start + 0.13);
      }
    },
    voice: {
      now: () => context.currentTime,
      // A wooden bar: short and round.
      wood: (step: number, loud: number, at: number) => strike(step, loud * calls, at, 0.42, [[1, 1], [4, 0.16]], 'sine'),
      pluck: (step: number, loud: number, at: number) => strike(step, loud * calls, at, 0.7, [[1, 1], [2, 0.25]], 'triangle'),
      shake: (loud: number, at: number) => grains(0.05, 5200, loud * calls, at),
    },
    soften(on: boolean) {
      out.gain.setTargetAtTime(on ? LOUD * 0.4 : LOUD, context.currentTime, 0.15);
    },
    // Needles that brush along something.
    brush(long: number, loud: number) {
      grains(long, 4200 + Math.random() * 1600, loud);
    },
    // A soft lump of snow that lands in snow.
    plop(after: number, loud: number) {
      grains(0.2, 300 + Math.random() * 120, loud * 2.2, context.currentTime + after, 'lowpass');
    },
    // A foot in the snow, or a lot of snow at once.
    crunch(loud: number, long = 0.07) {
      grains(long, 1500 + Math.random() * 900, 0.11 * loud);
    },
  };
}
