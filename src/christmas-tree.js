import * as THREE from 'three';
import { SPIRAL_TURNS, spiralPositionAtT, trackWidthAtT } from './track.js';

// Bottom to top. Height is measured at the tip of each branch.
export const treeLayers = [
  { y: 1.62, r: 10.05, rise: 7.2, count: 15 },
  { y: 4.38, r: 9.20, rise: 6.8, count: 16 },
  { y: 7.18, r: 8.22, rise: 6.6, count: 15 },
  { y: 10.08, r: 7.31, rise: 6.2, count: 14 },
  { y: 12.91, r: 6.31, rise: 5.9, count: 14 },
  { y: 15.68, r: 5.40, rise: 5.6, count: 13 },
  { y: 18.35, r: 4.50, rise: 5.2, count: 12 },
  { y: 20.93, r: 3.58, rise: 4.8, count: 12 },
  { y: 23.45, r: 2.71, rise: 4.4, count: 11 },
  { y: 25.68, r: 1.87, rise: 3.6, count: 10 },
  { y: 27.33, r: 1.06, rise: 2.7, count: 9 },
];
const tau = Math.PI * 2;

// Fine needles share one cutout texture. Each curved shoot is drawn from
// multiple angles by the same mesh, including when the camera looks up at it.
function needleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  let seed = 127;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  ctx.lineCap = 'round';
  function stroke(x, y, u, v, w, tone) {
    ctx.strokeStyle = 'rgb(' + tone + ',' + tone + ',' + tone + ')';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  }
  function spray(x0, y0, dx, dy, size, count) {
    stroke(x0, y0, x0 + dx, y0 + dy, 5 * size, 117);
    for (let i = 0; i < count; i++) {
      const t = random();
      const x = x0 + dx*t, y = y0 + dy*t;
      const s = size * (.56 + .44 * random()) * (1 - .44 * t);
      const a = Math.atan2(dx, -dy) + (random() - .5) * 2.64;
      stroke(x, y, x + Math.sin(a)*s*47, y - Math.cos(a)*s*47,
        s * 4.8, Math.floor(102 + 138 * random() + 14*t));
    }
  }
  for (let i = 0; i < 22; i++) {
    for (const sign of [-1,1]) {
      const y = 582 - i * 23 + 18 * random();
      const length = .55 + .45 * random();
      spray(128, y, sign * (60 + 42 * random()) * length, -94 * length, 1, 104);
    }
  }
  spray(128, 540, 0, -511, 1.12, 520);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

// The last third of the branch is almost horizontal and holds the snow.
const branchY = t => (1 - t) ** 1.68 + .032 * t ** 8;

