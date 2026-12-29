# Part 1, Cookie Bough: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> superpowers:subagent-driven-development to implement this plan task by task,
> within `.claude/skills/dev-loop`, which says who writes what. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** A whole small Christmas game: the star falls, helps Cookie Bough,
rises to the top and lights the tree, for one or two players.

**Architecture:** The rules of the game are plain TypeScript that knows nothing
of the picture (`src/rules/`). A place is data (`src/places/`). Drawing, sound
and screens read the state and never decide anything. Everything is built into
one `index.html`.

**Tech stack:** TypeScript, Three.js, esbuild, Node's own test runner,
playwright-core driving the Chrome that is already installed.

**Spec:** [the scope](../../prd.md) and [the look](../../design.md)

Status: **approved** by Burak on 24 December 2026.

## Global constraints
- The core rules in CLAUDE.md and the principles in docs/engineering.md.
- At least 45 frames a second at 1920x1080 on Burak's computer. The picture
  is ready in under 10 seconds.
- `dist/index.html` works with a double click and makes no request.
- Packages, exact versions, from the npm registry: `three` 0.188.0,
  `@types/three` 0.188.0, `typescript` 7.1.2, `esbuild` 0.28.2,
  `playwright-core` 1.66.1, and `@fontsource/playpen-sans` 5.3.1 in step 6.
  Nothing else without asking Burak. Installed with `npm ci --ignore-scripts`.
- Nothing is imported from `spike/`. Its solutions may be written again.
- Text in both languages in the same change. British spelling. No emoji.

## Review focus
What the scope does not say but a player will meet. Each has its test below.
1. A key is still held when the window loses focus: the star stops. (1.2)
2. The computer sleeps or the tab is hidden for minutes: the game goes on where
   it was and nothing jumps. (1.2)
3. Saved progress is damaged, or the browser does not allow saving: the game
   starts afresh and can still be played. (6.1)
4. A Turkish Q or F keyboard: the keys are found by where they are, not by the
   letter on them. (1.2)
5. The browser cannot draw 3D: a sentence says so instead of a dark screen.
   (0.2)

## What goes where

| Path | One job |
|---|---|
| `src/main.ts` | The loop: keys, rules, drawing, sound |
| `src/hands.ts` | What the two players do, by keyboard or controller |
| `src/awake.ts` | Keeps the screen on while a controller is in use |
| `src/companion.ts` | What the robin does, for one player and for two |
| `src/sledge.ts` | The ride: stepping in, sliding, arriving |
| `src/doors.ts` | The little doors: who opens one, and when the view looks in |
| `src/touch.ts` | What is nice to touch: tells the rules, the picture and the sound of it |
| `src/rules/ground.ts` | Where the star may stand |
| `src/rules/star.ts` | How it moves |
| `src/rules/lights.ts` | Which bulbs are on |
| `src/rules/wishes.ts` | Things, wishes, what has been done |
| `src/rules/goal.ts` | The one place to go to now, and the key that helps there |
| `src/rules/path.ts` | The way to it |
| `src/rules/robin.ts` | The second player, what the robin lights, and the hints |
| `src/rules/pads.ts` | Whose controller is which, and what its sticks and buttons mean |
| `src/rules/ride.ts` | The ride down the garland, and later the one up in the bauble |
| `src/rules/dare.ts` | What the mouse goes through before its first ride |
| `src/rules/doors.ts` | Which little door is at hand, and which are open |
| `src/rules/touch.ts` | Which bauble or branch is touched, how hard, and how it swings or loses its snow |
| `src/rules/story.ts` | Fall, play, rise, ending |
| `src/rules/save.ts` | The only door to the browser's storage |
| `src/places/cookie-bough.ts` | This neighbourhood as data |
| `src/draw/`, `src/sound/`, `src/screens/` | Picture, sound, the few screens |
| `src/draw/garland.ts`, `src/draw/sledge.ts`, `src/draw/mouse.ts` | What is seen of the ride: tinsel, bulbs and wreaths; how shell and mouse move; how they are shaped |
| `src/draw/felt.ts` | Soft shapes of felt, for the robin, the mouse and who lives behind the doors |
| `src/draw/doors.ts`, `src/draw/door-scenes.ts`, `src/draw/puppets.ts` | What is seen of the doors: logs and doors; who lives behind them; how a whole room moves in one piece |
| `src/draw/touch.ts`, `src/draw/sway.ts` | The branches that lean in and their snow; how every twig bends and springs back |
| `tests/rules/`, `tests/acceptance/`, `tests/play/` | Rules, points A1 to A9, real keys in a real browser |
| `tools/` | Build, play through, measure the speed |

