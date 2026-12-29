import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLamps } from '../../src/draw/lamps.ts';
import { createNeedles, detail, type FrondKind } from '../../src/draw/needles.ts';
import { createSway } from '../../src/draw/sway.ts';
import { air } from '../../src/draw/shade.ts';
import { vec } from '../../src/draw/shapes.ts';

// Forty groups of three twigs in a row, 6 metres apart, and what is drawn of them from one point.
function forest() {
  const needles = createNeedles(createLamps(), createSway()), root = new THREE.Group();
  for (let i = 0; i < 40; i++) {
    const kind: FrondKind = i % 2 ? 'near' : 'far';
    root.add(needles.plant([0, 1, 2].map((k) => ({ p: vec(i * 6, k, 0), way: vec(0, 0, 1), size: 4, frost: 0 })), kind)!);
  }
  root.add(needles.gather());
  return (eye: THREE.Vector3) => {
    air.uEye.value.copy(eye);
    needles.choose();
    const drawn = root.children.flatMap((child) => (child instanceof THREE.Mesh ? [child] : child.children as THREE.Mesh[])).filter((mesh) => mesh.visible);
    const twigs = drawn.flatMap(({ geometry }) => {
      const { iPlace, iTurn, iLight } = geometry.attributes as Record<string, THREE.BufferAttribute>;
      return Array.from({ length: iPlace!.count }, (_, i) => [geometry.attributes.aCorner!.count, ...[iPlace, iTurn, iLight].flatMap((list) => [...list!.array.slice(i * 4, i * 4 + 4)])].join(' '));
    });
    return { pieces: drawn.length, twigs: twigs.sort() };
  };
}

test('every twig is drawn exactly once from everywhere, and in few pieces from far away', () => {
  detail.share = 0.6;
  const from = forest(), near = from(vec(100, 1, 4)), far = from(vec(100, 1, 400));
  assert.equal(new Set(near.twigs).size, 120);
  assert.equal(near.twigs.length, 120);
  assert.deepEqual(far.twigs, near.twigs);
  assert.ok(far.pieces <= 16, `${far.pieces} pieces from far away`);
  assert.ok(near.pieces > far.pieces, 'what is near is still drawn group by group, each with as many needles as it needs');
});
