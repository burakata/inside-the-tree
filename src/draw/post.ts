// The last steps of the picture: glow round lights, soft focus far away, colour like on film.
import * as THREE from 'three';
import { air } from './shade.ts';

export type Post = { target: THREE.WebGLRenderTarget; size(wide: number, high: number): void; rush: { value: number }; finish(camera: THREE.PerspectiveCamera): void }; // rush: how much the edge of the picture streams past, from 0 to 1

const LEVELS = 6;
const COMMON = 'varying vec2 vUv; uniform sampler2D uPicture; uniform vec2 uPixel;';

export function createPost(renderer: THREE.WebGLRenderer): Post {
  const corner = new THREE.BufferGeometry(); // one triangle that covers the whole picture
  corner.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cover = new THREE.Mesh(corner), scene = new THREE.Scene(), flat = new THREE.Camera();
  cover.frustumCulled = false;
  scene.add(cover);

  const step = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: COMMON + fragmentShader,
    uniforms: { uPicture: { value: null }, uPixel: { value: new THREE.Vector2() }, ...uniforms },
    depthTest: false,
    depthWrite: false,
  });
  const run = (material: THREE.ShaderMaterial, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget | null) => {
    material.uniforms.uPicture!.value = from.texture;
    material.uniforms.uPixel!.value.set(1 / from.width, 1 / from.height);
    cover.material = material;
    renderer.setRenderTarget(to);
    renderer.render(scene, flat);
  };

  // Half the size. In the first step a single very bright point counts less, so that nothing sparkles.
  const shrink = step(/* glsl */ `
    uniform float uFirst;
    vec3 at(vec2 o) { return min(texture2D(uPicture, vUv + o * uPixel).rgb, vec3(24.0)); }
    float weight(vec3 c) { return mix(1.0, 1.0 / (1.0 + max(c.r, max(c.g, c.b))), uFirst); }
    void main() {
      vec3 a = at(vec2(-1.0, -1.0)), b = at(vec2(1.0, -1.0)), c = at(vec2(-1.0, 1.0)), d = at(vec2(1.0, 1.0)), e = at(vec2(0.0));
      float A = weight(a), B = weight(b), C = weight(c), D = weight(d), E = weight(e) * 1.5;
      gl_FragColor = vec4((a * A + b * B + c * C + d * D + e * E) / (A + B + C + D + E), 1.0);
    }`, { uFirst: { value: 0 } });

  // Back up again, adding every size to the next.
  const grow = step(/* glsl */ `
    uniform sampler2D uOwn;
    void main() {
      vec3 c = texture2D(uPicture, vUv).rgb * 4.0;
      for (int i = 0; i < 4; i++) {
        vec2 o = i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(-1.0, 0.0) : i == 2 ? vec2(0.0, 1.0) : vec2(0.0, -1.0);
        c += texture2D(uPicture, vUv + o * uPixel).rgb * 2.0 + texture2D(uPicture, vUv + (o + o.yx * vec2(1.0, -1.0)) * uPixel).rgb;
      }
      gl_FragColor = vec4(texture2D(uOwn, vUv).rgb + c / 16.0 * 0.9, 1.0);
    }`, { uOwn: { value: null } });

  const rush = { value: 0 }, last = step(/* glsl */ `
    uniform sampler2D uHalf, uQuarter, uGlow, uDepth;
    uniform float uTime, uNear, uFar, uRush;
    float distanceAt(vec2 u) { return uNear * uFar / (uFar - texture2D(uDepth, u).r * (uFar - uNear)); }
    // Keeps the hue of bright lights: a red bulb stays red instead of turning white.
    vec3 curve(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    vec3 film(vec3 x) {
      x *= 0.95;
      float m = max(max(x.r, x.g), max(x.b, 1e-4));
      return mix(curve(x), mix(x / m, vec3(1.0), smoothstep(2.5, 14.0, m) * 0.75) * curve(vec3(m)).r, 0.62);
    }
    // Smooths the edges of the finished picture (FXAA): finds the way an edge runs from the brightness of four neighbours, and
    // mixes along it. Drawing everything with two samples in every pixel looks alike and takes a quarter of the whole time.
    vec3 at(vec2 u) { vec3 c = texture2D(uPicture, u).rgb; return c / (1.0 + max(c.r, max(c.g, c.b))); } // so that a bright light does not outweigh the rest
    float bright(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
    vec3 smoothed(vec2 u) {
      float a = bright(at(u + vec2(-0.5, -0.5) * uPixel)), b = bright(at(u + vec2(0.5, -0.5) * uPixel)), c = bright(at(u + vec2(-0.5, 0.5) * uPixel)), d = bright(at(u + vec2(0.5, 0.5) * uPixel));
      vec3 own = at(u);
      float least = min(bright(own), min(min(a, b), min(c, d))), most = max(bright(own), max(max(a, b), max(c, d)));
      vec2 along = vec2(c + d - a - b, a + c - b - d);
      along = clamp(along / (min(abs(along.x), abs(along.y)) + max((a + b + c + d) * 0.03, 0.004)), -6.0, 6.0) * uPixel;
      vec3 close = 0.5 * (at(u - along / 6.0) + at(u + along / 6.0)), wide = close * 0.5 + 0.25 * (at(u - along * 0.5) + at(u + along * 0.5));
      float k = bright(wide);
      vec3 mixed = k < least || k > most ? close : wide;
      return mixed / max(1.0 - max(mixed.r, max(mixed.g, mixed.b)), 0.001);
    }
    void main() {
      vec2 middle = vUv - 0.5;
      float edge = dot(middle, middle), away = distanceAt(vUv);
      vec3 c = smoothed(vUv);
      if (uRush > 0.01) {
        float much = uRush * smoothstep(0.02, 0.34, edge);
        for (int i = 1; i < 7; i++) c += min(texture2D(uHalf, vUv - middle * float(i) * 0.017 * much).rgb, vec3(6.0)) * much;
        c /= 1.0 + 6.0 * much;
      }
      float soft = max(smoothstep(34.0, 130.0, away) * 0.8, smoothstep(3.0, 1.2, away));
      vec3 half1 = texture2D(uHalf, vUv).rgb, quarter = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        vec2 o = i == 0 ? vec2(0.9, 0.4) : i == 1 ? vec2(-0.4, 0.9) : i == 2 ? vec2(-0.9, -0.4) : vec2(0.4, -0.9);
        quarter += texture2D(uQuarter, vUv + o * uPixel * 4.0).rgb * 0.25;
      }
      c = mix(c, mix(half1, quarter, smoothstep(0.45, 1.0, soft)), smoothstep(0.0, 0.55, soft));
      c += texture2D(uGlow, vUv).rgb * 0.080;
      c = film(max(vec3(0.0), c - vec3(0.0060, 0.0068, 0.0084)) * 1.28);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.24);
      float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(grey), c, 1.14);
      c = mix(c, c * vec3(0.90, 0.98, 1.10), (1.0 - smoothstep(0.0, 0.35, grey)) * 0.6);
      c *= 1.0 - smoothstep(0.12, 0.75, edge * 1.25) * 0.55;
      c = pow(c, vec3(1.0 / 2.2));
      c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 91.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014;
      gl_FragColor = vec4(c, 1.0);
    }`, { uHalf: { value: null }, uQuarter: { value: null }, uGlow: { value: null }, uDepth: { value: null }, uRush: rush, uTime: air.uTime, uNear: { value: 0.1 }, uFar: { value: 100 } });

  for (const material of [shrink, grow, last]) { // asked for now, so that they are ready for the first picture
    cover.material = material;
    renderer.compile(scene, flat);
  }

  const light = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' as const, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  let down: THREE.WebGLRenderTarget[] = [], up: THREE.WebGLRenderTarget[] = [];
  const post: Post = {
    target: new THREE.WebGLRenderTarget(1, 1),
    rush,
    size(wide, high) {
      post.target.depthTexture?.dispose();
      for (const old of [post.target, ...down, ...up]) old.dispose();
      post.target = new THREE.WebGLRenderTarget(wide, high, { ...light, depthTexture: new THREE.DepthTexture(wide, high, THREE.UnsignedIntType) });
      const sizes = Array.from({ length: LEVELS }, (_, i) => [Math.max(2, wide >> (i + 1)), Math.max(2, high >> (i + 1))] as const);
      const make = () => sizes.map(([w, h]) => new THREE.WebGLRenderTarget(w, h, { ...light, depthBuffer: false }));
      down = make();
      up = make();
    },
    finish(camera) {
      down.forEach((to, i) => {
        shrink.uniforms.uFirst!.value = i ? 0 : 1;
        run(shrink, down[i - 1] ?? post.target, to);
      });
      for (let i = LEVELS - 2; i >= 0; i--) {
        grow.uniforms.uOwn!.value = down[i]!.texture;
        run(grow, i === LEVELS - 2 ? down[i + 1]! : up[i + 1]!, up[i]!);
      }
      const set = (name: string, value: unknown) => { last.uniforms[name]!.value = value; };
      set('uHalf', down[0]!.texture);
      set('uQuarter', down[1]!.texture);
      set('uGlow', up[0]!.texture);
      set('uDepth', post.target.depthTexture);
      set('uNear', camera.near);
      set('uFar', camera.far);
      run(last, post.target, null);
    },
  };
  return post;
}
