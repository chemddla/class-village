// 테슬라볼 (전격술사 Lv 40, SKILLS.teslaBall): 천천히 떠다니는 전격 구체. 가까운 적 쪽으로 흘러가 그 둘레를 맴돌며, tick 초마다 범위 안의 적을 모두 지진다
// 구체의 자리는 화면마다 같은 규칙으로 따로 움직이고 (몬스터 자리가 같으니 거의 같다), 피해는 불러낸 사람 화면만 센다 (main.js teslaTick)
import * as THREE from 'three';
import { SKILLS } from '../../shared/world.js';
import { nearestTarget } from './flare-target.js';

const S = SKILLS.teslaBall;
const HOVER = 1.25, OVER = 0.75; // 땅에서 뜬 높이 · 적 위로 뜬 높이 (m)
const CLOSE = 1.3; // 적에게 이만큼 다가가면 둘레를 맴돈다 (m)
const IN = 0.25, OUT = 0.3; // 생기고 사라지는 시간 (초)
const WHITE = 0xffffff, GLOW = 0xfff3b0;

export function createTeslaBalls(scene, { tick, end }) {
  const balls = new Map(); // 불러낸 캐릭터 → 구체 (한 번에 하나)
  const core = new THREE.SphereGeometry(0.2, 14, 10), halo = new THREE.SphereGeometry(0.36, 14, 10), ring = new THREE.RingGeometry(S.radius - 0.05, S.radius, 48);
  ring.rotateX(-Math.PI / 2);
  const drop = (b) => { scene.remove(b.obj, b.ring); b.obj.children.forEach((m) => m.material.dispose()); b.ring.material.dispose(); balls.delete(b.char); };
  return {
    get count() { return balls.size; },
    list: () => balls.values(),
    of: (char) => balls.get(char) ?? null,
    // at: 구체가 생기는 자리 · floor: 그 자리 땅 높이
    cast(char, mine, at, floor) {
      const old = balls.get(char);
      if (old) { end(old); drop(old); }
      const obj = new THREE.Group();
      obj.add(new THREE.Mesh(core, new THREE.MeshBasicMaterial({ color: WHITE })),
        new THREE.Mesh(halo, new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })));
      const mark = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      obj.position.copy(at);
      scene.add(obj, mark);
      balls.set(char, { char, mine, obj, ring: mark, pos: at.clone(), floor, age: 0, left: S.dur, beat: S.tick, turn: Math.random() < 0.5 ? 1 : -1, seed: Math.random() * 9, arcs: [], wore: false });
    },
    // all: 살아 있는 적 [{ mon, x, y, z, r }] · keep(b): 구체를 그대로 둘지 (불러낸 사람이 쓰러지거나 팔찌를 내려놓으면 false)
    update(dt, all, keep) {
      for (const b of [...balls.values()]) {
        b.age += dt;
        b.left -= dt;
        if (b.left <= 0 || !keep(b)) { end(b); drop(b); continue; }
        const t = nearestTarget(all, b.pos.x, b.pos.z, S.seek);
        let dx = 0, dz = 0, y = b.floor + HOVER;
        if (t) {
          const ax = t.x - b.pos.x, az = t.z - b.pos.z, d = Math.hypot(ax, az) || 1e-6;
          if (d > CLOSE) { dx = ax / d * S.speed; dz = az / d * S.speed; } // 흘러간다
          else { dx = -az / d * S.speed * 0.5 * b.turn; dz = ax / d * S.speed * 0.5 * b.turn; } // 둘레를 느리게 맴돈다
          y = Math.max(y, t.y + OVER);
        } else { dx = Math.cos(b.age * 0.9 + b.seed) * 0.3; dz = Math.sin(b.age * 0.9 + b.seed) * 0.3; } // 제자리에서 떠다닌다
        b.pos.x += dx * dt;
        b.pos.z += dz * dt;
        if (t) b.floor += (t.y - t.r - b.floor) * Math.min(1, dt * 2); // 땅 높이는 가까운 적의 발밑을 따라간다 (비탈)
        b.pos.y += (y + Math.sin(b.age * 2.6 + b.seed) * 0.08 - b.pos.y) * Math.min(1, dt * 3);
        if ((b.beat -= dt) <= 0) { // 한 번 지진다
          b.beat += S.tick;
          const near = all.filter((o) => Math.hypot(o.x - b.pos.x, o.z - b.pos.z) < S.radius);
          tick(b, near);
        }
        const k = Math.min(1, b.age / IN) * Math.min(1, b.left / OUT), pulse = 1 + 0.12 * Math.sin(b.age * 23) + 0.08 * Math.sin(b.age * 37);
        b.obj.position.copy(b.pos);
        b.obj.children[0].scale.setScalar(k * (0.9 + 0.1 * pulse));
        b.obj.children[1].scale.setScalar(k * pulse);
        b.ring.position.set(b.pos.x, b.floor + 0.06, b.pos.z);
        b.ring.material.opacity = 0.2 * k;
      }
    },
    clear() { for (const b of [...balls.values()]) drop(b); },
  };
}
