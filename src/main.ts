import * as THREE from 'three';
import { BLINK, createMoment } from './draw/moment.ts';
import { lifted } from './draw/flight.ts';
import { landing, type Helper } from './draw/things.ts';
import { follow, createView, inTheWorld, lookAround, onPicture, rejoin, resize as resizeView, settle } from './draw/view.ts';
import { createWorld } from './draw/world.ts';
import { ARROWS, LETTERS, listen } from './keys.ts';
import { cookieBough } from './places/cookie-bough.ts';
import { errand, JOY } from './rules/errand.ts';
import { goalOf, keyAt } from './rules/goal.ts';
import { mainAt, spotAt } from './rules/ground.ts';
import { passBulbs, sweep } from './rules/lights.ts';
import { paths } from './rules/path.ts';
import { newRobin, reach, stepErrand, stepHint, stepRobin, type Robin } from './rules/robin.ts';
import { newStar, shine, stepStar, type StarEvent } from './rules/star.ts';
import { canGive, fresh, grant, take, uncover, type Thing } from './rules/wishes.ts';
import { languageOf, words } from './screens/language.ts';
import { createMap } from './screens/map.ts';
import { createSound } from './sound/notes.ts';

const language = languageOf(navigator.language);
document.documentElement.lang = language;
const canvas = document.querySelector('canvas')!;

