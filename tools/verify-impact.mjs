import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { porcelainGeometry } from '../src/jade-model.js';
import { fractureGeometry } from '../src/jade-fracture.js';
import { planPair, pairPath, pairPose } from '../src/jade-pair.js';

const near = (a, b) => assert(Math.abs(a - b) < 1e-6, a + ' != ' + b);
const field = { left: 15, top: 200, width: 382, height: 510 };
for (const [ax, ay, bx, by] of [[60, 130, 60, 650], [42, 610, 378, 360], [334, 315, 340, 404]]) {
  const a = { x: ax, y: ay, width: 64 }, b = { x: bx, y: by, width: 64 };
  const to = planPair(a, b, field, 0, 1, false);
  const contact = to.contact / 1000;
  for (const [from, side] of [[a, -1], [b, 1]]) {
    const path = pairPath(from, to, side);
    const pose = elapsed => pairPose({ from, to, side, path, contact, elapsed });
    near(pose(0).x, from.x);
    near(pose(0).y, from.y);
    // No vertical drift or braking on the final stroke, even for a
    // same-column draw. The intact and fractured poses meet edge to edge.
    const edge = to.x + side * to.width / 2;
    let gap, speed = 0;
    for (let step = 0; step <= 6; step++) {
      const p = pose((to.draw + (to.contact - to.draw) * step / 6) / 1000);
      near(p.y, to.y);
      near(p.width, to.width);
      const distance = (p.x - edge) * side;
      if (step) {
        assert(gap - distance > speed);
        speed = gap - distance;
      }
      gap = distance;
    }
    near(gap, 0);
    near(path.getPoint(1).x, edge);
    const opening = pose(contact + to.hold / 2000);
    near(opening.pressure, .5);
    near(opening.fracture, 0);
    const release = contact + to.hold / 1000;
    near(pose(release).pressure, 1);
    near(pose(release).fracture, 0);
    near(pose(release + to.scatter / 2000).fracture, .5);
    near(pose(to.duration / 1000).fracture, 1);
  }
}

// Even at 30 Hz, show several frames of the joint opening before
// scattering, including bonus pairs and the final collision.
for (const [index, combo, final] of [[0, 1, false], [1, 3, false], [0, 4, true]]) {
  const to = planPair({ x: 54, y: 132 }, { x: 321, y: 674 }, field, index, combo, final);
  for (const hz of [30, 60, 120]) {
    const frames = ms => Math.floor(ms * hz / 1000);
    assert(frames(to.contact - to.draw) >= 2);
    assert(frames(to.hold) >= 2);
    assert(frames(to.scatter) >= 10);
  }
  assert.equal(to.duration, to.contact + to.hold + to.scatter);
}

// Compare signed volumes and the glazed surface alone. Counting the
// internal cuts as glaze would hide lost portions of the original decal.
function measure(mesh) {
  const { position, normal, shard } = mesh.attributes;
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), cross = new Vector3();
  const ids = new Set();
  let volume = 0, area = 0;
  const indices = mesh.index.array;
  for (let i = 0; i < indices.length; i += 3) {
    const j = indices[i];
    a.fromBufferAttribute(position, j);
    b.fromBufferAttribute(position, indices[i + 1]);
    c.fromBufferAttribute(position, indices[i + 2]);
    volume += a.dot(cross.crossVectors(b, c)) / 6;
    cross.crossVectors(b.sub(a), c.sub(a));
    if (shard) {
      const id = shard.getW(j);
      assert.equal(id, shard.getW(indices[i + 1]));
      assert.equal(id, shard.getW(indices[i + 2]));
      ids.add(id);
      const n = a.fromBufferAttribute(normal, j);
      if (n.lengthSq()) {
        assert(cross.dot(n) > 0, 'inverted fracture face');
        continue;
      }
    }
    area += cross.length() / 2;
  }
  return { volume, area, count: ids.size };
}

const tile = porcelainGeometry();
const solid = measure(tile), fragments = measure(fractureGeometry(tile));
assert.equal(fragments.count, 16);
near(fragments.volume, solid.volume);
near(fragments.area, solid.area);
console.log('PASS: accelerated contact, crack and scatter timing, 16 shards, cut orientation, volume and enamel area');
