// 설산 이정표와 썰매 (자리·규칙 shared/mountain.js MOUNT_STOPS · 서버 server/oasis.js · docs/설산_사냥터_설계.md)
// 이정표: 가 본 쉼터와 입구 사이를 바로 오간다 · 썰매: 내리막에서 달리기의 2배 (타고 있는 모습은 character.js)
// 이정표 옆에 세워 둔 썰매와 학생이 타는 썰매가 같은 몸을 쓴다. 앞이 +z
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MOUNT_STOPS, RESTS, SLED, mstopSled, mstopNear, mstopBit, mstopOpen } from '../../shared/mountain.js';
import { paint, vertexColorToon, skinToon, addOutline, blobGeometry, basic, footShadow, footMask, SUN_SHADE } from './materials.js';
import { mergeSkinned } from './surface.js';
import { addOutline as bodyOutline } from './villager/toon.js';
import { makeLabel } from './label.js';

const WOOD = 0xb9824a, WOOD_D = 0x8a5a30, BOARD = 0xe6c088, RED = 0xd9463c, STEEL = 0xc9d4de, SNOW = 0xf6fafe, GOLD = 0xf6c94c, ROPE = 0xf0e2c0;
const merge = (parts) => mergeGeometries(parts.map(([g, c]) => paint(g.index ? g.toNonIndexed() : g, c)));
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// 썰매: 앞이 말려 올라간 날 둘 · 널 다섯 장 · 빨간 앞 가로대 · 줄
function sledParts() {
  const out = [];
  for (const x of [-0.24, 0.24]) {
    out.push([box(0.05, 0.05, 1.1, x, 0.03, -0.05), STEEL]); // 날
    out.push([new THREE.TorusGeometry(0.16, 0.026, 6, 12, Math.PI / 2).rotateY(Math.PI / 2).translate(x, 0.19, 0.5), STEEL]); // 말린 앞코
    for (const z of [-0.42, 0.02, 0.38]) out.push([box(0.045, 0.2, 0.045, x, 0.14, z), WOOD_D]); // 다리
    out.push([box(0.06, 0.045, 1.0, x, 0.225, -0.03), WOOD_D]); // 옆 테
  }
  for (let i = 0; i < 5; i++) out.push([box(0.088, 0.035, 0.98, -0.2 + i * 0.1, 0.26, -0.03), i % 2 ? WOOD : BOARD]); // 널
  out.push([new THREE.CylinderGeometry(0.028, 0.028, 0.58, 8).rotateZ(Math.PI / 2).translate(0, 0.34, 0.62), RED]); // 앞 가로대
  for (const x of [-0.2, 0.2]) out.push([new THREE.CylinderGeometry(0.01, 0.01, 0.4, 5).rotateX(-0.95).translate(x, 0.41, 0.46), ROPE]); // 줄
  out.push([box(0.5, 0.03, 0.3, 0, 0.29, -0.3), RED]); // 방석
  return out;
}
let GEO = null;
const SHADE = { transparent: true, opacity: 0.2, depthWrite: false };

// 돌려주는 것: { group, step(빠르기, dt, 옆 기울기) · k 0~1 }
// ridden: 학생이 타는 썰매. 캐릭터 몸에 붙어 땅 높이만큼 통째로 올라가므로, 땅을 따라 스스로 휘는 재질을 쓰지 않는다 (camel.js 와 같음)
export function makeSled(ridden = false) {
  GEO ??= { body: merge(sledParts()) };
  if (ridden) GEO.mat ??= new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: vertexColorToon.gradientMap });
  const group = new THREE.Group(), body = new THREE.Mesh(GEO.body, ridden ? GEO.mat : vertexColorToon);
  if (ridden) bodyOutline(body, 0.014); else addOutline(body, 0.014);
  const shadow = new THREE.Mesh(blobGeometry, ridden ? GEO.shade ??= footShadow(new THREE.MeshBasicMaterial({ color: 0x000000, ...SHADE })) : GEO.shadow ??= basic(0x000000, SHADE));
  if (ridden) footMask(shadow);
  shadow.scale.set(0.9, 1, 1.6);
  shadow.position.y = 0.02;
  group.add(body, shadow);
  const it = {
    group, shadow, k: 0, lean: 0, t: 0,
    step(speed, dt, lean = 0) {
      it.t += dt;
      it.k += (Math.min(1, speed / 9) - it.k) * Math.min(1, dt * 6);
      it.lean += (lean - it.lean) * Math.min(1, dt * 6);
      body.position.y = Math.sin(it.t * 23) * 0.006 * it.k; // 달달 떨림
      body.rotation.z = -it.lean * 0.22;
      body.rotation.x = -0.05 * it.k;
    },
  };
  return it;
}

