import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {corners,fitCamera,frontCamera,porcelainGeometry,tilePosition,tileSize} from '../src/jade-model.js';

const geometry=porcelainGeometry();geometry.computeBoundingBox();
const actual=geometry.boundingBox.getSize(new THREE.Vector3());
for(const [extent,expected] of [[actual.x,1],[actual.y,19/27],[actual.z,36/27]])assert(Math.abs(extent-expected)<1e-6);
assert.equal(tilePosition({x:0,y:0,z:1}).y,tileSize.thickness);
assert.deepEqual(tilePosition({x:0,y:0,z:1}).toArray(),[0,tileSize.thickness,-0]);
const camera=new THREE.PerspectiveCamera(frontCamera.fov);let count=0;
for(const variant of 'abcd'){
  const config=JSON.parse(readFileSync(new URL('../data/'+variant+'.json',import.meta.url)));
  for(const level of [...config.mainLevels,...config.launchGuideLevels]){
    const points=level.tiles.flatMap(tile=>corners(tilePosition(tile),.5,tileSize.length/2,tileSize.thickness));
    const center=new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
    points.push(...corners(new THREE.Vector3(center.x,0,center.z),1.55,1.15,tileSize.thickness));
    for(const aspect of [.52,.75,1,1.45]){
      fitCamera(camera,points,center,aspect);
      assert.equal(camera.position.x,center.x);
      assert(Math.abs(camera.getWorldDirection(new THREE.Vector3()).x)<1e-8);
      for(const corner of points){const clip=corner.clone().project(camera);assert(Math.abs(clip.x)<=.931&&Math.abs(clip.y)<=.931&&Math.abs(clip.z)<1);}
      count++;
    }
  }
}
const near=new THREE.Vector3(0,0,-3),far=new THREE.Vector3(0,0,-6);
const projectedWidth=point=>point.clone().setX(.5).applyMatrix4(camera.projectionMatrix).x-point.clone().setX(-.5).applyMatrix4(camera.projectionMatrix).x;
assert(Math.abs(projectedWidth(near)/projectedWidth(far)-2)<1e-6);
console.log('PASS: solid 36:27:19, flush stack heights, inverse-depth projection,',count,'camera fits');
