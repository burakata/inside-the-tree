// A small room behind a door, with somebody in it. Its parts move, each as one, and all of it is still drawn in one piece: what
// costs the time is the number of pieces. It has a lamp of its own, so nothing in it waits for the light of the neighbourhood.
import * as THREE from 'three';
import { AIR, air, uNoise } from './shade.ts';
import { join, vec } from './shapes.ts';

type Three = readonly [x: number, y: number, z: number];
export type Pose = (part: number, at: Three, turn?: Three, size?: number | Three) => void; // where a part stands, how it is turned and how large it is
export type Puppets = {
  mesh: THREE.Mesh;
  pose: Pose;
  on: { value: number }; // how brightly the lamp in the room burns
  lamp: THREE.Vector3; // the light that falls on the outside from bulbs and windows
};

/** `parts`: shapes made with `part` of felt.ts, whose uv says how much they gloss (y) and how much they shine by themselves (x). The first is the door, which is seen from outside. `hangs`: where the room's lamp is. */
export function createPuppets(parts: THREE.BufferGeometry[], hangs: THREE.Vector3): Puppets {
  const whole = join(parts), spots = parts.map(() => new THREE.Matrix4()), on = { value: 0 }, lamp = vec();
  whole.setAttribute('aPart', new THREE.Float32BufferAttribute(parts.flatMap((g, i) => new Array<number>(g.attributes.position!.count).fill(i)), 1)); // only now, because joining makes one of corners that are alike
  whole.boundingSphere = new THREE.Sphere(vec(0, 1.3, 0.2), 2.6);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise, uParts: { value: spots }, uOn: on, uLamp: { value: lamp }, uHangs: { value: hangs } },
    defines: { PARTS: parts.length },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform mat4 uParts[PARTS];
      attribute vec3 color;
      attribute float aPart;
      varying vec3 vP, vN, vIn, vNIn, vColour;
      varying vec2 vMore;
      varying float vDoor;
      void main() {
        mat4 part = uParts[int(aPart + 0.5)];
        vec4 at = part * vec4(position, 1.0), w = modelMatrix * at;
        vIn = at.xyz;
        vNIn = mat3(part) * normal;
        vP = w.xyz;
        vN = mat3(modelMatrix) * vNIn;
        vColour = color;
        vMore = uv;
        vDoor = aPart < 0.5 ? 1.0 : 0.0;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${AIR}
      uniform sampler2D uNoise;
      uniform float uOn;
      uniform vec3 uLamp, uHangs;
      varying vec3 vP, vN, vIn, vNIn, vColour;
      varying vec2 vMore;
      varying float vDoor;
      void main() {
        vec3 v = normalize(uEye - vP), n = normalize(vN), m = normalize(vNIn);
        float side = dot(n, v) < 0.0 ? -1.0 : 1.0;
        n *= side;
        m *= side;
        float gloss = vMore.y, wool = texture2D(uNoise, vIn.xy * 1.9 + vIn.z * 1.3).b;
        vec3 c = vColour * mix(0.84 + 0.3 * wool, 1.0, step(0.05, gloss));
        // Inside: the lamp, what comes back from the walls, and a little from the front, where the eye is.
        vec3 d = uHangs - vIn;
        float q = dot(d, d), k = max(dot(m, d) / sqrt(q + 0.01) * 0.7 + 0.3, 0.0) / (0.45 + 0.75 * q);
        float low = 0.62 + 0.38 * smoothstep(0.25, 0.8, vIn.y), out1 = max(vDoor * step(0.0, vIn.z - 0.8), smoothstep(0.92, 1.05, vIn.z)); // out1: 1 for what is outside the room
        vec3 room = (vec3(1.0, 0.70, 0.40) * k * 1.15 + vec3(0.34, 0.215, 0.13) * low + vec3(0.30, 0.24, 0.18) * max(m.z, 0.0)) * uOn;
        // Outside: the night, the bulbs near it and the star.
        vec3 night1 = night(n) + uLamp * (0.75 + 0.25 * n.y) + starlight(vP, n, 0.3);
        vec3 light = mix(room, night1 + room * 0.3, out1);
        vec3 o = c * light + c * vMore.x * 4.0 * max(uOn, 0.35);
        o += gloss * pow(max(dot(reflect(-v, n), normalize(uEye + vec3(0.0, 3.0, 0.0) - vP)), 0.0), 24.0) * 0.5 * light;
        o += (c + 0.05) * pow(1.0 - max(dot(n, v), 0.0), 2.5) * light * 0.5;
        gl_FragColor = vec4(throughAir(o, vP), 1.0);
      }`,
  });
  const place = vec(), quarter = new THREE.Quaternion(), turned = new THREE.Euler(), scale = vec();
  return {
    mesh: new THREE.Mesh(whole, material),
    on,
    lamp,
    pose(i, [x, y, z], turn = [0, 0, 0], size = 1) {
      if (typeof size === 'number') scale.setScalar(Math.max(size, 0.0001));
      else scale.set(...size);
      spots[i]!.compose(place.set(x, y, z), quarter.setFromEuler(turned.set(...turn)), scale);
    },
  };
}
