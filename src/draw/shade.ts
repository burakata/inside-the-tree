// The air and the light everything in the tree shares, and the materials of all solid things.
import * as THREE from 'three';

export const LATER = 1000; // a `when` from here on is the rest of the tree, which lights up long after the neighbourhood
export const BY_RIDE = 5000; // a `when` from here on waits for the ride, and says how many metres down the garland
export const BY_ROOFS = 7000; // and from here on for a chimney: the first for 100, then the second, then the third
const MARKS = 4; // posts that throw a shadow at one time

// Values every material reads. main.ts and world.ts set them once in each frame.
export const air = {
  uTime: { value: 0 },
  uFront: { value: -10 }, // how far along the lights have come on
  uRide: { value: 0 }, // the same for the boughs beside the garland, whose lights come on when a ride passes them: from BY_RIDE on
  uRoofs: { value: new THREE.Vector3() }, // and the same for the light of each house whose chimney comes free
  uPower: { value: 1 }, // how brightly the star shines
  uStar: { value: new THREE.Vector3() },
  uEye: { value: new THREE.Vector3() },
  uPosts: { value: Array.from({ length: MARKS }, () => new THREE.Vector3(0, -999, 0)) },
  uTracks: { value: null as THREE.Texture | null },
  uGround: { value: 0 }, // height of the ground under the star
  uHigh: { value: [new THREE.Vector3(), new THREE.Vector3()] }, // the nearest two lights the robin has lit or that fall out of a door, and how they shine
  uHighColour: { value: [new THREE.Vector3(), new THREE.Vector3()] },
  uAside: { value: new THREE.Vector2() }, // the stretch of the main way whose string of bulbs is taken down while the view is with those who celebrate there
  uStrung: { value: 1 }, // and how much of it is there
  uPixels: { value: 800 }, // how many pixels high something one metre tall is, seen from one metre away
};

// A light that has come on by itself, and not with the neighbourhood. colour: of length 1.
export type Light = { p: THREE.Vector3; colour: THREE.Vector3; power: number };

/** The two of them that are strongest where the star is shine on everything round them, each only by as much as it is brighter than the third. So none of them comes on or goes out at once when another becomes one of the two. */
export function shineRound(lights: Light[]): void {
  const near = lights.map((light) => ({ ...light, power: light.power * THREE.MathUtils.smoothstep(-light.p.distanceTo(air.uStar.value), -24, 0) }))
    .filter(({ power }) => power > 0).sort((a, b) => b.power - a.power);
  air.uHigh.value.forEach((p, i) => {
    const one = near[i], colour = air.uHighColour.value[i]!.setScalar(0);
    if (!one) return;
    p.copy(one.p);
    colour.copy(one.colour).multiplyScalar(one.power - (near[2]?.power ?? 0));
  });
}

