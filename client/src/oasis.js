// 사막 이정표와 서 있는 낙타 (자리·규칙 shared/desert.js STOPS, 서버 server/oasis.js)
// 이정표: 가 본 오아시스와 입구 사이를 바로 오간다 · 낙타: 타면 달리기의 1.6배 (타고 있는 모습은 character.js)
import * as THREE from 'three';
import { STOPS, OASES, CAMEL, stopCamel, stopNear, stopBit, stopOpen } from '../../shared/desert.js';
import { paint, skinToon, addOutline, SUN_SHADE } from './materials.js';
import { mergeSkinned } from './surface.js';
import { makeLabel } from './label.js';
import { makeCamel } from './camel.js';

const WOOD = 0xa9743f, WOOD_D = 0x85562c, BOARD = 0xe2b878, LEAF = 0x5fa05a, GOLD = 0xf6c94c, BLUE = 0x4fb3b8;
// 이정표: 돌무더기에 꽂은 기둥 · 양쪽을 가리키는 화살 널 셋 · 꼭대기에 물방울 구슬과 야자 잎
function signGeometry() {
  const arrow = (y, dir, turn, c) => {
    const s = new THREE.Shape([[-0.42, -0.13], [0.34, -0.13], [0.52, 0], [0.34, 0.13], [-0.42, 0.13]].map(([a, b]) => new THREE.Vector2(a * dir, b)));
    return [new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }).translate(dir * 0.14, 0, 0.05).rotateY(turn).translate(0, y, 0), c];
  };
  const parts = [
    [new THREE.CylinderGeometry(0.075, 0.095, 2.2, 10).translate(0, 1.1, 0), WOOD],
    arrow(1.72, 1, 0.12, BOARD), arrow(1.4, -1, -0.14, 0xd9a55f), arrow(1.08, 1, -0.06, BOARD),
    [new THREE.SphereGeometry(0.15, 14, 10).translate(0, 2.3, 0), BLUE],
    [new THREE.ConeGeometry(0.1, 0.2, 12).translate(0, 2.48, 0), BLUE],
    [new THREE.TorusGeometry(0.1, 0.03, 6, 16).rotateX(Math.PI / 2).translate(0, 2.17, 0), GOLD],
  ];
  for (const [y, dir] of [[1.72, 1], [1.4, -1], [1.08, 1]]) for (const k of [-0.1, 0.3]) parts.push([new THREE.BoxGeometry(0.2, 0.035, 0.02).translate(dir * (k + 0.02), y, 0.125), WOOD_D]); // 새긴 글자처럼 보이는 줄
  for (let i = 0; i < 5; i++) { const a = i * 1.257; parts.push([new THREE.SphereGeometry(0.2, 8, 6).scale(1.5, 0.22, 0.5).translate(0.26, 0, 0).rotateZ(-0.35).rotateY(a).translate(0, 2.16, 0), LEAF]); }
  for (let i = 0; i < 6; i++) { const a = i * 1.047; parts.push([new THREE.DodecahedronGeometry(0.17 + (i % 3) * 0.03).scale(1, 0.75, 1).translate(Math.cos(a) * 0.2, 0.09, Math.sin(a) * 0.2), i % 2 ? 0xcdb78c : 0xb99f72]); }
  return mergeSkinned(parts.map(([g, c]) => paint(g, c))); // 나무·돌 결은 색을 보고 고른다 (surface.js)
}

export function buildStops(group) {
  const labels = [], camels = [], geo = signGeometry();
  const name = (text, x, y, z) => { const l = makeLabel(text, { bg: 'rgba(255,246,220,0.92)', size: 0.8 }); l.userData.base = new THREE.Vector3(x, y, z); group.add(l); labels.push(l); };
  for (const s of STOPS) {
    if (s.sign) {
      const m = addOutline(new THREE.Mesh(geo, skinToon), 0.02);
      m.position.set(s.x, 0, s.z);
      group.add(m);
      name(`${s.name} 이정표`, s.x, 2.95, s.z);
    }
    if (s.camel) {
      const c = makeCamel(), at = stopCamel(s);
      c.group.position.set(at.x, 0, at.z);
      c.group.rotation.y = -Math.PI / 2 + 0.35; // 왼쪽을 보고 옆으로
      group.add(c.group);
      camels.push({ c, at });
      if (!s.sign) name('낙타 타는 곳', at.x, 2.5, at.z);
    }
  }
  return { labels, update(dt, me) { for (const { c, at } of camels) if (c.group.visible = Math.hypot(at.x - me.x, at.z - me.z) < 60) { c.step(0, dt); c.shadow.visible = SUN_SHADE.k.value < 0.08; } } }; // 땅에 구운 그림자가 있으면 동그라미는 뺀다 (ground-shadow.js)
}

// 대화창에 넣을 말과 고르기. go(번호) · ride()
export function stopMenu(k, seen, { go, ride }) {
  const s = STOPS[k], to = STOPS.map((_, i) => i).filter((i) => i !== k && stopOpen(i, seen)), left = OASES.length - STOPS.filter((_, i) => seen & stopBit(i)).length;
  const items = [
    ...(s.camel ? [{ label: '낙타 타기', run: ride }] : []),
    ...(s.sign ? to.map((i) => ({ label: `${STOPS[i].name}로 가기`, run: () => go(i) })) : []),
    { label: '그만두기' },
  ];
  const ways = !s.sign ? '' : to.length ? '가 본 곳으로는 바로 갈 수 있어요.' : '';
  const more = s.sign && left > 0 ? ` 아직 못 가 본 오아시스가 ${left}곳 있어요. 한 번 찾아가면 여기에 새겨져요.` : '';
  const camel = s.camel ? `낙타를 타면 달리기보다 ${CAMEL.speed}배 빨라요. ` : '';
  return { name: s.sign ? `${s.name} 이정표` : '낙타 타는 곳', line: `${camel}${ways}${more}`.trim(), items };
}
export { stopNear, STOPS, CAMEL };
