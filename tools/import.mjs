import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {System,load} from '../src/modules.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const source=path.resolve(process.argv[2] || 'E:/对子消消乐');
const pub=path.join(root,'data');
fs.mkdirSync(pub,{recursive:true});
const write=(name,data)=>fs.writeFileSync(path.join(pub,name),data);
const read=name=>fs.readFileSync(path.join(source,name),'utf8');
const modules=new Map();
for(const file of fs.readdirSync(path.join(source,'scripts'),{recursive:true}).filter(name=>name.endsWith('.js'))){
  const code=read(path.join('scripts',file)),name=code.match(/^\/\/ uuid: chunks:\/\/\/_virtual\/(\S+)/m)?.[1];
  if(name&&!modules.has(name))modules.set(name,code);
}
const bundle=read('project/boot/app-bundle.js'), prefix='System.register("chunks:///_virtual/types5.ts"';
const start=bundle.indexOf(prefix),end=bundle.indexOf(',System.register(',start);
if(start<0 || end<0)throw Error('Missing Vita session constants');
modules.set('types5.ts',bundle.slice(start,end)+';');
const roots=['session.ts','types9.ts','hint.ts','covered-tiles.ts','special-tiles.ts','layout-config.ts','layout-view-config.ts','vita-tile-face-presentation-plan.ts','tile-face-resource-config.ts','main-level-config.ts','main-level-thresholds.ts'];
const selected=new Set();
function include(name) {
  if(name==='cc'||name==='rollupPluginModLoBabelHelpers.js'||selected.has(name))return;
  selected.add(name);
  const code=modules.get(name);
  if(!code)throw Error('Missing '+name);
  vm.runInNewContext(code,{System:{register(id,deps,declare){System.register(id,deps,declare);const {setters}=declare(()=>{});deps.forEach((dep,index)=>{if(setters[index])include(dep.replace(/^\.\//,''));});}}},{filename:name});
}
roots.push('flower-tile-resource-config.ts','vita-victory-prompt.ts');
roots.forEach(include);
write('rules.js',"import {System} from '../src/modules.js';\n"+[...selected].map(name=>modules.get(name)).join('\n'));
include('entry-config.ts');
const configDir=path.join(source,'assets/subpackages/entry/config');
const base=fs.readFileSync(path.join(configDir,'entry-config.bin'));
for(const variant of 'abcd'){
  const delta=variant==='a'?undefined:fs.readFileSync(path.join(configDir,'entry-config--'+variant+'-delta.bin'));
  const registry=load('entry-config.ts').ENTRY_CONFIG_REGISTRY_DESCRIPTOR.decode(base,delta);
  const config=Object.fromEntries(Object.entries(registry).map(([key,value])=>[key,value?.rows || value]));
  write(variant+'.json',JSON.stringify(config,(key,value)=>value instanceof Map ? Object.fromEntries(value):value));
  console.log(variant,Object.keys(config).length,config.mainLevels.length,config.launchGuideLevels.length);
}
const frames={};
for(const pack of ['entry','tile-extras','theme','vita','common']){
  const baseDir=path.join(source,'assets/subpackages',pack,'_packed');
  if(!fs.existsSync(baseDir))continue;
  const imageDir=path.join(source,'assets/_unmapped/subpackages',pack);
  const images=fs.readdirSync(imageDir,{recursive:true}).filter(name=>name.endsWith('.png'));
  for(const name of fs.readdirSync(baseDir).filter(name=>name.endsWith('.texture.json'))){
    const packData=JSON.parse(fs.readFileSync(path.join(baseDir,name)));
    const atlas=packData[1]?.[0]?.split?.('@')[0];
    const png=images.find(file=>path.basename(file,'.png')===atlas);
    if(!png)continue;
    const fileName=pack+'-'+atlas+'.png';let used=false;
    function visit(node){if(Array.isArray(node)){node.forEach(visit);return;}if(node?.rect && /^vita-(?:.*face|.*flower|.*jigsaw|tile-back)/.test(node.name)){frames[node.name]={atlas:fileName,rect:node.rect,rotated:node.rotated,offset:node.offset,size:node.originalSize};used=true;}}
    visit(packData);if(used) fs.copyFileSync(path.join(imageDir,png),path.join(pub,fileName));
  }
}
write('frames.json',JSON.stringify(frames));
console.log('frames',Object.keys(frames).length);
for(let number=1;number<=7;number++){
  const bundle=number===1?'entry':'theme';
  fs.copyFileSync(path.join(source,'assets/subpackages',bundle,'sprites/vita-background-'+number+'/spriteFrame.jpg'),path.join(pub,'background-'+number+'.jpg'));
}
for(const sound of ['audio-eliminate-clash','audio-prop-shuffle','audio-result-victory-open'])fs.copyFileSync(path.join(source,'assets/subpackages/audio',sound+'.mp3'),path.join(pub,sound+'.mp3'));
