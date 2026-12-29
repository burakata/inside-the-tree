import * as THREE from 'three';
import { createAwake } from './awake.ts';
import { createCompanion } from './companion.ts';
import { createKeeper } from './doors.ts';
import { calm } from './draw/calm.ts';
import { BLINK, createMoment } from './draw/moment.ts';
import { follow, createView, inTheWorld, lookAround, rejoin, resize as resizeView, row, settle } from './draw/view.ts';
import { createWorld } from './draw/world.ts';
import { createHands } from './hands.ts';
import { cookieBough } from './places/cookie-bough.ts';
import { errand, JOY } from './rules/errand.ts';
import { createGoal } from './rules/goal.ts';
import { mainAt, spotAt } from './rules/ground.ts';
import { passBulbs, sweep } from './rules/lights.ts';
import { paths } from './rules/path.ts';
import { newStar, shine, stepStar, type StarEvent } from './rules/star.ts';
import { canGive, clearChimney, fresh, grant, lying, points, take, uncover } from './rules/wishes.ts';
import { languageOf, words } from './screens/language.ts';
import { createMap } from './screens/map.ts';
import { createSledge } from './sledge.ts';
import { createSound } from './sound/notes.ts';
import { createTouch } from './touch.ts';

const language = languageOf(navigator.language);
document.documentElement.lang = language;
const canvas = document.querySelector('canvas')!;
const LOOK = { x: 440, y: 280 }; // how far the mouse would be dragged in a second to turn the view as fast as the right stick does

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
  const address = new URLSearchParams(location.search), players = address.get('players') === '2' ? 2 : 1;
  const place = { ...cookieBough, things: lying(cookieBough.things, players) };
  const { ground, start: from, bulbs, things, oven, residents, mainLength } = place;
  const trip = errand(ground, mainLength, residents[0]!.at, oven.at), moment = createMoment(JOY, trip.cut, trip.arrives), progress = fresh();
  const star = newStar(from), hands = createHands(window, players), view = createView([...place.sights, ...residents.slice(1).map((one) => one.at)], residents[0]!.at), world = createWorld(renderer, place, trip, players), sound = createSound();
  const map = createMap(place, words(language).map, turnMap);
  const wayTo = paths(ground), goal = createGoal(place, wayTo); // one for all, so that the map, the robin and the key never point to different places
  const doors = createKeeper({ place, star, progress, view, sound });
  const companion = createCompanion({ place, star, progress, view, world, sound, doors, wayTo, goal }, players), sledge = createSledge({ place, star, progress, view, world, sound }), touch = createTouch({ place, star, view, world, sound }), awake = createAwake();
  view.waits.push(row(place.roofs[1]!, ground.ways.find((way) => way.id === 'roof-twig')!.points.at(-10)!));
  let since = -1, ends = -1; // seconds since the big wish came true, and when the view that shows it is back with the star

  const fit = () => {
    resizeView(view, window.innerWidth, window.innerHeight);
    world.resize(window.innerWidth, window.innerHeight);
    companion.corner = map.corner();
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

  if (address.has('test')) Object.assign(window, { GAME: { star, robin: companion.robin, hint: companion.hint, keys: hands.keys, view, ride: sledge.now, renderer, world, progress, front: () => progress.front, watching: () => since < ends } });

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.max(0.001, (now - last) / 1000);
    last = now;
    const does = hands.read(), { walk, jump, floats, act: acts } = does.star;
    awake(does.pads, dt);
    if (jump || acts || does.robin.act) sound.wake(); // a key has done so already. Whether a controller may start the sound is up to the browser
    if (does.map || (map.open() && hands.keys.pressed('Escape'))) return turnMap(); // whatever else has just been pressed was not meant for the game
    if (map.open()) return; // the game waits
    const watching = since < ends;
    lookAround(view, does.look.x * LOOK.x * Math.min(dt, 0.05), -does.look.y * LOOK.y * Math.min(dt, 0.05));
    if (watching && (acts || jump) && since > JOY) ends = Math.min(ends, since + BLINK); // whoever has seen enough goes on at once. Not with the keys to walk, or a child would miss it by accident
    else if (!watching && acts && !sledge.now.riding) act();
    const rides = watching ? null : sledge.step(does.star, companion.robin, dt), riding = sledge.now.riding !== null;
    const events = rides ?? (watching ? stepStar(star, { x: 0, z: 0, jump: since > 0.2 && since < 0.5 }, ground, dt)
      : stepStar(star, { ...((!walk.x && !walk.y && doors.backs()) || inTheWorld(view, ground, star, walk)), jump: jump || floats }, ground, dt));
    if (!riding) find(events);
    if (events.includes('bounce')) bounce(spotAt(ground, star.p)?.id);
    doors.step({ walks: Math.hypot(walk.x, walk.y) > 0, busy: watching || riding }, dt);
    lightUp(dt);
    let away = 0, lit = false;
    if (since > JOY && since < ends) away = moment.show(view.camera, world.child, since);
    else if (watching && since >= ends) {
      if (trip.cut !== null && since < trip.cut) since = ends = trip.cut + 0.001; // just past the cut, while it is dark, or the child would be seen to vanish on its way
      rejoin(view, star);
    }
    else if (!riding) follow(view, ground, star, Math.min(dt, 0.05), calm.matches);
    sledge.look(Math.min(dt, 0.05));
    const spot = riding ? null : spotAt(ground, star.p), at = spot && mainAt(ground, spot); // what the ride passes over is not walked on
    if (at !== null) {
      const passed = passBulbs(progress.front, at, bulbs);
      progress.front = passed.front;
      lit = passed.lit.length > 0;
      passed.lit.forEach((bulb, i) => sound.note(bulb, i * 0.07)); // a short cut lights many at once: a quick run, not a crash
    }
    sound.moves(events);
    const helper = companion.step({ ...does, lit, watching: since < ends, rides: riding, child: away ? world.child : null }, dt);
    touch.step({ events, rides: riding, robin: companion.robin }, dt);
    world.show(star, spot, progress, since, away, events, helper, sledge.now, dt);
    world.draw(view.camera);
    document.body.dataset.ready = '';
  });

  function turnMap() {
    map.turn({ star: star.p, front: progress.front, goal: goal(progress, star.p), rides: sledge.now.riding !== null });
    hands.letGo();
    sound.wake();
    sound.map(map.open());
    if (map.open()) sound.rides(0); // the ride stands still, and so does its wind
  }

  // The one button for everything but moving: it gives what is wished for, and anywhere else the star shines.
  function act() {
    const wish = canGive(progress, place, star.p);
    if (!wish) {
      if (sledge.climbs() || doors.unlock()) return;
      shine(star);
      return sound.shine();
    }
    grant(progress, wish);
    [since, ends] = [0, moment.lasts];
    sound.joy();
  }

  function find(events: StarEvent[]) {
    const opened = [...(events.includes('land') ? uncover(progress, things, star.p, 'jump') : []), ...(star.shine > 0 ? uncover(progress, things, star.p, 'shine') : [])];
    for (const id of opened) sound.opens(things.find((thing) => thing.id === id)!.cover!);
    const lying = things.filter(({ id }) => id !== companion.robin?.carries); // not from under the robin's beak
    if (take(progress, lying, star.p).length) sound.found(progress.found.length);
  }

  // On a roof. The first time the snow comes off its chimney.
  function bounce(roof: string | undefined) {
    const which = place.roofs.findIndex(({ id }) => id === roof), freed = clearChimney(progress, place, roof);
    sound.bounces(which, freed);
    if (freed && place.roofs.every(({ id }) => progress.open.includes(id))) sound.joy();
  }

  // While the child runs, the rest of the main way lights up, but not the oven yet. That burns when the child has reached it,
  // and the light runs on from there.
  function lightUp(dt: number) {
    if (!points(progress, place.wishes)) return;
    const before = since;
    since += dt;
    if (since > JOY) view.meets = null; // the child is not here any more
    if (before < trip.arrives && since >= trip.arrives) {
      sound.sweep();
      sound.band();
    }
    progress.front = sweep(progress.front, since < trip.arrives ? oven.from - 3 : oven.to, dt);
    const dark = Math.min(1, ...[trip.cut ?? ends, ends].filter((at) => at <= ends).map((at) => Math.abs(since - at) / BLINK));
    canvas.style.opacity = dark === 1 ? '' : dark.toFixed(2);
  }
}

const renderer = createRenderer();
if (renderer) start(renderer);
else sayItCannotOpen();
