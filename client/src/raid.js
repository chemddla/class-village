// 레이드 싸움터 그리기 (shared/raid.js RAID): 들판처럼 넓은 풀밭 · 둘레 숲 · 나가는 골목과 포탈
// shortcut: 보스 디자인이 정해지기 전이라 들판 모양을 빌려 쓴다. 보스가 정해지면 그 보스에 맞는 맵으로 다시 꾸민다
// 부딪힘은 shared/raid.js raidBlocked (둥근 가장자리 · 남쪽 골목)
import * as THREE from 'three';
import { RAID, RAID_EDGE, RAID_EXIT, RAID_NOTCH } from '../../shared/raid.js';
import { toon, tiled } from './materials.js';
import { snowGround } from './village.js';
import { instancedTrees } from './field.js';
import { buildPortal } from './portal.js';

// 들판(field.js)과 같은 풀밭 색
const MEADOW_A = new THREE.Color(0xbfe08a), MEADOW_B = new THREE.Color(0xa3d273), FOREST = new THREE.Color(0x6f9e5a);
const noise = (x, z) => (Math.sin(x * 0.23) * Math.cos(z * 0.27) + Math.sin((x + z) * 0.13) * 0.6) * 0.5 + 0.5;
const inNotch = (x, z, pad) => Math.abs(x - RAID.x) < RAID_NOTCH + pad && z > RAID.z && z < RAID_EXIT.z + 2;
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildGround(low) {
  const size = (RAID.r + RAID_EDGE + 10) * 2;
  const cell = low ? 1.6 : 1;
  const seg = Math.round(size / cell);
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2).translate(RAID.x, 0, RAID.z);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const d = inNotch(x, z, 0.5) ? 0 : Math.hypot(x - RAID.x, z - RAID.z); // 나가는 골목도 풀밭
    c.copy(MEADOW_A).lerp(MEADOW_B, noise(x, z));
    c.lerp(FOREST, THREE.MathUtils.smoothstep(d, RAID.r - 1.5, RAID.r + 3)); // 가장자리부터 숲 바닥색
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return tiled(geo, seg, snowGround(toon(0xffffff, { vertexColors: true })));
}

// 둘레 숲: 들판(field.js buildTrees)처럼 여러 줄. 나가는 골목 자리는 비우고, 포탈 뒤는 바깥 줄로 막는다
function buildTrees(group, low) {
  const rand = seeded(20261216);
  const list = [];
  const ring = low ? 356 : 592;
  for (let i = 0; i < ring; i++) {
    const a = (i / ring) * Math.PI * 2 + rand() * 0.03;
    const ux = Math.sin(a), uz = Math.cos(a);
    for (const row of [0.6, 3.2, 6.5, 10]) {
      if (row > 1 && rand() < 0.35) continue;
      const d = RAID.r + row + rand() * 1.6;
      const x = RAID.x + ux * d, z = RAID.z + uz * d;
      if (inNotch(x, z, 2.5)) continue;
      // 들어설 때 카메라가 서는 곳(포탈 뒤)에 나무가 있으면 잎이 화면을 가린다: 그 나무는 카메라 뒤로 물려 심는다
      const back = z > RAID.z && Math.abs(x - RAID.x) < 6 ? 9 : 0;
      list.push({ x, z: z + back, s: 0.95 + rand() * 0.7 + row * 0.06, look: rand() < 0.45 ? 1 : rand() < 0.5 ? 2 : 0 });
    }
  }
  return instancedTrees(group, list);
}

export function buildRaid(scene, { low = false } = {}) {
  const group = new THREE.Group();
  group.add(buildGround(low));
  const cullTrees = buildTrees(group, low);
  const portal = buildPortal({ name: '마을', ...RAID_EXIT });
  group.add(portal.group, portal.label);
  group.visible = false;
  scene.add(group);
  group.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  return {
    group,
    labels: [portal.label],
    update(t) { if (group.visible) { portal.update(t); cullTrees(); } },
  };
}
