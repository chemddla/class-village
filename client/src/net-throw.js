// 나무 그물 (화면만): 던진 손에서 접힌 그물이 빙글빙글 포물선으로 날아가다 펼쳐지며 몬스터를 위에서 덮는다.
// 잡혔으면 몬스터와 함께 오그라들고, 놓쳤으면 툭 튀어 올랐다가 사라진다 (잡혔는지는 서버가 정한다: server/build.js capture)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, vertexColorToon, addOutline } from './materials.js';

const ROPE = 0xc9a46a;
const KNOT = 0x7d5434;
const FLY = 0.45; // 날아가는 시간 (초)
const WAIT = 2.5; // 결과가 안 오면(다른 학생이 던진 것) 이만큼 덮고 있다가 사라짐
const SHRINK = { ok: 0.7, miss: 0.4 };

// 반지름·높이 1 인 아래가 열린 돔 그물: 위도 고리 3줄 + 가장자리 굵은 줄 + 경도 줄 8개 + 꼭대기 매듭 + 가장자리 추 8개
export function netGeometry() {
  const parts = [];
  const add = (g, color) => parts.push(paint(g.index ? g.toNonIndexed() : g, color));
  for (const th of [0.45, 0.9, 1.3]) add(new THREE.TorusGeometry(Math.sin(th), 0.03, 4, 24).rotateX(Math.PI / 2).translate(0, Math.cos(th), 0), ROPE);
  add(new THREE.TorusGeometry(1, 0.05, 4, 28).rotateX(Math.PI / 2), KNOT);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    add(new THREE.TorusGeometry(1, 0.03, 4, 10, Math.PI / 2).rotateY(a), ROPE); // 가장자리(1,0) → 꼭대기(0,1) 반원 사분
    add(new THREE.IcosahedronGeometry(0.09, 0).translate(Math.cos(a) * 1.02, -0.04, -Math.sin(a) * 1.02), KNOT);
  }
  add(new THREE.IcosahedronGeometry(0.1, 0).translate(0, 1, 0), KNOT);
  return mergeGeometries(parts);
}

export function createNets(scene) {
  const geo = netGeometry();
  const live = new Set();
  const sm = (a, b, v) => THREE.MathUtils.smoothstep(v, a, b);
  return {
    // from: 손 자리 {x,y,z} · at(): 덮을 자리 {x,y,z} (몬스터 발밑, 사라졌으면 null) · size: 그물 반지름(m) · onLand(): 덮는 순간
    // 돌려주는 그물에 done(ok) 를 부르면 잡힘(오그라듦)·놓침(튀어 사라짐)
    throw(from, at, size, onLand) {
      const mesh = addOutline(new THREE.Mesh(geo, vertexColorToon), 0.012);
      mesh.name = '나무 그물';
      scene.add(mesh);
      const to0 = at() ?? from;
      const n = { mesh, from: { ...from }, at, last: { ...to0 }, size, t: 0, end: null, endT: 0, spin: 0, onLand };
      n.done = (ok) => { if (!n.end) { n.end = ok ? 'ok' : 'miss'; n.endT = 0; } };
      live.add(n);
      return n;
    },
    update(dt) {
      for (const n of live) {
        n.t += dt;
        const p = n.at();
        if (p) n.last = { x: p.x, y: p.y, z: p.z };
        const s = n.size;
        const m = n.mesh;
        if (n.t < FLY) {
          // 날아감: 접힌 채 빙글빙글 돌다가 다 와서 확 펼쳐짐, 몬스터 머리 위에서 떨어지듯
          const u = n.t / FLY;
          const top = n.last.y + s * 1.3;
          m.position.set(n.from.x + (n.last.x - n.from.x) * u, n.from.y + (top - n.from.y) * u + 4 * u * (1 - u) * 0.9, n.from.z + (n.last.z - n.from.z) * u);
          const open = sm(0.55, 1, u);
          m.scale.set(s * (0.25 + 0.75 * open), s * (0.5 - 0.3 * open) + s * 0.2, s * (0.25 + 0.75 * open));
          n.spin += dt * (14 - 10 * open);
          m.rotation.set(0.6 * (1 - open), n.spin, 0);
          continue;
        }
        if (n.onLand) { n.onLand(); n.onLand = null; }
        if (!n.end && (n.t > FLY + WAIT || !p)) n.done(!p); // 몬스터가 사라졌으면(잡혀 쓰러짐) 오그라들고, 결과가 안 오면 놓친 것처럼
        // 덮음: 위에서 툭 내려앉아 몬스터를 따라다니며 꿈틀
        const land = sm(FLY, FLY + 0.15, n.t);
        const wob = Math.sin(n.t * 18) * 0.06 * (1 - sm(FLY, FLY + 0.8, n.t));
        let k = 1;
        let lift = 0;
        if (n.end) {
          n.endT += dt;
          const e = n.endT / SHRINK[n.end];
          if (e >= 1) { m.removeFromParent(); live.delete(n); continue; }
          if (n.end === 'ok') k = 1 - sm(0.3, 1, e); // 몬스터와 함께 오그라듦
          else { k = 1 + 0.3 * Math.sin(Math.min(1, e) * Math.PI) - sm(0.5, 1, e); lift = e * s * 1.2; } // 툭 튀어 올라 사라짐
        }
        m.position.set(n.last.x, n.last.y + s * 0.3 * (1 - land) + lift, n.last.z);
        m.scale.set(s * k * (1 + wob), s * 1.2 * k * (1 - wob), s * k * (1 + wob));
        m.rotation.set(0, n.spin, 0);
      }
    },
  };
}
