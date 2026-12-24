// Glow, soft focus and colour, all from one chain of ever smaller pictures.
import * as THREE from 'three';
export function createPost(renderer) {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cam = new THREE.Camera(), quad = new THREE.Mesh(tri), scene = new THREE.Scene(); quad.frustumCulled = false; scene.add(quad);
  const VS = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const down = mat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(vec2 o) { vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(24.0)); return c; } float w(vec3 c) { return mix(1.0, 1.0 / (1.0 + max(c.r, max(c.g, c.b))), first); }
    void main() { vec3 a = g(vec2(-1, -1)), b = g(vec2(1, -1)), c = g(vec2(-1, 1)), d = g(vec2(1, 1)), e = g(vec2(0)); float A = w(a), B = w(b), C = w(c), D = w(d), E = w(e) * 1.5; gl_FragColor = vec4((a * A + b * B + c * C + d * D + e * E) / (A + B + C + D + E), 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const up = mat(`varying vec2 vUv; uniform sampler2D t, own; uniform vec2 px; uniform float k; void main() { vec3 c = texture2D(t, vUv).rgb * 4.0; for (int i = 0; i < 4; i++) { vec2 o = i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1); c += texture2D(t, vUv + o * px).rgb * 2.0; c += texture2D(t, vUv + (o + o.yx * vec2(1, -1)) * px).rgb; } gl_FragColor = vec4(texture2D(own, vUv).rgb + c / 16.0 * k, 1.0); }`, { t: { value: null }, own: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.9 } });
  const last = mat(/* glsl */`varying vec2 vUv; uniform sampler2D t, d0, d1, glow, depth; uniform float uTime, near, far, speed, warm, fade, aspect; uniform vec2 px;
    float dist(vec2 u) { float z = texture2D(depth, u).r; return near * far / (far - z * (far - near)); }
    vec3 film(vec3 x) { x *= 0.92; vec3 a = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); float m = max(max(x.r, x.g), max(x.b, 1e-4)), k = clamp((m * (2.51 * m + 0.03)) / (m * (2.43 * m + 0.59) + 0.14), 0.0, 1.0); return mix(a, mix(x / m, vec3(1.0), smoothstep(2.5, 14.0, m) * 0.75) * k, 0.62); }
    void main() {
      vec2 c = vUv - 0.5; float edge = dot(c, c); vec2 u = vUv;
      vec3 s = texture2D(t, u).rgb; if (speed > 0.01) { vec3 q = s; for (int i = 1; i < 6; i++) q += texture2D(t, u - c * float(i) * 0.014 * speed * smoothstep(0.02, 0.35, edge)).rgb; s = q / 6.0; }
      float z = dist(u), a = max(smoothstep(24.0, 95.0, z) * 0.85, smoothstep(3.4, 1.3, z)); vec3 b0 = texture2D(d0, u).rgb, b1 = (texture2D(d1, u + px * vec2(0.9, 0.4)).rgb + texture2D(d1, u + px * vec2(-0.4, 0.9)).rgb + texture2D(d1, u + px * vec2(-0.9, -0.4)).rgb + texture2D(d1, u + px * vec2(0.4, -0.9)).rgb + texture2D(d1, u).rgb) * 0.2;
      s = mix(s, mix(b0, b1, smoothstep(0.45, 1.0, a)), smoothstep(0.0, 0.55, a));
      s += texture2D(glow, u).rgb * 0.092; s = max(vec3(0.0), s - vec3(0.0075, 0.0085, 0.0105)) * 1.05; s = mix(s, s * vec3(1.05, 1.0, 0.94), warm); s = film(s * 1.18); s = mix(s, s * s * (3.0 - 2.0 * s), 0.22);
      float l = dot(s, vec3(0.2126, 0.7152, 0.0722)); s = mix(vec3(l), s, 1.12); s = mix(s, s * vec3(0.90, 0.98, 1.10), (1.0 - smoothstep(0.0, 0.35, l)) * 0.6);
      s *= 1.0 - smoothstep(0.12, 0.75, edge * 1.25) * 0.62; s = pow(s, vec3(1.0 / 2.2)); s += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 91.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018;
      gl_FragColor = vec4(s * fade, 1.0); }`,
    { t: { value: null }, d0: { value: null }, d1: { value: null }, glow: { value: null }, depth: { value: null }, uTime: { value: 0 }, near: { value: 0.2 }, far: { value: 400 }, speed: { value: 0 }, warm: { value: 0 }, fade: { value: 1 }, aspect: { value: 1 }, px: { value: new THREE.Vector2() } });
  let main = null, D = [], U = [];
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  return { last, get target() { return main; },
    size(w, h, samples) { main?.dispose(); main?.depthTexture?.dispose(); D.concat(U).forEach((t) => t.dispose()); const small = !/half/.test(location.search), o = { type: small ? THREE.UnsignedInt101111Type : THREE.HalfFloatType, ...(small ? { format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' } : {}), magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
      main = new THREE.WebGLRenderTarget(w, h, { ...o, samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); D = []; U = [];
      for (let i = 0; i < 6; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); D.push(new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: false })); U.push(new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: false })); } },
    render() { let from = main; D.forEach((t, i) => { down.uniforms.t.value = from.texture; down.uniforms.px.value.set(1 / from.width, 1 / from.height); down.uniforms.first.value = i ? 0 : 1; pass(down, t); from = t; });
      for (let i = D.length - 2; i >= 0; i--) { const s = i === D.length - 2 ? D[i + 1] : U[i + 1]; up.uniforms.t.value = s.texture; up.uniforms.own.value = D[i].texture; up.uniforms.px.value.set(1 / s.width, 1 / s.height); pass(up, U[i]); }
      const l = last.uniforms; l.t.value = main.texture; l.depth.value = main.depthTexture; l.d0.value = D[0].texture; l.d1.value = D[1].texture; l.px.value.set(1 / D[1].width, 1 / D[1].height); l.glow.value = U[0].texture; pass(last, null); } };
}
