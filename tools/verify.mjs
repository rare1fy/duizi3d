import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createGame,rules,hintPair} from '../src/play.js';
import {callFor} from '../src/jade-calls.js';
import {scoreText,victoryBeats} from '../src/enamel-dialogs.js';
import {enamelNames} from '../src/enamel-faces.js';
import {tableLayout} from '../src/enamel-table.js';
import {frontCamera,tileSize} from '../src/jade-model.js';
import {load} from '../src/modules.js';
const read=name=>JSON.parse(fs.readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const frames=read('frames');
const valid = new Set([...Object.keys(frames), ...enamelNames]);
assert.equal(enamelNames.length,43);
assert(fs.statSync(new URL('../data/jade-audio/calls.mp3',import.meta.url)).size>0);
assert.equal(callFor('vita-tile-face-enamel-32').text,'红中');
assert.equal(callFor('vita-tile-face-traditional-34').text,'红中');
assert.equal(callFor('vita-tile-face-enamel-10').text,'一条');
assert.equal(callFor('vita-tile-face-enamel-19').text,'一筒');
assert.equal(callFor('vita-tile-back-enamel-1'),null);
assert.equal(scoreText(1.1+1.2+1.3),'3.6');
assert(victoryBeats.length===3 && victoryBeats.every((t,i)=>t>0 && (!i || t>victoryBeats[i-1])));
for(let i=1;i<=42;i++){
  const cue=callFor(i);
  assert.equal(cue,callFor(enamelNames[i-1]));
  assert(cue.start>0 && cue.duration>.2);
  if(i<42)assert(cue.start+cue.duration<=callFor(i+1).start);
}
for (const [width,height] of [[320,480],[360,640],[375,667],[390,844],[412,892],[360,900],[768,1024],[1259,848],[1366,768],[844,390],[640,360],[1100,650],[1024,830]]) {
  const layout=tableLayout({width,height,safeTop:12,safeBottom:8});
  assert.equal(layout.sx,layout.sy);
  const controls=[layout.soundBtn,layout.settingsBtn,layout.levelPlaque,layout.progress,
    layout.scorePlaque,...Object.values(layout.toolButtons)];
  for (const [idx,r] of controls.entries()) {
    assert(Math.abs(r.w/r.h-r.aw/r.ah)<1e-6, 'stretched control');
    assert(r.x>0 && r.y>0 && r.y+r.h<=height && r.x+r.w<=width);
    for (const t of controls.slice(idx+1)) {
      assert(r.x+r.w<=t.x || t.x+t.w<=r.x || r.y+r.h<=t.y || t.y+t.h<=r.y, 'controls overlap');
    }
  }
  assert.equal(layout.slots.length,rules.stashCapacity);
  for (const [i,s] of layout.slots.entries()) {
    // The slot must fit the whole tile, including its visible side wall.
    const {pitch}=frontCamera;
    const heightAtWidth=(tileSize.length*Math.cos(pitch)+tileSize.thickness*Math.sin(pitch))*s.width/tileSize.width;
    assert(Math.abs(s.height-heightAtWidth)<1e-6, 'rack distorts tile proportions');
    assert(s.x-s.width/2>=s.left && s.x+s.width/2<=s.left+s.boxW);
    assert(s.y-s.height/2>=s.top && s.y+s.height/2<=s.top+s.boxH);
    assert(s.top+s.boxH<layout.field.top);
    if (i) assert(s.left>layout.slots[i-1].left+layout.slots[i-1].boxW);
  }
  for (const button of Object.values(layout.toolButtons)) {
    if (layout.wide) assert(button.x>layout.field.left+layout.field.width);
    else assert(button.y>layout.field.top+layout.field.height);
    assert(button.y+button.h+button.scale*56<height);
  }
}
function verifyFaces(game,skin) {
  const ids=new Map();
  for (const tile of game.tiles) {
    const name=game.faceName(tile);
    assert(valid.has(name), name);
    assert(callFor(name)?.duration>0,'missing voice for '+name);
    if (tile.covered) assert(valid.has(game.faceName(tile,true)));
    if (skin!=='enamel' || tile.collectible || tile.flowerPairId!=null) continue;
    assert(name.startsWith('vita-tile-face-enamel-'));
    if (ids.has(tile.tileType)) assert.equal(ids.get(tile.tileType),name);
    ids.set(tile.tileType,name);
  }
  assert.equal(new Set(ids.values()).size, ids.size);
}
let seed=20261122,boards=0;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
assert.equal(rules.stashCapacity,4);
for(const variant of 'abcd'){
  const config=read(variant);
  assert.equal(Object.keys(config).length,18);
  assert.equal(config.mainLevels.length,100);assert.equal(config.launchGuideLevels.length,16);
  for(const skin of ['enamel',...config.mainLevelThemeSkins.filter(row=>row.kind==='tile').map(row=>row.id)]){
    for(const level of config.mainLevels){
      const game=createGame(config,level.levelNumber,{random,skin});
      const state=game.session.getState();assert.equal(game.level,level);
      assert.deepEqual(game.tiles.map(({id,x,y,z})=>[id,x,y,z]),level.tiles.map(({id,x,y,z})=>[id,x,y,z]));
      assert(state.clickableTileIds.length>0);assert.equal(state.remainingTiles.length%2,0);
      verifyFaces(game,skin);
      const counts=Map.groupBy(game.tiles,tile=>tile.tileType);for(const list of counts.values())assert.equal(list.length%2,0);
      boards++;
    }
  }
  for(const guide of config.launchGuideLevels){
    const number=guide.replace==='level-2'?2:1;
    for (const skin of ['basic','enamel']) {
      const game=createGame(config,number,{marker:guide.marker,random,skin});assert.equal(game.level,guide);
      verifyFaces(game,skin);
      assert.equal(game.next(),guide.replace==='merged'?3:number+1);boards++;
    }
  }
  if (variant==='a') {
    // The normal fifth hand reserves two frequent motifs and two rare ones.
    const hand=createGame(config,5,{skin:'enamel',random});
    const family=Map.groupBy(hand.tiles,t=>hand.faceName(t));
    const counts=[...family.values()].map(tiles=>tiles.length);
    for (const id of [10,19]) assert.equal(family.get(enamelNames[id-1]).length,Math.max(...counts));
    for (const id of [40,41]) assert.equal(family.get(enamelNames[id-1]).length,Math.min(...counts));
    const live=createGame(config,5,{skin:'enamel',random,showcase:true});
    const state=live.session.getState(), paths=live.hint();
    const buried=paths.find(h=>h.boardTileIds.length>2);
    assert(buried);
    assert.deepEqual(hintPair([buried],state,0).boardTileIds,buried.boardTileIds.slice(0,2));
    for(let i=0;i<paths.length;i++) {
      const selected=hintPair(paths,state,i);
      assert.equal(selected.boardTileIds.length+selected.stashTileIds.length,2);
      assert(selected.boardTileIds.every(id=>state.clickableTileIds.includes(id)));
    }
    assert.deepEqual(hintPair([{boardTileIds:[8,11,12],stashTileIds:[1]}],state,0),
      {boardTileIds:[8],stashTileIds:[1]});
    for (const id of [70,62]) {
      assert.equal(live.faceName(live.tiles.find(t=>t.id===id)),'vita-tile-face-enamel-32');
      assert(live.session.clickTile(id).accepted);
    }
    assert.equal(live.session.getState().stashTiles.length,0);
    assert.equal(live.session.getState().remainingTiles.length,68);
    assert.equal(scoreText(live.session.getState().score),'1.1');
  }
  assert.equal(createGame(config,101,{random}).level.levelNumber,config.applicationSettings.mainLevel.progression.cycleSourceStartLevelNumber);
  const first=createGame(config,1,{random}),[left,right]=first.tiles;
  assert(first.session.clickTile(left.id).accepted);assert.equal(first.session.getState().stashTiles.length,1);
  assert(first.session.undoLastStashTile().accepted);assert.equal(first.session.getState().stashTiles.length,0);
  first.session.clickTile(left.id);first.session.clickTile(right.id);assert.equal(first.session.getState().status,'won');
  const summary=load('vita-victory-prompt.ts').selectVitaVictoryPrompt({resultStats:first.session.getState(),thresholds:first.level.victoryThresholds},{getAllByType:type=>config.vitaVictoryPromptCopies.filter(row=>row.type===type)});
  assert(summary.titleText);
  const game=createGame(config,5,{random});
  const blocked=game.tiles.find(tile=>!game.session.getState().clickableTileIds.includes(tile.id));assert(!game.session.clickTile(blocked.id).accepted);
  assert(game.hint().length);game.session.shuffleTiles({random});
  for(let attempt=0;attempt<15 && game.session.getState().status==='playing';attempt++){
    const state=game.session.getState();
    const choice=state.remainingTiles.find(tile=>state.clickableTileIds.includes(tile.id)&&!state.stashTiles.some(stored=>stored.tileType===tile.tileType));
    assert(choice);game.session.clickTile(choice.id);
  }
  assert.equal(game.session.getState().status,'lost');assert(game.session.reviveFromLost().accepted);assert.equal(game.session.getState().stashTiles.length,0);
}
console.log('PASS:',boards,'board/skin/guide combinations; progression, atlas, pairs, undo, hint, blocked, shuffle, defeat, revive and settlement.');
