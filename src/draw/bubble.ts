// The picture bubble over somebody's head. It asks without words: what is still missing is an empty ring.
import * as THREE from 'three';
import { GLOWS } from './shade.ts';
import { clamp, vec } from './shapes.ts';

export type Bubble = { mesh: THREE.Mesh; show(p: THREE.Vector3, eye: THREE.Vector3, found: boolean[], open: boolean, time: number, dt: number): void };

const WIDE = 512, HIGH = 304, PAPER = '#f4eee0', INK = '#6b4a33';
const SUGAR: [string, string][] = [['#d8342b', '#9c1f19'], ['#3f9b62', '#256b41'], ['#f1b53a', '#b97e18']];
type Hint = 'open' | 'snow' | 'dark';

/** `hints`: how each missing thing is hidden, shown as a small drawing in its empty ring. */
export function createBubble(hints: Hint[]): Bubble {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!;
  canvas.width = WIDE;
  canvas.height = HIGH;
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, HIGH / WIDE).translate(0, HIGH / WIDE / 2, 0), new THREE.ShaderMaterial({
    uniforms: { uPicture: { value: picture } },
    transparent: true, // it still hides what is behind it, or the soft focus of the distance would blur it
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 foot = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        gl_Position = projectionMatrix * (foot + vec4(position.xy * length(modelMatrix[0].xyz), 0.0, 0.0));
      }`,
    fragmentShader: 'uniform sampler2D uPicture; varying vec2 vUv; void main() { vec4 c = texture2D(uPicture, vUv); if (c.a < 0.3) discard; gl_FragColor = vec4(c.rgb * 0.7, c.a); }',
  }));
  mesh.renderOrder = GLOWS + 1;
  mesh.frustumCulled = false;
  let drawn = '', size = 0, hop = 0;

  return {
    mesh,
    show(p, eye, found, open, time, dt) {
      const now = found.join();
      if (now !== drawn) {
        if (drawn) hop = 1;
        drawn = now;
        draw(found);
        picture.needsUpdate = true;
      }
      hop *= Math.exp(-3 * dt);
      size += ((open ? 1 : 0) - size) * (1 - Math.exp(-7 * dt));
      mesh.visible = size > 0.02;
      // Further away it is drawn larger, so that it can be read from the other end of the bough.
      const wide = clamp(p.distanceTo(eye) * 0.19, 1.9, 5.2) * size * (1 + 0.25 * hop * Math.abs(Math.sin(time * 9)) + (found.every(Boolean) ? 0.06 * Math.sin(time * 6) : 0));
      mesh.position.copy(p).add(vec(0, Math.sin(time * 1.7) * 0.05, 0));
      mesh.scale.setScalar(Math.max(wide, 0.001));
    },
  };

  function draw(found: boolean[]): void {
    pen.clearRect(0, 0, WIDE, HIGH);
    pen.fillStyle = PAPER;
    pen.beginPath();
    pen.roundRect(10, 10, WIDE - 20, 218, 96);
    pen.fill();
    pen.beginPath(); // the tail points at whoever is asking
    pen.moveTo(WIDE / 2 - 34, 222);
    pen.quadraticCurveTo(WIDE / 2 - 4, 250, WIDE / 2, 298);
    pen.quadraticCurveTo(WIDE / 2 + 12, 250, WIDE / 2 + 38, 222);
    pen.fill();
    found.forEach((it, i) => (it ? button(110 + i * 146, 119, 58, SUGAR[i]!) : missing(110 + i * 146, 119, 58, hints[i]!)));
  }

  function button(x: number, y: number, r: number, [colour, dark]: [string, string]): void {
    disc(x, y, r, dark);
    disc(x, y, r - 7, colour);
    pen.strokeStyle = dark;
    pen.lineWidth = 5;
    pen.beginPath();
    pen.arc(x, y, r * 0.62, 0, Math.PI * 2);
    pen.stroke();
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) disc(x + dx * 11, y + dy * 11, 6.5, dark);
    pen.globalAlpha = 0.5;
    disc(x - r * 0.42, y - r * 0.5, 9, '#fff');
    pen.globalAlpha = 1;
  }

  function missing(x: number, y: number, r: number, hint: Hint): void {
    pen.strokeStyle = INK;
    pen.lineWidth = 9;
    pen.lineCap = 'round';
    pen.setLineDash([15, 17]);
    pen.beginPath();
    pen.arc(x, y, r - 4, 0, Math.PI * 2);
    pen.stroke();
    pen.setLineDash([]);
    if (hint === 'snow') { // a heap of snow
      pen.fillStyle = '#8fb2d2';
      pen.beginPath();
      pen.moveTo(x - 36, y + 22);
      pen.bezierCurveTo(x - 30, y - 14, x - 10, y - 26, x + 2, y - 24);
      pen.bezierCurveTo(x + 18, y - 24, x + 32, y - 8, x + 36, y + 22);
      pen.closePath();
      pen.fill();
    }
    if (hint === 'dark') { // a pine cone
      pen.fillStyle = INK;
      for (let row = 0; row < 5; row++) {
        const n = [1, 2, 3, 2, 1][row]!;
        for (let k = 0; k < n; k++) {
          pen.beginPath();
          pen.ellipse(x + (k - (n - 1) / 2) * 18, y - 28 + row * 14, 10, 8, 0, 0, Math.PI * 2);
          pen.fill();
        }
      }
    }
  }

  function disc(x: number, y: number, r: number, colour: string): void {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
    pen.fill();
  }
}
