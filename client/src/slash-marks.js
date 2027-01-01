// 난도질 (로그 Lv 40, SKILLS.hack) 베기 자국: 벨 때마다 앞쪽 허공에 하얀 금이 비스듬히 그어졌다가 곧 사라진다 (스무 번이 겹겹이 쌓여 보인다)
// 늘 카메라를 보는 얇은 마름모 한 장씩. 다 쓴 것은 모아 두었다가 다시 쓴다
import * as THREE from 'three';
import { curveDrop } from './materials.js';

const LIFE = 0.17; // 한 줄이 보이는 시간 (초)
const MAX = 60; // 세 명이 한꺼번에 써도 다 보인다 (넘으면 오래된 것부터 치운다)

export function createSlashMarks(scene) {
  // 가운데가 도톰하고 양 끝이 뾰족한 금 (길이 1 · 폭 1: 크기는 scale 로)
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0, 0.5, 0, 0.5, 0, 0, 0, -0.5, 0], 3));
  geo.setIndex([0, 2, 1, 0, 3, 2]);
  const list = []; // 보이는 것 { mesh, age, len, wide, roll }
  const spare = [];
  const free = (m) => { scene.remove(m.mesh); spare.push(m.mesh); };
  return {
    count: () => list.length,
    // char 앞 reach m 안 허공에 한 줄 · big: 마지막에 크게 긋는 한 줄
    add(char, reach, big = false) {
      const mesh = spare.pop() ?? new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      const rot = char.targetRot, fx = Math.sin(rot), fz = Math.cos(rot);
      const d = big ? reach * 0.55 : 0.7 + Math.random() * (reach - 1.1), side = big ? 0 : (Math.random() - 0.5) * 1.5;
      const x = char.x + fx * d + fz * side, z = char.z + fz * d - fx * side;
      mesh.position.set(x, char.groundY + (big ? 0.95 : 0.55 + Math.random() * 0.9) - curveDrop(x, z), z);
      mesh.renderOrder = 6;
      scene.add(mesh);
      list.push({ mesh, age: 0, len: big ? 3.1 : 1.3 + Math.random() * 0.8, wide: big ? 0.2 : 0.07 + Math.random() * 0.05, roll: big ? -0.6 : (Math.random() - 0.5) * 2.6 });
      if (list.length > MAX) free(list.shift());
    },
    update(dt, camera) {
      for (let i = list.length; i--;) {
        const m = list[i];
        m.age += dt;
        if (m.age >= LIFE) { free(m); list.splice(i, 1); continue; }
        const u = m.age / LIFE;
        m.mesh.quaternion.copy(camera.quaternion);
        m.mesh.rotateZ(m.roll);
        m.mesh.scale.set(m.len * Math.min(1, 0.35 + u * 3), m.wide * (1 - u * 0.7), 1); // 휙 길어졌다가 가늘어지며 사라진다
        m.mesh.material.opacity = 0.95 * (1 - u * u);
      }
    },
  };
}
