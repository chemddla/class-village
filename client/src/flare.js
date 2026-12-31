// 플레어 (화염술사 Lv 40, SKILLS.flare): 흩뿌린 작은 불꽃들이 잠깐 둥실 떠 있다가 저마다 맡은 적을 쫓아가 터진다
// 불꽃은 화면마다 따로 날고, 피해는 뿌린 사람 화면만 센다 (main.js flareBurst)
import * as THREE from 'three';
import { SKILLS } from '../../shared/world.js';
import { makeBlaze } from './fire-nova.js';
import { shareTargets, nearestTarget } from './flare-target.js';

const S = SKILLS.flare;
const SIZE = 0.5; // 플레임볼 구체에 견준 크기
const OUT = 3.4, UP = 2.1, SLOW = 3.2; // 흩어지는 빠르기(m/초) · 솟는 빠르기 · 느려지는 정도
const WAIT = 0.34, STAGGER = 0.07; // 흩어진 뒤 쫓기 시작하는 때(초) · 불꽃마다 늦추는 간격 (한꺼번에 터지지 않게)
const SPEED = 9.5, TURN = 6.5; // 쫓는 빠르기(m/초) · 방향을 트는 빠르기
const CHASE_MAX = 5; // 이만큼(초) 쫓고도 못 닿으면 그 자리에서 터진다
const FADE = 0.3; // 사그라지는 시간(초)

// targets(): 살아 있는 적 [{ mon, x, y, z, r }] (y 몸 가운데 높이 · r 몸 반지름) · burst(f, mon): 불꽃 f 가 mon 에게 닿아 터졌다 (mon 이 null 이면 허공에서)
export function createFlares(scene, { targets, burst }) {
  const list = [];
  const v = new THREE.Vector3();
  let clock = 0;
  const drop = (f) => { scene.remove(f.mesh); f.mesh.userData.dispose?.(); list.splice(list.indexOf(f), 1); };
  return {
    get count() { return list.length; },
    // from: 불꽃이 생기는 자리 (스태프 끝) · rot: 보는 쪽
    cast(char, mine, from, rot) {
      const picks = shareTargets(targets(), from.x, from.z, S.seek, S.count), cast = { wore: false };
      for (let i = 0; i < S.count; i++) {
        const a = rot + ((i + 0.5) / S.count) * Math.PI * 2 + (Math.random() - 0.5) * 0.3, mesh = makeBlaze(5, 6);
        mesh.position.copy(from);
        scene.add(mesh);
        list.push({ char, mine, cast, mesh, pos: from.clone(), vel: new THREE.Vector3(Math.sin(a) * OUT, UP + Math.random() * 0.8, Math.cos(a) * OUT),
          target: picks[i]?.mon ?? null, wait: WAIT + i * STAGGER, age: 0, idle: 0, chase: 0, scan: 0, seed: Math.random() * 9, fade: 0 });
      }
    },
    update(dt) {
      if (!list.length) return;
      clock += dt;
      const all = targets();
      for (const f of [...list]) {
        f.age += dt;
        let t = f.target ? all.find((o) => o.mon === f.target) : null;
        if (!t && !f.fade) { // 맡은 적이 없거나 쓰러졌다: 가끔 둘레를 살펴 가까운 적으로
          f.target = null;
          if ((f.scan -= dt) <= 0) { f.scan = 0.2; t = nearestTarget(all, f.pos.x, f.pos.z, S.seek); f.target = t?.mon ?? null; }
        }
        if (f.fade) { // 사그라지는 중
          if ((f.fade -= dt) <= 0) { drop(f); continue; }
        } else if (f.age < f.wait || !t) { // 흩어지거나 떠다니는 중
          f.vel.multiplyScalar(Math.exp(-SLOW * dt));
          f.pos.addScaledVector(f.vel, dt);
          f.pos.y += Math.sin(clock * 4 + f.seed) * 0.3 * dt;
          if (!t && f.age >= f.wait && (f.idle += dt) >= S.drift) f.fade = FADE;
        } else { // 쫓아간다 (오래 쫓을수록 더 세게 꺾어 맴돌지 않게)
          const d = v.set(t.x - f.pos.x, t.y - f.pos.y, t.z - f.pos.z).length();
          f.chase += dt;
          if (d <= t.r + 0.3 + SPEED * dt || f.chase > CHASE_MAX) { burst(f, f.chase > CHASE_MAX ? null : t.mon); drop(f); continue; }
          f.vel.lerp(v.multiplyScalar(SPEED / d), 1 - Math.exp(-(TURN + f.chase * 8) * dt));
          f.pos.addScaledVector(f.vel, dt);
        }
        f.mesh.position.copy(f.pos);
        if (f.vel.lengthSq() > 0.09) f.mesh.lookAt(v.copy(f.pos).add(f.vel));
        f.mesh.scale.setScalar(SIZE * Math.min(1, 0.35 + f.age * 4) * (f.fade ? f.fade / FADE : 1));
        f.mesh.userData.animate(clock + f.seed);
      }
    },
    clear() { for (const f of [...list]) drop(f); },
  };
}
