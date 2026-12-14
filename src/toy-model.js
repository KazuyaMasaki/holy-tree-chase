import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import alpineNight from './art/alpine-night.webp';
import * as THREE from 'three';

// Long grain runs in the direction of travel. Integer wave periods keep
// the veneer seamless along the continuous spiral.
export function woodLaneTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 1024;
  const ctx = c.getContext('2d');
  const stain = ctx.createLinearGradient(0,0,512,0);
  for (const [p,tone] of [[0,'#90502c'],[.09,'#c88351'],[.26,'#e9ad72'],[.53,'#efb87e'],[.88,'#dc995e'],[1,'#a16134']]) {
    stain.addColorStop(p,tone);
  }
  ctx.fillStyle = stain;
  ctx.fillRect(0,0,512,1024);
  for (let i = 0; i < 640; i++) {
    ctx.strokeStyle = i % 3 ? '#82371221' : '#fff2c633';
    ctx.lineWidth = i % 43 ? .4 + (i % 5) * .27 : 4;
    ctx.beginPath();
    const centre = (i * 179) % 512;
    for (let y = 0; y <= 1024; y += 8) {
      const t = y * Math.PI / 512;
      const x = centre + 6*Math.sin(t+centre*.046) + 1.6*Math.cos(5*t+i*2) +
        12*Math.sin(centre*.061)*Math.cos(t*2 + .7);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Joint shadows and the bright bevel of each maple strip.
  for (const x of [18, 112, 263, 387, 493]) {
    ctx.fillStyle='#5d210a59'; ctx.fillRect(x,0,1.3,1024);
    ctx.fillStyle='#fff4bb7d'; ctx.fillRect(x+1.3,0,1.5,1024);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// The lathe maps the outer rim to the top of this strip, the goal to the bottom.
export function enamelBowlTexture() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 512;
  const ctx = c.getContext('2d');
  const lacquer = ctx.createLinearGradient(0, 0, 0, c.height);
  for (const [stop, tone] of [[0, '#700f1c'], [.2, '#c81931'], [.56, '#a50a23'], [.9, '#7c0c21'], [1, '#320316']]) {
    lacquer.addColorStop(stop, tone);
  }
  ctx.fillStyle = lacquer;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < c.width; i += 64) {
    ctx.fillStyle = '#ff997720';
    ctx.fillRect(i, 0, 32, c.height);
    ctx.fillStyle = '#ffd481';
    for (const [x, y, width, height] of [[i+32, 55, 11, 24], [i, 55, 4, 7], [i+32, 447, 7, 7]]) {
      ctx.beginPath();
      for (let n = 0; n < 8; n++) {
        const a = n * Math.PI / 4, r = n % 2 ? .28 : 1;
        ctx.lineTo(x + width * Math.cos(a) * r, y + height * Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  for (const [y, thickness] of [[19,5],[88,3],[96,1],[415,2],[424,4],[466,9],[483,22]]) {
    ctx.fillStyle = '#ffcc76';
    ctx.fillRect(0, y, c.width, thickness);
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// The opening and race surface are separate from the lacquered pedestal.
export function chimneyStand(group, gold) {
  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(2.54,2.54,1.32,64,1,true),
    new THREE.MeshStandardMaterial({color:'#a60823', roughness:.24, metalness:.46})
  );
  housing.position.y = .72;
  group.add(housing);
  const rim = [[2.54,.05],[2.75,.06],[2.75,.24],[2.62,.29],[2.51,.3],
    [2.49,1.18],[2.65,1.19],[2.74,1.26],[2.74,1.42],[2.58,1.46]];
  group.add(new THREE.Mesh(new THREE.LatheGeometry(rim.map(p=>new THREE.Vector2(...p)),64), gold));

  const opening = new THREE.Shape();
  opening.moveTo(-.55, 0);
  opening.absarc(0,.4,.55,Math.PI,0,true);
  opening.lineTo(.55,0);
  const border = new THREE.Shape();
  border.moveTo(-.67,0);
  border.absarc(0,.4,.67,Math.PI,0,true);
  border.lineTo(.67,0);
  border.lineTo(.53,0);
  border.absarc(0,.4,.53,0,Math.PI,false);
  border.lineTo(-.53,0);
  const doors = new THREE.InstancedMesh(new THREE.ShapeGeometry(opening),
    new THREE.MeshBasicMaterial({color:'#260f18'}), 8);
  const trim = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(border,{
    bevelThickness:.024, bevelSize:.018, bevelSegments:1, depth:.21, curveSegments:8,
  }),gold,8);
  const pose = new THREE.Object3D();
  for (let i=0; i<8; i++) {
    const angle = i * Math.PI/4;
    pose.rotation.y = angle;
    pose.position.set(2.56 * Math.sin(angle),.22,2.56 * Math.cos(angle));
    pose.updateMatrix();
    doors.setMatrixAt(i,pose.matrix);
    pose.translateZ(-.10);
    pose.updateMatrix();
    trim.setMatrixAt(i,pose.matrix);
  }
  group.add(doors,trim);
}

const pines = [
  [-16,11,.91],[-19,3,.78],[-16,-4,1.18],[-13,-9,.81],[-7,-14,1.10],
  [-9,19,.78],[10,18,.84],[14,13,1.07],[-9,-11,.69],[4,-16,1.17],
  [10,-13,.79],[17,-4,.96],[20,2,1.05],[17,12,.68],[-12,16,.64],
  [-11,18,.54],[12,17,.48],[-16,-1,.7],[7,-15,.75],
];
const parcels = [
  [-6.0,15.1,1.55],[-7.5,14.4,1.15],[-6.9,16.3,.88],[6.2,15.6,1.33],
  [7.45,15.2,1.14],[6.9,16.75,.88],[-13.8,10.8,1.19],[-12.65,11.4,.77],
  [12.7,9.8,1.1],[12.9,-3,1.21],[-11,-6,1.55],[-2,-11,1.48],[0,-12,.86],
];

export function toyLandscape(scene) {
  const plinth = new THREE.Group();
  plinth.position.z = 4;
  for (const [top,bottom,height,y,color] of [
    [22.9,22.3,.55,-1.35,'#74452b'], [22.3,22.55,.57,-.85,'#945837'],
    [22.65,22.55,.11,-.55,'#c09751'], [22.85,22.65,.45,-.30,'#71442c'],
    [22.75,22.85,.12,-.035,'#7895bb'],
  ]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,height,88),new THREE.MeshStandardMaterial({color,roughness:.62}));
    disc.position.y = y; disc.receiveShadow = true; plinth.add(disc);
  }
  // Shallow snowdrifts around the diorama. Fixed colours give the moonlit
  // edges and the pools of lantern light without adding dynamic lights.
  const drifts = new THREE.RingGeometry(0, 22.74, 112, 36);
  drifts.rotateX(-Math.PI / 2);
  const verts = drifts.attributes.position;
  const colors = [];
  const blue = new THREE.Color('#395477'), white = new THREE.Color('#b7cdea');
  const warm = new THREE.Color('#ffd899');
  const footprints = [[0,0,9,9],[0,16,5,5],[-19,6,4,4],[20,7,4,4],[-12,-12,4,4],[14,-10,4,4]];
  for (const [x,z,size] of pines.concat(parcels)) footprints.push([x,z,2*size,1.8*size]);
  for (let i = 0; i < verts.count; i++) {
    const x = verts.getX(i), z = verts.getZ(i);
    const r = Math.hypot(x, z);
    const roll = .47 + .20 * Math.cos(x * .72 + z * .23) + .23 * Math.sin(z * .95 - x * .37)
      + .09 * Math.cos(3*x+5*z);
    const edge = THREE.MathUtils.smoothstep(r, 10, 20);
    const height = (.018 + roll * (.08 + edge * .44)) * (1 - THREE.MathUtils.smoothstep(r, 21.3, 22.6));
    verts.setY(i, .02 + height);
    const color = blue.clone().lerp(white, .2 + .52 * roll);
    const light = Math.exp(-((Math.abs(x) - 14.3) ** 2 + (z - 9.4) ** 2) / 9);
    const radiance = Math.exp(-((Math.abs(x) - 5.5) ** 2 + (z - 11.3) ** 2) / 13);
    color.lerp(warm, light + .65 * radiance);
    for (const [px, pz, w, h] of footprints) {
      const d = ((x-px)/w)**2 + ((z+plinth.position.z-pz)/h)**2;
      color.multiplyScalar(1 - .72 * Math.exp(-1.8 * d));
    }
    colors.push(color.r, color.g, color.b);
  }
  drifts.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  drifts.computeVertexNormals();
  const terrain = new THREE.Mesh(drifts, new THREE.MeshStandardMaterial({vertexColors:true, roughness:.9}));
  terrain.receiveShadow = true;
  plinth.add(terrain);
  scene.add(plinth);
  const backdrop = new THREE.TextureLoader().load(alpineNight);
  backdrop.colorSpace = THREE.SRGBColorSpace;
  backdrop.wrapS = THREE.MirroredRepeatWrapping;
  const cyclorama = new THREE.CylinderGeometry(95,95,330,96,1,true);
  const uv = cyclorama.attributes.uv;
  for (let i=0; i<uv.count; i++) uv.setY(i, .5 + (uv.getY(i)-.5)*330/92);
  const alpineRing = new THREE.Mesh(
    cyclorama,
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        panorama: {value:backdrop},
        sky: {value:new THREE.Color('#041125')},
        floor: {value:new THREE.Color('#08142c')},
      },
      vertexShader: `varying vec2 vUv; void main() {
        vUv = uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `uniform sampler2D panorama; uniform vec3 sky,floor; varying vec2 vUv;
        void main() {
          vec3 ink = texture2D(panorama,vec2(vUv.x*2.,clamp(vUv.y,0.,1.))).rgb;
          ink=mix(floor,ink,smoothstep(0.,.15,vUv.y));
          ink=mix(ink,sky,smoothstep(.89,1.,vUv.y));
          gl_FragColor=vec4(ink,1.);
          #include <colorspace_fragment>
        }`,
    })
  );
  alpineRing.position.y = 8;
  scene.add(alpineRing);

}

// A gabled chalet made from stained timber, a snow-covered pitched roof, and inset lit panes.
export function alpineChalets(scene, locations) {
  const group = new THREE.Group();
  const mat = color => new THREE.MeshStandardMaterial({color,roughness:.79});
  const plaster=mat('#9a592f'), oak=mat('#4e291c'), tile=mat('#7a301e'), snow=mat('#cdddf6');
  const gold = new THREE.MeshBasicMaterial({color:'#ffdf85', toneMapped:false});
  function box(w,h,d,x,y,z,material,tilt=0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z); mesh.rotation.z=tilt; group.add(mesh);
    return mesh;
  }
  box(3.55,2.65,3.05,0,1.34,0,plaster);
  const face = new THREE.Shape();
  face.moveTo(-1.77,0);face.lineTo(1.77,0);face.lineTo(0,1.32);face.closePath();
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(face,{depth:3.05,bevelEnabled:false}),oak);
  gable.position.set(0,2.65,-1.53);group.add(gable);
  for(const side of [-1,1]) {
    box(2.62,.25,3.65,side,3.25,0,tile,-side*.63);
    box(2.68,.24,3.74,side,3.5,0,snow,-side*.63);
    box(.13,2.65,.12,side*1.64,1.34,1.54,oak);
    const x=side*1.08;
    box(.73,.89,.09,x,1.64,1.56,oak);
    box(.57,.72,.06,x,1.65,1.64,gold);
    box(.055,.75,.07,x,1.65,1.69,oak);
    box(.62,.055,.07,x,1.65,1.69,oak);
    box(.91,.11,.18,x,1.16,1.64,snow);
    box(.08,2.66,.11,side*.52,1.33,1.55,oak);
    for (const z of [-.71,.71]) {
      box(.14,.98,.82,side*1.77,1.61,z,oak);
      box(.08,.76,.64,side*1.85,1.61,z,gold);
      box(.08,.79,.063,side*1.9,1.61,z,oak);
      box(.08,.065,.67,side*1.9,1.61,z,oak);
      box(.22,.1,.93,side*1.85,1.12,z,snow);
    }
  }
  box(.78,1.78,.11,0,.9,1.57,oak);
  box(.54,.54,.06,0,3.06,1.58,gold);
  box(.054,.59,.07,0,3.06,1.63,oak);
  box(.58,.054,.07,0,3.06,1.63,oak);
  box(1.12,.21,.54,0,.2,1.81,oak);
  box(3.66,.12,.16,0,2.62,1.52,oak);
  box(.48,1.16,.54,.88,3.98,-.62,tile);
  box(.58,.15,.64,.88,4.55,-.62,snow);
  group.updateMatrixWorld(true);
  // Bake the fixed timbers into a single draw per finish for the whole village.
  for (const finish of [plaster, oak, tile, snow, gold]) {
    const parts = group.children.filter(part => part.material === finish);
    const transformed = parts.map(part => {
      const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      return geometry.applyMatrix4(part.matrixWorld);
    });
    const joined = mergeGeometries(transformed);
    const cottages = new THREE.InstancedMesh(joined, finish, locations.length);
    const pose = new THREE.Object3D();
    locations.forEach((loc,i) => {
      pose.position.set(loc.x,0,loc.z);
      pose.rotation.y = loc.ry;
      pose.scale.setScalar(loc.s);
      pose.updateMatrix();
      cottages.setMatrixAt(i,pose.matrix);
    });
    cottages.castShadow = true;
    cottages.receiveShadow = true;
    scene.add(cottages);
    transformed.forEach(geometry => geometry.dispose());
  }
  group.children.forEach(part => part.geometry.dispose());
}

export function miniaturePines(scene) {
  // Stagger successive skirts, with a dark fringe of exposed needles below
  // each snowy bough. The complete grove is a single draw.
  const geometry = new THREE.BufferGeometry();
  const vertices = [], colors = [], indices = [];
  const needles = new THREE.Color('#103629'), frost = new THREE.Color('#e2ebfa');
  const sides = 24;
  for (let layer=0; layer<6; layer++) {
    const r = 1.55 - .22*layer;
    const y = .54 + layer*.76;
    const profile = [[.07,-.22,0],[.99,-.1,.02],[.92,.05,.05],[.86,.1,.82],[.77,.26,1],[.02,1.42,1]];
    profile.forEach(([radius,height,whiteness],row) => {
      for (let k=0; k<sides; k++) {
        const a = 2*Math.PI*k/sides + .33*layer;
        const tilt = .5 + .32*Math.cos(7*a + layer) + .18*Math.sin(11*a + 2.8*layer);
        const length = r * radius * (.67 + .48*tilt);
        const i = vertices.length / 3;
        vertices.push(length*Math.sin(a), y+height-radius*.37*tilt, length*Math.cos(a));
        const color = needles.clone().lerp(frost,whiteness * (.26 + .73*tilt));
        colors.push(color.r,color.g,color.b);
        if (!row) continue;
        const next = k+1 === sides ? i-k : i+1;
        indices.push(i-sides,next-sides,i, next-sides,next,i);
      }
    });
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const grove = new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.89,side:THREE.DoubleSide,
  }),pines.length);
  const pose = new THREE.Object3D();
  pines.forEach(([x,z,size],i) => {
    pose.position.set(x,.1,z);
    pose.scale.setScalar(size);
    pose.rotation.y=i*.66;
    pose.updateMatrix();
    grove.setMatrixAt(i,pose.matrix);
  });
  grove.castShadow = true;
  grove.receiveShadow = true;
  scene.add(grove);
}

export function wrappedGifts(scene) {
  const box = mergeGeometries([new THREE.BoxGeometry(1,.83,1),
    new THREE.BoxGeometry(1.05,.19,1.05).translate(0,.35,0)]);
  const ribbon = mergeGeometries([
    new THREE.BoxGeometry(1.07,.91,.155), new THREE.BoxGeometry(.155,.91,1.07),
    ...[-1,1].map(d => new THREE.TorusGeometry(.12,.031,4,12)
      .scale(1.35,.68,1).rotateZ(d*.49).translate(d*.16,.55,0)),
  ]);
  const paper = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({roughness:.47}),parcels.length);
  const satin = new THREE.InstancedMesh(ribbon,
    new THREE.MeshStandardMaterial({metalness:.56,roughness:.25}),parcels.length);
  const pose = new THREE.Object3D();
  parcels.forEach(([x,z,s],i)=>{
    pose.position.set(x,.425*s+.1,z);
    pose.rotation.y = .85*i;
    pose.scale.setScalar(s);
    pose.updateMatrix();
    paper.setMatrixAt(i,pose.matrix);
    satin.setMatrixAt(i,pose.matrix);
    const cream = i%3 === 1;
    paper.setColorAt(i,new THREE.Color(cream ? '#ffedc4' : '#ae031b'));
    satin.setColorAt(i,new THREE.Color(cream ? '#d10520' : '#ffc350'));
  });
  paper.castShadow = true;
  scene.add(paper,satin);
}