Where each point of the scope is settled:

| Step | Points |
|---|---|
| 0 | R5, A8 |
| 1 | R1, R2, R3, R7, R9, R10, R11, A2 |
| 2 | R4, R8, R12, R13, R17, R19, R26, R27, A3 |
| 3 | R15, R16, A5 |
| 3b | R36, the high button of R26, A3 with two players |
| 4 | R6, R18, R28, R29, R30 |
| 5 | R25, R31, R32, R33 |
| 6 | R14, R20, R21, R22, R23, R24, A4, A6 |
| 7 | A1, A9 |
| 1, 2, 4, 5 | A7, the speed, wherever something new is drawn |

The numbers below follow the steps in the scope document. Each step is one
branch and one pull request. **Lead** writes drawing and sound, **implementer**
writes rules and tools.

---

## Step 0: the project (`setup/project`)

### Task 0.1: repository
**Files:** create `.gitignore`, `.gitattributes`, `README.md`,
`.claude/settings.json`

- [ ] `git init -b main`. Ignore `node_modules/`, `dist/`, `tmp/` and
      `spike/inside-tree/clip.mp4` (14 MB, stays on this computer).
- [ ] First commit on `main`: what is in the folder now.
- [ ] Create the GitHub repository `burakata/inside-the-tree` and
      push `main`. Everything after this goes through pull requests.
- [ ] `.claude/settings.json` refuses what cannot be undone or is Burak's to
      do, for both the Bash and the PowerShell tool: `gh pr merge`,
      `git push --force`, `git push -f`, `git push origin main`,
      `git reset --hard`, `git clean`. This catches the usual spelling of those
      commands, not every one. A ruleset on GitHub protects `main` itself.
- [ ] README: what the game is, how to open it, how to build it.

### Task 0.2: build and checks (implementer)
**Files:** create `package.json`, `tsconfig.json`, `tools/build.mjs`,
`src/page.html`, `src/main.ts`, `tests/boundaries.test.ts`,
`tests/play/opens.test.mjs`, `tests/play/browser.mjs`,
`.github/workflows/checks.yml`; modify `CLAUDE.md` (Commands)

**Produces**
- `npm run build` writes `dist/index.html`, one file. `npm run check` runs the
  type check. `npm test` runs `tests/**/*.test.ts` with `node --test`.
  `npm run test:play` runs `tests/play/`.
- `openGame(options?: { address?: string; width?: number; height?: number })`
  in `browser.mjs` returns `{ page, errors, requests, close }`.
- The built page offers `window.GAME` for the tests, only with `?test` in the
  address.

- [ ] Write `boundaries.test.ts`: no file in `src/rules/` or `src/places/`
      imports `three`, `src/draw`, `src/sound` or `src/screens`; no file in
      `src/` imports `spike`; the word `localStorage` is only in
      `src/rules/save.ts` and `src/main.ts`, which hands it over.
- [ ] Write `opens.test.mjs`, which also settles **A8**:

```js
test('opens from the file and asks nothing of the internet', async () => {
  const g = await openGame();
  await g.page.waitForSelector('body[data-ready]');
  assert.deepEqual(g.errors, []);
  assert.equal(g.requests.length, 1); // the file itself
});
test('says so when 3D is not available', async () => {
  const g = await openGame({ no3d: true }); // the test takes 3D away, the game has no switch for it
  assert.match(await g.page.innerText('body'), /could not open|açılamadı/);
});
```

- [ ] See both fail, then write the build and a page with one lit star.
- [ ] `checks.yml`: one job, `checks`, on every pull request and on `main`: type
      check, tests, build, play tests, document links. Actions pinned to a
      commit, as in Number Line.
- [ ] All commands pass here and on GitHub. Put them in CLAUDE.md.

**Done when** a double click on `dist/index.html` shows a star, and the check on
the pull request is green.

---

## Step 1: Cookie Bough to walk in (`feature/cookie-bough`)
The riskiest step: is the larger place still beautiful at full speed?

### Task 1.1: where the star may stand (implementer)
**Files:** create `src/rules/ground.ts`, `tests/rules/ground.test.ts`