// Four layers of noise in one picture that repeats: r broad, g middle, b fine, a finest.
const noise = (() => {
  const SIZE = 256;
  const layer = (cells: number, seed: number) => {
    let s = seed;
    const value = Float32Array.from({ length: cells * cells }, () => ((s = (s * 16807) % 2147483647) & 0xffff) / 0xffff);
    const at = (i: number, j: number) => value[(j % cells) * cells + (i % cells)]!;
    return (x: number, y: number) => {
      const i = Math.floor(x * cells), j = Math.floor(y * cells), f = x * cells - i, g = y * cells - j;
      const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
      return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
    };
  };
  const layers = [4, 8, 16, 32, 64, 128].map((cells, i) => layer(cells, 91 + i * 77));
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [a, b, c, d, e, f] = layers.map((l) => l(x / SIZE, y / SIZE)) as [number, number, number, number, number, number];
      data.set([a * 0.55 + b * 0.3 + c * 0.15, c * 0.55 + d * 0.45, d * 0.4 + e * 0.6, f].map((k) => k * 255), (y * SIZE + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
})();
export const uNoise = { value: noise };

export const AIR = /* glsl */ `
  uniform float uTime, uFront, uRide, uPower, uPixels, uStrung;
  uniform vec2 uAside;
  uniform vec3 uStar, uEye, uRoofs, uHigh[2], uHighColour[2];
  // What the air looks like in a direction: dark below, blue moonlight above.
  vec3 airColour(vec3 way) {
    return mix(vec3(0.0035, 0.009, 0.022), vec3(0.015, 0.038, 0.076), smoothstep(0.1, 0.95, way.y * 0.5 + 0.5));
  }
  vec3 throughAir(vec3 c, vec3 p) {
    vec3 v = p - uEye;
    float d = length(v);
    return mix(c, airColour(v / d), 1.0 - exp(-pow(d * 0.0088, 1.5)));
  }
  // Light that is always there: a little from everywhere, and the moon from one side.
  const vec3 MOON = vec3(-0.451, 0.752, 0.481);
  vec3 night(vec3 n) {
    return mix(vec3(0.020, 0.034, 0.060), vec3(0.070, 0.118, 0.205), n.y * 0.5 + 0.5) + vec3(0.115, 0.185, 0.325) * pow(max(dot(n, MOON), 0.0), 1.5);
  }
  // Light from the star itself, and from what the robin has lit or a door lets out. soft: how much of it goes round corners.
  vec3 starlight(vec3 p, vec3 n, float soft) {
    vec3 d = uStar - p;
    float q = dot(d, d) + 0.35;
    float k = max(dot(n, d) / sqrt(q) * (1.0 - soft) + soft, 0.0);
    vec3 light = vec3(1.0, 0.60, 0.25) * uPower * k * 6.4 / (1.9 + q) * smoothstep(420.0, 0.0, q);
    for (int i = 0; i < 2; i++) if (uHighColour[i].r > 0.0) {
      d = uHigh[i] - p;
      q = dot(d, d) + 0.35;
      light += uHighColour[i] * max(dot(n, d) / sqrt(q) * (1.0 - soft) + soft, 0.0) * 17.0 / (12.0 + q) * smoothstep(240.0, 0.0, q);
    }
    return light;
  }
  // 0 for what stands between the eye and the star or touches the eye, 1 for everything else and for what the star stands beside.
  float clearOf(vec3 p) {
    vec3 line = uStar - uEye;
    float t = clamp(dot(p - uEye, line) / dot(line, line), 0.0, 1.0);
    return min(mix(smoothstep(0.5, 1.3, distance(p, uEye + line * t)), 1.0, smoothstep(0.7, 0.82, t)), smoothstep(0.5, 1.5, distance(p, uEye)));
  }
  // The same for what leans in over the way. Whatever of it covers the star is not drawn, also right in front of it. Nor is what the star has
  // left behind, once the eye comes to it: it would fill the picture.
  float clearOfLeaning(vec3 p) {
    vec3 line = uStar - uEye, to = p - uEye;
    float t = clamp(dot(to, line) / dot(line, line), 0.0, 1.0);
    vec3 off = (to - line * t) * vec3(1.0, 0.6, 1.0); // the star is taller than wide
    return mix(smoothstep(0.45, 0.9, length(off)), 1.0, smoothstep(0.93, 1.0, t)) * smoothstep(2.6, 4.4, length(to));
  }
  float frontOf(float when) {
    return when < ${BY_RIDE.toFixed(1)} ? uFront : when < ${BY_ROOFS.toFixed(1)} ? uRide : when < ${(BY_ROOFS + 100).toFixed(1)} ? uRoofs.x : when < ${(BY_ROOFS + 200).toFixed(1)} ? uRoofs.y : uRoofs.z;
  }
  float since(float when) { return frontOf(when) - when; } // how many metres ago its light has come on
  float lit(float when) { return smoothstep(-1.2, 1.2, since(when)); } // a bulb
  float strung(float when) { return when > uAside.x && when < uAside.y ? uStrung : 1.0; } // whether a bulb hangs there just now
  float reached(float when) { return smoothstep(-2.5, 4.5, since(when)); } // what it shines on: slower, or its light has a hard edge
`;

const VERTEX = /* glsl */ `
  ${AIR}
  attribute vec3 aAlways, aLater, color;
  attribute float aWhen;
  varying vec3 vP, vN, vLamps, vColour;
  varying vec2 vUv;
  #ifdef MIXED
    attribute float aKind;
    varying float vKind;
  #endif
  void main() {
    #ifdef MIXED
      vKind = aKind;
    #endif
    #ifdef USE_INSTANCING
      // Many of one shape, each pressed flat or long in its own way.
      mat3 own = mat3(instanceMatrix);
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vN = mat3(modelMatrix) * own * (normal / vec3(dot(own[0], own[0]), dot(own[1], own[1]), dot(own[2], own[2])));
    #else
      vec4 w = modelMatrix * vec4(position, 1.0);
      vN = mat3(modelMatrix) * normal;
    #endif
    vP = w.xyz;
    vLamps = aAlways + aLater * reached(aWhen); // here and not in the picture: between two corners that wait for different lights lies no time at all
    vUv = uv;
    vColour = color;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const COMMON = /* glsl */ `
  uniform sampler2D uNoise;
  varying vec3 vP, vN, vLamps, vColour;
  varying vec2 vUv;
  // Turns a surface by a height that is only painted on.
  vec3 bump(vec3 n, float h, float k) {
    vec3 dx = dFdx(vP), dy = dFdy(vP), a = cross(dy, n), b = cross(n, dx);
    float det = dot(dx, a);
    return normalize(abs(det) * n - k * sign(det) * (dFdx(h) * a + dFdy(h) * b));
  }
  // The small soft shadow right under the star.
  float underStar() {
    float below = max(uStar.y - 0.95 - vP.y, 0.0), away = distance(vP.xz, uStar.xz) / (0.62 + below * 0.25);
    return 1.0 - 0.72 * smoothstep(1.0, 0.1, away) * exp(-below * 0.55);
  }
  // Keeps many lamps together from burning out the colour.
  vec3 gentle(vec3 light, float k) { return light / (1.0 + max(light.r, max(light.g, light.b)) * k); }
`;

// Each material fills in: c its colour, n its surface, soft and gloss, and optionally keep (how much lamps are held back).
const MATERIALS = {
  bark: /* glsl */ `
    vec4 a = texture2D(uNoise, vUv * vec2(0.16, 0.030)), b = texture2D(uNoise, vUv * vec2(0.55, 0.075) + a.rg * 0.06);
    float ridge = 1.0 - abs(b.r * 2.0 - 1.0), h = ridge * 0.6 + b.b * 0.25 + a.g * 0.3;
    c = mix(vec3(0.030, 0.016, 0.010), vec3(0.165, 0.085, 0.045), smoothstep(0.35, 1.05, h));
    c = mix(c, vec3(0.07, 0.10, 0.06), smoothstep(0.62, 0.8, a.r) * 0.55);
    n = bump(n, h, 0.34 * smoothstep(60.0, 8.0, away));
    c *= 0.55 + 0.6 * smoothstep(0.3, 0.9, h);
    c = mix(c, vec3(0.42, 0.50, 0.62), smoothstep(0.35, 0.85, n.y + (b.g - 0.5) * 0.5) * 0.75);
    keep = 0.20;`,
  wood: /* glsl */ `
    vec4 a = texture2D(uNoise, vUv * vec2(0.9, 0.12) + vColour.rg);
    c *= 0.62 + 0.75 * a.g;
    n = bump(n, a.g, 0.05 * smoothstep(40.0, 5.0, away));`,
  // Baked: golden in the middle, darker towards the edge (uv runs from -1 to 1 over a biscuit), with crumbs and small holes.
  biscuit: /* glsl */ `
    vec4 a = texture2D(uNoise, vP.xz * 0.35 + vP.y * 0.31), b = texture2D(uNoise, (vP.xz + vP.yx * 0.7) * 1.6);
    float edge = max(abs(vUv.x), abs(vUv.y)), near = smoothstep(26.0, 6.0, away);
    vec2 cell = abs(fract(vUv * vec2(2.0, 1.5) + vec2(0.0, 0.25)) - 0.5);
    float hole = smoothstep(0.10, 0.055, length(cell)) * step(edge, 0.84) * near;
    c *= mix(1.12, 0.52, smoothstep(0.62, 1.04, edge + (a.g - 0.5) * 0.35)) * (0.74 + 0.36 * a.r + 0.26 * b.b) * (1.0 - 0.6 * hole);
    n = bump(n, b.b * 0.6 + b.a * 0.4 - hole * 1.4, 0.035 * near);
    soft = 0.3;
    keep = 0.16;`,
  icing: /* glsl */ `
    n = bump(n, texture2D(uNoise, vP.xz * 0.5 + vP.y * 0.4).g, 0.04 * smoothstep(20.0, 5.0, away));
    gloss = 0.35;
    soft = 0.42;
    keep = 0.25;`,
  candy: /* glsl */ `
    float t = fract(vUv.x * 7.0 + vUv.y), e = fwidth(vUv.x * 7.0 + vUv.y);
    c = mix(vec3(0.80, 0.74, 0.68), vec3(0.55, 0.020, 0.020), smoothstep(0.0, e, t) - smoothstep(0.5, 0.5 + e, t));
    gloss = 0.7;
    soft = 0.35;`,
  gold: /* glsl */ `
    vec3 r = reflect(-v, n);
    c = mix(vec3(0.30, 0.10, 0.015), vec3(1.0, 0.62, 0.20), smoothstep(-0.25, 0.75, r.y + 0.25 * sin(r.x * 5.0 + r.z * 3.0))) * 1.5;
    c += vec3(1.0, 0.80, 0.45) * pow(max(0.0, sin(r.x * 4.0 + r.y * 2.0)), 8.0) * 1.3;
    gloss = 1.2;
    soft = 0.4;`,
  plain: /* glsl */ `
    gloss = 0.25;
    soft = 0.3;`,
  snow: /* glsl */ `
    vec2 q = vP.xz * 0.115 + vP.y * 0.06;
    float e = 0.012, h = height(q), broad = texture2D(uNoise, vP.xz * 0.05).r;
    n = normalize(n - vec3(height(q + vec2(e, 0.0)) - h, 0.0, height(q + vec2(0.0, e)) - h) * 1.5 * smoothstep(50.0, 8.0, away));
    c = vec3(0.70, 0.77, 0.86) * (0.86 + 0.2 * broad);
    soft = 0.45;
    keep = 0.28;`,
};
export type Material = keyof typeof MATERIALS;

// What houses are made of. All of it is one material, or every house would be drawn in seven pieces, and it is their number
// that costs the time. Each corner says in `aKind` which of these it is. They are drawn in this order: walls and snow come last,
// so that the windows and the icing on the far side can be seen through a house that has faded.
export const KINDS = ['gold', 'candy', 'plain', 'icing', 'pane', 'biscuit', 'snow'] as const;

// A window with a light behind it. Candlelight: brightest low down, and never quite still.
const PANE = /* glsl */ `
  vec3 pane() {
    float awake = step(0.5, vColour.r), house = floor(vP.y * 0.4) + floor(atan(vP.z, vP.x) * 7.0);
    float flicker = 0.86 + 0.08 * sin(uTime * 2.1 + house * 2.7) + 0.06 * sin(uTime * 7.3 + house * 5.1);
    vec3 c = vColour * mix(0.5, flicker * mix(2.5, 1.15, smoothstep(0.1, 1.3, vUv.y)), awake);
    return mix(throughAir(c, vP), c, 0.45 * awake);
  }`;

// Only snow: what lies on it and what shines in it.
const SNOW_HELPERS = /* glsl */ `
  uniform sampler2D uTracks;
  uniform vec3 uPosts[${MARKS}];
  uniform float uGround;
  float height(vec2 q) { return texture2D(uNoise, q).g + 0.25 * texture2D(uNoise, q * 3.1).g; }
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1) * 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  // Footprints: red is how deep. The picture repeats, so only what is near the star is read.
  float track(vec2 q) { return texture2D(uTracks, q / TRACKS_WIDE).r; }
  // The long soft shadow of a post, thrown by the star's own light.
  float shadows() {
    float light = 1.0;
    vec2 to = vP.xz - uStar.xz;
    float far = length(to);
    for (int i = 0; i < ${MARKS}; i++) {
      vec2 post = uPosts[i].xz - uStar.xz;
      float along = dot(post, to) / max(far, 0.01), off = abs(post.x * to.y - post.y * to.x) / max(far, 0.01);
      float behind = far - along, wide = 0.10 + behind * 0.09;
      float dark = smoothstep(wide, 0.0, off) * smoothstep(-0.1, 0.35, behind) * step(0.0, along) * step(abs(uPosts[i].y - vP.y), 3.0);
      light *= 1.0 - dark * 0.8 / (1.0 + behind * 0.12);
    }
    return light;
  }`;

// What is see-through is drawn in this order: the fire after the window it lies upon, things that stand free after what may be seen
// behind them, light in the air after all of these.
export const FIRE = 1, FREE = 2, GLOWS = 3;

export const TRACKS_WIDE = 36; // metres covered by the picture of footprints

// How a thing gets out of the way: with a hole where the star is behind it, also right before the eye if it is `leaning` over the way, or whole, by `shown`.
const FADES = { hole: 'clearOf(vP) * uShown', whole: 'uShown', leaning: 'clearOfLeaning(vP)' };

export function solid(material: Material | 'mixed', { fades, bothSides = false, shown = { value: 1 } }: { fades?: keyof typeof FADES; bothSides?: boolean; shown?: { value: number } } = {}): THREE.ShaderMaterial {
  const mixed = material === 'mixed', is = (kind: (typeof KINDS)[number]) => `kind == ${KINDS.indexOf(kind)}`;
  // Code for one kind only: always there, never there, or asked for at every point.
  const only = (kind: Material, code: string) => (mixed ? `if (${is(kind as (typeof KINDS)[number])}) {${code}}` : material === kind ? `{${code}}` : '');
  const made = mixed ? KINDS.filter((kind) => kind !== 'pane').map((kind) => only(kind, MATERIALS[kind])).join(' else ') : `{${MATERIALS[material]}}`;
  return new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise, uShown: shown },
    defines: { TRACKS_WIDE: TRACKS_WIDE.toFixed(1), ...(mixed && { MIXED: 1 }) },
    transparent: !!fades,
    side: bothSides || mixed ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      ${AIR} ${COMMON} ${mixed || material === 'snow' ? SNOW_HELPERS : ''}
      uniform float uShown;
      ${mixed ? `varying float vKind; ${PANE}` : ''}
      void main() {
        ${mixed ? 'int kind = int(vKind + 0.5);' : ''}
        float alpha = ${fades ? FADES[fades] : '1.0'};
        ${mixed ? `if (${is('pane')}) alpha = uShown;` : ''}
        ${fades ? 'if (alpha < 0.01) discard;' : ''}
        vec3 n = normalize(vN), v = normalize(uEye - vP), c = vColour;
        ${mixed ? `if (!gl_FrontFacing && !(${is('snow')} || ${is('pane')})) discard;` : ''}
        ${bothSides || mixed ? 'if (!gl_FrontFacing) n = -n;' : ''}
        float soft = 0.22, gloss = 0.0, keep = 0.0, shade = 1.0, away = distance(vP, uEye);
        ${made}
        ${only('snow', /* glsl */ `
          vec2 from = abs(vP.xz - uStar.xz);
          if (max(from.x, from.y) < TRACKS_WIDE * 0.45 && abs(vP.y - uGround) < 2.5) {
            float e = 0.045, deep = track(vP.xz);
            n = normalize(n + vec3(track(vP.xz + vec2(e, 0.0)) - track(vP.xz - vec2(e, 0.0)), 0.0, track(vP.xz + vec2(0.0, e)) - track(vP.xz - vec2(0.0, e))) * 1.5);
            c *= mix(vec3(1.0), vec3(0.48, 0.55, 0.74), deep);
            shade = shadows() * underStar();
          }`)}
        vec3 lamps = vLamps, light = night(n) + lamps, own = starlight(vP, n, soft);
        if (keep > 0.0) light = gentle(light, keep);
        ${only('snow', 'own *= 0.62 * shade;')}
        light += own;
        ${only('snow', 'light *= mix(1.0, shade, 0.35);')}
        ${only('biscuit', 'light *= underStar();')}
        vec3 o = c * light;
        ${only('snow', /* glsl */ `
          vec3 grain = vP * 26.0;
          float r = hash(floor(grain));
          float glint = pow(max(0.0, sin(r * 120.0 + dot(v, vec3(31.0, 17.0, 23.0)) * 2.2 + uTime * 0.25)), 24.0) * step(0.86, r);
          o += glint * smoothstep(26.0, 3.0, away) * smoothstep(0.5, 0.12, distance(fract(grain), vec3(0.5))) * (light * 5.0 + 0.10);
          o += lamps * vec3(0.10, 0.045, 0.02);`)}
        if (gloss > 0.0) {
          vec3 d = uStar - vP;
          float q = dot(d, d);
          o += gloss * vec3(1.0, 0.75, 0.45) * pow(max(dot(n, normalize(normalize(d) + v)), 0.0), 60.0) * 6.0 / (1.0 + q * 0.25) * uPower;
          o += gloss * pow(1.0 - max(dot(n, v), 0.0), 4.0) * (lamps + night(n)) * 0.6;
        }
        gl_FragColor = vec4(${mixed ? `${is('pane')} ? pane() : ` : ''}throughAir(o, vP), alpha);
      }`,
  });
}
