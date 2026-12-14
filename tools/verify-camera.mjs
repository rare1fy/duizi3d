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
const camera=new THREE.PerspectiveCamera(frontCamera.fov);let count=0, visible=0, later=0;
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
    const bounds=new THREE.Box3().setFromPoints(points);
    const center=bounds.getCenter(new THREE.Vector3());
    const size=bounds.getSize(new THREE.Vector3());
    points.push(...corners(new THREE.Vector3(center.x,0,center.z),
      Math.max(1.85,size.x*.5+.025),Math.max(1.4,size.z*.5+.025),tileSize.thickness));
    // Every higher tile connected by a chain of overlaps must be gone
    // before its base is playable. All other towers may still be there.
    const blockers=new Map(level.tiles.map(tile=>[tile,level.tiles.filter(other=>
      other.z>tile.z && Math.abs(other.x-tile.x)<2 && Math.abs(other.y-tile.y)<2)]));
    const potential=new Map(level.tiles.map(tile=>{
      const gone=new Set(blockers.get(tile));
      for(const above of gone) for(const next of blockers.get(above)) gone.add(next);
      return [tile,boxes.filter((box,i)=>level.tiles[i].z>tile.z && !gone.has(level.tiles[i]))];
    }));
    for(const aspect of [.52,.75,1,1.45]){
      fitCamera(camera,points,center,aspect,level.tiles);
      const direction=camera.getWorldDirection(new THREE.Vector3());
      assert(direction.dot(center.clone().sub(camera.position).normalize())>.999999);
      const origin=center.clone().project(camera);
      const axisX=center.clone().add(new THREE.Vector3(1,0,0)).project(camera).sub(origin);
      const axisZ=center.clone().add(new THREE.Vector3(0,0,1)).project(camera).sub(origin);
      const rise=center.clone().add(new THREE.Vector3(0,tileSize.thickness,0)).project(camera).sub(origin);
      assert(Math.abs(axisX.y)<1e-8 && Math.abs(axisZ.x)<1e-8, 'table axes drift');
      assert(rise.y>0);
      const offset=-rise.x/axisX.x;
      if(level.tiles.some(t=>t.z>0)) assert(offset>.047 && offset<.16, 'missing or excessive stack parallax');
      else assert(Math.abs(offset)<1e-8, 'single layer should face forward');
      for(const corner of points){const clip=corner.clone().project(camera);assert(Math.abs(clip.x)<=.931&&Math.abs(clip.y)<=.931&&Math.abs(clip.z)<1);}
      // A front stack must never steal the tap at the centre of a playable
      // tile on the initial board. Test against the full unbevelled solids.
      for(const tile of level.tiles){
        const face=tilePosition(tile);
        face.y+=tileSize.thickness+1e-6;
        ray.origin.copy(face);
        ray.direction.subVectors(camera.position,face).normalize();
        const open=legal.has(tile.id);
        assert(!(open?boxes:potential.get(tile)).some(box=>box.max.y>face.y && ray.intersectsBox(box)),
          `${variant} level ${number} tile ${tile.id} centre occluded at aspect ${aspect}`);
        if(open) visible++; else later++;
      }
      count++;
    }
  }
}
const near=new THREE.Vector3(0,0,-3),far=new THREE.Vector3(0,0,-6);
const projectedWidth=point=>point.clone().setX(.5).applyMatrix4(camera.projectionMatrix).x-point.clone().setX(-.5).applyMatrix4(camera.projectionMatrix).x;
assert(Math.abs(projectedWidth(near)/projectedWidth(far)-2)<1e-6);
console.log('PASS: solid 36:27:19, flush stack heights, inverse-depth projection,',count,'camera fits,',visible,'clear opening taps,',later,'later tile centres');
