import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAX_PARTICIPANTS } from './roster.js';
import { TRACK_LENGTH, trackFrameAtS, MARBLE_RADIUS, FUNNEL, funnelSlopeAtRadius, gateCenterU } from './track.js';
import { woodLaneTexture } from './toy-model.js';

function localPoint(frame, offset, height) {
  const {pos, right, up} = frame;
  return new THREE.Vector3(
    pos.x + right.x * offset + up.x * height,
    pos.y + right.y * offset + up.y * height,
    pos.z + right.z * offset + up.z * height
  );
}

// Sweep the whole section from one inner bevel to the other. Sharing
// frames prevents daylight showing through joints on the tight top turn.
function mapleDeck(frames) {
  const positions = [], indices = [], colors = [], uvs = [];
  for (const f of frames) {
    const w = f.halfWidth;
    // Lateral distance, height, grain coordinate, brightness.
    const half = [
      [0, 0, .5, 1], [w*.64, .01, .82, 1], [w-.20, .06, .97, .79],
      [w-.15, .135, .97, .66], [w-.115, .17, .98, 1.18], [w+.045, .17, .99, 1.25],
      [w+.08, .135, .99, .96], [w+.08, .108, .9, .94],
      [w+.08, .086, .88, .58], [w+.08, .065, .84, .95],
      [w+.08, -.27, .61, .86], [w+.08, -.29, .59, .5],
      [w+.08, -.33, .56, .77], [w+.04, -.37, .54, .64],
      [w-.045, -.37, .97, .42],
    ];
    const section = [
      ...half.slice(1).reverse().map(([x,y,u,l])=>[-x,y,1-u,l]),
      ...half, [-w+.045,-.37,.03,.42]
    ];
    for (const [x,y,u,l] of section) {
      const p = localPoint(f, x, y);
      const i = positions.length / 3;
      const stride = section.length;
      positions.push(p.x,p.y,p.z);
      colors.push(l, l, l);
      uvs.push(u, f.s / 7.3);
      if (i >= stride && i % stride !== 0) {
        indices.push(i-stride-1,i-stride,i-1, i-1,i-stride,i);
      }
    }
    if (f === frames[0] || f === frames.at(-1)) {
      // Close the end grain where the lane meets the gate and the bowl.
      const n = section.length;
      const start = positions.length / 3 - n;
      const halfWidth = half.length - 1;
      for (let k=0; k<halfWidth; k++) {
        const near = start + k, far = start + 2*halfWidth - k;
        const tri = [near,far,near+1, near+1,far,far-1];
        indices.push(...(f === frames[0] ? tri : tri.reverse()));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function bracketGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0,0);
  shape.lineTo(2.95,0);
  shape.lineTo(2.95,-.16);
  shape.bezierCurveTo(2.1,-.2,1.8,-1.04,1.78,-1.52);
  shape.lineTo(1.52,-1.52);
  shape.quadraticCurveTo(1.32,-.58,0,-.37);
  shape.closePath();
  const brace = new THREE.ExtrudeGeometry(shape, {
    depth: .22, bevelSize:.035, bevelThickness:.035, bevelSegments:1, curveSegments:6,
  });
  brace.translate(0,-.34,-.11);
  const uv = brace.attributes.uv;
  for (let i=0; i<uv.count; i++) uv.setXY(i, .52 + uv.getY(i)*.22, uv.getX(i)/3);
  return brace;
}

function addBrackets(scene, maple) {
  const count = 19;
  const wood = new THREE.MeshStandardMaterial({map:maple, color:'#d0915b', roughness:.53});
  const brackets = new THREE.InstancedMesh(bracketGeometry(), wood, count);
  const pose = new THREE.Object3D();
  for (let i=0; i<count; i++) {
    const f = trackFrameAtS(TRACK_LENGTH * (i+.73)/count);
    pose.position.copy(localPoint(f,-f.halfWidth-.04,0));
    pose.rotation.y = Math.atan2(-f.right.z, f.right.x);
    pose.scale.set((f.width-.28)/2.95, 1, 1);
    pose.updateMatrix();
    brackets.setMatrixAt(i,pose.matrix);
  }
  brackets.receiveShadow = true;
  scene.add(brackets);
}

function addBalustrade(scene, frames, flare) {
  const polished = new THREE.MeshStandardMaterial({
    color:'#f8bf62', metalness:.87, roughness:.17,
    emissive:'#8c470c', emissiveIntensity:.25,
  });
  // Lathe a stepped foot, slender brass stem and rounded finial as one piece.
  const profile = [[.13,.14],[.13,.21],[.095,.24],[.062,.29],[.062,.58],
    [.089,.61],[.089,.66],[.057,.70],[.126,.76],[.132,.83],[.096,.90],[.001,.94]];
  const intervals = 50;
  const posts = new THREE.InstancedMesh(
    new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)), 10),
    polished, (intervals+1)*2
  );
  const rivets = new THREE.InstancedMesh(new THREE.SphereGeometry(.059,8,5), polished, intervals+1);
  const pose = new THREE.Object3D();
  const highlights = [];
  const rods = [];
  let index = 0;
  for (const side of [-1, 1]) {
    const rail = frames.map(f=>localPoint(f,side*f.halfWidth,.62));
    rods.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail),340,.063,8,false));
    for (let j=0; j<=intervals; j++) {
      const frame = frames[Math.round(j * (frames.length-1) / intervals)];
      pose.position.copy(localPoint(frame,side*frame.halfWidth,0));
      pose.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3().copy(frame.up));
      pose.updateMatrix();
      posts.setMatrixAt(index++,pose.matrix);
      if (side < 0) continue;
      pose.position.copy(localPoint(frame,frame.halfWidth+.076,-.096));
      pose.updateMatrix();
      rivets.setMatrixAt(j,pose.matrix);
      if (j % 3 === 0) highlights.push(localPoint(frame,frame.halfWidth,.91));
    }
  }
  const sparkle = new THREE.Points(new THREE.BufferGeometry().setFromPoints(highlights),
    new THREE.PointsMaterial({
      map:flare, size:1.6, opacity:.66, color:'#ffda86', toneMapped:false,
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    }));
  scene.add(posts, rivets, new THREE.Mesh(mergeGeometries(rods),polished), sparkle);
}

