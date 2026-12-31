// 아이스 니들 (빙결술사 Lv 40, SKILLS.iceNeedle): 머리 뒤로 얼음 가시가 하나씩 맺혀 표적을 겨누다가, 한꺼번에 날아가 꽂힌다
// 가시는 화면마다 따로 그리고, 피해는 쓴 사람 화면만 센다 (main.js needleHit)
import * as THREE from 'three';
import { SKILLS } from '../../shared/world.js';
import { makeIceMissile } from './ice-fx.js';
import { NEEDLE_T, needlesAt } from './needle-time.js';

const S = SKILLS.iceNeedle;
const SPEED = 26; // 날아가는 빠르기 (m/초)
const STAGGER = 0.035; // 가시마다 늦추는 간격(초): 피해 숫자가 한 점에 겹치지 않게
const POP = 0.14; // 맺히는 시간(초)
const SIZE = [1.25, 1.25, 1.9]; // 기본 공격 얼음 조각에 견준 크기 (길쭉하게)
const HOVER = 0.3; // 떠 있는 동안의 꼬리 (ice-fx.js flown: 날아온 거리로 치는 값). 짧은 김만 흘리다가 날아가며 길어진다

// 가시 i 가 떠 있는 자리: 머리 뒤 위로 펼친 부채꼴 (보는 쪽 rot)
function slot(char, rot, i, out) {
  const a = (i - (S.count - 1) / 2) * 0.44, p = char.root.position;
  const side = Math.sin(a) * 0.95, up = 1.75 + Math.cos(a) * 0.5, back = -0.3;
  return out.set(p.x + Math.cos(rot) * side + Math.sin(rot) * back, p.y + up, p.z - Math.sin(rot) * side + Math.cos(rot) * back);
}

// born(pos): 가시가 맺혔다 · hit(v, t, pos, i): 가시 i 가 표적 t 에 꽂혔다 · shatter(pos): 가시가 부서져 사라졌다 (끊기거나 표적이 사라짐)
export function createNeedles(scene, { born, hit, shatter }) {
  const volleys = new Map(); // 캐릭터 → { char, mine, list: [{ mesh, pos, age, wait }], fired, target }
  const v = new THREE.Vector3(), aim = new THREE.Vector3();
  let clock = 0;
  const free = (n) => { scene.remove(n.mesh); n.mesh.userData.dispose?.(); };
  const breakAll = (vo) => { for (const n of vo.list) { shatter(n.pos); free(n); } vo.list.length = 0; };
  return {
    get count() { let c = 0; for (const vo of volleys.values()) c += vo.list.length; return c; },
    of: (char) => volleys.get(char) ?? null,
    // 일제히 날린다 (동작의 쏘는 순간). 표적이 없으면 가시가 부서진다
    fire(char) {
      const vo = volleys.get(char);
      if (!vo || vo.fired) return;
      vo.fired = true;
      if (!vo.target) { breakAll(vo); return; }
      vo.list.forEach((n, i) => { n.wait = i * STAGGER; });
    },
    // 매 장면 · casting: 지금 가시를 불러내는 캐릭터들 [{ char, mine, sec 동작이 흐른 시간, rot 보는 쪽, target { mon, x, y, z, r } 또는 null }]
    // alive(mon): 날아가는 동안 표적이 아직 살아 있나 → 그 자리 { x, y, z, r } (없으면 null)
    update(dt, casting, alive) {
      clock += dt;
      for (const c of casting) {
        let vo = volleys.get(c.char);
        if (vo?.fired) continue; // 날아가는 중에 다시 쓴 것은 다음 장면부터
        if (!vo) volleys.set(c.char, vo = { char: c.char, mine: c.mine, list: [], fired: false, target: null, rolled: false, wore: false });
        vo.target = c.target;
        vo.seen = clock;
        const want = c.sec < NEEDLE_T.fire + 0.05 ? needlesAt(c.sec) : 0; // 날린 뒤 남은 동작 동안은 다시 맺지 않는다
        while (vo.list.length < want) {
          const mesh = makeIceMissile(false), n = { mesh, pos: slot(c.char, c.rot, vo.list.length, new THREE.Vector3()), age: 0, wait: 0 };
          mesh.userData.flown = HOVER;
          scene.add(mesh);
          vo.list.push(n);
          born(n.pos);
        }
        vo.list.forEach((n, i) => { // 떠 있는 가시: 제자리에서 살짝 흔들리며 표적을 겨눈다
          slot(c.char, c.rot, i, n.pos).y += Math.sin(clock * 5 + i * 1.7) * 0.03;
          if (c.target) aim.set(c.target.x, c.target.y, c.target.z); else aim.set(n.pos.x + Math.sin(c.rot) * 5, n.pos.y - 0.6, n.pos.z + Math.cos(c.rot) * 5);
          n.mesh.position.copy(n.pos);
          n.mesh.lookAt(aim);
        });
      }
      for (const [char, vo] of volleys) {
        if (!vo.fired && vo.seen !== clock) breakAll(vo); // 쏘기 전에 끊겼다 (맞음 · 쓰러짐 · 책을 내려놓음)
        if (vo.fired) {
          const t = vo.target && alive(vo.target.mon);
          if (t) vo.target = { mon: vo.target.mon, ...t };
          for (const n of [...vo.list]) {
            if ((n.wait -= dt) > 0) continue;
            const g = vo.target, d = v.set(g.x - n.pos.x, g.y - n.pos.y, g.z - n.pos.z).length(), step = SPEED * dt;
            if (d <= g.r * 0.6 + step) { // 닿았다 (표적이 그사이 사라졌으면 그 자리에서 부서진다)
              n.pos.addScaledVector(v, Math.max(0, d - g.r * 0.6) / Math.max(d, 1e-6));
              if (t) hit(vo, vo.target, n.pos, S.count - vo.list.length); else shatter(n.pos);
              free(n);
              vo.list.splice(vo.list.indexOf(n), 1);
              continue;
            }
            n.pos.addScaledVector(v, step / d);
            n.mesh.userData.flown += step;
            n.mesh.position.copy(n.pos);
            n.mesh.lookAt(aim.set(g.x, g.y, g.z));
          }
        }
        if (!vo.list.length && (vo.fired || vo.seen !== clock)) volleys.delete(char);
      }
      for (const vo of volleys.values()) for (const n of vo.list) {
        n.age += dt;
        const k = Math.min(1, n.age / POP), s = k * (1 + 0.35 * Math.sin(k * Math.PI)); // 톡 하고 맺힌다
        n.mesh.scale.set(SIZE[0] * s, SIZE[1] * s, SIZE[2] * s);
        n.mesh.userData.animate?.(clock + n.age);
      }
    },
  };
}
