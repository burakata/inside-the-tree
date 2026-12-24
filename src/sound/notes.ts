// A small music box, made with the browser's own oscillators. Each bulb that lights plays the next note.
import type { StarEvent } from '../rules/star.ts';

// "Deck the Halls" (traditional), as steps of the major scale. 4s is a half tone above 4.
const LINE = '5 4 3 2 1 2 3 1 2 3 4 2 3 2 1 0 1';
const CAROL = [LINE, LINE, '2 3 4 2 3 4 5 2 3 4s 5 6 7 8 7 6 5', '5 4 3 2 1 2 3 1 6 6 6 6 5 4 3 2 1'].join(' ').split(' ')
  .map((step) => [-1, 0, 2, 4, 5, 7, 9, 11, 12][Number(step[0])]! + (step.endsWith('s') ? 1 : 0));
const F4 = 349.23, LOUD = 0.55;

export type Sound = { wake(): void; hush(quiet: boolean): void; note(bulb: number, after: number): void; shine(): void; moves(events: StarEvent[]): void };

export function createSound(): Sound {
  // Built while the game loads, because building it takes a quarter of a second or more.
  let box: ReturnType<typeof openBox> | null = null;
  try {
    box = openBox();
  } catch {
    // A computer without sound plays in silence.
  }
  return {
    // Browsers allow sound only after the first key or click.
    wake() {
      void box?.context.resume();
    },
    // Nothing plays on behind another tab.
    hush(quiet) {
      if (box) void (quiet ? box.context.suspend() : box.context.resume());
    },
    note(bulb, after) {
      const step = CAROL[bulb % CAROL.length]!;
      box?.ping(step + 12, 0.17, after);
      if (bulb % 4 === 0) box?.ping(step - 12, 0.07, after, 2.2);
    },
    shine: () => [19, 24].forEach((step, i) => box?.ping(step, 0.11, i * 0.07)),
    moves(events) {
      for (const event of events) {
        if (event === 'step') box?.crunch(1);
        else if (event === 'land') box?.crunch(1.6);
        else box?.ping(12, 0.05);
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

  return {
    context,
    // One struck metal tongue: the note and three quieter ones above it.
    ping(step: number, loud: number, after = 0, long = 1.5) {
      const start = context.currentTime + after;
      for (const [times, part] of [[1, 1], [2, 0.32], [4.01, 0.16], [6.2, 0.05]] as const) {
        const tone = context.createOscillator(), volume = context.createGain();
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
    },
    // A foot in the snow.
    crunch(loud: number) {
      const source = context.createBufferSource(), band = context.createBiquadFilter(), volume = context.createGain();
      source.buffer = noise(0.07, 1, 2);
      band.type = 'bandpass';
      band.frequency.value = 1500 + Math.random() * 900;
      volume.gain.value = 0.11 * loud;
      source.connect(band).connect(volume).connect(out);
      source.start();
    },
  };
}
