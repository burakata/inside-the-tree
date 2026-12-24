// Throwaway trial. Light and air shared by everything in the scene.
import * as THREE from 'three';
export const G = { uTime: { value: 0 }, uPow: { value: 1 }, uFront: { value: -12 }, uWarm: { value: 0 }, uStar: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() } };

// A tile of noise: r broad, g middle, b fine, a very fine
export const noise = (() => {
  const N = 256, d = new Uint8Array(N * N * 4), layer = (per, seed) => { const v = new Float32Array(per * per); let s = seed; for (let i = 0; i < v.length; i++) { s = (s * 16807) % 2147483647; v[i] = (s & 0xffff) / 0xffff; }
    return (x, y) => { const fx = x * per, fy = y * per, x0 = Math.floor(fx), y0 = Math.floor(fy), sx = fx - x0, sy = fy - y0, u = sx * sx * (3 - 2 * sx), w = sy * sy * (3 - 2 * sy), q = (i, j) => v[(j % per) * per + (i % per)]; return (q(x0, y0) * (1 - u) + q(x0 + 1, y0) * u) * (1 - w) + (q(x0, y0 + 1) * (1 - u) + q(x0 + 1, y0 + 1) * u) * w; }; };
  const L = [4, 8, 16, 32, 64, 128].map((p, i) => layer(p, 91 + i * 77));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = L.map((f) => f(x / N, y / N)), o = (y * N + x) * 4; d[o] = 255 * (q[0] * 0.55 + q[1] * 0.3 + q[2] * 0.15); d[o + 1] = 255 * (q[2] * 0.55 + q[3] * 0.45); d[o + 2] = 255 * (q[3] * 0.4 + q[4] * 0.6); d[o + 3] = 255 * q[5]; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();

export const AIR = /* glsl */`
uniform float uTime, uPow, uFront, uWarm; uniform vec3 uStar, uEye;
vec3 fogColour(vec3 v) { float h = v.y * 0.5 + 0.5; vec3 c = mix(vec3(0.004, 0.012, 0.030), vec3(0.020, 0.052, 0.105), smoothstep(0.1, 0.95, h)); return c * 0.72 + uWarm * mix(vec3(0.030, 0.012, 0.005), vec3(0.016, 0.012, 0.016), h); }
vec3 fogged(vec3 c, vec3 p) { vec3 v = p - uEye; float d = length(v); return mix(c, fogColour(v / d), 1.0 - exp(-pow(d * 0.0125, 1.45))); }
vec3 sky(vec3 n) { return mix(vec3(0.020, 0.034, 0.060), vec3(0.075, 0.125, 0.215), n.y * 0.5 + 0.5) + vec3(0.12, 0.19, 0.33) * pow(max(dot(n, normalize(vec3(-0.45, 0.75, 0.48))), 0.0), 1.5) + uWarm * vec3(0.10, 0.060, 0.034); }
vec3 lantern(vec3 p, vec3 n, float soft) { vec3 d = uStar - p; float q = dot(d, d) + 0.35; float k = max(dot(n, d) / sqrt(q) * (1.0 - soft) + soft, 0.0); return vec3(1.0, 0.60, 0.25) * uPow * k * 6.4 / (1.9 + q) * smoothstep(420.0, 0.0, q); }
float seen(vec3 p) { vec3 ab = uStar + vec3(0.0, 0.3, 0.0) - uEye; float t = clamp(dot(p - uEye, ab) / dot(ab, ab), 0.0, 1.0); float k = t < 0.90 ? smoothstep(0.75, 1.55, distance(p, uEye + ab * t)) : 1.0; return min(k, smoothstep(1.0, 3.2, distance(p, uEye))); }
bool cut(float k, vec2 f) { return k < fract(52.9829189 * fract(dot(f, vec2(0.06711056, 0.00583715)))); }
float lit(float s) { return smoothstep(-1.2, 1.2, uFront - s); }
`;

export const LOD = { k: 1, q: 1 };
// Fir needles: lit per corner, because a needle is thinner than a pixel or two
export function needles(near) {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uWide: { value: 1 } }, side: THREE.DoubleSide, defines: near ? { NEAR: 1 } : {},
    vertexShader: AIR + /* glsl */`
      attribute float aTip; attribute vec3 aOff; uniform float uWide; attribute vec3 iBase, iAct, iDir; attribute vec3 iMisc; varying vec3 vC; varying float vCut;
      void main() {
        vec4 w = modelMatrix * instanceMatrix * vec4(position + aOff * (aTip < 0.1 ? min(uWide, 1.4) : uWide), 1.0); float far = position.z;
        w.xyz += vec3(sin(uTime * 0.9 + iMisc.y * 6.3 + w.x * 0.2), 0.7 * sin(uTime * 0.7 + iMisc.y * 11.0), cos(uTime * 0.8 + iMisc.y * 8.0)) * 0.09 * far * far;
        vec3 n = normalize(mat3(instanceMatrix) * normal), p = w.xyz;
        vec3 push = p - uStar; float near = dot(push, push); w.xyz += normalize(push + vec3(0.0, 0.01, 0.0)) * 0.22 * smoothstep(3.2, 0.2, near) * far;
        vec3 colour = mix(vec3(0.010, 0.040, 0.030), mix(vec3(0.045, 0.165, 0.075), vec3(0.030, 0.140, 0.105), iMisc.y), aTip);
        float frost = iMisc.z * smoothstep(0.1, 0.9, n.y) * smoothstep(0.25, 1.0, aTip); colour = mix(colour, vec3(0.50, 0.60, 0.72), frost);
        float shade = mix(0.38, 1.0, smoothstep(0.0, 0.7, aTip));
        vec3 L = sky(n) + iBase * (0.45 + 0.55 * max(n.y, 0.0)) + iAct * lit(iMisc.x) * (0.36 + 0.64 * max(dot(n, iDir), 0.0)) + lantern(p, n, 0.5) * 1.25;
        vec3 v = normalize(uEye - p); L += (iAct * lit(iMisc.x) + iBase) * 0.55 * pow(max(dot(-v, iDir), 0.0), 3.0);
        vC = fogged(colour * L * shade * 1.55, p); vCut = 1.0;
        #ifdef NEAR
          vec3 ab = uStar + vec3(0.0, 0.5, 0.0) - uEye; float t = clamp(dot(p - uEye, ab) / dot(ab, ab), 0.0, 1.0); float d = distance(p, uEye + ab * t);
          vCut = t < 0.96 ? smoothstep(0.55, 1.7, d) : 1.0; vCut = min(vCut, smoothstep(0.7, 2.4, distance(p, uEye)));
        #endif
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`varying vec3 vC; varying float vCut; void main() {
      #ifdef NEAR
        if (vCut < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
      #endif
      gl_FragColor = vec4(vC, 1.0); }` });
}

// Everything solid. kind: BARK, SNOW, WOOD, CANDY, PLAIN. Light from bulbs is baked into the corners.
export function solid(kind, extra = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uNoise: { value: noise }, ...extra }, defines: { [kind]: 1 },
    vertexShader: /* glsl */`
      attribute vec3 aBase, aAct, color; attribute float aS; varying vec3 vP, vN, vBase, vAct, vK; varying vec2 vUv; varying float vS;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; vBase = aBase; vAct = aAct; vS = aS; vUv = uv; vK = color; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: AIR + /* glsl */`
      uniform sampler2D uNoise; varying vec3 vP, vN, vBase, vAct, vK; varying vec2 vUv; varying float vS;
      vec3 bump(vec3 n, float h, float k) { vec3 dx = dFdx(vP), dy = dFdy(vP); vec3 a = cross(dy, n), b = cross(n, dx); float det = dot(dx, a); vec3 g = sign(det) * (dFdx(h) * a + dFdy(h) * b); return normalize(abs(det) * n - k * g); }
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        #if defined(CANDY) || defined(PLAIN) || defined(WOOD)
          if (cut(seen(vP), gl_FragCoord.xy)) discard;
        #endif
        vec3 n = normalize(vN), v = normalize(uEye - vP), c = vK; float soft = 0.22, gloss = 0.0, away = distance(vP, uEye);
        #if defined(BARK) || defined(WOOD)
          #ifdef BARK
            vec4 a = texture2D(uNoise, vUv * vec2(0.16, 0.030)), b = texture2D(uNoise, vUv * vec2(0.55, 0.075) + a.rg * 0.06);
            float ridge = 1.0 - abs(b.r * 2.0 - 1.0), h = ridge * 0.6 + b.b * 0.25 + a.g * 0.3;
            c = mix(vec3(0.030, 0.016, 0.010), vec3(0.165, 0.085, 0.045), smoothstep(0.35, 1.05, h)); c = mix(c, vec3(0.07, 0.10, 0.06), smoothstep(0.62, 0.8, a.r) * 0.55);
            n = bump(n, h, 0.34 * smoothstep(60.0, 8.0, away)); c *= 0.55 + 0.6 * smoothstep(0.3, 0.9, h);
            float dust = smoothstep(0.35, 0.85, n.y + (b.g - 0.5) * 0.5); c = mix(c, vec3(0.42, 0.50, 0.62), dust * 0.75);
          #else
            vec4 a = texture2D(uNoise, vUv * vec2(0.9, 0.12) + vK.rg); c *= 0.62 + 0.75 * a.g; n = bump(n, a.g, 0.05 * smoothstep(40.0, 5.0, away));
          #endif
        #endif
        #ifdef SNOW
          vec4 a = texture2D(uNoise, vP.xz * 0.05); vec2 sp = vP.xz * 0.115 + vP.y * 0.06; float e0 = 0.012, h0 = texture2D(uNoise, sp).g + 0.25 * texture2D(uNoise, sp * 3.1).g, hx = texture2D(uNoise, sp + vec2(e0, 0.0)).g + 0.25 * texture2D(uNoise, (sp + vec2(e0, 0.0)) * 3.1).g, hz = texture2D(uNoise, sp + vec2(0.0, e0)).g + 0.25 * texture2D(uNoise, (sp + vec2(0.0, e0)) * 3.1).g; n = normalize(n - vec3(hx - h0, 0.0, hz - h0) * 1.5 * smoothstep(50.0, 8.0, away));
          c = vec3(0.70, 0.77, 0.86) * (0.86 + 0.2 * a.r); soft = 0.45;
        #endif
        #ifdef CANDY
          float t = fract(vUv.x * 7.0 + vUv.y); float e = fwidth(vUv.x * 7.0 + vUv.y); float r = smoothstep(0.0, e, t) - smoothstep(0.5, 0.5 + e, t); c = mix(vec3(0.80, 0.74, 0.68), vec3(0.55, 0.020, 0.020), r); gloss = 0.7; soft = 0.35;
        #endif
        #ifdef GOLD
          { vec3 r = reflect(-v, n); float k = smoothstep(-0.25, 0.75, r.y + 0.25 * sin(r.x * 5.0 + r.z * 3.0)); c = mix(vec3(0.30, 0.10, 0.015), vec3(1.0, 0.62, 0.20), k) * 1.5; c += vec3(1.0, 0.80, 0.45) * pow(max(0.0, sin(r.x * 4.0 + r.y * 2.0)), 8.0) * 1.3; gloss = 1.2; soft = 0.4; }
        #endif
        #ifdef PLAIN
          gloss = 0.25; soft = 0.3;
        #endif
        vec3 bulbs = vAct * lit(vS), L = sky(n) + vBase + bulbs; vec3 lamp = lantern(vP, n, soft);
        #ifdef SNOW
          lamp *= 0.62; L = L / (1.0 + max(L.r, max(L.g, L.b)) * 0.28);
        #endif
        #ifdef BARK
          L = L / (1.0 + max(L.r, max(L.g, L.b)) * 0.20);
        #endif
        L += lamp;
        vec3 o = c * L;
        #ifdef SNOW
          vec3 g3 = vP * 26.0, cell = floor(g3); float r0 = hash(cell); float tw = pow(max(0.0, sin(r0 * 120.0 + dot(v, vec3(31.0, 17.0, 23.0)) * 2.2 + uTime * 0.25)), 24.0) * step(0.86, r0) * smoothstep(26.0, 3.0, away) * smoothstep(0.5, 0.12, distance(fract(g3), vec3(0.5)));
          o += tw * (L * 5.0 + 0.10); o += (bulbs + vBase) * vec3(0.10, 0.045, 0.02);
        #endif
        if (gloss > 0.0) { vec3 d = normalize(uStar - vP), hv = normalize(d + v); float q = distance(uStar, vP); o += gloss * vec3(1.0, 0.75, 0.45) * pow(max(dot(n, hv), 0.0), 60.0) * 6.0 / (1.0 + q * q * 0.25) * uPow; float f = pow(1.0 - max(dot(n, v), 0.0), 4.0); o += gloss * f * (bulbs + vBase + sky(n)) * 0.6; }
        gl_FragColor = vec4(fogged(o, vP), 1.0);
      }` });
}
