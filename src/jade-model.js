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
export const frontCamera = Object.freeze({ fov: 11.8, pitch: 0.407 });

// Project the full solid, including the jade foot, at the board's viewing
// angle. Tile widths are in model units. Only the overlay is orthographic.
export function projectedTileRatio(pitch = frontCamera.pitch) {
  return (tileSize.length * Math.cos(pitch) + tileSize.thickness * Math.sin(pitch)) / tileSize.width;
}

export function fitCamera(camera, points, target, aspect) {
  const back = new THREE.Vector3(0, Math.cos(frontCamera.pitch), Math.sin(frontCamera.pitch));
  const right = new THREE.Vector3().crossVectors(camera.up, back).normalize();
  const up = new THREE.Vector3().crossVectors(back, right);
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
  camera.near = 0.09;
  camera.far = distance + 50;
  camera.position.copy(target).addScaledVector(back, distance);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  camera.projectionMatrix.elements[8] = (extent.left + extent.right) / 2;
  camera.projectionMatrix.elements[9] = (extent.top + extent.bottom) / 2;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

export function porcelainGeometry() {
  const halfLength = tileSize.length / 2, top = tileSize.thickness, vertices = [], indices = [];
  const sections = [
    [0, 0.069, 0.119],
    [0.009, 0.044, 0.134],
    [0.029, 0.020, 0.142],
    [0.053, 0.008, 0.151],
    [0.091, 0.001, 0.154],
    [0.288, 0.001, 0.155],
    [0.314, 0.006, 0.151],
    [0.324, 0.002, 0.152],
    [0.351, 0.000, 0.155],
    [0.389, 0.001, 0.154],
    [0.399, 0.006, 0.151],
    [0.411, 0.002, 0.153],
    [0.456, 0.000, 0.156],
    [top - 0.129, 0, 0.156],
    [top - 0.086, 0.003, 0.153],
    [top - 0.060, 0.010, 0.148],
    [top - 0.040, 0.021, 0.139],
    [top - 0.025, 0.035, 0.127],
    [top - 0.014, 0.053, 0.111],
    [top - 0.007, 0.077, 0.092],
    [top - 0.003, 0.118, 0.075],
    [top - 0.0008, 0.185, 0.061],
    [top, 0.245, 0.044],
  ];
  const steps = 10, count = (steps + 1) * 4;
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
  const last = (sections.length - 1) * count;
  for (let col = 1; col < count - 1; col++) indices.push(last, last + col + 1, last + col, 0, col, col + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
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
        float edge=-roundBox(pos,vec2(.5,.66667),.156);
        float upper=smoothstep(.606,.695,h);
        float mode=st.z;
        float blocked=(mode>2.5 && mode<3.25) ? 1. : 0.;
        vec2 view=eye.xz-vec2(0.,.395);
        // The rounded shoulder has continuous curvature across the four
        // quadrants. Use its local outward direction for the strip lights.
        vec2 knee=abs(pos)-vec2(.344,.51067);
        vec2 nd=max(knee,vec2(0.));
        vec2 outward=sign(pos)*(nd/max(length(nd),.0001));
        float grazing=dot(view,outward);
        float facing=dot(outward,vec2(-.85,.53));
        float x=pos.x+view.x*.32;
        float gloss=gauss((x+.327)*16.)+.44*gauss((x-.351)*19.);
        float rim=gauss((edge-.048)*55.);

        // Thin raised gold binding. Abrupt dark-to-bright transitions in
        // the reflected horizon keep it legible even at phone scale.
        float band=smoothstep(.293,.308,h)*(1.-smoothstep(.398,.413,h));
        float white=smoothstep(.390,.410,h);
        float env=.54+.21*cos(x*18.+.45)+.18*sin(32.*x-.4)+.39*gloss;
        float stripe=gauss((h-.357)*34.);
        vec3 brass=mix(vec3(.45,.185,.008),vec3(1.,.76,.045),clamp(.4*env+.66*stripe,0.,1.));
        brass+=vec3(.59,.48,.235)*(gauss((h-.373)*100.)+.69*gloss)*stripe;
        brass*=.58+.42*smoothstep(.303,.335,h);
        brass+=vec3(.24,.168,.017)*gauss((h-.332)*90.)*(.4+env);
        // The green backing is luminous in the middle with dark absorption
        // just beneath the binding and a fine reflected edge at the table.
        float transmitted=smoothstep(.005,.132,h)*(1.-smoothstep(.238,.34,h));
        vec3 green=mix(vec3(.004,.100,.047),vec3(.008,.353,.127),transmitted*.87+.14-.21*x);
        green+=vec3(.08,.14,.064)*gloss+vec3(.12,.12,.015)*gauss((x+.39)*23.);
        green+=vec3(.01,.063,.023)*gauss((h-.12)*22.);
        green*=1.-.37*gauss((h-.31)*44.);
        green+=vec3(.18,.20,.067)*gauss((x+.377)*47.)*transmitted;
        green+=vec3(.05,.107,.037)*gauss((x-.426)*40.)*transmitted;
        green+=vec3(.02,.15,.073)*gauss((h-.257)*51.)*(.36+gloss);
        // Warm diffuse core and cool specular reflection in the clear glaze.
        float across=clamp(.5+.71*pos.x+.26*pos.y,0.,1.);
        vec3 wall=mix(vec3(.696,.512,.319),vec3(.94,.813,.641),smoothstep(.391,.653,h));
        wall*=1.-.113*pos.x;
        wall+=.09*gloss+.088*gauss((h-.631)*40.);
        vec3 ivory=mix(vec3(.995,.942,.831),vec3(.943,.874,.789),across);
        ivory+=vec3(.016,.009,.003)*gauss((length(pos+vec2(.10,-.19))-.33)*3.5);
        float roll=1.-smoothstep(.002,.078,edge);
        ivory-=vec3(.117,.119,.107)*roll*(.88-.54*facing);
        vec3 shell=mix(mix(green,wall,white),brass,band);
        shell=mix(shell,ivory,upper);
        vec3 color=sRGBTransferEOTF(vec4(shell,1.)).rgb;
        vec2 uv=vec2(p.x/.898,-p.z/1.203)+.5;
        vec4 icon=texture2D(sheet,st.xy+clamp(uv,.008,.992)*cell,-.27);
        float mask=icon.a*smoothstep(.670,.688,h)*step(max(abs(uv.x-.5),abs(uv.y-.5)),.5);
        color=mix(color,icon.rgb,mask);
        // Large softbox over the left shoulder and a reflected white lip.
        // The light travels around the bevel as the physical tile tips.
        float u=edge-.048-grazing*.058;
        float left=smoothstep(.0,.96,-outward.x);
        float front=max(0.,outward.y);
        float hot=gauss((u-.005)*86.)*(.169+.286*left+.21*front);
        float wash=gauss((u-.002)*29.)*(.043+.081*left+.044*front);
        float cap=gauss((pos.x-.364+view.x*.13)*18.)*gauss((pos.y-.576)*22.);
        vec2 window=pos+vec2(.296,.475)+view*.29;
        window.x+=window.y*.255;
        float paneLight=(.45*pane(window)+.025*gauss(length(window)*6.));
        float soft=.021*gauss((pos.x+pos.y*.32+.39+view.x*.51)*8.);
        // A cool skylight runs across the far edge and down the right
        // shoulder. The window reflection fades as it rolls off the dome.
        float skylight=gauss((u-.014)*104.)*(.13*max(0.,-outward.y)+.086*max(0.,outward.x));
        paneLight*=smoothstep(.035,.092,edge);
        float clearcoat=hot+wash+.192*cap+paneLight+soft+skylight;
        float crease=occ.x*gauss((p.x+.5)*36.)+occ.y*gauss((p.x-.5)*36.);
        float exposure=(1.-.18*crease)*(1.-.155*occ.z)*(.965+.035*occ.w)*(1.-.085*blocked);
        color*=vec3(exposure,pow(exposure,1.09),pow(exposure,1.21));
        float polish=(1.-.23*blocked)*(1.-.55*occ.z)*(.84+.16*occ.w);
        color+=vec3(.98,1.,1.)*upper*polish*clearcoat*(1.-.948*mask);
        // Directional narrow reflection on enamel and chased metal, strongest
        // in motion. Keep the deep red and cobalt centres saturated.
        float bandLight=gauss((pos.x+.41*pos.y+.15+view.x*.88+view.y*.36)*16.);
        color+=vec3(1.,.91,.68)*bandLight*mask*(.025+.135*min(1.,length(view)*2.));

        // Feedback leaves the glyphs readable even at peak brightness.
        float outline=1.-smoothstep(.012,.115,edge);
        float light=0.;
        if(mode>.5 && mode<1.5) light=1.1;
        else if(mode>1.5 && mode<2.5) color=mix(color,vec3(1.,.11,.018),.40);
        else if(mode>=3.25 && mode<3.9) light=(mode-3.25)*1.7;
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
        color=mix(color,vec3(1.,.69,.07),min(.86,light*(outline*.8+.15)*(1.-.64*mask)));
        color+=vec3(.78,.47,.09)*light*(.15+rim);
        #ifdef FRACTURED
          // Fresh fractures have a satin ceramic core crossed by the
          // same narrow brass seam and green backing as the outside.
          if (dot(cutNormal,cutNormal) > .4) {
            vec3 n = normalize(cutNormal);
            float key = max(0., dot(n,vec3(-.51,.74,.44)));
            float glint = pow(max(0.,dot(n,vec3(-.29,.4,.869))),18.);
            float reflection = gauss(9. * (p.z + .8 * p.x - .52 * h + .42 * n.y));
            float grazingCut = (1. - n.z) * (1. - n.z);
            vec3 stone = mix(vec3(.014,.28,.127),vec3(.98,.826,.59),white);
            stone = mix(stone,vec3(1.,.52,.04),band);
            float warm = .39 + .5 * key + .19 * h + .12 * reflection;
            color = stone * warm + vec3(.021,.057,.05) * (1. - white);
            color += vec3(1.,.96,.79) * (glint + .21 * reflection + .32 * grazingCut);
            color += vec3(1.,.60,.09) * (heat * .56 + .26 * band);
          } else {
            color += heat * vec3(.097,.055,.021) * (1. - .83 * mask);
            color += vec3(.01,.113,.047) * (1. - smoothstep(0.,.065,h));
          }
        #endif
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
        float a=.52*footprint(v-vec2(.026,.062),.095)
               +.36*footprint(v-vec2(.042,.089),.196)
               +.235*footprint(v-vec2(.073,.129),.304);
        a=min(.94,a);
        gl_FragColor=vec4(.085,.039,.015,a*weight);
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(geometry,material,batch.mesh.instanceMatrix.count);
  mesh.instanceMatrix=batch.mesh.instanceMatrix;
  mesh.frustumCulled=false;
  mesh.renderOrder=-2;
  return mesh;
}
