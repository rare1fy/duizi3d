import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {corners,fitCamera,frontCamera,porcelainGeometry,tilePosition,tileSize} from '../src/jade-model.js';
import {createGame} from '../src/play.js';

const geometry=porcelainGeometry();geometry.computeBoundingBox();
assert(geometry.attributes.position.count<=320 && geometry.index.count/3<=640,'tile mesh budget exceeded');
const actual=geometry.boundingBox.getSize(new THREE.Vector3());
for(const [extent,expected] of [[actual.x,1],[actual.y,19/27],[actual.z,36/27]])assert(Math.abs(extent-expected)<1e-6);
assert.equal(tilePosition({x:0,y:0,z:1}).y,tileSize.thickness);
assert.deepEqual(tilePosition({x:0,y:0,z:1}).toArray(),[0,tileSize.thickness,-0]);
const camera=new THREE.PerspectiveCamera(frontCamera.fov);let count=0, visible=0;
const ray=new THREE.Ray();
let seed=11715;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(const variant of 'abcd'){
  const config=JSON.parse(readFileSync(new URL('../data/'+variant+'.json',import.meta.url)));
  for(const level of [...config.mainLevels,...config.launchGuideLevels]){
    const number=level.levelNumber ?? (level.replace==='level-2'?2:1);
    const game=createGame(config,number,{marker:level.marker,skin:'enamel',random});
    const legal=new Set(game.session.getState().clickableTileIds);
    const solids=level.tiles.map(tile=>corners(tilePosition(tile),.5,tileSize.length/2,tileSize.thickness));
    const boxes=solids.map(vertices=>new THREE.Box3().setFromPoints(vertices));
    const points=solids.flat();
    const center=new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
    points.push(...corners(new THREE.Vector3(center.x,0,center.z),1.85,1.4,tileSize.thickness));
    for(const aspect of [.52,.75,1,1.45]){
      fitCamera(camera,points,center,aspect);
      assert.equal(camera.position.x,center.x);
      assert(Math.abs(camera.getWorldDirection(new THREE.Vector3()).x)<1e-8);
      for(const corner of points){const clip=corner.clone().project(camera);assert(Math.abs(clip.x)<=.931&&Math.abs(clip.y)<=.931&&Math.abs(clip.z)<1);}
      // A front stack must never steal the tap at the centre of a playable
      // tile on the initial board. Test against the full unbevelled solids.
      for(const tile of level.tiles) if(legal.has(tile.id)){
        const face=tilePosition(tile);
        face.y+=tileSize.thickness+1e-6;
        ray.origin.copy(face);
        ray.direction.subVectors(camera.position,face).normalize();
        assert(!boxes.some(box=>box.max.y>face.y && ray.intersectsBox(box)),
          `${variant} level ${number} tile ${tile.id} centre occluded at aspect ${aspect}`);
        visible++;
      }
      count++;
    }
  }
}
const near=new THREE.Vector3(0,0,-3),far=new THREE.Vector3(0,0,-6);
const projectedWidth=point=>point.clone().setX(.5).applyMatrix4(camera.projectionMatrix).x-point.clone().setX(-.5).applyMatrix4(camera.projectionMatrix).x;
assert(Math.abs(projectedWidth(near)/projectedWidth(far)-2)<1e-6);
console.log('PASS: solid 36:27:19, flush stack heights, inverse-depth projection,',count,'camera fits,',visible,'clear opening taps');
