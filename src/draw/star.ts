// The star: a soft, glowing biscuit of a star with a red hat, two feet and a small face.
import * as THREE from 'three';

export type StarFigure = { root: THREE.Group; tick(time: number): void };

const POINTS = 5, AROUND = 120, RINGS = 16, WAIST = 0.56, THICK = 0.4;

export function createStar(): StarFigure {
  const root = new THREE.Group(), body = new THREE.Group();
  const glow = glowing();
  const star = new THREE.Mesh(starShape(), glow);
  star.scale.setScalar(0.66);
  star.position.y = 0.94;
  const face = createFace();
  star.add(face.root, createHat());
  body.add(star, ...createLegs());
  root.add(body);
  return {
    root,
    tick(time) {
      glow.uniforms.uTime!.value = time;
      face.blink(time % 3.7 < 0.12);
      body.position.y = Math.sin(time * 2.2) * 0.02;
      body.rotation.z = Math.sin(time * 1.1) * 0.03;
    },
  };
}

// How far the outline is from the middle at each step round, with the points rounded off.
function outline(): number[] {
  const half = Math.PI / POINTS;
  const sharp = Array.from({ length: AROUND }, (_, i) => {
    const turn = (i / AROUND) * Math.PI * 2 % (2 * half);
    const from = turn > half ? 2 * half - turn : turn;
    return (WAIST * Math.sin(half)) / (Math.sin(from) + WAIST * Math.sin(half - from));
  });
  return sharp.map((_, i) => {
    let sum = 0, weight = 0;
    for (let j = -7; j <= 7; j++) {
      const w = Math.exp((-j * j) / 14);
      sum += sharp[(i + j + AROUND) % AROUND]! * w;
      weight += w;
    }
    return (sum / weight) * 1.04;
  });
}