**Produces**
```ts
export type Vec = { x: number; y: number; z: number };
export type Way = { id: string; kind: 'bough' | 'stair' | 'ledge'; points: Vec[]; half: number[]; main?: number };
export type Pad = { id: string; at: Vec; r: number; main?: number; bounce?: number };
export type Ground = { ways: Way[]; pads: Pad[] };
export type Spot = { id: string; s: number; d: number; y: number; along: { x: number; z: number } };
export const STEP_UP = 0.6, DROP = 12;
export function spotAt(g: Ground, p: Vec): Spot | null;
export function hold(g: Ground, from: Vec, to: Vec): Vec;
export function trace(points: Vec[], step?: number): Vec[]; // a smooth line through a few points
```
The star moves freely; the ground is the union of ribbons and round pads, so
forks need no special case. `half` is half the width at each point. `main` is
how far along the main way a piece begins; side ways have none. `spotAt` gives
the highest surface between `p.y - DROP` and `p.y + STEP_UP`. `hold` gives `to`
if there is ground under it, otherwise the nearest place to `to` that has, so
the star slides along an edge instead of stopping.

- [ ] Tests, each seen to fail first:

```ts
test('an edge holds and slides', () => {
  const p = hold(straight, { x: 0, y: 0, z: 5 }, { x: 9, y: 0, z: 6 }); // half width 2
  assert.ok(Math.abs(p.x - 2) < 0.01 && Math.abs(p.z - 6) < 0.01);
});
test('a fork can be walked through without a gap', () => { /* 40 steps from one way to the other, spotAt never null */ });
test('a way far above is not stepped onto', () => assert.equal(spotAt(bridge, { x: 0, y: 0, z: 0 })?.id, 'below'));
test('a drop onto a way underneath is allowed', () => assert.equal(spotAt(bridge, { x: 0, y: 9, z: 0 })?.id, 'above'));
```

### Task 1.2: how it moves (implementer)
**Files:** create `src/rules/star.ts`, `src/keys.ts`,
`tests/rules/star.test.ts`, `tests/play/keys.test.mjs`

**Produces**
```ts
export type Input = { x: number; z: number; jump: boolean };     // direction in the world, length at most 1
export type Star = { p: Vec; v: Vec; air: boolean; face: number; shine: number };
export type StarEvent = 'step' | 'jump' | 'land' | 'bounce';
export const WALK = 6.4, JUMP = 8.6, GRAVITY = 21, FLOAT = 2.3;  // liked in the trial
export function newStar(p: Vec): Star;
export function stepStar(star: Star, input: Input, g: Ground, dt: number): StarEvent[];
export function shine(star: Star): void;                          // brighter for 3 seconds
// src/keys.ts
export function listen(target: Window): { held: Set<string>; pressed: (code: string) => boolean };
```
- [ ] Rule tests: walks 6.4 in one second; a jump rises between 1.6 and 1.9;
      holding jump never falls faster than 2.3; a pad with `bounce` throws the
      star up; `dt` of 60 seconds moves it no further than `dt` of 0.05.
- [ ] Play tests: `KeyW` walks on every keyboard layout, because only
      `event.code` is read; the star stops when the window loses focus while
      `KeyW` is held.

### Task 1.3: the place as data, and A2 (implementer)
**Files:** create `tests/acceptance/a2-wander.test.ts` first, then
`src/places/cookie-bough.ts`, `src/places/place.ts`

**Produces** `type Place = { id: string; ground: Ground; start: Vec; mainLength: number; bulbs: number[] }`
and `cookieBough: Place`. Later steps add fields when they need them.

| Piece | Kind | Length or radius | From, to |
|---|---|---|---|
| `landing` | pad | r 5 | where the star lands |
| `main-bough` | bough, main | 130 | landing, ledge |
| `ledge` | ledge, main | 60 | round the trunk, past the bakery |
| `bakery` | pad | r 6 | halfway along the ledge |
| `stair` | stair, main | 45 | ledge, upper bough, 14 higher |
| `upper-bough` | bough, main | 120 | stair, clearing |
| `clearing` | pad, main | r 8 | garland starts here |
| `snow-twig` | bough | 35 | side of the main bough |
| `roof-twig` | bough | 30 | from the stair, to the roofs |
| `quiet-twig` | bough | 40 | side of the upper bough |
| `hollow` | bough | 70 | leaves the main bough, runs under it, comes up at the ledge |

The main way is about 355 long, 55 seconds at walking speed.

- [ ] A2, written from its wording and committed before the place exists:

```ts
for (const seed of [1, 2, 3, 4, 5, 6, 7, 8])
  test(`two minutes of random keys, ${seed}`, () => {
    const visited = wander(cookieBough, seed, 120); // checks spotAt() is never null, at every step
    assert.ok(visited.size >= 3);
  });
test('from every piece the start can be reached again', () => { /* walk the joins from each piece */ });
```

### Task 1.4: the picture (lead)
**Files:** create `src/draw/` (`shade.ts`, `post.ts`, `needles.ts`, `tree.ts`,
`town.ts`, `room.ts`, `star.ts`, `quality.ts`), `src/rules/lights.ts`,
`tests/rules/lights.test.ts`, `src/sound/notes.ts`

