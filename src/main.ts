import * as THREE from 'three';
import { createStar } from './draw/star.ts';
import { languageOf, words } from './screens/language.ts';

const language = languageOf(navigator.language);
document.documentElement.lang = language;
const canvas = document.querySelector('canvas')!;

function createRenderer(): THREE.WebGLRenderer | null {
  try {
    return new THREE.WebGLRenderer({ canvas, antialias: true });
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
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#141d38');
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 1.4, 6);
  camera.lookAt(0, 1, 0);
  const star = createStar();
  scene.add(star.root);

  const resize = () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  if (new URLSearchParams(location.search).has('test')) Object.assign(window, { GAME: { star, renderer } });

  renderer.setAnimationLoop((milliseconds) => {
    star.tick(milliseconds / 1000);
    renderer.render(scene, camera);
    document.body.dataset.ready = '';
  });
}

const renderer = createRenderer();
if (renderer) start(renderer);
else sayItCannotOpen();
