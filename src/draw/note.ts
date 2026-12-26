// A piece of paper with a picture on it that always faces the eye. It says what other games would write.
import * as THREE from 'three';
import { GLOWS } from './shade.ts';

export const WIDE = 512, HIGH = 304, INK = '#6b4a33'; // of one picture. The paper leaves 10 free all round, and has its tail below 228
const PAPER = '#f4eee0';

export type Note = { mesh: THREE.Mesh; pen: CanvasRenderingContext2D; picture: { value: number }; drawn(): void }; // drawn: call it when something has been drawn

/** `pictures`: how many it has, one above the other on the canvas. `picture` says which one is shown. Its foot is where the mesh is, its width the scale. */
export function createNote(pictures = 1): Note {
  const canvas = document.createElement('canvas'), texture = new THREE.CanvasTexture(canvas), picture = { value: 0 };
  canvas.width = WIDE;
  canvas.height = HIGH * pictures;
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, HIGH / WIDE).translate(0, HIGH / WIDE / 2, 0), new THREE.ShaderMaterial({
    uniforms: { uPicture: { value: texture }, uShown: picture, uCount: { value: pictures } },
    transparent: true, // it still hides what is behind it, or the soft focus of the distance would blur it
    vertexShader: /* glsl */ `
      uniform float uShown, uCount;
      varying vec2 vUv;
      void main() {
        vUv = vec2(uv.x, 1.0 - (uShown + 1.0 - uv.y) / uCount);
        vec4 foot = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        gl_Position = projectionMatrix * (foot + vec4(position.xy * length(modelMatrix[0].xyz), 0.0, 0.0));
      }`,
    fragmentShader: 'uniform sampler2D uPicture; varying vec2 vUv; void main() { vec4 c = texture2D(uPicture, vUv); if (c.a < 0.3) discard; gl_FragColor = vec4(c.rgb * 0.7, c.a); }',
  }));
  mesh.renderOrder = GLOWS + 1;
  mesh.frustumCulled = false;
  return { mesh, pen: canvas.getContext('2d')!, picture, drawn: () => { texture.needsUpdate = true; } };
}

export const TAIL = HIGH - 238; // how much lower what is on the paper stands when the tail is on top

/** Empty paper, with a tail that points at whoever is meant: down, or `up`. `tail`: where along its width that is. */
export function paper(pen: CanvasRenderingContext2D, up = false, tail = 0.5): void {
  const x = WIDE * tail;
  pen.clearRect(0, 0, WIDE, HIGH);
  pen.save();
  if (up) {
    pen.translate(0, HIGH);
    pen.scale(1, -1);
  }
  pen.fillStyle = PAPER;
  pen.beginPath();
  pen.roundRect(10, 10, WIDE - 20, 218, 96);
  pen.fill();
  pen.beginPath();
  pen.moveTo(x - 34, 222);
  pen.quadraticCurveTo(x - 4, 250, x, 298);
  pen.quadraticCurveTo(x + 12, 250, x + 38, 222);
  pen.fill();
  pen.restore();
}