**Produces** `passBulbs(front: number, at: number, bulbs: number[]): { front: number; lit: number[] }`,
where a bulb comes on 4.5 ahead of the star and `lit` is what came on just now.

- [ ] Test `passBulbs`: walking back never turns a bulb off; no bulb is given
      twice; each one plays the next note.
- [ ] Draw in this order, looking after each: boughs and snow, needles, trunk
      with ledge and stair, houses and bakery, bulbs, room outside, star.
- [ ] The first three points of "Better than the trial" in docs/design.md:
      finer needles near the star, footprints, soft shadows from the star's
      light, and a smooth fade of whatever stands in front of it.
- [ ] Only what is near is drawn in full. Far boughs and the four neighbourhoods
      above are painted once.

### Task 1.5: the view (lead)
**Files:** create `src/draw/view.ts`

**Produces** `follow(view: View, star: Star, spot: Spot, look: { x: number; y: number }, dt: number): void`
and `view.yaw`, which `main.ts` uses to turn keys into a direction.

- [ ] It turns with the way the star is walking along. At a fork it stays with
      the way the star is on until it is clearly on another.
- [ ] Play test: holding only `KeyW` from the landing reaches the clearing.

### Task 1.6: check by playing (lead)
**Files:** create `tools/play.mjs`, `tools/speed.mjs`,
`.claude/skills/verify/SKILL.md`; modify `CLAUDE.md`

**Produces**
- `npm run play` plays the way through with real keys, saves pictures to `tmp/`
  and fails on any error.
- `npm run speed` walks the main way at 1920x1080 and prints frames a second for
  every part. It fails if any whole second is under 45, or loading takes over 10
  seconds.
- The verify skill, in a dozen lines: build, play the change with real keys, try
  to break it (opposite keys, leaving halfway, the same thing twice, the window
  resized, a hidden tab), measure the speed if anything drawn has changed, look
  at the pictures, say what was run and what was not.

- [ ] Both tools pass on Burak's computer.
- [ ] Three new pictures beside the approved ones, for Burak.

**If the speed is not reached,** in this order: fewer layers of needles far
away, more painted into the background, lower detail at the edges of the view.
If it is still not reached, stop and show Burak two pictures with their speeds.
How much beauty to give up is his decision.

**Done when** the way feels good to walk and both tools pass. **Burak tries
it.**

---

## Step 2: the gingerbread child (`feature/buttons`)

### Task 2.1: wishes (implementer)
**Files:** create `tests/acceptance/a3-any-order.test.ts` first, then
`src/rules/wishes.ts`, `tests/rules/wishes.test.ts`; modify
`src/places/place.ts`, `src/places/cookie-bough.ts`

**Produces**
```ts
export type Thing = { id: string; at: Vec; cover?: 'snow' | 'dark' };
export type Wish = { id: string; from: string; needs: string[] };
export type Resident = { id: string; at: Vec };
export type Progress = { front: number; open: string[]; found: string[]; granted: string[] };
export function fresh(): Progress;
export function uncover(p: Progress, things: Thing[], at: Vec, by: 'jump' | 'robin' | 'shine'): string[];
export function take(p: Progress, things: Thing[], at: Vec): string[];
export function canGive(p: Progress, place: Pick<Place, 'wishes' | 'residents'>, at: Vec): Wish | null; // what E does here (R8)
export function grant(p: Progress, wish: Wish): void;
export function sweep(front: number, until: number, dt: number): number; // lights.ts
```
What lies open is picked up by touching it. Where nothing can be given, E makes
the star shine. Doors, rides and the ending join `Progress` in the steps that
build them.
`Place` gains `things`, `wishes` and `residents`.

- [ ] A3: all six orders of the three buttons, with and without the robin, end
      with `canGive` beside the child giving the wish `buttons`. After every single
      action, each button is either found or stands on ground that can be
      reached.
- [ ] Rule tests: nothing can be given with two buttons; a wish comes true once;
      snow opens for a jump and not for walking, the dark for shining.
- [ ] Buttons: `button-plain` on the upper bough, `button-snow` at the end of
      `snow-twig`, `button-dark` in a pine cone in the `hollow`.

### Task 2.2: the child, the bakery, the light (lead)
**Files:** create `src/draw/folk.ts` (gingerbread people), `src/draw/life.ts`
(what they do), `src/draw/bubble.ts`, `src/draw/things.ts`, `src/draw/spark.ts`;
modify `src/draw/town.ts`, `src/draw/star.ts`, `src/draw/view.ts`,
`src/sound/notes.ts`

