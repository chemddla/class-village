// 바람 끝 둥지의 깃대와 얼레: 가는 길의 바람 방(dungeon-traps.js)과 연 꼬리 용 보스방(monsters/bossgimmick.js)이 같은 모습을 크기만 달리 쓴다
// 겉면(caveSkin)은 모든 굴이 함께 쓰는 재질이라 치울 때 없애면 안 된다: disposeProp 으로 치운다
import * as THREE from 'three';
import { toon, noSnow, addOutline, paint } from './materials.js';
import { wear, logGeometry } from './surface.js';
import { caveSkin, skinMesh } from './dungeon-cave.js';

const PI = Math.PI;
const still = (parts) => { const m = skinMesh(parts); m.traverse((o) => { o.frustumCulled = false; }); return m; };
const part = (g, color, skin) => wear(paint(g, color), skin);

// 얼레: 실을 감은 통(drum, 제자리에서 x축으로 돈다)과 양 끝 나무판 · 받친 두 다리와 가로대. s: 크기 배수
export function propReel(s = 1) {
  const group = new THREE.Group();
  const drum = still([
    part(new THREE.CylinderGeometry(0.27 * s, 0.27 * s, 0.6 * s, 12, 1, true).rotateZ(PI / 2), 0xf4f1ea, 'thatch'),
    ...[-1, 1].map((k) => part(new THREE.CylinderGeometry(0.36 * s, 0.36 * s, 0.07 * s, 12).rotateZ(PI / 2).translate(k * 0.33 * s, 0, 0), 0xa8794a, 'wood')),
  ]);
  drum.position.y = 0.75 * s; // 제자리에서 돌도록 자리는 mesh 에 준다
  const legs = still([
    ...[-1, 1].map((k) => part(new THREE.BoxGeometry(0.1 * s, 0.85 * s, 0.2 * s).translate(k * 0.46 * s, 0.425 * s, 0), 0x8a6238, 'wood')),
    part(new THREE.BoxGeometry(1.1 * s, 0.12 * s, 0.16 * s).translate(0, 0.2 * s, 0), 0x7a5430, 'wood'),
  ]);
  group.add(drum, legs);
  return { group, drum };
}

// 깃대: 통나무 기둥(stick)과 꼭대기에서 바람 따라 도는 깃발(cloth 안의 flag). h: 높이 · r: 굵기 · w, t: 깃발 너비와 높이
export function propFlagpole({ h = 4.4, r = 0.08, w = 1.5, t = 0.8, top = h - 0.5, seed = 0 } = {}) {
  const pole = new THREE.Group(), cloth = new THREE.Group();
  const stick = still([logGeometry(r, h, 0x8a6238, { seed, taper: 0.3 }).translate(0, h / 2, 0)]);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(w, t, 6, 1).translate(w / 2 + 0.05, 0, 0), noSnow(toon(0xe8453f, { side: THREE.DoubleSide })));
  flag.frustumCulled = false;
  addOutline(flag, 0.02);
  cloth.position.y = top;
  cloth.add(flag);
  pole.add(stick, cloth);
  return { pole, cloth, flag };
}

// 도형과 깃발 천만 치운다 (겉면·외곽선 재질은 다른 시설과 함께 쓴다)
export function disposeProp(root) {
  root.removeFromParent();
  root.traverse((o) => { o.geometry?.dispose(); if (o.isMesh && o.material !== caveSkin() && o.material?.isMeshToonMaterial) o.material.dispose(); });
}
