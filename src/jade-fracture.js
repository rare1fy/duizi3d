import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

// Split a closed solid along a plane. A cut through a shared edge must
// produce exactly the same point on both sides, even on the rounded lip.
function split(solid, axis, through) {
  const normal = axis.normalize();
  const height = through.dot(normal);
  const halves = [[], []];
  const edges = new Map();
  const rim = [];
  const center = new Vector3();
  for (const face of solid) {
    const points = face.points;
    const side = points.map(p => p.dot(normal) > height ? 1 : 0);
    if (side.every(s => s === side[0])) {
      halves[side[0]].push(face);
      continue;
    }
    const clipped = [[], []];
    const crossing = [];
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length;
      const s = side[i];
      clipped[s].push(points[i]);
      if (s === side[j]) continue;
      const a = points[s ? j : i], b = points[s ? i : j];
      if (!edges.has(a)) edges.set(a, new Map());
      const row = edges.get(a);
      let hit = row.get(b);
      if (!hit) {
        const low = a.dot(normal);
        hit = a.clone().lerp(b, (height - low) / (b.dot(normal) - low));
        row.set(b, hit);
      }
      clipped[0].push(hit);
      clipped[1].push(hit);
      crossing[s] = hit;
    }
    for (const s of [0, 1]) halves[s].push({ points: clipped[s], normal: face.normal });
    center.add(crossing[0]);
    rim.push(crossing);
  }
  // Reverse the boundary winding to close each volume. The flat fracture
  // normals stay separate from the zero marker used for the glazed shell.
  center.multiplyScalar(1 / rim.length);
  const reverse = normal.clone().negate();
  for (const [outward, inward] of rim) {
    halves[0].push({ points: [center, inward, outward], normal });
    halves[1].push({ points: [center, outward, inward], normal: reverse });
  }
  return halves;
}

// Signed tetrahedra give a stable pivot for the debris. Averaging the mesh
// vertices would pull it towards the densely tessellated enamel bevel.
function centroid(solid) {
  const sum = new Vector3(), cross = new Vector3(), temp = new Vector3();
  let mass = 0;
  for (const { points } of solid) {
    const a = points[0];
    for (let i = 2; i < points.length; i++) {
      const b = points[i - 1], c = points[i];
      const volume = a.dot(cross.crossVectors(b, c));
      sum.addScaledVector(temp.addVectors(a, b).add(c), volume);
      mass += volume;
    }
  }
  return sum.multiplyScalar(.25 / mass);
}

function pieces(solid) {
  // Three branching faults originate near the contact edge (-X). Each
  // wedge breaks again across the thickness and along two oblique planes.
  const v = (x, y, z) => new Vector3(x, y, z);
  const [back, front] = split(solid, v(-.18, .16, 1), v(-.47, .39, .012));
  const wedges = [
    ...split(back, v(.63, -.22, 1), v(-.39, .36, -.048)),
    ...split(front, v(-.92, -.19, 1), v(-.35, .42, .081)),
  ];
  const cuts = [
    [v(1, .42, -.27), v(.15, 1, -.44), v(.73, -.38, 1), -.06, .13, -.02],
    [v(.81, -.62, .21), v(.55, 1, .68), v(.2, .83, -1), -.08, -.09, .07],
    [v(.93, .31, .58), v(.61, -.98, .19), v(-.49, .86, 1), .06, -.07, .12],
    [v(.35, -.56, 1), v(.92, .73, -.23), v(1, -.39, .18), -.09, -.10, .06],
  ];
  // Bias the secondary cuts so a few broad faces carry the suit, with
  // smaller chips breaking off towards the contact point.
  const cut = (volume, normal, bias) =>
    split(volume, normal, centroid(volume).addScaledVector(normal, bias));
  return wedges.flatMap((wedge, i) => {
    const [main, a, b, offset, nearBias, farBias] = cuts[i];
    const [near, far] = cut(wedge, main, offset);
    return [...cut(near, a, nearBias), ...cut(far, b, farBias)];
  });
}

// Bake once. All fragments share a single indexed draw and keep the
// original local positions so the face artwork lines up across the break.
export function fractureGeometry(source) {
  const positions = source.getAttribute('position');
  const vertices = Array.from({ length: positions.count }, (_, i) =>
    new Vector3().fromBufferAttribute(positions, i));
  const index = source.index.array;
  const shell = new Vector3(), solid = [];
  for (let i = 0; i < index.length; i += 3) {
    const points = [vertices[index[i]], vertices[index[i + 1]], vertices[index[i + 2]]];
    solid.push({ points, normal: shell });
  }
  const coords = [], normals = [], shards = [], indices = [];
  for (const [id, piece] of pieces(solid).entries()) {
    const pivot = centroid(piece);
    const seed = ((id + 1) * .61803398875) % 1;
    const groups = new Map();
    for (const { points, normal } of piece) {
      if (!groups.has(normal)) groups.set(normal, new Map());
      const lookup = groups.get(normal);
      const row = points.map(p => {
        if (!lookup.has(p)) {
          lookup.set(p, coords.length / 3);
          coords.push(p.x, p.y, p.z);
          normals.push(normal.x, normal.y, normal.z);
          shards.push(pivot.x, pivot.y, pivot.z, seed);
        }
        return lookup.get(p);
      });
      for (let i = 2; i < row.length; i++) indices.push(row[0], row[i - 1], row[i]);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(coords, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('shard', new Float32BufferAttribute(shards, 4));
  geometry.setIndex(indices);
  return geometry;
}