- [ ] The child waits near the trunk. Its bubble shows three empty circles that
      fill in.
- [ ] R27: it runs to the bakery, the oven lights, the light sweeps through Cookie
      Bough from there (R12), the view turns to show it, people come out.
- [ ] R13: one point of the star glows and its light reaches further.
- [ ] Biscuit that looks baked, icing that shines, steam from the bakery.
- [ ] R17 and R19: residents sweep, bake and wave; the wish adds its instruments
      to the music.
- [ ] `npm run play` finds the buttons and gives them back; the speed also holds
      while the light sweeps.

---

## Step 2b: the map (`feature/map`)
R35, decided by Burak after this plan was approved.

- [ ] `src/rules/goal.ts` (implementer): the place to go to now, from `Progress`
      and `Place`: the nearest button not found yet, then the child, then the end
      of the main way. Tests for each.
- [ ] `src/screens/map.ts` (lead): the button and the card.
      `src/screens/map-picture.ts` and `small-pictures.ts`: the picture, drawn from
      the place's own ways, so that it is always true. The way winds up round the
      trunk, lit where the light has been. A small star with its hat, the glowing
      place to go to, the bakery and the gate as small pictures. No words.
- [ ] A button of at least 44px at the top right and the M key open and close it,
      Escape closes it. The game waits meanwhile, and held keys are let go.
- [ ] Checked at 390px and 1280px, and with the keyboard alone.

---

## Step 3: two players (`feature/robin`)

### Task 3.1: the robin and the hints (implementer)
**Files:** create `tests/acceptance/a5-in-view.test.ts` first, then
`src/rules/robin.ts`, `src/rules/path.ts`, `tests/rules/robin.test.ts`,
`tests/rules/path.test.ts`; modify `src/rules/goal.ts`

**Produces**
```ts
export type Robin = { x: number; y: number; carries: string | null }; // place on the screen, -1 to 1
export function stepRobin(r: Robin, input: { x: number; y: number }, dt: number): void;
export function reach(r: Robin, seen: { id: string; x: number; y: number; far: number }[]): string | null;
export type Hint = { quiet: number; soon: number };
export function stepHint(h: Hint, now: { forward: boolean; finished: boolean; busy: boolean }, dt: number): boolean;
```
The robin lives on the picture, not in the world: up is up. It is held between
-0.85 and 0.85 across and -0.6 and 0.8 up. Enter sends it to the nearest thing
within 0.25 of it on the picture and 16 of the star. It does what there is to do
and comes back. What it carries counts as found when it is back beside the star,
and is never dropped.

- [ ] A5: ten minutes of random keys never take it out of those limits.
- [ ] Hints: nothing for 19.9 seconds, one at 20, then quiet again for 20.
      At once when something is finished, but not while the view is with the child.

### Task 3.2: the bird (lead)
**Files:** create `src/companion.ts`, `src/draw/robin.ts` (the bird),
`src/draw/flight.ts` (where it flies), `src/draw/press.ts` and `src/draw/note.ts`
(the picture of a key); modify `src/main.ts`, `src/keys.ts`

- [ ] Two players: W A S D, Space and E for the star; arrows and Enter for the
      robin. Chirping makes something useful nearby twinkle. One player: the
      robin follows and gives the hint. Until step 6, `?players=2` chooses.
- [ ] `npm run play` finishes the wish with both sets of keys held at once.

**Done when** it works at one keyboard. **Burak and the person he plays with try
it.**

---

## Step 3b: the robin's own work (`feature/robin-lights`)
R36 and R26, decided by Burak after this plan was approved.

**Files:** `tests/acceptance/a3-two-players.test.ts` first; `src/rules/robin.ts`
(`touches`, `ring`), `src/rules/wishes.ts` (`lying`, `Progress.rung`),
`src/rules/ground.ts` (`hidden`), `src/places/cookie-bough.ts` (`high`),
`src/draw/high.ts` (the strings and the high bough), `src/companion.ts`

- [x] Rules (implementer): which high bulbs and baubles the robin has lit, kept
      with the rest of `Progress`. Touching one lights it once, and it stays lit.
      Tests: none is needed for the wish, and A3 still holds with two players.
- [x] `src/places/cookie-bough.ts`: a high place for `button-plain` that the star
      cannot reach from anywhere, also not by floating. Used with two players
      only. `lying(things, players)` says where everything lies, so changing to
      one player moves the button to where the star can get it. Step 6 brings the
      choice itself, and has to ask it again when the choice changes.
