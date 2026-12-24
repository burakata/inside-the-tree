import * as THREE from 'three';
import { follow, createView, inTheWorld, lookAround, resize as resizeView, settle } from './draw/view.ts';
import { createWorld } from './draw/world.ts';
import { listen } from './keys.ts';
import { cookieBough } from './places/cookie-bough.ts';
import { mainAt, spotAt } from './rules/ground.ts';
import { passBulbs } from './rules/lights.ts';
import { newStar, shine, stepStar } from './rules/star.ts';
import { languageOf, words } from './screens/language.ts';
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
  const { ground, start: from, bulbs } = cookieBough;
  const star = newStar(from), keys = listen(window), view = createView(), world = createWorld(renderer, cookieBough), sound = createSound();
  let front = 0;

  const fit = () => {
    resizeView(view, window.innerWidth, window.innerHeight);
    world.resize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', fit);
  fit();
  settle(view, ground, star);
  window.addEventListener('keydown', () => sound.wake());
  canvas.addEventListener('pointerdown', (event) => {
    sound.wake();
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.buttons) lookAround(view, event.movementX, event.movementY);
  });

  if (new URLSearchParams(location.search).has('test')) Object.assign(window, { GAME: { star, keys, view, renderer, world, front: () => front } });

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.max(0.001, (now - last) / 1000);
    last = now;
    if (keys.pressed('KeyE') || keys.pressed('Enter')) {
      shine(star);
      sound.shine();
    }
    const events = stepStar(star, { ...inTheWorld(view, ground, star, keys.direction()), jump: keys.held.has('Space') }, ground, dt);
    follow(view, ground, star, Math.min(dt, 0.05));
    const spot = spotAt(ground, star.p), at = spot && mainAt(ground, spot);
    if (at !== null) {
      const passed = passBulbs(front, at, bulbs);
      front = passed.front;
      for (const bulb of passed.lit) sound.note(bulb);
    }
    sound.moves(events);
    world.show(star, spot, front, events, dt);
    world.draw(view.camera);
    document.body.dataset.ready = '';
  });
}

const renderer = createRenderer();
if (renderer) start(renderer);
else sayItCannotOpen();
