import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildChristmasTree } from '../src/christmas-tree.js';
import { MARBLE_RADIUS, SPIRAL_TURNS, spiralPositionAtT, trackWidthAtT } from '../src/track.js';

test('tree branches and decorations stay inside the inner rail in both quality modes', () => {
  const scene = new THREE.Scene();
  const tree = buildChristmasTree(scene, null, null);
  const matrix = new THREE.Matrix4();
  const point = new THREE.Vector3();
  for (const low of [false, true]) {
    tree.setLowQuality(low);
    let clearance = Infinity;
    scene.traverse(part => {
      if (!part.isInstancedMesh) return;
      const vertices = part.geometry.getAttribute('position');
      for (let instance = 0; instance < part.count; instance++) {
        part.getMatrixAt(instance, matrix);
        for (let i = 0; i < vertices.count; i++) {
          point.fromBufferAttribute(vertices, i).applyMatrix4(matrix);
          const angle = Math.atan2(point.x, point.z) / (2 * Math.PI);
          const fraction = angle < 0 ? angle + 1 : angle;
          // A single radial line meets all three turns at different heights.
          for (let turn = 0; turn < SPIRAL_TURNS; turn++) {
            const t = (turn + fraction) / SPIRAL_TURNS;
            const track = spiralPositionAtT(t);
            const above = point.y - track.y;
            if (above < 0 || above > 3 * MARBLE_RADIUS) continue;
            const inner = track.r - trackWidthAtT(t) / 2;
            clearance = Math.min(clearance, inner - Math.hypot(point.x, point.z));
          }
        }
      }
    });
    assert.ok(Number.isFinite(clearance) && clearance > 0,
      `clearance in ${low ? 'light' : 'standard'} mode: ${clearance}`);
  }
});