// One instanced draw for contact shadows, also available without shadow maps.
function contactShadows(scene, features) {
  const c = document.createElement('canvas');
  c.height = c.width = 64;
  const ctx = c.getContext('2d');
  const shade = ctx.createRadialGradient(32,32,0,32,32,32);
  shade.addColorStop(0,'#220b07ce');
  shade.addColorStop(.38,'#2c0c0470');
  shade.addColorStop(1,'#45130300');
  ctx.fillStyle = shade;
  ctx.fillRect(0,0,64,64);
  const fixed = [...features.pins, ...features.bells];
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(c), transparent:true, depthWrite:false,
  }), fixed.length + features.gates.length + MAX_PARTICIPANTS);
  shadows.frustumCulled = false;
  const pose = new THREE.Object3D();
  const normal = new THREE.Vector3(0,0,1), slope = new THREE.Vector3();
  function place(i, frame, offset, size) {
    const edge = Math.abs(offset) / frame.halfWidth;
    pose.position.copy(localPoint(frame, offset, .024 + .062*edge**3));
    pose.quaternion.setFromUnitVectors(normal,frame.up);
    pose.scale.setScalar(size);
    pose.updateMatrix();
    shadows.setMatrixAt(i,pose.matrix);
  }
  fixed.forEach((piece,i)=>place(i, trackFrameAtS(piece.s), piece.u, piece.radius * 4));
  scene.add(shadows);
  return sim => {
    shadows.count = fixed.length;
    for (const gate of features.gates) {
      place(shadows.count++, trackFrameAtS(gate.s), gateCenterU(gate,sim.simTime), 2*gate.barHalfWidth);
    }
    for (const m of sim.marbles) {
      if (m.stage === 'track' && m.h < 1) {
        place(shadows.count++, trackFrameAtS(m.s), m.u, MARBLE_RADIUS * (3.1-m.h));
      } else if (m.stage === 'funnel') {
        const x = m.x-FUNNEL.cx, z = m.z-FUNNEL.cz;
        const r = Math.hypot(x,z);
        const rise = funnelSlopeAtRadius(r) / r;
        slope.set(-x*rise,1,-z*rise).normalize();
        pose.position.set(m.x,m.y-MARBLE_RADIUS+.045,m.z);
        pose.quaternion.setFromUnitVectors(normal,slope);
        pose.scale.setScalar(MARBLE_RADIUS*3.4);
        pose.updateMatrix();
        shadows.setMatrixAt(shadows.count++,pose.matrix);
      }
    }
    shadows.instanceMatrix.needsUpdate = true;
  };
}

export function buildSpiralTrack(scene, flare, features) {
  const segments = 350;
  const frames = Array.from({length:segments+1}, (_,i)=>trackFrameAtS(i * TRACK_LENGTH / segments));
  const maple = woodLaneTexture();
  const ramp = new THREE.Mesh(mapleDeck(frames), new THREE.MeshStandardMaterial({
    map:maple, vertexColors:true, roughness:.47, metalness:.04,
  }));
  ramp.castShadow = true;
  ramp.receiveShadow = true;
  scene.add(ramp);
  addBrackets(scene, maple);
  addBalustrade(scene, frames, flare);
  return contactShadows(scene, features);
}
