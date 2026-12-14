import * as THREE from 'three';

export const tileSize = Object.freeze({ width: 1, length: 36 / 27, thickness: 19 / 27, pitch: 1.018 });
export function tilePosition(tile) {
  return new THREE.Vector3(tile.x * tileSize.pitch / 2, tile.z * tileSize.thickness, -tile.y * (tileSize.length + 0.018) / 2);
}
export function corners(center, halfWidth, halfLength, height) {
  const points = [];
  for (const side of [-1, 1]) for (const end of [-1, 1]) for (const elevation of [0, height])
    points.push(new THREE.Vector3(center.x + side * halfWidth, center.y + elevation, center.z + end * halfLength));
  return points;
}
// The rack and collision camera always see the original profile. On the
// board use a longer lens to keep the top and bottom rows close in scale.
export const frontCamera = Object.freeze({ fov: 5.4, pitch: 0.407 });

// Project the full solid, including the jade foot, at the board's viewing
// angle. Tile widths are in model units. Only the overlay is orthographic.
export function projectedTileRatio(pitch = frontCamera.pitch) {
  return (tileSize.length * Math.cos(pitch) + tileSize.thickness * Math.sin(pitch)) / tileSize.width;
}

// A front tower can remain while the row behind is cleared. If the two
// are bridged, the rules already require clearing the tower first.
function hasFreeStandingTower(tiles) {
  return tiles.some(rear => tiles.some(front =>
    front.z - rear.z >= 4 && rear.y - front.y === 2 && Math.abs(front.x - rear.x) < 2 &&
    !tiles.some(bridge => bridge.y === rear.y - 1 && bridge.z > rear.z && bridge.z < front.z &&
      Math.abs(bridge.x - rear.x) < 2 && Math.abs(bridge.x - front.x) < 2)));
}