// A front and a back cushion that share the outline.
function starShape(): THREE.BufferGeometry {
  const radius = outline(), position: number[] = [], index: number[] = [];
  for (const side of [1, -1]) {
    const first = position.length / 3;
    for (let ring = 0; ring <= RINGS; ring++) {
      const angle = (ring / RINGS) * (Math.PI / 2);
      for (let i = 0; i < AROUND; i++) {
        const turn = (i / AROUND) * Math.PI * 2 + Math.PI / 2, r = radius[i]! * Math.sin(angle);
        const flatter = 1 - 0.18 * (1 - radius[i]!) * Math.sin(angle); // between the points
        position.push(Math.cos(turn) * r, Math.sin(turn) * r, side * THICK * Math.cos(angle) * flatter);
        if (ring === RINGS) continue;
        const a = first + ring * AROUND + i, b = first + ring * AROUND + ((i + 1) % AROUND);
        if (side > 0) index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
        else index.push(a, b, a + AROUND, b, b + AROUND, a + AROUND);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  // The middle of a cushion is one spot made of many corners. Left alone, each faces its own way and it creases.
  const normal = shape.attributes.normal!;
  for (let i = 0; i < AROUND; i++) {
    normal.setXYZ(i, 0, 0, 1);
    normal.setXYZ(AROUND * (RINGS + 1) + i, 0, 0, -1);
  }
  return shape;
}

const VERTEX = /* glsl */ `
  varying vec3 vNormal, vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

// Lit from within: deep orange in the middle, a bright rim, one soft highlight.
function glowing(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormal, vWorld;
      void main() {
        vec3 n = normalize(vNormal), v = normalize(cameraPosition - vWorld);
        float facing = max(dot(n, v), 0.0);
        vec3 c = mix(vec3(1.0, 0.24, 0.02), vec3(1.0, 0.46, 0.06), pow(facing, 0.7));
        c += vec3(1.0, 0.55, 0.16) * pow(1.0 - facing, 2.6) * 0.7;
        float shine = max(dot(reflect(-v, n), normalize(vec3(-0.35, 0.85, 0.35))), 0.0);
        c += vec3(1.0, 0.94, 0.8) * pow(shine, 26.0) * 0.35;
        c *= (0.88 + 0.2 * n.y) * (0.95 + 0.05 * sin(uTime * 3.0));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Felt and wool, for the hat and the feet: soft all over, lighter at the edge where the fluff catches the light.
function cloth(colour: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColour: { value: new THREE.Color(colour) } },
    side: THREE.DoubleSide,
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform vec3 uColour;
      varying vec3 vNormal, vWorld;
      void main() {
        vec3 n = normalize(vNormal), v = normalize(cameraPosition - vWorld);
        float edge = pow(1.0 - abs(dot(n, v)), 2.0);
        gl_FragColor = vec4(uColour * (0.62 + 0.3 * n.y + 0.5 * edge), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function createHat(): THREE.Group {
  const hat = new THREE.Group(), wool = cloth('#fff4e6');
  const bend = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.24, -0.02), new THREE.Vector3(0.05, 0.44, -0.08),
    new THREE.Vector3(0.2, 0.55, -0.16), new THREE.Vector3(0.34, 0.5, -0.22),
  ]);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.085, 12, 28).rotateX(Math.PI / 2), wool);
  brim.scale.y = 1.15;
  const bobble = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), wool);
  bobble.position.set(0.36, 0.47, -0.23);
  hat.add(new THREE.Mesh(narrowing(bend, 0.33), cloth('#c23b32')), brim, bobble);
  hat.position.set(0.02, 0.76, -0.01);
  hat.rotation.z = -0.1;
  return hat;
}

// A tube along a line that gets thinner towards its end.
function narrowing(line: THREE.CatmullRomCurve3, width: number): THREE.BufferGeometry {
  const LONG = 28, ROUND = 20;
  const tube = new THREE.TubeGeometry(line, LONG, 1, ROUND), at = tube.attributes.position!;
  const middle = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i <= LONG; i++) {
    line.getPointAt(i / LONG, middle);
    const r = (width - 0.03) * (1 - i / LONG) ** 0.75 + 0.03;
    for (let j = 0; j <= ROUND; j++) {
      const k = i * (ROUND + 1) + j;
      p.fromBufferAttribute(at, k).sub(middle).multiplyScalar(r).add(middle);
      at.setXYZ(k, p.x, p.y, p.z);
    }
  }
  tube.computeVertexNormals();
  return tube;
}

function createFace(): { root: THREE.Group; blink(shut: boolean): void } {
  const root = new THREE.Group();
  const ink = new THREE.MeshBasicMaterial({ color: '#2a1408' });
  const light = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const blush = new THREE.MeshBasicMaterial({ color: '#ff7a3c' });
  const eyes = [-1, 1].map((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), ink);
    eye.position.set(side * 0.2, 0.06, 0.375);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), light);
    glint.position.set(-0.02, 0.035, 0.07);
    eye.add(glint);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), blush);
    cheek.scale.set(1.2, 0.75, 0.25);
    cheek.position.set(side * 0.36, -0.08, 0.33);
    root.add(eye, cheek);
    return eye;
  });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 18, Math.PI * 0.8), ink);
  smile.rotation.z = Math.PI * 1.1;
  smile.position.set(0, -0.05, 0.395);
  root.add(smile);
  return { root, blink: (shut) => eyes.forEach((eye) => eye.scale.set(0.8, shut ? 0.12 : 1.25, 0.45)) };
}

function createLegs(): THREE.Group[] {
  const skin = cloth('#ff9d2b');
  return [-1, 1].map((side) => {
    const leg = new THREE.Group();
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 4, 10), skin);
    shin.position.y = -0.16;
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 8), skin);
    foot.scale.set(0.9, 0.62, 1.35);
    foot.position.set(0, -0.35, 0.05);
    leg.add(shin, foot);
    leg.position.set(side * 0.19, 0.42, 0);
    return leg;
  });
}