- [x] Drawing and sound (lead): something high and dark is in the picture from the
      first second and all along the way. It rings and lights when touched.
- [x] The bubble and the map (R35) show the high button in the right place.
- [x] The speed holds, although more bulbs can be lit: `npm run speed two`.
- [x] Added after Burak had tried it: the robin's keys as pictures (`shows` in
      `src/rules/robin.ts`, `src/draw/robin-keys.ts`, `notes.ts`, `press.ts`), and
      the Enter key beside the numbers does the same as the big one.

**Done when** the wish has been played to the end with both sets of keys, and the
robin's player was never without something to do. **Burak and the person he plays
with try it.**

---

## Step 3c: game controllers (`feature/controllers`)
Approved by Burak on 25 December 2026.

**Who plays what**
- One player: any controller and the keyboard both move the star.
- Two players, one controller: it is the star's, and the robin stays on the
  keyboard. There is one controller at home, so this case matters most.
- Two players, two controllers: the first one on which a button is pressed is the
  star's, the second is the robin's.
- The keyboard always keeps working for both. A controller that goes away lets go
  of everything it held. When it comes back it gets the same one again.
- Nothing has to be set up, and nothing on screen asks for it.

Buttons are known by their place in the browser's standard layout (Gamepad API,
`mapping === 'standard'`), never by the letter on them.

| | Star | Robin |
|---|---|---|
| Left stick, and the cross | Walks. A little tilt walks slowly | Flies |
| The lowest of the four round buttons | Jumps, held to float (Space) | Fetches (Enter) |
| The other three round buttons | Shine, and give the buttons to the child (E) | Fetches (Enter) |
| Right stick | Looks round, as dragging with the mouse does | Nothing |
| The menu button | Opens and closes the map (M) | The same |

All four buttons fetch for the robin, because its player once pressed the wrong key
at the keyboard and nothing happened. What ends the scene after the wish on the
keyboard ends it on the star's controller too, and only there.

**Files:** `tests/play/controllers.test.mjs` first; create `src/rules/pads.ts`,
`tests/rules/pads.test.ts` (implementer), `src/hands.ts`, `src/awake.ts`; modify
`src/main.ts`, `src/companion.ts`, `src/keys.ts`, `src/draw/view.ts`,
`src/draw/press.ts`, `src/draw/robin-keys.ts`, `src/draw/flight.ts`

- [x] Rules (implementer): who gets which controller, coming and going, the dead
      middle of a stick, one press counted once, a held button that floats, and
      nobody walking on after a controller has gone or the window has lost the
      focus.
- [x] `src/hands.ts`: keyboard and controllers become the same few things for each
      of the two: walk, jump, act, look, map. The rest of the game no longer asks
      for keys.
- [x] Pictures (lead): the paper beside the robin and the one above the star show
      what that player used last. For a controller, the stick instead of the arrows,
      and four round buttons in a cross with the one to press lit, without letters,
      so that it fits every brand. The robin's stay red, the star's yellow. When they
      show and where they hang does not change.
- [x] The screen stays on while a controller is in use, because Windows may not count
      one as activity. The browser's wake lock is let go when nothing has been
      touched for some minutes, and the game goes on without a word where the browser
      refuses it.
- [x] A press on a controller asks for the sound too. Whether Chrome lets it start
      from that alone can only be heard with a real one.
- [x] Played in Chrome with made-up controllers and without one key: the whole wish,
      with one player and with two. Also one controller together with the keyboard, the
      map, and a controller that goes away while the star walks.
- [x] The speed holds: `npm run speed` and `npm run speed two`.

Not in this step: vibration, changing buttons, letters of a brand on the pictures,
choosing the number of players (step 6), phones, anything only for Steam.

**Done when** the wish has been played to the end with controllers alone, and with no
controller everything is as before. **Burak and the person he plays with try it.**

---

## Step 4: off the main way
Four pull requests instead of one, so that each can be tried by itself.

### Step 4a: the ride down the garland (`feature/garland-ride`)
At the clearing a mouse sits in half a walnut shell and is afraid to slide down
alone. The star steps in, and both go round the trunk, down to the landing.

**Files:** `tests/acceptance/a2-ride.test.ts` first; create `src/rules/ride.ts`,
`tests/rules/ride.test.ts` (implementer), `src/sledge.ts`, `src/draw/garland.ts`,
`src/draw/mouse.ts`, `src/draw/sledge.ts`, `src/draw/felt.ts`,
`tests/play/ride.test.mjs`; modify `src/rules/wishes.ts`,
`src/places/cookie-bough.ts`, `src/draw/view.ts`, `tools/play.mjs`,
`tools/speed.mjs`

