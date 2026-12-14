import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { porcelainGeometry } from '../src/jade-model.js';
import { fractureGeometry } from '../src/jade-fracture.js';
import { advancePair, planPair, pairPath, pairPose } from '../src/jade-pair.js';
import { tableLayout } from '../src/enamel-table.js';

const near = (a, b) => assert(Math.abs(a - b) < 1e-6, a + ' != ' + b);
const field = { left: 15, top: 200, width: 382, height: 510 };
// The production path is docked at the rack except for bonus and final pairs.
for (const [width,height] of [[320,480],[412,892],[844,390],[1366,768]]) {
  const {slots,field} = tableLayout({width,height,safeTop:0,safeBottom:0});
  for (const combo of [1,2,4,5,6,10,15,45]) for (const occupied of [0,1,2]) {
    const a=slots[0], b={x:field.left+field.width*.7,y:field.top+field.height*.9,width:a.width};
    const to=planPair(a,b,field,0,combo,false,slots,occupied);
    assert.equal(to.slam,combo%5===0);
    near(to.landing,420);
    near(to.windup,to.slam ? 300 : 50);
    near(to.contact,to.slam ? 907 : 540);
    near(to.gap,to.slam ? 0 : 50);
    const poses = [a,b].map((from,i)=>{
      const side=i*2-1, path=pairPath(from,to,side);
      return ms=>pairPose({from,to,side,path,elapsed:ms/1000,contact:to.contact/1000});
    });
    for (let ms=0;ms<to.duration;ms+=16) for (const pose of poses) {
      const p=pose(ms);
      assert(p.width>0 && p.x>=0 && p.x<=width && p.y>0 && p.y<height);
    }
    const [left,right] = poses;
    assert(right(to.landing).width < right(to.contact).width);
    assert(right(to.draw).x-left(to.draw).x > right(to.landing).x-left(to.landing).x);
    near(right(to.contact).x-left(to.contact).x,to.width);
    const kick=to.contact+to.hold+25;
    assert(right(kick).fracture>0);
    assert.equal(left(kick).fracture>0,to.slam);
    if (to.slam) {
      const gap=t=>right(t).x-left(t).x;
      assert(gap(to.draw)>2.4*to.width);
      assert(gap(to.draw+33)-gap(to.contact)>gap(to.draw)-gap(to.draw+33));
    }
    for (const pose of poses) near(pose(to.duration).fracture,1);
  }
}
for (const [ax, ay, bx, by] of [[60, 130, 60, 650], [90, 150, 91, 278], [42, 610, 378, 360], [334, 315, 340, 404]]) {
  const a = { x: ax, y: ay, width: 64 }, b = { x: bx, y: by, width: 64 };
  const to = planPair(a, b, field, 0, 1, false);
  const contact = to.contact / 1000;
  for (const [from, side] of [[a, -1], [b, 1]]) {
    const path = pairPath(from, to, side);
    const pose = elapsed => pairPose({ from, to, side, path, contact, elapsed });
    near(pose(0).x, from.x);
    near(pose(0).y, from.y);
    // The lift starts and ends much slower than the middle of the sweep.
    const at = t => path.getPoint(t * path.strikeStart);
    const mid = at(.4).distanceTo(at(.6));
    assert(mid > 3 * at(0).distanceTo(at(.1)));
    assert(mid > 3 * at(.9).distanceTo(at(1)));
    // Both sides fall from a shared apex. Sample displayed frames too:
    // a tiny last step at a fractional contact time feels like braking.
    const edge = to.x + side * to.width / 2;
    assert(at(1).y < to.y - to.width * .2);
    for (const hz of [30, 60, 120]) {
      let time = 0, previous, speed = 0;
      while (time < contact) {
        time = advancePair(time, 1 / hz, contact, path.strikeStart);
        if (time < to.draw / 1000) continue;
        const p = pose(time);
        if (previous) {
          const inward = (previous.x - p.x) * side;
          assert(inward > speed && p.y > previous.y);
          speed = inward;
        }
        near(p.width, to.width);
        previous = p;
      }
      near(time, contact);
      near(previous.x, edge);
      near(previous.y, to.y);
    }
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
console.log('PASS: dock, staggered fractures, fifth-pair slam, accelerated contact, 16 shards, cut orientation, volume and enamel area');
