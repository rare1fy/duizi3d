import '../data/rules.js';
import {load} from './modules.js';
export const rules=load('types9.ts').MAIN_LEVEL_SESSION_RULES;
export const layout=load('layout-config.ts').VITA_LAYOUT_CONFIG;
export const view=load('layout-view-config.ts').VITA_LAYOUT_VIEW_CONFIG;

// A hint contains the matching pair first, then any tiles that must be
// moved to free it. Never present the prerequisites as additional matches.
export function hintPair(candidates, state, cursor) {
  const legal = new Set(state.clickableTileIds);
  const pairs = [], ready = [], visited = new Set();
  for (const entry of candidates) {
    const stashTileIds = entry.stashTileIds;
    const boardTileIds = entry.boardTileIds.slice(0, 2 - stashTileIds.length);
    const key = [...boardTileIds, ...stashTileIds].join('/');
    if (visited.has(key) || boardTileIds.length + stashTileIds.length !== 2) continue;
    visited.add(key);
    const pair = { boardTileIds, stashTileIds };
    pairs.push(pair);
    if (boardTileIds.every(id => legal.has(id))) ready.push(pair);
  }
  const pool = ready.length ? ready : pairs;
  return pool.length ? pool[cursor % pool.length] : null;
}
const special=load('special-tiles.ts'),covered=load('covered-tiles.ts'),face=load('tile-face-resource-config.ts');
// A fixed demo is useful for comparing feedback. Normal play assigns the
// enamel motifs with the same frequency priorities as the other skins.
function enamelPlan(level, showcase) {
  const arrangements = {
    1: {1:32},
    2: {1:10,2:39},
    5: showcase && {28:33, 32:26, 19:10, 39:39, 4:19, 29:32, 13:35, 36:22,
        18:4, 14:25, 16:13, 40:12, 37:11, 15:14, 10:8, 17:21, 7:6,
        2:38, 38:20, 30:36, 26:27, 20:15, 22:24, 33:3, 1:29, 3:31, 5:23, 6:16, 9:41, 11:34, 23:2, 24:17},
  };
  const fixed = arrangements[level.levelNumber];
  const address = id => 'vita-tile-face-enamel-' + id;
  const motifs = (targets, pool) => fixed ? [] :
    targets.map((_,i) => address(pool[(level.levelNumber+i) % pool.length]));
  return {
    fixedFaceSpriteFrameAddressesByTileType: new Map(Object.entries(fixed || {}).map(([id,n]) => [+id,address(n)])),
    mostFrequentFaceSpriteFrameAddresses: motifs(level.mostFrequentExtraTileFaceIds,[10,19,32,33,35]),
    leastFrequentFaceSpriteFrameAddresses: motifs(level.leastFrequentExtraTileFaceIds,[39,40,41,42]),
    fallbackFaceSpriteFrameAddresses: Array.from({length:42}, (_,i) => address(i+1)),
  };
}

export function createGame(config,number,{marker='',skin='basic',random=Math.random,showcase=false}={}){
  const guides=config.launchGuideLevels.filter(row=>row.marker===marker);
  const catalog=load('main-level-config.ts').createMainLevelsTableExtension({rows:config.mainLevels,count:config.mainLevels.length,get:key=>config.mainLevels.find(row=>row.levelNumber===key)}).createCatalog(config.applicationSettings.mainLevel.progression.cycleSourceStartLevelNumber,{merged:guides.find(row=>row.replace==='merged'),separate:new Map(guides.map(row=>[Number(row.replace.slice(6)),row]))});
  const level=catalog.getLevelConfig(number);
  const open=id=>{const gate=config.functionUnlocks.find(row=>row.id===id);return gate?.unlockAfterCompletedLevelNumber!=null && number>gate.unlockAfterCompletedLevelNumber;};
  const count=range=>range.minPairCount+Math.floor(random()*(range.maxPairCount-range.minPairCount+1));
  const settings=config.applicationSettings.mainLevel;
  const flowers=load('flower-tile-resource-config.ts').createRandomVitaFlowerTileResourceProfile(open('flowerTile')?count(settings.flowerTile):0,random);
  const injected=special.injectVitaSpecialTiles(level.tiles,{targetFlowerPairCount:flowers?.pairs.length || 0,collectibles:open('jigsaw')?[{id:'jigsaw-piece',pairCount:count(settings.jigsawTile)}]:[],random});
  if(!injected.ok)throw Error(JSON.stringify(injected.error));
  const placement=covered.createCoveredTileProgressPlacementIdSet(injected.tiles,layout,level.coveredTileProgressStart,level.coveredTileProgressEnd);
  const tiles=covered.distributeCoveredTiles(injected.tiles,{coveredTileRate:level.coveredTileRate,random,isEligible:tile=>!special.isVitaSpecialTile(tile),placementTileIds:placement});
  const created=load('session.ts').VitaSession.create({tiles,layoutConfig:layout,rules,coveredTilePlacementIds:placement,flowerTileRandom:random});
  if(!created.ok)throw Error(JSON.stringify(created.errors));
  const normal=tiles.filter(tile=>!special.isVitaSpecialTile(tile));
  const series={addressPrefix:'vita-tile-face-'+skin+'-',resourceCount:face.VITA_TILE_FACE_RESOURCE_COUNT};
  const plan=skin==='enamel'?enamelPlan(level,showcase):{
    fixedFaceSpriteFrameAddressesByTileType:new Map(level.fixedTileFaces.map(item=>[item.tileType,item.source==='skin'?face.createVitaTileFaceSpriteFrameAddress(series,item.resourceId):face.createVitaExtraTileFaceSpriteFrameAddress(item.resourceId)])),
    mostFrequentFaceSpriteFrameAddresses:face.createVitaExtraTileFaceSpriteFrameAddresses(level.mostFrequentExtraTileFaceIds),
    leastFrequentFaceSpriteFrameAddresses:face.createVitaExtraTileFaceSpriteFrameAddresses(level.leastFrequentExtraTileFaceIds),
    fallbackFaceSpriteFrameAddresses:face.createVitaTileFaceSeriesSpriteFrameAddresses(series),
  };
  const addresses=load('vita-tile-face-presentation-plan.ts').createVitaTileFaceSpriteFrameAddressMap({tiles:normal,random,...plan});
  const identities=[...new Set(normal.map(tile=>tile.tileType))].sort((left,right)=>left-right);
  const faces=new Map(identities.map((id,index)=>[id,addresses[index]]));
  const flowerIds=[...new Set(tiles.filter(tile=>tile.flowerPairId!=null).map(tile=>tile.flowerPairId))].sort((left,right)=>left-right);
  return {level,tiles,session:created.session,next:()=>catalog.getNextLevelNumber(number),faceName(tile,hidden=false){
    if(hidden)return 'vita-tile-back-'+skin+'-1';
    if(tile.collectible)return 'vita-jigsaw-tile';
    const address=tile.flowerPairId!=null?flowers.pairs[flowerIds.indexOf(tile.flowerPairId)][tile.flowerSide+'FaceSpriteFrameAddress']:faces.get(tile.tileType);
    if(!address)throw Error('牌面映射缺失：'+tile.tileType);
    return address.replace('/spriteFrame','');
  },hint(){return load('hint.ts').findVitaHintCandidates({state:created.session.getState(),layoutConfig:layout,stashCapacity:rules.stashCapacity});}};
}