function firBranchGeometry(simple = false) {
  const positions = [], colors = [], uvs = [], indices = [];
  const dark = new THREE.Color('#0b291d'), green = new THREE.Color('#53764a');
  const color = new THREE.Color();
  const rows = simple ? 2 : 4;
  function shoot(start, end, offset, breadth, cant, droop) {
    const first = positions.length / 3;
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const z = start + (end - start) * t;
      const x = offset * t ** 1.28;
      const width = breadth * (.33 + .75 * Math.sin(Math.PI * t * .98));
      for (const side of [-1, 0, 1]) {
        const ridge = side ? side * cant : .056;
        const y = branchY(z) + ridge * width - droop * t ** 3;
        // Ease lateral growth out from the trunk so the innermost
        // sprays cannot poke through the narrow first turn.
        const spread = THREE.MathUtils.smoothstep(z, 0, .69);
        positions.push((x + side * width) * spread, y, z);
        color.copy(dark).lerp(green, (.12 + .88 * t) * (side ? .7 : 1));
        colors.push(color.r, color.g, color.b);
        uvs.push(.5 + side * .5, t);
        if (row > 0 && side !== 1) {
          const a = first + (row - 1) * 3 + side + 1;
          indices.push(a, a+3, a+1, a+1, a+3, a+4);
        }
      }
    }
  }
  shoot(.015, .82, 0, .98, 0, .1);
  shoot(.42, 1, 0, .47, .07, 0);
  const pairs = simple ? 3 : 5;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const spread = .49 + .37 * Math.sin(t * Math.PI);
    for (const side of [-1, 1]) {
      const stagger = side < 0 ? .036 : 0;
      const lean = .06 + .12 * Math.cos(7*t);
      shoot(.09 + .59*t, .49 + t*.45 + stagger, side * spread,
        (simple ? .70 : .52) - .18 * t, side * lean, .04 + .07 * Math.cos(5*t + side));
      if (!simple && i === 4) {
        shoot(.32 + .32*t, .64 + .28*t, side * spread * .65, .34, -side * .16, -.07);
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

// Rounded ridges taper into three uneven lobes. Shared local coordinates
// keep each cap seated on its branch even where the spiral narrows the tree.
function snowCapGeometry() {
  const positions = [], colors = [], indices = [];
  const pale = new THREE.Color('#e1e9f3'), shade = new THREE.Color('#627faa');
  for (const side of [0, -1, 1]) {
    const first = positions.length / 3;
    for (let row = 0; row <= 7; row++) {
      const t = row / 7;
      const full = Math.sqrt(1 - (2*t - 1)**2) * (1 + .22*Math.cos(t*17 + side*3));
      const z = (side ? .706 : .64) + (side ? .18 + side*.034 : .34) * t;
      for (let k = 0; k < 7; k++) {
        const a = k * tau / 7;
        const edge = Math.cos(a) * full;
        const x = side*t*.51 + edge * (side ? .21 : .32) + .046 * Math.sin(8*t);
        const y = branchY(z) + .035 + Math.sin(a) * full * .056 - Math.abs(side) * .039*t
          + .008 * Math.sin(2*k + 4*row) - .02*t**5;
        positions.push(x, y, z);
        const c = shade.clone().lerp(pale, .54 + Math.sin(a)*.45);
        colors.push(c.r,c.g,c.b);
        if (row === 0) continue;
        const n = first + (row-1)*7;
        const i = n+k, j = n+(k+1)%7;
        indices.push(i,j,i+7, j,j+7,i+7);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// The crown can spread between turns; along the track the branch ends just inside
// the guard rail. Also allow room for the small ornaments hanging below the tips.
function branchReach(angle, layer, reach) {
  const halfAngle = Math.PI / layer.count;
  // The side shoots fan out more widely than the terminal tip.
  for (let offset = -2; offset <= 2; offset++) {
    const sector = ((angle + halfAngle * offset) / tau + 1) % 1;
    for (let turn = 0; turn < SPIRAL_TURNS; turn++) {
      const t = (turn + sector) / SPIRAL_TURNS;
      const track = spiralPositionAtT(t);
      if (track.y >= layer.y - 2.25 && track.y <= layer.y + 1.8) {
        reach = Math.min(reach, track.r - trackWidthAtT(t) / 2 - .4);
      }
    }
  }
  return reach;
}

function brassStar() {
  const positions = [], colors = [];
  const gold = ['#ffdc83', '#c28735', '#f0be62', '#ac702c'].map(c => new THREE.Color(c));
  const middle = [0, 0, .54];
  function point(i) {
    const a = i * Math.PI / 8 + Math.PI / 2;
    const radius = i % 2 ? .77 : i % 4 ? 1.77 : 2.35;
    return [Math.cos(a) * radius, Math.sin(a) * radius, 0];
  }
  for (let i = 0; i < 16; i++) {
    const a = point(i), b = point(i + 1);
    positions.push(...middle, ...a, ...b, 0, 0, -.38, ...b, ...a);
    const c = gold[i % 4];
    const centre = c.clone().multiplyScalar(i%2 ? 2 : 3.7);
    const edge = c.clone().multiplyScalar(i%2 ? .44 : .83);
    for (const tone of [centre,edge,c,centre,c,edge]) colors.push(tone.r,tone.g,tone.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const star = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: .72, roughness: .22, emissive: '#ff9b18', emissiveIntensity: .21,
  }));
  // Narrow gilt edges catch the key light from all camera angles.
  const rim = [];
  for (let i = 0; i < 16; i++) rim.push(...point(i), ...point(i+1), ...middle, ...point(i));
  const edge = new THREE.BufferGeometry();
  edge.setAttribute('position', new THREE.Float32BufferAttribute(rim,3));
  star.add(new THREE.LineSegments(edge, new THREE.LineBasicMaterial({color:'#fff1b3',toneMapped:false})));
  star.position.y = 31.54;
  return star;
}

// A swag follows the open band between turns rather than crossing the lane.
function addBeadGarland(group, lamps) {
  const path = [];
  const arcs = 15;
  for (let i=0; i<=arcs*32; i++) {
    const turn = i / (arcs*32) * .96;
    const f = spiralPositionAtT(turn);
    const u = (i % 32) / 32;
    const sag = (1.0 + .63 * turn) * 4*u*(1-u);
    const r = f.r - .48 + turn * .95 + .24 * sag;
    const y = f.y - 2.23 - sag;
    path.push(new THREE.Vector3(r*Math.sin(f.theta), y, r*Math.cos(f.theta)));
  }
  const curve = new THREE.CatmullRomCurve3(path);
  const points = curve.getSpacedPoints(Math.floor(curve.getLength() / .215));
  const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({color:'#b98c47'}));
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(.095, 5, 4),
    new THREE.MeshStandardMaterial({metalness:.68, roughness:.24, emissive:'#ac5423', emissiveIntensity:.2}), points.length);
  const colors = ['#f9b243','#fff3c9','#eeb769','#a31017','#fedd99'].map(c=>new THREE.Color(c));
  const mat = new THREE.Matrix4();
  points.forEach((point,i) => {
    beads.setMatrixAt(i,mat.makeTranslation(point.x,point.y,point.z));
    beads.setColorAt(i,colors[i % colors.length]);
    if (i % 9 === 0) lamps.push(point);
  });
  group.add(wire,beads);
  return beads;
}

export function buildChristmasTree(scene, flareMap, needles = needleTexture()) {
  const group = new THREE.Group();
  scene.add(group);
  const profile = [[.08, .02], [1.65, .02], [1.73, .22], [1.51, .40], [1.38, 2.5],
    [.99, 8], [.64, 17], [.22, 26.7], [.16, 29.4], [.35, 29.50], [.26, 29.73], [.11, 29.95]];
  const trunk = new THREE.Mesh(
    new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 32),
    new THREE.MeshStandardMaterial({color: '#775134', roughness: .71})
  );
  group.add(trunk);

  const bronze = new THREE.MeshStandardMaterial({color: '#cc9c55', metalness: .67, roughness: .37});
  const ferrule = new THREE.Mesh(new THREE.LatheGeometry([
    [.16, 29.32], [.37, 29.43], [.38, 29.51], [.23, 29.59], [.19, 29.90], [.12, 30.08],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 24), bronze);
  group.add(ferrule);

  const count = treeLayers.reduce((sum, layer) => sum + layer.count * 2, 0);
  const detailedBranch = firBranchGeometry();
  const lightBranch = firBranchGeometry(true);
  const sprigs = new THREE.InstancedMesh(detailedBranch, new THREE.MeshStandardMaterial({
    map: needles, alphaTest: .34, vertexColors: true, roughness: .95, side: THREE.DoubleSide,
  }), count);
  const pose = new THREE.Object3D();
  const shade = new THREE.Color();
  const snow = new THREE.InstancedMesh(snowCapGeometry(), new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.91,
  }), count);
  const shadeA = new THREE.Color('#89a698'), shadeB = new THREE.Color('#fff6cf');
  const lamps = [], pendants = [];
  let slot = 0;
  snow.count = 0;
  treeLayers.forEach((layer, level) => {
    for (let j = 0; j < layer.count * 2; j++) {
      // Interleave long boughs with a second tier of slightly shorter sprays.
      const upper = j % 2;
      const offset = Math.sin(level * 3.7 + j * 5.3);
      const angle = j * Math.PI / layer.count + level * 2.39996 + .043 * offset;
      const y = layer.y + offset * .27 + upper * (level > 8 ? .73 : 1.26);
      const reach = (layer.r + Math.min(layer.r * .56, 1.89)) * (1 + .065 * offset - upper * .12);
      const radius = branchReach(angle, {y, count:layer.count}, reach);
      const rise = layer.rise * (.97 + .073 * Math.cos(j * 2.7) - .12 * upper);
      pose.position.set(0, y, 0);
      pose.rotation.set(0, angle, 0);
      pose.scale.set(radius * Math.sin(Math.PI / layer.count) * 1.22, rise, radius);
      pose.updateMatrix();
      sprigs.setMatrixAt(slot, pose.matrix);
      shade.copy(shadeA).lerp(shadeB, .46 + .38 * Math.sin(j * 1.7 + level * 2.3));
      sprigs.setColorAt(slot++, shade);
      if (radius > reach*.83 && Math.cos(j*8.2 + level*4.72) > .22) {
        snow.setMatrixAt(snow.count++, pose.matrix);
      }
      const tip = new THREE.Vector3(0, branchY(1), 1).applyMatrix4(pose.matrix);
      if ((j + level) % 4 === 1 && tip.y > 2) pendants.push(tip);
      else lamps.push(tip);
      if (!upper || level % 2 === 1) {
        lamps.push(new THREE.Vector3(.58, branchY(.92), .92).applyMatrix4(pose.matrix));
      }
    }
  });
  sprigs.castShadow = true;
  sprigs.receiveShadow = true;
  snow.receiveShadow = true;
  group.add(sprigs, snow);
  const beads = addBeadGarland(group, lamps);

  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 5, 4),
    new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}), lamps.length);
  const bulbMeta = [];
  const glowColors = ['#ffe4a4', '#fff6d4', '#ffbc5e'].map(c => new THREE.Color(c));
  pose.rotation.set(0, 0, 0);
  lamps.forEach((tip, i) => {
    const size = (.052 + (1 - tip.y / 30) * .038) * (i % 4 === 0 ? 1.2 : .86);
    pose.position.copy(tip);
    pose.position.y -= size * .3;
    pose.scale.set(size, size * 1.17, size);
    pose.updateMatrix();
    bulbs.setMatrixAt(i, pose.matrix);
    const baseCol = glowColors[i % glowColors.length];
    bulbs.setColorAt(i, baseCol);
    bulbMeta.push({ baseCol, phase: i * 2.4, hFrac: tip.y / 30 });
  });
  // Offset the flare centres just beyond the lamps to avoid a dark
  // silhouette where the sprite overlaps its own bulb.
  const centres = lamps.map(p => new THREE.Vector3(p.x*1.013,p.y-.03,p.z*1.013));
  const glints = new THREE.Points(new THREE.BufferGeometry().setFromPoints(centres),
    new THREE.PointsMaterial({
      map: flareMap, color: '#ffae42', size: 2.55, opacity: .94,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
  group.add(bulbs, glints);

  const enamel = new THREE.MeshPhysicalMaterial({
    metalness: .6, roughness: .14, clearcoat: 1, clearcoatRoughness: .1,
  });
  const baubles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), enamel, pendants.length);
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(.62, .91, 1, 10), bronze, pendants.length);
  const lacquer = ['#df021c', '#efb245', '#b00016', '#ffca59', '#df021c'].map(c => new THREE.Color(c));
  pendants.forEach((tip, i) => {
    const r = (.24 + (1 - tip.y / 29) * .27) * (1 + .18 * Math.sin(i * 7));
    const length = r * (i % 8 === 0 ? 1.27 : 1);
    pose.position.copy(tip);
    pose.position.y -= r * .24;
    pose.scale.set(r * .39, r * .56, r * .39);
    pose.updateMatrix();
    caps.setMatrixAt(i, pose.matrix);
    pose.position.y = tip.y - r * .49 - length;
    pose.scale.set(r, length, r);
    pose.updateMatrix();
    baubles.setMatrixAt(i, pose.matrix);
    baubles.setColorAt(i, lacquer[i % lacquer.length]);
  });
  group.add(caps, baubles);

  const star = brassStar();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: flareMap, color: '#ffce67', transparent: true, opacity: .95,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.position.copy(star.position);
  halo.scale.setScalar(5.1);
  group.add(star, halo);
  // At 30 fps the flares carry the tiny highlights. Keep every light in
  // place, but use eight faces per bulb and bead under the glow.
  const roundBulb = bulbs.geometry, roundBead = beads.geometry;
  const smallBulb = new THREE.OctahedronGeometry(1);
  const smallBead = new THREE.OctahedronGeometry(.103);
  return {
    star, halo, bulbs, bulbMeta,
    setLowQuality(enabled) {
      sprigs.geometry = enabled ? lightBranch : detailedBranch;
      bulbs.geometry = enabled ? smallBulb : roundBulb;
      beads.geometry = enabled ? smallBead : roundBead;
      glints.material.size = enabled ? 1.95 : 2.55;
    },
  };
}