function createRenderer(): THREE.WebGLRenderer | null {
  try {
    return new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
}

function sayItCannotOpen() {
  const message = document.createElement('div');
  message.setAttribute('role', 'alert');
  message.textContent = words(language).cannotOpen;
  canvas.replaceWith(message);
}

function start(renderer: THREE.WebGLRenderer) {
  const { ground, start: from, bulbs, things, oven, residents, mainLength } = cookieBough;
  const trip = errand(ground, mainLength, residents[0]!.at, oven.at), moment = createMoment(JOY, trip.arrives), progress = fresh();
  const star = newStar(from), keys = listen(window), view = createView([...cookieBough.sights, residents[0]!.at]), world = createWorld(renderer, cookieBough, trip), sound = createSound();
  const map = createMap(cookieBough, words(language).map, turnMap);
  // Two players: the letters are the star's and the arrows the robin's. One: the star has both, and the robin comes along.
  const address = new URLSearchParams(location.search), robin = address.get('players') === '2' ? newRobin() : null, wayTo = paths(ground), hint = { quiet: 0 };
  let since = -1, ends = -1; // seconds since the big wish came true, and when the view that shows it is back with the star

  const fit = () => {
    resizeView(view, window.innerWidth, window.innerHeight);
    world.resize(window.innerWidth, window.innerHeight);
    if (map.open()) world.draw(view.camera); // the game waits, so nothing else would draw it again
  };
  window.addEventListener('resize', fit);
  fit();
  settle(view, ground, star);
  star.face = view.yaw + Math.PI; // it greets whoever opens the game
  window.addEventListener('keydown', () => sound.wake());
  document.addEventListener('visibilitychange', () => sound.hush(document.hidden));
  canvas.addEventListener('contextmenu', (event) => event.preventDefault()); // a menu would swallow the release of a held key
  canvas.addEventListener('pointerdown', (event) => {
    sound.wake();
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.buttons & 1) lookAround(view, event.movementX, event.movementY);
  });

  if (address.has('test')) Object.assign(window, { GAME: { star, robin, hint, keys, view, renderer, world, progress, front: () => progress.front, watching: () => since < ends } });

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.max(0.001, (now - last) / 1000);
    last = now;
    if (keys.pressed('KeyM') || (map.open() && keys.pressed('Escape'))) turnMap();
    if (map.open()) return; // the game waits
    const enter = keys.pressed('Enter'), e = keys.pressed('KeyE') || (enter && !robin), space = keys.pressed('Space'), watching = since < ends, before = moved();
    if (watching && (e || space) && since > JOY) ends = Math.min(ends, since + BLINK); // whoever has seen enough goes on at once. Not with the keys to walk, or a child would miss it by accident
    else if (!watching && e) act();
    const events = watching ? stepStar(star, { x: 0, z: 0, jump: since > 0.2 && since < 0.5 }, ground, dt)
      : stepStar(star, { ...inTheWorld(view, ground, star, keys.direction(robin ? [LETTERS] : undefined)), jump: space || keys.held.has('Space') }, ground, dt);
    find(events);
    lightUp(dt);
    let away = 0;
    if (since > JOY && since < ends) away = moment.show(view.camera, world.child, since);
    else if (watching && since >= ends) rejoin(view, star);
    else follow(view, ground, star, Math.min(dt, 0.05));
    const spot = spotAt(ground, star.p), at = spot && mainAt(ground, spot);
    if (at !== null) {
      const passed = passBulbs(progress.front, at, bulbs);
      progress.front = passed.front;
      passed.lit.forEach((bulb, i) => sound.note(bulb, i * 0.07)); // a short cut lights many at once: a quick run, not a crash
    }
    sound.moves(events);
    const helper = robin ? flyRobin(robin, enter, dt) : { reaches: null, carries: null };
    const forward = moved() > before;
    if (forward) world.robin.enough();
    if (!robin) {
      if (stepHint(hint, forward || watching, dt)) showTheWay();
      if (world.robin.beside(view.camera, star, world.hat, away ? world.child : null, dt)) sound.chirp();
    }
    world.show(star, spot, progress, since, away, events, { ...helper, beak: world.robin.beak, near: world.robin.near }, dt);
    world.draw(view.camera);
    document.body.dataset.ready = '';
  });

  function turnMap() {
    map.turn({ star: star.p, front: progress.front, goal: goalOf(progress, cookieBough, star.p) });
    keys.letGo();
    sound.wake();
    sound.map(map.open());
  }

  // The one button for everything but moving: it gives what is wished for, and anywhere else the star shines.
  function act() {
    const wish = canGive(progress, cookieBough, star.p);
    if (!wish) {
      shine(star);
      return sound.shine();
    }
    grant(progress, wish);
    [since, ends] = [0, moment.lasts];
    view.sights = cookieBough.sights; // the child will not be here any more
    sound.joy();
  }

  // How much has happened so far. It only ever grows.
  function moved() {
    return progress.front + progress.open.length + progress.found.length + progress.granted.length;
  }

  // Enter sends the robin to the small thing near it. Where there is none, it chirps and shows the way.
  function flyRobin(it: Robin, enter: boolean, dt: number): Pick<Helper, 'reaches' | 'carries'> {
    const seen = things.filter((thing) => !progress.found.includes(thing.id) && thing.id !== it.carries).map((thing) => {
      const at = landing(thing, progress);
      return { id: thing.id, ...onPicture(view.camera, at), far: Math.hypot(at.x - star.p.x, at.y - star.p.y, at.z - star.p.z) };
    }).filter(({ x, y, deep }) => deep > 1 && Math.abs(x) < 1 && Math.abs(y) < 1);
    const { x, y } = keys.direction([ARROWS]), busy = it.errand !== null || it.carries !== null;
    stepRobin(it, { x: x / view.camera.aspect, y }, dt); // as fast across as up
    if (enter && !busy) {
      it.errand = reach(it, seen);
      if (!it.errand) showTheWay();
    }
    const did = stepErrand(it, progress, things, seen, onPicture(view.camera, { ...star.p, y: star.p.y + 1.3 }), dt);
    if (did?.did === 'snow') sound.opens('snow');
    if (did?.did === 'dark') showTheWay();
    if (did?.did === 'took') sound.chirp();
    if (did?.did === 'brought') sound.found(progress.found.length);
    world.robin.steered(view.camera, it, seen.find((thing) => thing.id === it.errand)?.deep ?? null, star, dt);
    return { reaches: busy ? null : reach(it, seen), carries: it.carries };
  }

  function showTheWay() {
    sound.chirp();
    world.robin.sing();
    const goal = goalOf(progress, cookieBough, star.p), thing = things.find(({ id }) => id === goal.id);
    // After the last wish there is nothing to lead to yet.
    if (goal.id && since >= ends) world.robin.lead(lifted(wayTo(star.p, goal.at), thing ? landing(thing, progress) : { ...goal.at, y: goal.at.y + 1.2 }), keyAt(progress, cookieBough, star.p));
  }

  function find(events: StarEvent[]) {
    const opened = [...(events.includes('land') ? uncover(progress, things, star.p, 'jump') : []), ...(star.shine > 0 ? uncover(progress, things, star.p, 'shine') : [])];
    for (const id of opened) sound.opens(things.find((thing) => thing.id === id)!.cover!);
    const lying = robin?.carries ? things.filter((thing: Thing) => thing.id !== robin.carries) : things;
    if (take(progress, lying, star.p).length) sound.found(progress.found.length);
  }

  // While the child runs, the rest of the main way lights up, but not the oven yet. That burns when the child has reached it,
  // and the light runs on from there.
  function lightUp(dt: number) {
    if (!progress.granted.length) return;
    const before = since;
    since += dt;
    if (before < trip.arrives && since >= trip.arrives) {
      sound.sweep();
      sound.band();
    }
    progress.front = sweep(progress.front, since < trip.arrives ? oven.from - 3 : oven.to, dt);
    const dark = Math.min(1, Math.abs(since - ends) / BLINK);
    canvas.style.opacity = since < ends - BLINK || dark === 1 ? '' : dark.toFixed(2);
  }
}

const renderer = createRenderer();
if (renderer) start(renderer);
else sayItCannotOpen();