**Produces**
```ts
export type RideBulb = { t: number; side: -1 | 1; note: number };
export type Ride = { id: string; points: Vec[]; seconds: number; to: Vec; bulbs: RideBulb[] };
export type Riding = { id: string; t: number; lean: number; lit: number[]; from: Vec };
export function stepRide(r: Riding, ride: Ride, x: number, dt: number, robin?: number): boolean; // true at the end
```
- [x] Rules (implementer): the ride takes 30 seconds, ends at the landing and cannot
      fail with any keys. Leaning left lights the left bulbs, and the robin those
      on its own side. It starts only when the player steps in, and can be ridden
      again (R6).
- [x] The wish `mouse` comes true with the first ride, without going back to anyone.
      It is not needed to finish.
- [x] Drawing (lead): the garland, its bulbs and wreaths, the shell and the mouse,
      boughs that light up beside the ride, golden dust, the view.
- [x] Sound (lead): a note for each bulb, wind that grows with the speed, the squeak
      of the mouse.
- [x] R24: with reduced motion nothing tilts, blurs or widens.
- [x] A5 on the ride: the robin stays in the picture.
- [x] Forward alone leads from the upper bough into the shell, and back alone leads
      out of the clearing. Neither did when it was first played.
- [x] The speed holds on the ride (A7): `npm run speed ride`, also with `two`.

**Done when** the ride can be taken again and again with keys and with a controller.
**Burak tries it.**

### Step 4b: the chimneys (`feature/chimneys`)
At the end of the roof twig three houses stand round a small square. Snow has
blocked their chimneys, and the people sit behind dark windows and shiver.

**Files:** rules, data and tests (implementer) in `src/rules/wishes.ts`,
`src/places/place.ts`, `src/places/cookie-bough.ts`; create `src/draw/roofs.ts`,
`src/draw/calm.ts`, `tests/play/roofs.test.mjs`; modify `src/draw/life.ts`,
`src/draw/bubble.ts`, `src/draw/view.ts`, `src/draw/shade.ts`,
`src/sound/notes.ts`, `tools/speed.mjs`

- [x] The wish `chimneys` (three pads with `bounce`, reached from `roof-twig`)
      comes true without going back to anyone.
- [x] Smoke, a lit window and someone waving for each chimney.
- [x] The reason is seen before the answer: dark windows, people who shiver and
      point, and a picture of the star going up and down.

### Between 4b and 4c: the wish is understood (`feature/child-wish`)
After an outside review: players walked and found things without knowing whom they
helped. Three small packages come out of it, and this is the first.

- [x] The child stands behind the gate and before any side way. Test: nobody can
      miss it, and its chest is seen from the way and from wherever the star stands
      beside it, in both directions.
- [x] Its bubble, its body and its cake say what it has lost. No biscuit beside the
      way and nobody at the gate looks like it.
- [x] The key's picture comes at the first hesitation (`stepLinger`), with one player,
      with two and with a controller.
- [x] The run to the bakery leaves out its middle (`Errand.cut`), and the scene stays
      as long as it was.

### Step 4c: the little doors
Create `src/draw/doors.ts` (lead).

```ts
export function openDoor(p: Progress, n: number): boolean; // true the first time
```
- [x] Doors 3 and 8 beside the main way, 12 on `quiet-twig`, 17 in the `hollow`,
      21 above the roofs, for a bounce or the robin.
- [x] Five tiny scenes: beetles at cards, a snail wrapping a present, a ladybird
      knitting, ants singing carols, a caterpillar asleep in a matchbox.

### Step 4d: things to touch
Create `src/draw/touch.ts`, `src/draw/sway.ts` and `src/touch.ts` (lead),
`src/rules/touch.ts` and `tests/rules/touch.test.ts` (implementer).

- [x] R18: baubles bounce and ring, boughs drop their snow, needles brush aside.

---

## Step 5: beginning and end (`feature/story`)

### Task 5.1: the order of things (implementer)
**Files:** create `src/rules/story.ts`, `tests/rules/story.test.ts`

**Produces**
```ts
export type Scene = 'title' | 'fall' | 'play' | 'ride' | 'rise' | 'top' | 'ending' | 'after';
export type StoryEvent = 'start' | 'landed' | 'board' | 'arrived' | 'bauble' | 'place' | 'done' | 'inside' | 'again';
export function next(scene: Scene, event: StoryEvent, p: Progress): Scene; // unknown events change nothing
```
- [ ] The bauble comes only once the big wish has come true. `inside` leads from
      `after` to `play` with the tree lit. `again` gives fresh progress.

