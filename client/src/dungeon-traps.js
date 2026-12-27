// 던전 방 기믹 (shared/dungeon.js 구역의 trap): 모래시계 굴의 금 간 바닥 · 흐르는 모래와 모래시계 발판 · 큰 모래시계 · 낙석 · 바람
// 서버는 모른다. 화면마다 스스로 세고(때는 시계로 정해 모두 같게, 발판은 모두의 자리로), 아픔·끌림·밀림은 저마다 자기 캐릭터만
// 그 구역에 산 몬스터가 있고 그 구역까지 길이 열린 동안만 움직인다 → 못 풀어도 던전이 막히지 않고, 다 잡으면 멈춘다
import * as THREE from 'three';
import { DG } from '../../shared/dungeon.js';
import { monsterStats } from '../../shared/world.js';
import { curveDrop, toon, noSnow, basic, addOutline } from './materials.js';
import { groundMark, shape, warning } from './monsters/groundmark.js';
import { createSandFlow, flowPull } from './monsters/sandflow.js';
import { floatText } from './monsters/bossgimmick.js';
import { propHourglass } from './hourglass.js';
import { stoneGeometry } from './props.js';
import { FX } from './fx.js';

const PI = Math.PI;
const HINT = {
  crack: '바닥에 금이 가 있어요! 한자리에 오래 서 있지 말아요',
  rocks: '위에서 바위가 떨어져요! 빨간 그림자를 피해요 (몬스터도 맞아요)',
  glass: '큰 모래시계를 봐요! 위에 모래가 많으면 안으로, 적으면 밖으로 흘러요',
  wind: '휘파람 소리가 나면 큰 바위 뒤로 숨어요! 바람에 밀려나요',
};
const flowHint = (n) => `모래가 가운데로 흘러요! 모래시계 ${n > 1 ? `${n}개를 모두` : '앞에 서서'} 뒤집으면 멈춰요`;
const rnd = (s) => { const v = Math.sin(s * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// 큰 모래시계: 시각 → { up 위에 남은 모래 0~1, spin 뒤집는 각, v 흐름 (+ 밖으로) }. every 초마다 뒤집혀 절반 동안은 안으로, 절반 동안은 밖으로
export function glassAt(T, sec) {
  const u = (sec % T.every) / T.every, up = 1 - u;
  return { up, spin: PI * (1 - Math.min(1, u * T.every / 0.6)), v: -T.v * Math.max(-1, Math.min(1, (up - 0.5) * 8)) };
}
// n 번째 낙석 자리 (구역 가운데에서): 서로 떨어지게, 시각으로 정해 모든 화면이 같게
export function rockSpots(T, zn, n) {
  const out = [];
  for (let i = 0; out.length < T.n && i < 30; i++) {
    const a = rnd(n * 13 + i * 3.1) * PI * 2, r = Math.sqrt(rnd(n * 7 + i * 5.3 + 0.4)) * (zn.r - T.r), x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (out.every(([p, q]) => Math.hypot(p - x, q - z) > T.r * 2)) out.push([x, z]);
  }
  return out;
}

// group: 던전 칸 그림 (함께 보이고 숨음) · sx: 칸 가운데 x · D: 던전
export function createTraps(group, sx, D) {
  const Z = D.zones.map((zn, i) => (zn.trap ? { i, zn, T: zn.trap, x: sx + zn.dx, z: DG.z + zn.dz, k: 0, hinted: false } : null)).filter(Boolean);
  if (!Z.length) return null;
  const flow = createSandFlow(group), label = floatText(group, 3.4);
  const mark = (kind, color, opacity, opt) => { const [l, i] = shape(kind, opt); const m = groundMark(l, i, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); group.add(m.mesh); return m; };

  // 모래시계 발판
  for (const q of Z) if (q.T.pads) {
    q.off = 0; // 남은 멈춤 시간
    q.pads = q.T.pads.map(([dx, dz]) => {
      const x = sx + dx, z = DG.z + dz, a = Math.atan2(x - q.x, z - q.z), glass = propHourglass(1.5);
      glass.group.position.set(x + Math.sin(a) * 1.7, 0, z + Math.cos(a) * 1.7); // 발판 바깥쪽 (벽 쪽)
      group.add(glass.group);
      return { x, z, glass, rim: mark('ring', '#ffe37a', 0.8, { inner: 0.84 }), fill: mark('disc', '#7be08a', 0.55), stay: 0, on: 0, flip: 9 };
    });
  }
  // 가운데 큰 모래시계
  for (const q of Z) if (q.T.kind === 'glass') {
    q.glass = propHourglass(3.4);
    q.glass.group.position.set(q.x, 0, q.z);
    group.add(q.glass.group);
  }
  // 낙석: 예고 그림자 셋 · 떨어지는 바위 셋
  const rockZ = Z.find((q) => q.T.kind === 'rocks');
  const rocks = rockZ ? Array.from({ length: rockZ.T.n }, (_, i) => {
    const w = warning('disc'), m = addOutline(new THREE.Mesh(stoneGeometry(rockZ.T.r * 0.62, i + 2, 0), noSnow(toon(0xb98a5a))), 0.03);
    for (const e of w.meshes) group.add(e);
    m.visible = false; m.frustumCulled = false;
    group.add(m);
    return { w, m };
  }) : [];
  let fell = -1; // 마지막으로 떨어진 번호
  // 금 간 바닥: 학생마다 한자리에 선 시간 → 금 → 푹
  const crackMat = new THREE.MeshBasicMaterial({ color: '#5a3a22', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const cracks = Z.some((q) => q.T.kind === 'crack') ? Array.from({ length: 4 }, () => {
    const loc = [], idx = [];
    for (let i = 0; i < 9; i++) { // 삐뚤빼뚤 뻗은 금 아홉 갈래
      const a = (i / 9) * PI * 2 + (rnd(i) - 0.5) * 0.4, len = 0.65 + 0.35 * rnd(i + 20);
      let px = 0, pz = 0, w = 0.075, b = a;
      for (let k = 0; k < 4; k++) {
        const nx = px + Math.sin(b) * len / 4, nz = pz + Math.cos(b) * len / 4, s = Math.cos(b), c = -Math.sin(b), w2 = k === 3 ? 0.008 : w * 0.72, o = loc.length;
        loc.push([px + s * w, pz + c * w], [px - s * w, pz - c * w], [nx + s * w2, nz + c * w2], [nx - s * w2, nz - c * w2]);
        idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
        px = nx; pz = nz; w = w2; b = a + (rnd(i * 5 + k) - 0.5) * 1.3;
      }
    }
    const line = groundMark(loc, idx, crackMat.clone()), hole = mark('disc', '#6b4527', 0, { wob: 0.12 });
    group.add(line.mesh);
    return { line, hole, sid: null, x: 0, z: 0, t: 0, sunk: -1, seen: 0 };
  }) : [];
  // 바람: 동쪽으로 흐르는 흰 줄
  const windZ = Z.find((q) => q.T.kind === 'wind');
  const gusts = windZ ? Array.from({ length: 16 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8 + rnd(i) * 1.6, 0.07).rotateX(-0.6), basic(0xffffff, { transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = false; m.visible = false;
    group.add(m);
    return { m, z: (rnd(i + 40) - 0.5) * 2, y: 0.5 + rnd(i + 60) * 1.9, p: rnd(i + 80) };
  }) : [];
  let blew = -1;

  // 바위 뒤(동쪽)에 숨었는지
  const block = windZ && D.blocks[windZ.T.rock];
  const sheltered = (p) => { const dx = p.x - (sx + block.dx), dz = p.z - (DG.z + block.dz); return dx > 0 && dx < 4.5 && Math.abs(dz) < block.r + 0.35; };

  return {
    zones: Z, sheltered, // (점검용)
    // live(구역): 산 몬스터가 있고 길이 열렸는지 · here: 내가 있는 구역 · C: { me, sid, people, monsters, lvOf(종류 → 레벨), onAttack, onSlow, onPush, onDrag, onHint, onQuake }
    update(dt, { live, here, me, sid, people = [], monsters = [], lv = 45, onAttack, onSlow, onPush, onDrag, onHint, onQuake }) {
      const sec = Date.now() / 1000;
      let flowing = false, text = null;
      for (const q of Z) {
        const T = q.T, on = live(q.i), mine = !!me && here === q.i && Math.hypot(me.x - q.x, me.z - q.z) < q.zn.r + 1;
        if (on && mine && !q.hinted) { q.hinted = true; onHint?.(T.kind === 'flow' ? flowHint(T.pads.length) : HINT[T.kind]); }
        q.k = Math.max(0, Math.min(1, q.k + (on ? dt : -dt) * 1.5)); // 살아 있는 정도 (멈출 때 스르르)

        if (T.kind === 'flow') {
          q.off = Math.max(0, q.off - dt);
          let allOn = true;
          q.pads.forEach((p, i) => {
            const was = p.on > 0;
            p.on = Math.max(0, p.on - dt);
            if (was && !p.on) { p.flip = 0; p.stay = 0; }
            const step = on && !p.on && people.some((e) => Math.hypot(e.x - p.x, e.z - p.z) < 1.35);
            p.stay = step ? p.stay + dt : Math.max(0, p.stay - dt * 2);
            if (p.stay >= T.stay) { p.on = T.off; p.stay = 0; p.flip = 0; const gy = -curveDrop(p.x, p.z); FX.burst('star', 10, p.x, gy + 1, p.z, { floor: gy, power: 0.9, ring: true }); }
            if (!p.on) allOn = false;
            const k = Math.min(1, (p.flip += dt) / 0.5);
            p.glass.set(p.on ? p.on / T.off : 0.06, p.on > 0, p.flip < 0.5 ? PI * (1 - k) : 0);
            p.glass.color(p.on ? '#ffe14a' : '#d8b06a');
            p.rim.mesh.visible = q.k > 0.05;
            if (p.rim.mesh.visible) { p.rim.place(p.x, p.z, 0, 1.35); p.rim.fit(0.05); p.rim.mesh.material.color.set(p.on ? '#7be08a' : '#ffe37a'); p.rim.mesh.material.opacity = q.k * (p.on ? 0.95 : 0.6 + 0.25 * Math.sin(sec * 4 + i)); }
            const f = p.on ? p.on / T.off : p.stay / T.stay;
            p.fill.mesh.visible = q.k > 0.05 && f > 0.02;
            if (p.fill.mesh.visible) { p.fill.place(p.x, p.z, 0, 1.15 * f); p.fill.fit(0.045); }
          });
          if (allOn && !q.off) { q.off = T.off; for (const p of q.pads) p.on = T.off; if (mine) onHint?.('모래가 멈췄어요! 지금이에요'); } // 마지막 것을 뒤집은 때부터 모두 off 초
          const run = on && !q.off;
          if (mine && (run || q.k > 0.05)) { flowing = true; q.v = (q.v ?? 0) + ((run ? 1 : 0) - (q.v ?? 0)) * Math.min(1, dt * 4); flow.show(q.x, q.z, q.zn.r, T.v * 1.3, dt * q.v, q.v * q.k); }
          if (mine && run) { const [vx, vz] = flowPull(me, q.x, q.z, T.v); if (vx || vz) onDrag?.(vx * dt, vz * dt); }
        } else if (T.kind === 'glass') {
          const G = glassAt(T, sec);
          if (on || q.k > 0) q.glass.set(G.up, true, G.spin); else q.glass.set(0.04, false, 0);
          if (mine && q.k > 0.05) {
            flowing = true;
            flow.show(q.x, q.z, q.zn.r, G.v * 1.3, dt, q.k * Math.min(1, Math.abs(G.v) / T.v));
            if (on) { const [vx, vz] = flowPull(me, q.x, q.z, G.v, 2.1); if (vx || vz) onDrag?.(vx * dt, vz * dt); text = [q.x, 4.7, q.z, G.v < 0 ? '안으로' : '밖으로', G.v < 0 ? '#ffb08a' : '#ffe37a', 0.8]; }
          }
        } else if (T.kind === 'rocks') {
          const n = Math.floor(sec / T.every), u = sec % T.every, show = on && here === q.i;
          const at = show && u < T.warn + 0.3 ? rockSpots(T, q.zn, n) : [];
          rocks.forEach((r, i) => {
            const s = at[i];
            if (!s) { r.w.hide(); r.m.visible = false; return; }
            const x = q.x + s[0], z = q.z + s[1];
            if (u < T.warn) r.w.show(x, z, 0, T.r, T.r, u / T.warn); else r.w.hide();
            const d = seg(u, T.warn - 0.55, T.warn);
            r.m.visible = u > T.warn - 0.55 && u < T.warn + 0.12;
            r.m.position.set(x, 0.6 + 11 * (1 - d * d), z);
            r.m.rotation.set(u * 5 + i, i, u * 3);
          });
          if (show && u >= T.warn && fell !== n) {
            fell = n;
            if (u < T.warn + 0.6) for (const [dx, dz] of rockSpots(T, q.zn, n)) { // (화면이 멈췄다 돌아온 늦은 것은 버림)
              const x = q.x + dx, z = q.z + dz, gy = -curveDrop(x, z);
              FX.burst('stone', 12, x, gy + 0.4, z, { floor: gy, power: 1.2, ring: true });
              FX.burst('dust', 10, x, gy + 0.1, z, { floor: gy, power: 1.1, ring: true });
              onQuake?.(x, z, 0.5, 9);
              if (me && Math.hypot(me.x - x, me.z - z) < T.r) { const s = monsterStats('sanyang', lv); onAttack?.(x, z, { ...s, atk: Math.round(s.atk * T.mul) }, null); }
              for (const m of monsters) if (m.stun && m.kind !== 'gaemi' && Math.hypot(m.root.position.x - x, m.root.position.z - z) < T.r + 0.3) m.stun(T.stun);
            }
          }
        } else if (T.kind === 'crack') {
          for (const c of cracks) c.seen -= dt;
          if (on) for (const p of people) {
            if (Math.hypot(p.x - q.x, p.z - q.z) > q.zn.r) continue;
            let c = cracks.find((e) => e.sid === p.sid) ?? cracks.find((e) => e.seen <= 0);
            if (!c) continue;
            if (c.sid !== p.sid) Object.assign(c, { sid: p.sid, x: p.x, z: p.z, t: 0, sunk: -1 });
            c.seen = 0.5;
            if (c.sunk < 0 && Math.hypot(p.x - c.x, p.z - c.z) > 0.7) { c.x = p.x; c.z = p.z; c.t = 0; }
            c.t += dt;
            if (c.sunk < 0 && c.t > T.still + T.sink) {
              c.sunk = 0;
              const gy = -curveDrop(c.x, c.z);
              FX.burst('stone', 8, c.x, gy + 0.2, c.z, { floor: gy, power: 0.8, ring: true }); FX.burst('sand', 12, c.x, gy + 0.1, c.z, { floor: gy, power: 0.8, ring: true });
              if (p.sid === sid) onSlow?.(T.slow, '바닥이 푹 꺼졌어요! 잠깐 느려져요');
            }
          }
          for (const c of cracks) {
            if (c.sunk >= 0 && (c.sunk += dt) > T.slow) { c.sunk = -1; c.t = 0; c.sid = null; c.seen = 0; }
            const g = c.sunk >= 0 ? 1 : c.seen > 0 ? seg(c.t, T.still, T.still + 0.35) : 0, fade = c.sunk >= 0 ? Math.min(1, (T.slow - c.sunk) / 0.4) : 1;
            c.line.mesh.visible = g > 0.01;
            if (g > 0.01) { c.line.place(c.x, c.z, 0, 1.25 * g); c.line.fit(0.05); c.line.mesh.material.opacity = 0.85 * fade; }
            c.hole.mesh.visible = c.sunk >= 0;
            if (c.sunk >= 0) { c.hole.place(c.x, c.z, 0, 0.75 * Math.min(1, c.sunk / 0.12)); c.hole.fit(0.045); c.hole.mesh.material.opacity = 0.75 * fade; }
          }
        } else if (T.kind === 'wind') {
          const n = Math.floor(sec / T.every), u = sec % T.every, gust = u >= T.warn && u < T.warn + 0.7, show = on && here === q.i && u < T.warn + 0.9;
          for (const g of gusts) {
            g.m.visible = show;
            if (!show) continue;
            g.p = (g.p + dt * (gust ? 1.9 : 0.35)) % 1;
            g.m.position.set(q.x + (g.p * 2 - 1) * (q.zn.r + 2), g.y, q.z + g.z * q.zn.r * 0.9);
            g.m.scale.x = gust ? 2.2 : 0.8;
            g.m.material.opacity = Math.sin(PI * g.p) * (gust ? 0.85 : 0.15 + 0.35 * Math.min(1, u / T.warn));
          }
          if (show && u < T.warn && mine) { const x = sx + block.dx, z = DG.z + block.dz; text = [x, 2.7, z, sheltered(me) ? '좋아요!' : `바위 뒤로! ${Math.ceil(T.warn - u)}`, sheltered(me) ? '#8df09a' : '#ffe37a', 0.9]; }
          if (show && u >= T.warn && blew !== n) {
            blew = n;
            if (u < T.warn + 0.6 && mine && !sheltered(me)) onPush?.(me.x - 20, me.z, T.dist, '휘이잉! 바람에 밀려나요');
          }
        }
      }
      if (!flowing) flow.hide();
      if (text) label.show(text[0], -curveDrop(text[0], text[2]) + text[1], text[2], text[3], text[4], null, text[5]); else label.hide();
    },
    // 새 판: 도움말을 다시 보여 주고 발판을 처음으로
    reset() {
      for (const q of Z) { q.hinted = false; q.k = 0; q.off = 0; for (const p of q.pads ?? []) Object.assign(p, { on: 0, stay: 0, flip: 9 }); }
      for (const c of cracks) { c.sid = null; c.sunk = -1; c.t = 0; c.seen = 0; }
    },
  };
}
const seg = (u, a, b) => Math.min(1, Math.max(0, (u - a) / (b - a)));
