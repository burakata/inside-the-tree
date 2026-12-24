// The music a neighbourhood gets when its big wish has come true. Cookie Bough: wooden bars, a plucked bass and a shaker.
// "Deck the Halls" (traditional), the same tune the bulbs play one note at a time.
export type Voice = { wood(step: number, loud: number, at: number): void; pluck(step: number, loud: number, at: number): void; shake(loud: number, at: number): void; now(): number };

const BEAT = 60 / 92, REST = 8, LOOK = 1.2; // seconds in a beat, beats of quiet before it starts again, seconds planned ahead
const LINE = [1.5, 0.5, 1, 1, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5, 1.5, 0.5, 1, 1, 2];
const LONG = [...LINE, ...LINE, 1.5, 0.5, 1, 1, 1.5, 0.5, 1, 1, 0.5, 0.5, 1, 0.5, 0.5, 1, 1, 1, 2, 1.5, 0.5, 1, 1, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5, 1.5, 0.5, 1, 1, 2];
const BASS = [0, 0, 7, 0, 0, 0, 7, 0, 7, 0, 2, 7, 0, 0, 5, 0]; // the lowest note of each bar

/** `tune`: the steps of the melody, one for each of LONG. */
export function playOn(tune: number[], voice: Voice): void {
  type Note = { beat: number; play(at: number): void };
  const notes: Note[] = [];
  let beat = 0;
  tune.forEach((step, i) => {
    notes.push({ beat, play: (at) => voice.wood(step, 0.075, at) });
    if (i % 2 === 0) notes.push({ beat, play: (at) => voice.wood(step - 12, 0.03, at + 0.02) });
    beat += LONG[i]!;
  });
  BASS.forEach((step, bar) => {
    notes.push({ beat: bar * 4, play: (at) => voice.pluck(step - 24, 0.16, at) }, { beat: bar * 4 + 2, play: (at) => voice.pluck(step - 17, 0.10, at) });
    for (const k of [0.5, 1.5, 2.5, 3.5]) notes.push({ beat: bar * 4 + k, play: (at) => voice.shake(0.018, at) });
  });
  notes.sort((a, b) => a.beat - b.beat);

  let next = 0, began = voice.now() + 1;
  const plan = () => {
    while (began + notes[next]!.beat * BEAT < voice.now() + LOOK) {
      notes[next]!.play(began + notes[next]!.beat * BEAT);
      if (++next < notes.length) continue;
      next = 0;
      began += (beat + REST) * BEAT;
    }
  };
  plan();
  setInterval(plan, 400);
}