### Task 5.2: fall, rise, ending (lead)
**Files:** create `src/draw/cat.ts`, `src/draw/fall.ts`, `src/draw/rise.ts`,
`src/draw/ending.ts`

- [ ] R25: paw, fall past the sleeping neighbourhoods, soft landing. A key skips
      it from the second time on.
- [ ] R31: 40 seconds up in the bauble, the other four points glowing one by one.
- [ ] R32: one press, light down the whole tree, the view goes out through the
      boughs, morning, the cat opens one eye. Door 24: everyone who was helped,
      round a tiny tree of their own.
- [ ] The room comes alive: a fire that flickers, snow past the window, the cat
      breathing.
- [ ] The speed holds in the ending. This is where the trial fell to 35.

**Done when** the game can be played from beginning to end.

---

## Step 6: around the game (`feature/screens`)

### Task 6.1: saving and words (implementer)
**Files:** create `tests/acceptance/a4-carry-on.test.ts` first, then
`src/rules/save.ts`, `src/screens/strings/en.ts`, `src/screens/strings/tr.ts`,
`src/screens/language.ts`, `tests/rules/save.test.ts`,
`tests/rules/strings.test.ts`

**Produces**
```ts
export type Language = 'en' | 'tr';
export type Settings = { language: Language; sound: boolean; music: boolean; players: 1 | 2 };
export type Saved = { version: 1; progress: Progress; settings: Settings };
export function load(store: Pick<Storage, 'getItem'>, browser: string): Saved;
export function keep(store: Pick<Storage, 'setItem'>, saved: Saved): boolean; // false if not allowed
```
- [ ] When the wish `buttons` was granted before the game opens: `since` starts as a
      large finite number, the music plays, and the view no longer turns to where
      the child once stood.
- [ ] When two players become one, or the game is closed, while the robin carries a
      button: the button has to be kept. It is only in `Robin.carries` then, and in
      no list of `Progress`.
- [ ] When a chimney was clear before the game opens: `since` in `roofs.ts` starts as a
      large finite number too, or the snow flies off once more.
- [ ] A4: after each wish and door, `load` gives back exactly what `keep` was
      given.
- [ ] Broken text, another version, a missing field and a store that throws all
      give fresh progress, and the game goes on.
- [ ] `tr-TR` gives Turkish, `en-GB` and `de` give English. Both languages have
      the same keys and none is empty.

### Task 6.2: the screens (lead)
**Files:** create `src/screens/` (`title.ts`, `pause.ts`, `ending.ts`,
`tag.ts`, `style.css`)

- [ ] Title, pause and ending as in docs/design.md, with the tag button, the font
      inside the file, one or two players, sound, music and the language switch.
- [ ] Starting again asks first. Escape pauses, but closes the map if that is open.
      Leaving the window pauses.
- [ ] R24: with reduced motion no blur, no shaking, no leaning view.
- [ ] Every button can be used with the keyboard alone.
- [ ] The design-review skill, in both languages at 390px and 1280px (**A6**).

### Task 6.3: the list of wishes (`feature/wish-list`, a pull request of its own)
R37, after the screens, because it needs their words and what is saved.

**Files:** create `src/rules/list.ts`, `tests/rules/list.test.ts` (implementer),
`src/screens/list.ts` (lead); modify `src/rules/wishes.ts`, `src/rules/save.ts`,
`src/screens/strings/en.ts`, `src/screens/strings/tr.ts`

- [ ] First: pictures for Burak of where it opens. A button of its own, or together
      with the map or the pause card. The fewer buttons during play the better.
- [ ] A wish is on the list from the moment its resident has been met, which is
      saved. Once it has come true it is ticked and stays, small wishes too.
- [ ] A line has the picture from the resident's bubble and one short sentence, in
      both languages. Covering the words, one still knows what is meant.
- [ ] No numbers, and nothing about residents who have not been met.
- [ ] It opens and closes with the keyboard, a controller and touch, and the game
      waits.

---

## Step 7: phone and finish (`feature/phone`)

### Task 7.1: touch (lead)
**Files:** create `src/touch.ts`, `tests/play/touch.test.mjs`; modify
`src/draw/quality.ts`

- [ ] Drag on the left walks, drag on the right looks, two round buttons.
- [ ] `npm run phone` shows the game to a phone on the same home network. **Burak
      tries it on his phone.** Below 30 frames a second after lowering the
      detail, he decides whether the phone moves to the future register.

### Task 7.2: is Part 1 done?
- [ ] A1 to A9 one by one, each with what was seen. A1 needs someone who has not
      seen the game, and A9 needs Burak.
- [ ] README says how to play. `spike/` is removed if Burak agrees.
