import * as THREE from 'three';
import { jadeBatch, tileSize } from './jade-model.js';
import { clamp, ease, lerp } from './jade-clock.js';
import { courtButton } from './court-buttons.js';

const tau = Math.PI * 2;
const saturate = k => clamp(k, 0, 1);
const vertex = `
  varying vec2 v;
  void main(){
    v=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;

function texture(img) {
  const map = new THREE.Texture(img);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

// The garden is painted scenery. Only the light on the pond and the
// sunbeams are animated here. The porcelain and petals have real depth.
function gardenMaterial() {
  return new THREE.ShaderMaterial({
    uniforms:{ view:{value:null}, t:{value:0}, water:{value:new THREE.Vector2()} },
    depthWrite:false, vertexShader: vertex,
    fragmentShader:`
      uniform sampler2D view;
      uniform float t;
      uniform vec2 water;
      varying vec2 v;
      void main(){
        vec3 c=texture2D(view,v).rgb;
        float y=1.-v.y;
        float a=v.x-.66*y;
        float shaft=pow(.5+.5*cos(a*36.+.42*sin(.55*t)),6.);
        c+=vec3(1.,.88,.47)*(.14*shaft+.065)*smoothstep(0.,.26,.26-abs(a-.14))*(1.-smoothstep(.12,.69,y));
        float band=smoothstep(water.x,water.x+.025,y)*(1.-smoothstep(water.y-.03,water.y,y));
        if(band>0.){
          float ripples=sin(y*587.+sin(32.*v.x+1.1*t)*2.+t*2.3)+sin(y*314.-v.x*74.+t*1.8);
          float sun=pow(max(0.,ripples*.5),7.);
          c+=vec3(1.,.96,.61)*band*sun*.75*smoothstep(.06,.28,c.g-c.r*.35);
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }
    `,
  });
}

function porcelainLight(map) {
  return new THREE.ShaderMaterial({
    uniforms:{ artwork:{value:map}, sheen:{value:-1}, opacity:{value:1} },
    transparent:true,depthTest:false,depthWrite:false,vertexShader:vertex,
    fragmentShader:`
      uniform sampler2D artwork;
      uniform float sheen,opacity;
      varying vec2 v;
      void main(){
        vec4 c=texture2D(artwork,v);
        float d=abs(v.x-.15*v.y-sheen);
        float beam=.22*exp(-d*18.)+.24*exp(-d*60.);
        c.rgb+=vec3(1.,.86,.54)*beam;
        gl_FragColor=vec4(c.rgb,c.a*opacity);
        #include <colorspace_fragment>
      }
    `,
  });
}

function blossomFall(scene) {
  // Cambered plum petals, alternating warm faces and shaded folds.
  const geo = new THREE.PlaneGeometry(1,1,8,10);
  const pos=geo.attributes.position, rgb=[];
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)*2,v=pos.getY(i)+.5;
    const bell=Math.sin(v*Math.PI)**.63;
    pos.setXYZ(i,u*bell*(.27+.15*v),v-.5-.085*v**6*Math.exp(-22*u*u),.22*u*u*bell+.12*v*v);
    rgb.push(1,.24+.54*v+.08*u,.37+.47*v);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  const mesh=new THREE.InstancedMesh(geo,material,18);
  mesh.frustumCulled=false;
  scene.add(mesh);
  const item=new THREE.Object3D();
  return (w,h,s,t)=>{
    const n=w>h?18:11;
    mesh.count=n;
    for(let i=0;i<n;i++){
      const seed=(i+3)*.61803399;
      const p=(seed+t*(.075+.042*(seed%1)))%1;
      const phase=i*4.76+t*(1.13+.032*i);
      const x=((seed*1.82)%1)*w+Math.sin(phase)*24*s+p*41*s;
      const z=i%3===0?185:-100;
      item.position.set(x,h*(1.06-1.09*p),z);
      item.rotation.set(.77*Math.sin(phase),phase*1.48,1.05*Math.cos(phase*.76)+i);
      item.scale.setScalar(s*(i%3===0?15:8)*saturate((1-p)*5));
      item.updateMatrix();
      mesh.setMatrixAt(i,item.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}

export function createCourt(art) {
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(0,1,1,0,.1,3000);
  camera.position.z=1600;
  const plane=new THREE.PlaneGeometry(1,1);
  function panel(mat,order) {
    const mesh=new THREE.Mesh(plane,mat);
    mesh.frustumCulled=false;
    mesh.renderOrder=order;
    scene.add(mesh);
    return mesh;
  }
  const back=panel(gardenMaterial(),-4);
  const scenery=[texture(art.court),texture(art.wide)];
  const title=panel(porcelainLight(texture(art.title)),5);
  const cards=jadeBatch(3,art);
  cards.mesh.count=3;
  cards.mesh.renderOrder=1;
  scene.add(cards.mesh);
  const pivot=new THREE.Object3D(), tile=new THREE.Object3D();
  tile.position.y=-tileSize.thickness*.5;
  pivot.add(tile);
  const shadows=[0,1,2].map(()=>panel(new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,vertexShader:vertex,uniforms:{strength:{value:0}},
    fragmentShader:`
      uniform float strength;
      varying vec2 v;
      void main(){
        float r=dot(v-.5,v-.5);
        gl_FragColor=vec4(.005,.036,.018,strength*(.54*exp(-r*17.)+.43*exp(-r*57.)));
      }`,
  }),2));
  const petals=blossomFall(scene);
  const buttons=new Map();
  const faces=[[10,33,32],[35,19,10],[26,4,33],[39,41,35]];
  const hits=[];
  let time=0, turnover=-1, group=0, level=1, audible=true, resume=false, held=null;
  function build(id) {
    const cv=courtButton(id,level,audible,art.table,resume);
    const map=texture(cv);
    let b=buttons.get(id);
    if(!b){
      b=panel(porcelainLight(map),6);
      buttons.set(id,b);
    } else {
      const u=b.material.uniforms;
      u.artwork.value.dispose();
      u.artwork.value=map;
    }
    b.userData={w:cv.width/3,h:cv.height/3};
  }
  function sync(number,sound,canResume) {
    const init=buttons.size===0;
    const playChanged=number!==level || canResume!==resume, muted=sound!==audible;
    level=number; audible=sound; resume=canResume;
    if(init||muted) build('sound');
    if(init||playChanged) build('home:play');
    if(init) for(const id of ['settings','home:levels','home:album'])build(id);
  }

  function draw(renderer,vp,dt,reduced,exit) {
    time+=dt;
    const W=vp.width,H=vp.height;
    const wide=W/H>.77;
    const s=Math.min(W/390,H/(wide?740:775));
    const cx=W*.5;
    camera.right=W;camera.top=H;camera.updateProjectionMatrix();
    const t=reduced?0:time;
    const intro=(delay,dur)=>reduced?1:saturate((time-delay)/dur);
    const age=turnover<0?1:intro(turnover,.62);
    if(age===1&&turnover>=0){group=(group+1)%faces.length;turnover=-1;}
    hits.length=0;
    const map=scenery[wide?1:0], ratio=map.image.width/map.image.height;
    const bgH=Math.max(H,W/ratio), bgW=bgH*ratio;
    const horizon=wide ? .64 : .58;
    const u=back.material.uniforms;
    u.view.value=map;
    u.water.value.set(wide ? .51 : .42,wide ? .63 : .568);
    u.t.value=t;
    back.position.set(cx,H*(1-horizon)+bgH*(horizon-.5),-600);
    back.scale.set(bgW,bgH,1);
    petals(W,H,s,t);
    const titleT=intro(.03,.63);
    const titleW=Math.min(W*.93,H*(wide ? .565 : .49))*(.77+.23*ease.outBack(titleT))*(1-exit*.08);
    title.scale.set(titleW,titleW*art.title.height/art.title.width,1);
    title.position.set(cx,H*(wide ? .803 : .788)+(1-ease.outBack(titleT))*H*.14+Math.sin(t*1.72)*s*2,300);
    title.rotation.z=.009*Math.sin(1.45*t);
    title.material.uniforms.sheen.value=((t+3.3)%4.6)*1.15-1.15;
    title.material.uniforms.opacity.value=saturate(titleT*5);

    const centerY=H*(wide ? .525 : .535);
    // Three independent solids. A tap turns each one edge-on before the
    // new suit appears, with the front tile last in the cascade.
    for(let i=0;i<3;i++){
      const side=[-1,1,0][i], order=[1,2,0][i];
      const enter=intro(.09+order*.083,.62);
      const land=ease.outBack(enter);
      const k=turnover<0?0:saturate((age-.115*i)/.77);
      const flip=k*k*(3-2*k);
      const pop=Math.sin(Math.PI*flip);
      const idx=(group+(flip>=.5?1:0))%faces.length;
      const f=art('vita-tile-face-enamel-'+faces[idx][i]);
      const pulse=Math.sin(t*1.72+i*1.85);
      const w=(side?94:111)*s*(.53+.47*land)*(1-.15*exit);
      const x=cx+side*s*100*(.3+.7*land)*(1-exit*.4);
      const y=centerY+s*((side?7:-7)+pulse*3-31*pop-122*(1-land)+exit*18);
      pivot.position.set(x,H-y,side?0:154*s);
      pivot.rotation.set(Math.PI*.5-.28+.056*Math.sin(t*1.13+i)-.45*(1-land),
        side*.14+(flip>=.5?flip-1:flip)*Math.PI, -side*(.24+.15*(1-land))+.023*pulse,'ZYX');
      pivot.scale.setScalar(w*Math.max(.0001,saturate(enter*3)));
      pivot.updateMatrixWorld(true);
      cards.mesh.setMatrixAt(i,tile.matrixWorld);
      const gleam=(t+3.55-i*.116)%4.8;
      cards.style.setXYZW(i,f.left,f.bottom,gleam<.69?4+gleam/.695:0,2.731*i);
      const shadow=shadows[i];
      shadow.position.set(x,H-centerY-96*s,-170);
      shadow.scale.set(2.36*w,.59*w,1);
      shadow.material.uniforms.strength.value=enter*(1-.4*pop);
    }
    cards.mesh.instanceMatrix.needsUpdate=cards.style.needsUpdate=true;
    hits.push({id:'home:turn',x:cx-157*s,y:centerY-88*s,w:314*s,h:188*s});

    const pad=Math.max(12*s,Math.min(28,W*.045));
    const iconY=Math.max(29*s,(vp.capsule?.bottom??0)+pad+20*s);
    function button(id,x,y,scale,delay) {
      const b=buttons.get(id);
      const {w,h}=b.userData;
      const p=intro(delay,.37);
      const press=held===id;
      const rise=ease.outBack(p);
      const play=id==='home:play';
      const icon=w===60;
      const zoom=scale*(press ? .945 : 1)*(.92+.08*rise)*(play?1+.012*Math.sin(t*2.78):1);
      b.scale.set(w*zoom,h*zoom,1);
      b.position.set(x,H-y-((1-rise)*(icon?-26:48)+(press?3:0)+exit*11)*scale,420);
      b.material.uniforms.opacity.value=saturate(p*4);
      b.material.uniforms.sheen.value=play?((t+2.3)%3.6)*1.3-1.34:-1;
      const bw=(w-(icon?8:20))*scale,bh=(h-(icon?8:17))*scale;
      hits.push({id,x:x-bw*.5,y:y-bh*.5,w:bw,h:bh});
    }
    const iconScale=clamp(s,.84,1.22);
    const margin=pad+23*iconScale;
    const top=Math.max(iconY,margin);
    button('sound',margin,top,iconScale,.02);
    button('settings',W-margin,top,iconScale,.02);
    button('home:play',cx,H*.781,s,.33);
    const sub=Math.max(s,Math.min(W/356, H/596, .84));
    button('home:levels',cx-84*sub,H*.91,sub,.405);
    button('home:album',cx+84*sub,H*.91,sub,.46);
    renderer.clearDepth();
    renderer.render(scene,camera);
  }
  return {
    draw,sync,
    enter(number,sound,canResume) {time=0;turnover=-1;held=null;sync(number,sound,canResume);},
    turn(){if(turnover<0)turnover=time;},
    press(id){held=id;},
    hit(x,y){
      return hits.find(h=>x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h)?.id;
    },
  };
}