export function fitCamera(camera, points, target, aspect, tiles = []) {
  // See more of the front wall on low stacks. On tall layouts return
  // towards overhead so several layers cannot hide the row behind them.
  // Fit once per level, never change the angle as tiles disappear.
  const layers = target.y * 2 / tileSize.thickness;
  const height = THREE.MathUtils.smoothstep(layers, 3, 7);
  const pitch = hasFreeStandingTower(tiles) ? .194 :
    THREE.MathUtils.lerp(.408, .256, THREE.MathUtils.smoothstep(layers, 3, 6));
  // A small view of the right wall separates stacked pieces even when
  // the row below hides their feet. Reduce the parallax for tall towers.
  const side = layers < 1.5 ? 0 : THREE.MathUtils.lerp(.216, .078, height);
  const back = new THREE.Vector3(Math.sin(side) * Math.cos(pitch), Math.cos(side) * Math.cos(pitch), Math.sin(pitch));
  camera.up.set(0, 0, -1);
  const right = new THREE.Vector3().crossVectors(camera.up, back).normalize();
  // Correct the film plane so horizontal rows still follow the table.
  // Use the same projection when framing, drawing and picking.
  const shear = -Math.sin(pitch) * Math.tan(side);
  const up = new THREE.Vector3().crossVectors(back, right).addScaledVector(right, shear);
  const vertical = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const local = points.map(point => {
    const rel = point.clone().sub(target);
    return [rel.dot(right) / (vertical * aspect), rel.dot(up) / vertical, rel.dot(back)];
  });
  function limits(distance) {
    let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity;
    for (const [horizontal, elevation, depth] of local) {
      const scale = 1 / (distance - depth);
      left = Math.min(left, horizontal * scale);
      right = Math.max(right, horizontal * scale);
      top = Math.max(top, elevation * scale);
      bottom = Math.min(bottom, elevation * scale);
    }
    return { left, right, top, bottom, span: Math.max(right - left, top - bottom) };
  }
  let near = Math.max(...local.map(point => point[2])) + 0.3, far = near + 1;
  while (limits(far).span > 1.86) far = near + (far - near) * 2;
  for (let step = 0; step < 18; step++) {
    const middle = (near + far) / 2;
    if (limits(middle).span > 1.86) near = middle;
    else far = middle;
  }
  const distance = far, extent = limits(distance);
  camera.aspect = aspect;
  // Keep precision at the stack: the contact shadow sits only .008 above
  // the next face and can otherwise intersect it at long focal lengths.
  camera.near = distance * .25;
  camera.far = distance + 50;
  camera.position.copy(target).addScaledVector(back, distance);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  camera.projectionMatrix.elements[1] = shear * camera.projectionMatrix.elements[5];
  camera.projectionMatrix.elements[8] = (extent.left + extent.right) / 2;
  camera.projectionMatrix.elements[9] = (extent.top + extent.bottom) / 2;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

export function porcelainGeometry() {
  const halfLength = tileSize.length / 2, top = tileSize.thickness, vertices = [], indices = [];
  // Keep curvature at the foot, brass joint and shoulder. Lighting and
  // decal coordinates are analytic, so the walls need no extra loops.
  const sections = [
    [0, 0.069, 0.119],
    [0.029, 0.020, 0.142],
    [0.091, 0.001, 0.154],
    [0.288, 0.001, 0.155],
    [0.314, 0.006, 0.151],
    [0.351, 0.000, 0.155],
    [0.399, 0.006, 0.151],
    [0.411, 0.002, 0.153],
    [top - 0.129, 0, 0.156],
    [top - 0.060, 0.010, 0.148],
    [top - 0.025, 0.035, 0.127],
    [top - 0.007, 0.077, 0.092],
    [top, 0.185, 0.061],
  ];
  const steps = 5, count = (steps + 1) * 4;
  for (const [row, [elevation, inset, radius]] of sections.entries()) {
    for (let corner = 0; corner < 4; corner++) for (let step = 0; step <= steps; step++) {
      const theta = (corner + step / steps) * Math.PI / 2;
      const centerX = (corner === 0 || corner === 3 ? 1 : -1) * (0.5 - inset - radius);
      const centerZ = (corner < 2 ? 1 : -1) * (halfLength - inset - radius);
      vertices.push(centerX + Math.cos(theta) * radius, elevation, centerZ + Math.sin(theta) * radius);
    }
    if (row > 0) for (let col = 0; col < count; col++) {
      const prev = (row - 1) * count + col, next = (row - 1) * count + (col + 1) % count;
      indices.push(prev, prev + count, next, next, prev + count, next + count);
    }
  }
  const last = (sections.length - 1) * count, cap = last + count;
  vertices.push(0, top, 0, 0, 0, 0);
  for (let col = 0; col < count; col++) {
    const next = (col + 1) % count;
    indices.push(cap, last + next, last + col, cap + 1, col, next);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  return geometry;
}

// One material for board, rack and flying pieces. A softly domed ivory
// shoulder, polished brass binding and deep-green translucent foot share
// the local coordinates of the porcelain profile. The colour swatches
// are sampled in display space, illumination and decal mixing are linear.
export function jadeBatch(capacity, atlas, brokenGeometry = null) {
  const geometry = brokenGeometry || porcelainGeometry();
  const style = new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage);
  const ao = new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage);
  for (let i=0; i<capacity; i++) ao.setW(i,1);
  geometry.setAttribute('tileStyle',style);
  geometry.setAttribute('tileAO',ao);
  const material = new THREE.ShaderMaterial({
    defines: brokenGeometry ? { FRACTURED: 1 } : {},
    uniforms:{ sheet:{value:atlas.texture}, cell:{value:atlas.cell} },
    vertexShader:`
      attribute vec4 tileStyle;
      attribute vec4 tileAO;
      varying vec4 st,occ;
      varying vec3 p,eye;
      #ifdef FRACTURED
        attribute vec4 shard;
        varying vec3 cutNormal;
        varying float heat;
        vec3 turn(vec3 point, vec3 axis, vec2 cs) {
          return point * cs.x + cross(axis, point) * cs.y
            + axis * dot(axis, point) * (1. - cs.x);
        }
      #endif
      void main(){
        p=position; st=tileStyle; occ=tileAO;
        mat4 modelView=modelViewMatrix*instanceMatrix;
        #ifdef FRACTURED
          // Each vertex in one solid shares a centre of mass and impulse.
          // The atlas is sampled in the intact tile's coordinates throughout.
          float side = tileAO.y;
          p.xz *= side;
          vec3 center = vec3(shard.x * side, shard.y, shard.z * side);
          float t = tileAO.x;
          float pressure = tileAO.z;
          float rnd = fract(shard.w + st.w * .73);
          float spin = fract(17.31 * shard.w + st.w * .23);
          // Leave the suit legible through the first part of the tumble.
          float life = .76 + .24 * rnd;
          float falloff = smoothstep(life * .35, life, t);
          float separation = 1. - exp(-5.6 * t);
          float scale = (1. - .071 * pressure - .21 * separation) * (1. - falloff);
          // The closest chips race up/down the seam. Chunks at the outer
          // edge keep the horizontal impulse of the incoming tile.
          float outer = clamp(shard.x + .5, 0., 1.);
          vec3 velocity = vec3(
            side * (3.9 + 12.8 * outer + (rnd - .5) * 5.1),
            (shard.y - .32) * 13. + 2.65 + 2.6 * spin,
            side * shard.z * (18. + 18. * (1. - outer)) + (rnd - .5) * 4.
          );
          float travel = (1. - exp(-3. * t)) / 13.;
          vec3 drift = velocity * (travel + .0014 * pressure);
          // Gravity is down the screen, even on the rotated left tile.
          drift += vec3(0., -.396, .918) * (1.17 * t * t);
          vec3 axis = normalize(vec3(.28 + spin, (rnd - .5) * 1.5, side * (.32 + rnd)));
          float angle = travel * (11. + 28. * spin) * (shard.w > .5 ? 1. : -1.);
          vec2 cs = vec2(cos(angle), sin(angle));
          vec3 q = center + drift + turn(p - center, axis, cs) * scale;
          vec3 n = turn(vec3(normal.x * side, normal.y, normal.z * side), axis, cs);
          cutNormal = mat3(modelView) * n / max(.01, length(modelView[0].xyz));
          heat = (1. - .28 * pressure) * (1. - smoothstep(0., .25, t));
          occ = vec4(0., 0., 0., 1.);
          st.z = 4. + .91 * heat;
          vec4 at=modelView*vec4(q,1.);
        #else
          vec4 at=modelView*vec4(position,1.);
        #endif
        vec3 v=projectionMatrix[2].w==0.?vec3(0.,0.,1.):normalize(-at.xyz);
        eye=vec3(dot(normalize(modelView[0].xyz),v),dot(normalize(modelView[1].xyz),v),dot(normalize(modelView[2].xyz),v));
        #ifdef FRACTURED
          eye = turn(eye, axis, vec2(cs.x, -cs.y));
        #endif
        gl_Position=projectionMatrix*at;
      }
    `,
    fragmentShader:`
      uniform sampler2D sheet;
      uniform vec2 cell;
      #ifdef FRACTURED
        varying vec3 cutNormal;
        varying float heat;
      #endif
      varying vec4 st,occ;
      varying vec3 p,eye;
      float gauss(float x){return exp(-x*x);}
      float roundBox(vec2 v, vec2 b, float r){
        vec2 q=abs(v)-b+r;
        return length(max(q,0.))+min(max(q.x,q.y),0.)-r;
      }
      float pane(vec2 uv){
        vec2 a=abs(uv);
        float d=roundBox(uv,vec2(.100,.083),.011);
        float aa=clamp(fwidth(uv.x)*.51,.003,.014);
        return (1.-smoothstep(-aa,aa,d))*smoothstep(.007-aa,.007+aa,min(a.x,a.y));
      }
      void main(){
        vec2 pos=p.xz;
        float h=p.y;
        #ifdef FRACTURED
          // Fresh fractures have a satin ceramic core crossed by the
          // same narrow brass seam and green backing as the outside.
          if (dot(cutNormal,cutNormal) > .4) {
            float band=smoothstep(.293,.308,h)*(1.-smoothstep(.398,.413,h));
            float white=smoothstep(.390,.410,h);
            vec3 n = normalize(cutNormal);
            float key = max(0., dot(n,vec3(-.51,.74,.44)));
            float glint = pow(max(0.,dot(n,vec3(-.29,.4,.869))),18.);
            float reflection = gauss(9. * (p.z + .8 * p.x - .52 * h + .42 * n.y));
            float grazingCut = (1. - n.z) * (1. - n.z);
            vec3 stone = mix(vec3(.014,.28,.127),vec3(.98,.826,.59),white);
            stone = mix(stone,vec3(1.,.52,.04),band);
            float warm = .39 + .5 * key + .19 * h + .12 * reflection;
            vec3 color = stone * warm + vec3(.021,.057,.05) * (1. - white);
            color += vec3(1.,.96,.79) * (glint + .21 * reflection + .32 * grazingCut);
            color += vec3(1.,.60,.09) * (heat * .56 + .26 * band);
            gl_FragColor=vec4(color,1.);
            #include <colorspace_fragment>
            return;
          }
        #endif

        // A negative fourth AO component keeps the lock independent of
        // touch feedback. The rack and flying pieces default to layer 1.
        float mode=st.z;
        bool blocked=occ.w<0. || (mode>2.5 && mode<3.25);
        float layer=occ.w<0. ? -1.-occ.w : occ.w;
        vec2 view=eye.xz-vec2(0.,.395);
        vec2 knee=abs(pos)-vec2(.344,.51067);
        vec2 nd=max(knee,vec2(0.));
        float radius=length(nd);
        float edge=.156-radius-min(max(knee.x,knee.y),0.);
        float upper=smoothstep(.606,.695,h);
        float x=pos.x+view.x*.32;
        vec3 shell=vec3(0.);
        // Most pixels are on the face. Only evaluate the reflections for
        // visible materials, with a small overlap at each polished seam.
        if(h<.695){
          float gloss=gauss((x+.327)*16.)+.44*gauss((x-.351)*19.);
          if(h<.413){
            // Thin raised gold binding. Abrupt dark-to-bright transitions in
            // the reflected horizon keep it legible even at phone scale.
            float env=.54+.21*cos(x*18.+.45)+.18*sin(32.*x-.4)+.39*gloss;
            float stripe=gauss((h-.357)*34.);
            vec3 brass=mix(vec3(.45,.185,.008),vec3(1.,.76,.045),clamp(.4*env+.66*stripe,0.,1.));
            brass+=vec3(.59,.48,.235)*(gauss((h-.373)*100.)+.69*gloss)*stripe;
            brass*=.58+.42*smoothstep(.303,.335,h);
            brass+=vec3(.24,.168,.017)*gauss((h-.332)*90.)*(.4+env);
            vec3 green=vec3(0.);
            if(h<.34){
              // The green backing is luminous in the middle with dark absorption
              // just beneath the binding and a fine reflected edge at the table.
              float transmitted=smoothstep(.005,.132,h)*(1.-smoothstep(.238,.34,h));
              green=mix(vec3(.004,.100,.047),vec3(.008,.353,.127),transmitted*.87+.14-.21*x);
              green+=vec3(.08,.14,.064)*gloss+vec3(.12,.12,.015)*gauss((x+.39)*23.);
              green+=vec3(.01,.063,.023)*gauss((h-.12)*22.);
              green*=1.-.37*gauss((h-.31)*44.);
              green+=vec3(.18,.20,.067)*gauss((x+.377)*47.)*transmitted;
              green+=vec3(.05,.107,.037)*gauss((x-.426)*40.)*transmitted;
              green+=vec3(.02,.15,.073)*gauss((h-.257)*51.)*(.36+gloss);
            }
            shell=mix(green,brass,smoothstep(.293,.308,h));
          }
          if(h>.398){
            vec3 wall=mix(vec3(.696,.512,.319),vec3(.94,.813,.641),smoothstep(.391,.653,h));
            wall*=1.-.113*pos.x;
            wall+=.09*gloss+.088*gauss((h-.631)*40.);
            shell=mix(shell,wall,smoothstep(.398,.413,h));
          }
          // The window is on the left. Keep the short right wall darker
          // than the front and light the joint between adjacent pieces.
          float side=smoothstep(.39,.49,pos.x);
          shell*=1.-side*.22;
          shell+=vec3(.14,.108,.052)*side*gauss((h-.36)*26.);
          shell*=.54+.46*smoothstep(.015,.092,h);
        }

        float clearcoat=0.;
        float mask=0.;
        vec3 decal=vec3(0.);
        if(h>.606){
          vec2 outward=sign(pos)*(nd/max(radius,.0001));
          float facing=dot(outward,vec2(-.85,.53));
          float across=clamp(.5+.71*pos.x+.26*pos.y,0.,1.);
          vec3 ivory=mix(vec3(.995,.942,.831),vec3(.943,.874,.789),across);
          float roll=1.-smoothstep(.002,.078,edge);
          ivory-=vec3(.117,.119,.107)*roll*(.88-.54*facing);
          shell=mix(shell,ivory,upper);
          vec2 uv=vec2(p.x/.898,-p.z/1.203)+.5;
          vec4 icon=texture2D(sheet,st.xy+clamp(uv,.008,.992)*cell,-.27);
          mask=icon.a*smoothstep(.670,.688,h)*step(max(abs(uv.x-.5),abs(uv.y-.5)),.5);
          decal=icon.rgb;

          // The broad softbox follows the bevel. The rim and skylight
          // are negligible away from the shoulder of the tile.
          if(edge<.20){
            float u=edge-.048-dot(view,outward)*.058;
            float left=smoothstep(.0,.96,-outward.x);
            float front=max(0.,outward.y);
            float hot=gauss((u-.005)*86.)*(.169+.286*left+.21*front);
            float wash=gauss((u-.002)*29.)*(.043+.081*left+.044*front);
            float skylight=gauss((u-.014)*104.)*(.13*max(0.,-outward.y)+.086*max(0.,outward.x));
            clearcoat=hot+wash+skylight;
          }
          vec2 window=pos+vec2(.296,.475)+view*.29;
          window.x+=window.y*.255;
          clearcoat+=.45*pane(window)*smoothstep(.035,.092,edge);
          clearcoat+=.021*gauss((pos.x+pos.y*.32+.39+view.x*.51)*8.);
        }

        vec3 color=mix(sRGBTransferEOTF(vec4(shell,1.)).rgb,decal,mask);
        float crease=occ.x*gauss((p.x+.5)*36.)+occ.y*gauss((p.x-.5)*36.);
        float overhang=occ.z<0. ? -1.-occ.z : occ.z;
        float exposure=(1.-.36*crease)*(1.-.185*overhang)*(.89+.11*layer);
        color*=exposure;
        float polish=(1.-.55*overhang)*(.84+.16*layer);
        color+=vec3(.98,1.,1.)*upper*polish*clearcoat*(1.-.948*mask);
        if(mask>0.){
          float bandLight=gauss((pos.x+.41*pos.y+.15+view.x*.88+view.y*.36)*16.);
          color+=vec3(1.,.91,.68)*bandLight*mask*(.025+.135*min(1.,length(view)*2.));
        }
        // Feedback leaves the glyphs readable even at peak brightness.
        float light=0.;
        if(mode>.5 && mode<1.5) light=1.1;
        else if(mode>1.5 && mode<2.5) color=mix(color,vec3(1.,.11,.018),.40);
        else if(mode>=4. && mode<5.) {
          light=.42*(mode-4.);
          color+=vec3(.13,.082,.026)*gauss((p.x+.25*p.z+.65-1.30*(mode-4.))*7.)*(1.-.78*mask);
        } else if(mode>=5. && mode<6.) light=.36*(mode-5.);
        else if(mode>=6. && mode<7.) color+=vec3(.13,.27,.14)*gauss((p.x-.7*p.z+1.-2.*(mode-6.))*5.);
        else if(mode>=7.) {
          light=(mode-7.)*.42;
          vec2 v=pos-vec2(.377,-.555);
          float star=gauss(v.x*87.)*gauss(v.y*10.)+gauss(v.y*87.)*gauss(v.x*10.);
          color+=(star*vec3(2.,1.9,1.2)+gauss(length(v)*7.)*vec3(.56,.29,.015))*upper;
        }
        if(light>0.){
          float outline=1.-smoothstep(.012,.115,edge);
          float rim=gauss((edge-.048)*55.);
          color=mix(color,vec3(1.,.69,.07),min(.86,light*(outline*.8+.15)*(1.-.64*mask)));
          color+=vec3(.78,.47,.09)*light*(.15+rim);
        }
        #ifdef FRACTURED
          color += heat * vec3(.097,.055,.021) * (1. - .83 * mask);
          color += vec3(.01,.113,.047) * (1. - smoothstep(0.,.065,h));
        #endif
        // Blocked faces keep a neutral veil at every elevation. Preserve
        // the bevel and jade backing as a continuous edge of the layer.
        if(blocked){
          float face=(occ.z<0. ? .30 : .18)+.176*layer;
          float border=1.-smoothstep(.03,.085,edge);
          float veil=mix(.66+.12*layer,face,upper*(1.-.53*border));
          color=min(color,vec3(1.))*veil;
          float rim=gauss((edge-.046)*66.)*upper;
          color+=vec3(.99,.91,.74)*rim*(.13+.20*layer);
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh=new THREE.InstancedMesh(geometry,material,capacity);
  mesh.count=0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled=false;
  return { mesh,style,ao };
}

// Each tile projects a short, soft-edged shadow onto the layer immediately
// under it. Depth testing lets the underlying pieces and the felt receive
// the same shadow without drawing dark marks on raised neighbours.
export function contactShadows(batch) {
  const geometry = new THREE.PlaneGeometry(1.82,2.15);
  geometry.rotateX(-Math.PI/2);
  const rest = new THREE.InstancedBufferAttribute(new Float32Array(batch.mesh.instanceMatrix.count),1);
  geometry.setAttribute('restHeight',rest.setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`
      attribute float restHeight;
      varying float weight;
      varying vec2 v;
      void main(){
        v=position.xz;
        vec3 center=instanceMatrix[3].xyz;
        float lift=max(0.,center.y-restHeight);
        float scale=length(instanceMatrix[0].xyz);
        float span=length(instanceMatrix[0].xz)+.39*abs(instanceMatrix[1].x);
        weight=smoothstep(.1,.96,scale)/(1.+lift*3.);
        vec3 pt=vec3(center.x+position.x*span+.075*lift,restHeight+.008,
                     center.z+position.z*scale+.12*lift);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
      }
    `,
    fragmentShader:`
      varying float weight;
      varying vec2 v;
      float footprint(vec2 p,float width) {
        vec2 q=abs(p)-vec2(.38,.545);
        float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.113;
        return 1.-smoothstep(-width,width,d);
      }
      void main() {
        // Tight occlusion under the foot plus a soft penumbra cast
        // from the high window on the left.
        float a=.58*footprint(v,.087)
               +.48*footprint(v-vec2(.073,.075),.176)
               +.315*footprint(v-vec2(.154,.158),.248);
        a=min(.94,a);
        gl_FragColor=vec4(.047,.027,.011,a*weight);
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(geometry,material,batch.mesh.instanceMatrix.count);
  mesh.instanceMatrix=batch.mesh.instanceMatrix;
  mesh.frustumCulled=false;
  mesh.renderOrder=-2;
  return mesh;
}