// 이정표: 눈 쌓인 기둥 · 양쪽을 가리키는 화살 널 셋 · 꼭대기에 눈 모자와 노란 등불
function signGeometry() {
  const arrow = (y, dir, turn, c) => {
    const s = new THREE.Shape([[-0.42, -0.13], [0.34, -0.13], [0.52, 0], [0.34, 0.13], [-0.42, 0.13]].map(([a, b]) => new THREE.Vector2(a * dir, b)));
    return [new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }).translate(dir * 0.14, 0, 0.05).rotateY(turn).translate(0, y, 0), c];
  };
  const parts = [
    [new THREE.CylinderGeometry(0.075, 0.095, 2.2, 10).translate(0, 1.1, 0), WOOD_D],
    arrow(1.72, 1, 0.12, BOARD), arrow(1.4, -1, -0.14, 0xd9b27a), arrow(1.08, 1, -0.06, BOARD),
    [new THREE.BoxGeometry(0.26, 0.28, 0.26).translate(0, 2.32, 0), GOLD], // 등불
    [new THREE.ConeGeometry(0.27, 0.2, 4).rotateY(Math.PI / 4).translate(0, 2.56, 0), RED],
    [new THREE.SphereGeometry(0.24, 12, 8).scale(1, 0.4, 1).translate(0, 2.64, 0), SNOW],
    [new THREE.SphereGeometry(0.5, 12, 8).scale(1, 0.3, 1).translate(0, 0.04, 0), SNOW], // 발치의 눈
  ];
  for (const [y, dir] of [[1.72, 1], [1.4, -1], [1.08, 1]]) {
    for (const k of [-0.1, 0.3]) parts.push([new THREE.BoxGeometry(0.2, 0.035, 0.02).translate(dir * (k + 0.02), y, 0.125), WOOD_D]); // 새긴 글자처럼 보이는 줄
    parts.push([new THREE.SphereGeometry(0.3, 10, 6).scale(1.5, 0.18, 0.22).translate(dir * 0.16, y + 0.14, 0.08), SNOW]); // 널 위에 쌓인 눈
  }
  return mergeSkinned(parts.map(([g, c]) => paint(g, c))); // 나뭇결은 색을 보고 고른다 (surface.js)
}

export function buildMountStops(group) {
  const labels = [], sleds = [], geo = signGeometry();
  const name = (text, x, y, z) => { const l = makeLabel(text, { bg: 'rgba(240,248,255,0.92)', size: 0.8 }); l.userData.base = new THREE.Vector3(x, y, z); group.add(l); labels.push(l); };
  for (const s of MOUNT_STOPS) {
    const m = addOutline(new THREE.Mesh(geo, skinToon), 0.02);
    m.position.set(s.x, 0, s.z);
    group.add(m);
    name(`${s.name} 이정표`, s.x, 3.15, s.z);
    if (s.sled) {
      const c = makeSled(), at = mstopSled(s);
      c.group.position.set(at.x, 0, at.z);
      c.group.rotation.y = Math.PI / 2 - 0.3;
      group.add(c.group);
      sleds.push(c);
    }
  }
  return { labels, update() { for (const c of sleds) c.shadow.visible = SUN_SHADE.k.value < 0.08; } }; // 땅에 구운 그림자가 있으면 동그라미는 뺀다 (ground-shadow.js)
}

const ro = (w) => { const j = (w.charCodeAt(w.length - 1) - 0xac00) % 28; return j === 0 || j === 8 ? '로' : '으로'; }; // 받침이 없거나 ㄹ 이면 '로'
// 대화창에 넣을 말과 고르기. go(번호) · ride()
export function mstopMenu(k, seen, { go, ride }) {
  const s = MOUNT_STOPS[k], to = MOUNT_STOPS.map((_, i) => i).filter((i) => i !== k && mstopOpen(i, seen)), left = RESTS.length - MOUNT_STOPS.filter((_, i) => seen & mstopBit(i)).length;
  const items = [
    ...(s.sled ? [{ label: '썰매 타기', run: ride }] : []),
    ...to.map((i) => ({ label: `${MOUNT_STOPS[i].name}${ro(MOUNT_STOPS[i].name)} 가기`, run: () => go(i) })),
    { label: '그만두기' },
  ];
  const ways = to.length ? '가 본 곳으로는 바로 갈 수 있어요.' : '';
  const more = left > 0 ? ` 아직 못 가 본 쉼터가 ${left}곳 있어요. 한 번 찾아가면 여기에 새겨져요.` : '';
  const sled = s.sled ? `썰매를 타면 내리막에서 달리기보다 ${SLED.down}배 빨라요. 오르막에서는 끌고 걸어요. ` : '';
  return { name: `${s.name} 이정표`, line: `${sled}${ways}${more}`.trim(), items };
}
export { mstopNear, MOUNT_STOPS, SLED };
