// 멀티샷 (궁사 Lv 40, SKILLS.multiShot): 처음 맞은 뒤 화살이 다음 적을 찾아 꺾어 가며 hits 번 꿰뚫는다
//   다음 적: 지금 자리에서 near m 안의 아직 안 맞은 가장 가까운 적 → 없으면 이미 맞은 다른 적 → 그것도 없으면 방금 맞은 적에게 한 바퀴 돌아온다
//   (한 마리면 그 한 마리가 세 번, 두 마리면 1 → 2 → 1). 가는 길은 나무·벽에 막히지 않는다. 다음 적이 없으면 거기서 끝
// 첫 발이 날아가 맞기까지는 보통 화살 그대로 (arrows.js). 맞은 뒤에는 화살의 chain 이 길을 정한다 (arrows.js update 가 fly 를 부른다)
// 친구 화면도 같은 규칙으로 제가 고른다 (보이는 것만. 피해는 쏜 학생이 보낸 값 monHit)
import * as THREE from 'three';
import { ARROW_LEN } from './villager/equipment.js';
import { curveDrop } from './materials.js';
import { spotOf, nextTarget } from './multi-target.js';
import { SKILLS } from '../../shared/world.js';

const S = SKILLS.multiShot;
const LEN = ARROW_LEN * 1.7; // 화살 길이 (m)
const SPEED = 22; // 꿰뚫고 다음 적으로 가는 빠르기 (m/초)
const LOOP = { time: 0.36, ahead: 3.4, wide: 2.3, rise: 0.45 }; // 같은 적에게 되돌아오는 고리: 걸리는 초 · 앞으로 나가는 정도 · 옆으로 벌어지는 정도 · 솟는 높이(m)
const tip = new THREE.Vector3(), d1 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), p3 = new THREE.Vector3();
// monsters() 지금 맵의 몬스터들 · hit(화살, 쏜 캐릭터, 내 것) main.js arrowHit · pierce(x, y, z, dir) 꿰뚫을 때 번쩍임
export function createMultiShot({ monsters, hit, pierce }) {
  function aim(a) {
    const c = a.chain, t = nextTarget(monsters(), c.x, c.z, c.seen, c.last);
    c.target = null;
    if (!t) return false;
    const loop = t.mon === c.last;
    c.target = t.mon;
    c.loop = loop;
    c.from = new THREE.Vector3(c.x, c.y, c.z);
    c.dir = a.vel.clone().setY(0).normalize();
    c.side = Math.random() < 0.5 ? -1 : 1;
    c.u = 0;
    c.time = loop ? LOOP.time : Math.max(0.14, t.d / SPEED);
    return true;
  }
  return () => ({
    seen: new Set(), last: null, target: null, left: S.hits - 1, on: false,
    // 처음 맞은 순간: 다음 적이 있으면 이어서 날아간다
    start(a) {
      const mon = [...a.struck].at(-1);
      if (!mon) return false;
      this.seen.add(mon);
      this.last = mon;
      this.x = a.flat.x; this.z = a.flat.z;
      this.y = THREE.MathUtils.clamp(a.flat.y, 0.35, 1.5);
      pierce(a.tip.x, a.tip.y, a.tip.z, a.vel);
      return (this.on = this.left > 0 && aim(a));
    },
    // 매 장면: 휘어 가다가 닿으면 맞히고 다음 적으로. false 면 끝
    fly(a, dt) {
      let at = spotOf(this.target, this.x, this.z);
      if (!at) { // 가는 사이에 쓰러졌다: 지금 자리에서 다시 고른다
        if (!aim(a)) return false;
        at = spotOf(this.target, this.x, this.z);
      }
      this.u = Math.min(1, this.u + dt / this.time);
      const { u, from, dir, side } = this, v = 1 - u;
      p3.set(at.x, this.y, at.z);
      if (this.loop) { // 물방울 꼴로 한 바퀴
        p1.copy(p3).addScaledVector(dir, LOOP.ahead); p1.x += dir.z * side * LOOP.wide; p1.z -= dir.x * side * LOOP.wide;
        p2.copy(p3).addScaledVector(dir, LOOP.ahead); p2.x -= dir.z * side * LOOP.wide; p2.z += dir.x * side * LOOP.wide;
      } else { // 가던 쪽으로 조금 나갔다가 다음 적 쪽으로 꺾인다
        const L = Math.max(0.6, from.distanceTo(p3) * 0.45);
        p1.copy(from).addScaledVector(dir, L);
        p2.copy(p3).addScaledVector(d1.copy(from).sub(p3).normalize(), L * 0.6);
      }
      tip.set(0, 0, 0).addScaledVector(from, v * v * v).addScaledVector(p1, 3 * v * v * u).addScaledVector(p2, 3 * v * u * u).addScaledVector(p3, u * u * u);
      d1.set(0, 0, 0).addScaledVector(p1, 3 * v * v).addScaledVector(from, -3 * v * v).addScaledVector(p2, 6 * v * u).addScaledVector(p1, -6 * v * u).addScaledVector(p3, 3 * u * u).addScaledVector(p2, -3 * u * u);
      if (this.loop) { tip.y += Math.sin(Math.PI * u) * LOOP.rise; d1.y += Math.PI * Math.cos(Math.PI * u) * LOOP.rise; }
      if (d1.lengthSq() < 1e-6) d1.copy(dir);
      d1.normalize();
      a.vel.copy(d1).multiplyScalar(SPEED);
      a.pos.copy(tip).addScaledVector(d1, -LEN);
      a.dir.copy(d1).setY(0).normalize();
      this.x = tip.x; this.z = tip.z;
      if (u < 1) return true;
      a.tip.copy(tip).setY(tip.y - curveDrop(tip.x, tip.z));
      a.only = this.target;
      a.struck.clear();
      hit(a, a.from, a.mine);
      pierce(a.tip.x, a.tip.y, a.tip.z, a.vel);
      this.seen.add(this.target);
      this.last = this.target;
      this.left--;
      return this.left > 0 && aim(a);
    },
  });
}

// 꿰뚫는 순간: 날아가는 쪽을 보고 퍼지는 가는 고리
let ringGeo = null;
export function makePierceRing(x, y, z, dir) {
  ringGeo ??= new THREE.RingGeometry(0.82, 1, 32);
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#cdf1ff', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  m.position.set(x, y, z);
  m.lookAt(x + dir.x, y + dir.y, z + dir.z);
  let t = 0;
  return {
    obj: m,
    update(dt) {
      t += dt / 0.24;
      m.scale.setScalar(0.12 + 0.62 * (1 - (1 - Math.min(1, t)) ** 2));
      m.material.opacity = 0.9 * (1 - t);
      if (t < 1) return true;
      m.material.dispose();
      return false;
    },
  };
}
