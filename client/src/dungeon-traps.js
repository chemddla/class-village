// 던전 방 기믹 (shared/dungeon.js 구역의 trap): 온천 굴의 고드름 · 얼음 바닥과 화로 · 온도계(화로 켜기 · 고드름 떨구기 · 읽고 밟기) / 모래시계 굴의 금 간 바닥 · 흐르는 모래와 모래시계 발판 · 큰 모래시계 · 낙석 · 바람 / 모래 피라미드의 횃불 · 거울 · 햇빛
// 서버는 모른다. 화면마다 스스로 세고(때는 시계로 정해 모두 같게, 발판은 모두의 자리로), 아픔·끌림·밀림은 저마다 자기 캐릭터만
// 그 구역에 산 몬스터가 있고 그 구역까지 길이 열린 동안만 움직인다 → 못 풀어도 던전이 막히지 않고, 다 잡으면 멈춘다
import * as THREE from 'three';
import { DG } from '../../shared/dungeon.js';
import { monsterStats } from '../../shared/world.js';
import { curveDrop, toon, noSnow, basic, addOutline, paint } from './materials.js';
import { wear, logGeometry } from './surface.js';
import { skinMesh } from './dungeon-cave.js';
import { groundMark, shape, warning } from './monsters/groundmark.js';
import { createSandFlow, flowPull } from './monsters/sandflow.js';
import { floatText } from './monsters/bossgimmick.js';
import { propHourglass } from './hourglass.js';
import { stoneGeometry, shadeFacets, stony, whiten } from './stones.js';
import { propMirror, createShades, createFlash, createBeam, inShade } from './sunlight.js';
import { FX } from './fx.js';

const PI = Math.PI;
const still = (parts, line = 0.02) => { const m = skinMesh(parts, line); m.traverse((o) => { o.frustumCulled = false; }); return m; }; // 움직이지 않는 몸을 한 덩어리로
const part = (g, color, skin) => wear(paint(g, color), skin);
const HINT = {
  crack: '바닥에 금이 가 있어요! 한자리에 오래 서 있지 말아요',
  rocks: '위에서 바위가 떨어져요! 빨간 그림자를 피해요 (몬스터도 맞아요)',
  glass: '큰 모래시계를 봐요! 위에 모래가 많으면 안으로, 적으면 밖으로 흘러요',
  torch: '깜깜해요! 몬스터를 잡을 때마다 횃불이 하나씩 켜져요',
  sun: '햇빛이 번쩍이면 아파요! 기둥 그림자 안으로 숨어요',
  sunMirror: '거울 발판에 서면 거울이 돌아가요. 그리고 그림자에 숨으면 햇빛이 몬스터를 눈부시게 해요',
  icicle: '위에서 고드름이 떨어져요! 빨간 그림자를 피해요 (몬스터도 맞아요)',
  ice: '바닥이 온통 얼음이라 미끄러워요! 가운데 화로 발판에 서면 둘레가 녹아요',
  cold: '온도계가 차가움이에요! 화로 발판 둘에 서서 불을 켜면 몬스터가 노곤해져요',
  hot: '뜨거운 김으로 앞이 흐려요! 고드름 발판에 서면 고드름이 떨어져 김이 걷혀요',
  swing: '온도계를 읽어요! 뜨거움이면 고드름, 차가움이면 화로 발판을 밟아요',
  wind: '휘파람 소리가 나면 큰 바위 뒤로 숨어요! 바람에 밀려나요',
  gale: '깃발이 날리는 쪽으로 바람이 불어요! 숫자가 끝나기 전에 얼음 기둥 뒤에 숨어요',
  galeTurn: '깃발이 도중에 한 번 돌아요! 다시 읽고 기둥을 바꿔 숨어요',
  galeIce: '바닥이 얼음인데 바람도 불어요! 미끄러지며 얼음 기둥 뒤에 숨어요',
  reel: '바람이 불어오는 쪽(깃발이 날리는 반대쪽) 얼레 발판에 서서 연을 띄워요. 몬스터가 올려다봐요',
  eaves: '머리 위 눈처마가 무너져요! 바닥에 그려진 절반을 피해 반대쪽으로 가요',
};
const flowHint = (n) => `모래가 가운데로 흘러요! 모래시계 ${n > 1 ? `${n}개를 모두` : '앞에 서서'} 뒤집으면 멈춰요`;
const mirrorHint = (n) => `거울${n > 1 ? ` ${n}개를 모두` : ' 앞 발판에 서서'} 돌리면 빛이 비쳐 몬스터가 눈부셔 멈춰요`;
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
export function createTraps(group, sx, D, oz = DG.z) { // oz: 칸 가운데 z (지하 던전은 ABYSS_AT.z)
  const Z = D.zones.map((zn, i) => (zn.trap ? { i, zn, T: zn.trap, x: sx + zn.dx, z: oz + zn.dz, k: 0, hinted: false } : null)).filter(Boolean);
  if (!Z.length) return null;
  const flow = createSandFlow(group), label = floatText(group, 3.4);
  const mark = (kind, color, opacity, opt) => { const [l, i] = shape(kind, opt); const m = groundMark(l, i, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); group.add(m.mesh); return m; };

  // 거울 발판 (거울 · 햇빛 방): 발판 바깥쪽에 거울. 가운데 거울(beams 가 있는 방)은 발판 안쪽 방 한가운데에 크게
  for (const q of Z) if (q.T.pads && (q.T.kind === 'mirror' || q.T.kind === 'sun')) {
    q.off = 0; // 다시 쓸 수 있을 때까지
    q.beam = createBeam(group, q.zn.dx < 0 && q.T.kind === 'mirror' ? '#bfe0ff' : '#ffe58a', 0.22);
    q.mirrors = q.T.pads.map(([dx, dz]) => {
      const x = sx + dx, z = oz + dz, a = Math.atan2(x - q.x, z - q.z), big = !!q.T.beams, m = propMirror(big ? 3.4 : 2.5);
      const mx = big ? q.x : x + Math.sin(a) * 1.75, mz = big ? q.z : z + Math.cos(a) * 1.75;
      m.group.position.set(mx, 0, mz);
      group.add(m.group);
      return { x, z, mx, mz, m, top: big ? 2.2 : 1.6, home: Math.atan2(x - mx, z - mz) + (big ? 0 : 0.9), to: big ? PI : Math.atan2(q.x - mx, q.z - mz), k: 0, on: false, stay: 0, rim: mark('ring', '#ffe37a', 0.8, { inner: 0.84 }), fill: mark('disc', '#7be08a', 0.55) };
    });
    if (q.T.beams) q.lights = ['#bfe0ff', '#ffd76a', '#fff6cf'].map((c) => createBeam(group, c, 0.24)); // 달빛 · 햇빛 · 모여서 문으로
  }
  for (const q of Z) if (q.T.kind === 'sun') {
    q.shades = createShades(group, q.T.pillars.length);
    q.flash = createFlash(group);
    q.glare = warning('disc', { color: '#ffd23e' });
    for (const e of q.glare.meshes) group.add(e);
    q.pil = q.T.pillars.map((i) => ({ x: sx + D.blocks[i].dx, z: oz + D.blocks[i].dz, r: D.blocks[i].r, a: 0 }));
    q.shone = -1;
  }
  // 횃불: 잡은 만큼 켜진다. 꺼진 만큼 방이 어둡다
  for (const q of Z) if (q.T.kind === 'torch') {
    q.dark = mark('disc', '#1b1636', 0);
    q.total = D.zoneMobs[q.i].length;
    q.torch = Array.from({ length: q.total }, (_, i) => {
      const a = [-2.2, 2.2, -1.05, 1.05, PI, 0.4][i % 6] + Math.floor(i / 6) * 0.55, r = q.zn.r + 0.2, x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r, g = new THREE.Group();
      g.position.set(x, 0, z);
      const put = (geo, color, opt) => { const m = addOutline(new THREE.Mesh(geo, noSnow(toon(color, opt))), 0.02); m.frustumCulled = false; g.add(m); return m; };
      g.add(still([logGeometry(0.135, 1.7, 0x8a5a36, { seed: i, taper: 0.5 }).translate(0, 0.85, 0), part(new THREE.CylinderGeometry(0.36, 0.2, 0.3, 14).translate(0, 1.8, 0), 0xe8b23c, null)]));
      const fire = put(new THREE.SphereGeometry(0.3, 14, 10).scale(1, 1.7, 1).translate(0, 2.3, 0), 0xffa62e, { emissive: 0xff8a1a, emissiveIntensity: 0.8 }), core = put(new THREE.SphereGeometry(0.16, 12, 8).scale(1, 1.6, 1).translate(0, 2.2, 0.17), 0xfff0a0, { emissive: 0xffe07a, emissiveIntensity: 0.9 });
      group.add(g);
      return { x, z, fire, core, k: 0, lit: false, pool: mark('disc', '#ffc45a', 0) };
    });
  }
  const sunAt = (q, n) => { const a = Math.floor(rnd(n * 17 + q.i) * 4) * PI / 2; for (const p of q.pil) p.a = a; return q.pil; }; // n 번째 번쩍임의 그림자 쪽 (시계로 정해 모두 같게)
  const dazzle = (q, monsters, sec) => { for (const m of monsters) if (m.stun && m.kind !== 'parao' && Math.hypot(m.root.position.x - q.x, m.root.position.z - q.z) < q.zn.r + 1.5) { m.stun(sec); const p = m.root.position, gy = -curveDrop(p.x, p.z); FX.burst('star', 5, p.x, gy + 1.3, p.z, { floor: gy, power: 0.7 }); } };
  const setMirrors = (q, on) => { for (const p of q.mirrors) { p.on = on; p.stay = 0; } };
  // 거울 발판: 서 있으면 차오르고 다 차면 돌아감. 돌려줌: 방금 마지막 것까지 돌렸나
  const mirrorPads = (q, dt, on, people, sec) => {
    let turned = false;
    q.mirrors.forEach((p, i) => {
      const step = on && !p.on && !q.off && people.some((e) => Math.hypot(e.x - p.x, e.z - p.z) < 1.35);
      p.stay = step ? p.stay + dt : Math.max(0, p.stay - dt * 2);
      if (p.stay >= q.T.stay) { p.on = turned = true; p.stay = 0; const gy = -curveDrop(p.mx, p.mz); FX.burst('sparkle', 10, p.mx, gy + p.top, p.mz, { floor: gy, power: 0.8, ring: true }); }
      p.k += ((p.on ? 1 : 0) - p.k) * Math.min(1, dt * 5);
      let d = p.to - p.home; d = Math.atan2(Math.sin(d), Math.cos(d));
      p.m.turn(p.home + d * p.k); p.m.glow(p.k * 0.6 + 0.1 * (0.5 + 0.5 * Math.sin(sec * 2 + i)));
      const show = q.k > 0.05, rest = q.off > 0;
      p.rim.mesh.visible = show;
      if (show) { p.rim.place(p.x, p.z, 0, 1.35); p.rim.fit(0.05); p.rim.mesh.material.color.set(p.on ? '#7be08a' : rest ? '#b9b2a4' : '#ffe37a'); p.rim.mesh.material.opacity = q.k * (p.on ? 0.95 : rest ? 0.4 : 0.6 + 0.25 * Math.sin(sec * 4 + i)); }
      const f = p.on ? 1 : p.stay / q.T.stay;
      p.fill.mesh.visible = show && f > 0.02;
      if (p.fill.mesh.visible) { p.fill.place(p.x, p.z, 0, 1.15 * f); p.fill.fit(0.045); p.fill.mesh.material.opacity = p.on ? 0.3 : 0.55; }
    });
    return turned && q.mirrors.every((p) => p.on);
  };

  // 모래시계 발판
  for (const q of Z) if (q.T.pads && q.T.kind === 'flow') {
    q.off = 0; // 남은 멈춤 시간
    q.pads = q.T.pads.map(([dx, dz]) => {
      const x = sx + dx, z = oz + dz, a = Math.atan2(x - q.x, z - q.z), glass = propHourglass(1.5);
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
  // 온천 굴: 화로·고드름 발판 (얼음 바닥 방 ice · 온도 방 temp). 발판 바깥쪽(벽 쪽)에 화로나 고드름, 온도 방은 북쪽 벽에 온도계
  const tube = (h) => new THREE.CylinderGeometry(0.16, 0.16, h, 10).translate(0, h / 2, 0);
  for (const q of Z) if (q.T.kind === 'ice' || q.T.kind === 'temp') {
    q.off = 0; q.good = 0; q.clear = 0; q.melt = 0;
    q.pads = q.T.pads.map(([dx, dz, type]) => {
      const x = sx + dx, z = oz + dz, far = Math.hypot(x - q.x, z - q.z) > 1, a = far ? Math.atan2(x - q.x, z - q.z) : PI, g = new THREE.Group();
      g.position.set(x + Math.sin(a) * 1.75, 0, z + Math.cos(a) * 1.75);
      const put = (geo, color, opt) => { const m = addOutline(new THREE.Mesh(geo, noSnow(toon(color, opt))), 0.02); m.frustumCulled = false; g.add(m); return m; };
      let fire = null, core = null, spike = null;
      if (type === 'fire') { // 돌 화로
        g.add(still([part(new THREE.CylinderGeometry(0.34, 0.26, 0.7, 10).translate(0, 0.35, 0), 0x8893a3, 'stone'), part(new THREE.CylinderGeometry(0.5, 0.36, 0.26, 12).translate(0, 0.83, 0), 0x747f90, 'stone')]));
        fire = put(new THREE.SphereGeometry(0.32, 14, 10).scale(1, 1.7, 1).translate(0, 1.3, 0), 0xffa62e, { emissive: 0xff8a1a, emissiveIntensity: 0.8 });
        core = put(new THREE.SphereGeometry(0.17, 12, 8).scale(1, 1.6, 1).translate(0, 1.2, 0.18), 0xfff0a0, { emissive: 0xffe07a, emissiveIntensity: 0.9 });
      } else { // 천장에 매달린 고드름 (밑에는 물웅덩이)
        put(new THREE.CylinderGeometry(0.7, 0.8, 0.08, 14).translate(0, 0.04, 0), 0x9fd0e8);
        spike = new THREE.Group();
        for (const [ox, oz2, s] of [[0, 0, 1], [-0.32, 0.12, 0.7], [0.3, -0.1, 0.8]]) { const m = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.2 * s, 1.5 * s, 7).rotateX(PI).translate(ox, -0.75 * s, oz2), noSnow(toon(0xd8f1fb))), 0.02); m.frustumCulled = false; spike.add(m); }
        spike.position.y = 3.6;
        g.add(spike);
      }
      group.add(g);
      return { x, z, type, px: g.position.x, pz: g.position.z, fire, core, spike, k: 0, drop: 9, on: false, stay: 0, rim: mark('ring', type === 'fire' ? '#ffb45a' : '#9fdcf5', 0.8, { inner: 0.84 }), fill: mark('disc', '#7be08a', 0.55) };
    });
    if (q.T.kind === 'ice') { q.floor = mark('disc', '#d9f3ff', 0); q.wet = mark('disc', '#6f8fa8', 0); }
    else {
      q.tag = floatText(group, 2.6);
      q.meter = new THREE.Group(); // 북쪽 벽 온도계: 흰 대롱 · 속의 색 기둥 (차가움 파랑 · 딱 좋음 초록 · 뜨거움 빨강)
      q.meter.position.set(q.x, 0, q.z - q.zn.r + 0.5);
      const glass = addOutline(new THREE.Mesh(tube(2.6).scale(1.5, 1, 1.5), noSnow(toon(0xf4f1ea))), 0.025), bulb = addOutline(new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10).translate(0, 0.3, 0), noSnow(toon(0xf4f1ea))), 0.025);
      q.bar = new THREE.Mesh(tube(1).translate(0, 0.3, 0.14), basic(0x4aa3ff));
      for (const m of [glass, bulb, q.bar]) { m.frustumCulled = false; q.meter.add(m); }
      group.add(q.meter);
      if (q.T.at === 'hot') q.fog = Array.from({ length: 14 }, (_, i) => { // 자욱한 김: 천천히 떠다니는 하얀 판
        const m = new THREE.Mesh(new THREE.PlaneGeometry(4.5 + rnd(i) * 2.5, 2.2 + rnd(i + 9) * 1.2).rotateX(-0.5), basic(0xffffff, { transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
        m.frustumCulled = false; m.visible = false; m.renderOrder = 5;
        group.add(m);
        return { m, a: rnd(i + 20) * PI * 2, r: Math.sqrt(rnd(i + 30)) * q.zn.r * 0.85, y: 0.9 + rnd(i + 40) * 1.6, s: 0.12 + rnd(i + 50) * 0.2 };
      });
    }
  }
  const TEMP = { cold: ['차가움', '#6fb8ff', 0x4aa3ff, 0.28], good: ['딱 좋음', '#8df09a', 0x5fd06e, 0.55], hot: ['뜨거움', '#ff8a6a', 0xf0563a, 0.9] };
  // 화로·고드름 발판: 서 있으면 차오르고 다 차면 켜짐(떨어짐). 돌려줌: 방금 다 찬 발판들
  const heatPads = (q, dt, on, people, sec, rest) => {
    const done = [];
    q.pads.forEach((p, i) => {
      const step = on && !p.on && !rest && people.some((e) => Math.hypot(e.x - p.x, e.z - p.z) < 1.35);
      p.stay = step ? p.stay + dt : Math.max(0, p.stay - dt * 2);
      if (p.stay >= q.T.stay) {
        p.on = true; p.stay = 0; p.drop = 0; done.push(p);
        const gy = -curveDrop(p.px, p.pz);
        if (p.type === 'fire') FX.burst('flame', 14, p.px, gy + 1.3, p.pz, { floor: gy, power: 1, ring: true });
      }
      p.k += ((p.on ? 1 : 0) - p.k) * Math.min(1, dt * 4);
      if (p.fire) { const w = p.k * (1 + 0.1 * Math.sin(sec * 9 + i * 2)); p.fire.visible = p.core.visible = p.k > 0.03; p.fire.scale.set(p.k, w, p.k); p.core.scale.set(p.k, w, p.k); }
      if (p.spike) { // 떨어졌다가 (0.35초) 다시 자람
        const was = p.drop; p.drop += dt;
        const d = Math.min(1, p.drop / 0.35);
        if (was < 0.35 && p.drop >= 0.35) { const gy = -curveDrop(p.px, p.pz); FX.burst('splash', 16, p.px, gy + 0.2, p.pz, { floor: gy, power: 1.2, ring: true }); FX.burst('snowpuff', 8, p.px, gy + 0.3, p.pz, { floor: gy, power: 0.9 }); }
        p.spike.visible = !p.on || d < 1;
        p.spike.position.y = p.on ? 3.6 - 3.5 * d * d : 3.6;
        p.spike.scale.setScalar(p.on ? 1 : Math.min(1, 0.2 + p.drop / 1.2));
      }
      const show = q.k > 0.05;
      p.rim.mesh.visible = show;
      if (show) { p.rim.place(p.x, p.z, 0, 1.35); p.rim.fit(0.05); p.rim.mesh.material.opacity = q.k * (p.on ? 0.95 : rest ? 0.35 : 0.6 + 0.25 * Math.sin(sec * 4 + i)); }
      const f = p.on ? 1 : p.stay / q.T.stay;
      p.fill.mesh.visible = show && f > 0.02;
      if (p.fill.mesh.visible) { p.fill.place(p.x, p.z, 0, 1.15 * f); p.fill.fit(0.045); p.fill.mesh.material.opacity = p.on ? 0.3 : 0.55; }
    });
    return done;
  };
  const padsOff = (q) => { for (const p of q.pads) { p.on = false; p.stay = 0; p.drop = 0.36; } };
  // 온도계: 색 기둥 높이와 글자
  const showTemp = (q, name, sec, note = null) => {
    const [word, color, hex, h] = TEMP[name];
    q.bar.material.color.setHex(hex);
    q.bar.scale.y += (2.3 * h - q.bar.scale.y) * 0.15;
    q.meter.visible = true;
    if (q.k > 0.05) q.tag.show(q.meter.position.x, -curveDrop(q.x, q.z) + 3.4, q.meter.position.z + 0.3, note ?? word, color, null, 0.95 + 0.05 * Math.sin(sec * 5)); else q.tag.hide();
  };

  // 낙석: 예고 그림자 셋 · 떨어지는 바위 셋
  const rockZ = Z.find((q) => q.T.kind === 'rocks');
  const rocks = rockZ ? Array.from({ length: rockZ.T.n }, (_, i) => {
    const w = warning('disc'), m = addOutline(new THREE.Mesh(rockZ.T.ice ? new THREE.ConeGeometry(rockZ.T.r * 0.34, rockZ.T.r * 1.7, 7).rotateX(PI) : shadeFacets(whiten(stoneGeometry(rockZ.T.r * 0.64, i + 2, 0, 1)), i), rockZ.T.ice ? noSnow(toon(0xd8f1fb)) : stony(noSnow(toon(0xb98a5a, { vertexColors: true })))), 0.03); // ice: 바위 대신 고드름 (온천 굴)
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
  // 네 방향 바람 (바람 끝 둥지 gale): 깃대와 깃발 · 바닥 화살표 · 바람 줄 · (reel) 얼레 발판 넷과 연. 방향은 시계로 정해 모든 화면이 같다
  const DIRS = [['북', PI], ['동', PI / 2], ['남', 0], ['서', -PI / 2]]; // 바람이 불어 가는 쪽 (큰 지도와 같게: 북은 -z)
  const galeDir = (q, n) => Math.floor(rnd(n * 7.3 + q.i * 3.1) * 4) % 4;
  const galeNow = (q, sec) => { // 지금 바람 방향 · turn 방은 예고 절반에서 한 번 돈다
    const n = Math.floor(sec / q.T.every), u = sec % q.T.every, d0 = galeDir(q, n);
    return { n, u, dir: q.T.turn && u >= q.T.warn * 0.5 ? (d0 + 1 + Math.floor(rnd(n * 3.7 + 1.9) * 3)) % 4 : d0, turned: !!q.T.turn && u >= q.T.warn * 0.5 };
  };
  const ARROW = [[[-0.16, 0], [0.16, 0], [-0.16, 0.6], [0.16, 0.6], [-0.46, 0.6], [0.46, 0.6], [0, 1]], [0, 2, 1, 1, 2, 3, 4, 6, 5]];
  for (const q of Z) if (q.T.kind === 'gale') {
    const pole = new THREE.Group(), cloth = new THREE.Group();
    const stick = still([logGeometry(0.08, 4.4, 0x8a6238, { seed: q.i, taper: 0.3 }).translate(0, 2.2, 0)]);
    const flag = addOutline(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.8, 6, 1).translate(0.8, 0, 0), noSnow(toon(0xe8453f, { side: THREE.DoubleSide }))), 0.02);
    cloth.position.y = 3.9; cloth.add(flag);
    pole.add(stick, cloth);
    pole.position.set(q.x, 0, q.z - (q.T.reel ? 0 : q.zn.r - 1.2)); // 얼레 방은 한가운데, 다른 방은 북쪽 벽 앞
    for (const m of [stick, flag]) m.frustumCulled = false;
    group.add(pole);
    Object.assign(q, { pole, cloth, flag, a: 0, blew: -1, done: -1, wrong: -1, kiteT: 9,
      arrows: Array.from({ length: 6 }, () => { const m = groundMark(ARROW[0], ARROW[1], new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); group.add(m.mesh); return m; }),
      gusts: Array.from({ length: 12 }, (_, i) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8 + rnd(i) * 1.6, 0.07).rotateX(-0.6), basic(0xffffff, { transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
        m.frustumCulled = false; m.visible = false; group.add(m);
        return { m, z: (rnd(i + 40) - 0.5) * 2, y: 0.5 + rnd(i + 60) * 1.9, p: rnd(i + 80) };
      }) });
    if (q.T.icy) q.floor = mark('disc', '#d9f3ff', 0);
    if (q.T.reel) { // 얼레 발판 넷 (DIRS 차례: 북 · 동 · 남 · 서 쪽 끝) · 떠오르는 연
      q.reels = DIRS.map(([, a]) => {
        const x = q.x + Math.sin(a) * q.T.reel, z = q.z + Math.cos(a) * q.T.reel, g = new THREE.Group();
        const drum = still([part(new THREE.CylinderGeometry(0.27, 0.27, 0.6, 12, 1, true).rotateZ(PI / 2), 0xf4f1ea, 'thatch'), ...[-1, 1].map((k) => part(new THREE.CylinderGeometry(0.36, 0.36, 0.07, 12).rotateZ(PI / 2).translate(k * 0.33, 0, 0), 0xa8794a, 'wood'))]); // 실을 감은 얼레 · 양 끝 나무판
        drum.position.y = 0.75; // 제자리에서 돌도록 자리는 mesh 에 준다
        const legs = still([...[-1, 1].map((k) => part(new THREE.BoxGeometry(0.1, 0.85, 0.2).translate(k * 0.46, 0.425, 0), 0x8a6238, 'wood')), part(new THREE.BoxGeometry(1.1, 0.12, 0.16).translate(0, 0.2, 0), 0x7a5430, 'wood')]); // 얼레를 받친 두 다리와 가로대
        g.add(drum, legs); g.rotation.y = a; g.position.set(x + Math.sin(a) * 1.7, 0, z + Math.cos(a) * 1.7);
        for (const m of [drum, legs]) m.frustumCulled = false;
        group.add(g);
        return { x, z, drum, stay: 0, rim: mark('ring', '#ffe37a', 0.8, { inner: 0.84 }), fill: mark('disc', '#7be08a', 0.55) };
      });
      q.kite = addOutline(new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3).rotateZ(PI / 4).scale(0.8, 1, 1), noSnow(toon(0xffffff, { side: THREE.DoubleSide }))), 0.03);
      q.kite.frustumCulled = false; q.kite.visible = false;
      group.add(q.kite);
    }
  }
  // 기둥 뒤(바람이 불어 가는 쪽)에 숨었는지
  const galeSafe = (q, p, dir) => { const a = DIRS[dir][1], wx = Math.sin(a), wz = Math.cos(a); return (q.T.pillars ?? []).some((k) => { const b = D.blocks[k], dx = p.x - (sx + b.dx), dz = p.z - (oz + b.dz), along = dx * wx + dz * wz; return along > 0 && along < 4.5 && Math.abs(dx * wz - dz * wx) < b.r + 0.45; }); };
  // 눈처마 (eaves): 눈이 쏟아질 절반을 알리는 반원
  for (const q of Z) if (q.T.kind === 'eaves') { q.half = warning('fan', { half: PI / 2 }); for (const m of q.half.meshes) group.add(m); q.snow = mark('fan', '#ffffff', 0, { half: PI / 2 }); q.fell = -1; q.snowT = 9; }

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
  const sheltered = (p) => { const dx = p.x - (sx + block.dx), dz = p.z - (oz + block.dz); return dx > 0 && dx < 4.5 && Math.abs(dz) < block.r + 0.35; };

  return {
    zones: Z, sheltered, sunAt, galeNow, galeSafe, // (점검용)
    // 얼음 바닥 방(ice)의 미끄러운 자리인지 (산 몬스터가 있는 동안 · 화로로 녹은 둘레는 빼고)
    iceAt(x, z) { return Z.some((q) => q.T.icy && q.k > 0.5 && Math.hypot(x - q.x, z - q.z) < q.zn.r + 0.5) || Z.some((q) => q.T.kind === 'ice' && q.k > 0.5 && Math.hypot(x - q.x, z - q.z) < q.zn.r + 0.5 && !(q.melt > 0 && Math.hypot(x - q.pads[0].x, z - q.pads[0].z) < q.T.melt)); },
    // live(구역): 산 몬스터가 있고 길이 열렸는지 · left(구역): 남은 몬스터 수 · here: 내가 있는 구역 · C: { me, sid, people, monsters, lvOf(종류 → 레벨), onAttack, onSlow, onPush, onDrag, onHint, onQuake }
    update(dt, { live, left = () => 0, here, me, sid, people = [], monsters = [], lv = 45, onAttack, onSlow, onPush, onDrag, onHint, onQuake }) {
      const sec = Date.now() / 1000;
      let flowing = false, text = null;
      for (const q of Z) {
        const T = q.T, on = live(q.i), mine = !!me && here === q.i && Math.hypot(me.x - q.x, me.z - q.z) < q.zn.r + 1;
        if (on && mine && !q.hinted) { q.hinted = true; onHint?.(T.kind === 'flow' ? flowHint(T.pads.length) : T.kind === 'mirror' ? mirrorHint(T.pads.length) : HINT[T.kind === 'sun' && T.pads ? 'sunMirror' : T.kind === 'rocks' && T.ice ? 'icicle' : T.kind === 'temp' ? T.at : T.kind === 'gale' ? (T.reel ? 'reel' : T.turn ? 'galeTurn' : T.icy ? 'galeIce' : 'gale') : T.kind]); }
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
        } else if (T.kind === 'torch') {
          const lit = q.total - left(q.i);
          let bright = 0;
          q.torch.forEach((c, i) => {
            const was = c.lit;
            c.lit = i < lit;
            if (c.lit && !was && here === q.i) { const gy = -curveDrop(c.x, c.z); FX.burst('flame', 14, c.x, gy + 2.2, c.z, { floor: gy, power: 1, ring: true }); }
            c.k += ((c.lit ? 1 : 0) - c.k) * Math.min(1, dt * 3);
            bright += c.k / q.total;
            const w = c.k * (1 + 0.1 * Math.sin(sec * 9 + i * 2));
            c.fire.visible = c.core.visible = c.k > 0.03;
            c.fire.scale.set(c.k, w, c.k); c.core.scale.set(c.k, w, c.k);
            c.pool.mesh.visible = c.k > 0.03;
            if (c.k > 0.03) { c.pool.place(c.x + (q.x - c.x) * 0.2, c.z + (q.z - c.z) * 0.2, 0, 3.2 * w); c.pool.fit(0.06); c.pool.mesh.material.opacity = 0.32 * c.k; }
          });
          q.dark.mesh.visible = bright < 0.98;
          if (q.dark.mesh.visible) { q.dark.place(q.x, q.z, 0, q.zn.r + 1); q.dark.fit(0.04); q.dark.mesh.material.opacity = 0.66 * (1 - bright); }
        } else if (T.kind === 'mirror') {
          q.off = Math.max(0, q.off - dt);
          if (mirrorPads(q, dt, on, people, sec)) { // 모두 돌림: 빛이 방을 훑어 몬스터가 멈춤 → cool 초 뒤 거울이 제자리로
            q.off = T.cool; q.shot = 0;
            dazzle(q, monsters, T.stun);
            if (mine) onHint?.('거울이 빛을 비췄어요! 몬스터가 눈부셔 멈췄어요');
          }
          if (q.off && q.off < T.cool - T.stun) setMirrors(q, false);
          q.shot = (q.shot ?? 9) + dt;
          const p = q.mirrors[0], sk = q.shot < T.stun ? Math.min(1, q.shot * 5, (T.stun - q.shot) * 3) : 0, sweep = 1.0 * Math.sin(q.shot * 2.6);
          q.beam.show([p.mx, p.top, p.mz], [q.x + Math.sin(p.to + sweep) * q.zn.r * 0.7, 0.4, q.z + Math.cos(p.to + sweep) * q.zn.r * 0.7], sk, 1.8);
          if (q.lights) { // 두 무덤을 비우면 달빛·햇빛이 가운데 거울로, 모이면 북쪽 문으로
            let got = 0;
            T.beams.forEach((g, i) => {
              const done = !left(g), zt = D.zones[g];
              q.lk ??= [0, 0]; q.lk[i] += ((done ? 1 : 0) - q.lk[i]) * Math.min(1, dt * 2);
              got += q.lk[i] / 2;
              const X = sx + zt.dx, Zz = oz + zt.dz, d = Math.hypot(q.x - X, q.z - Zz), f = zt.r / d;
              q.lights[i].show([X + (q.x - X) * f, 3.4, Zz + (q.z - Zz) * f], [p.mx, p.top, p.mz], q.lk[i] * (0.85 + 0.15 * Math.sin(sec * 2 + i)));
            });
            const L = D.links.find((e) => e.a === q.i && e.need?.length > 1);
            q.lights[2].show([p.mx, p.top, p.mz], [sx + L.gx, 1.2, oz + L.gz], got > 0.9 ? (got - 0.9) * 10 : 0, 1.4);
            if (got > 0.9) { p.m.turn(PI); p.m.glow(1); }
          }
        } else if (T.kind === 'sun') {
          const n = Math.floor(sec / T.every), u = sec % T.every, show = on && here === q.i, warn = show && u < T.warn;
          if (q.mirrors) mirrorPads(q, dt, on, people, sec);
          const pil = sunAt(q, n), safe = me ? pil.findIndex((p) => inShade(me, p.x, p.z, p.r, p.a, T.len)) : -1;
          if (warn) {
            q.glare.show(q.x, q.z, 0, q.zn.r, q.zn.r, u / T.warn * 0.8 + 0.02);
            q.shades.show(pil, T.len, Math.min(1, u / 0.35), safe);
            if (mine) text = [q.x, 3.6, q.z, safe >= 0 ? '좋아요! 그대로' : `그림자로! ${Math.ceil(T.warn - u)}`, safe >= 0 ? '#8df09a' : '#ffe37a', 0.95];
          } else { q.glare.hide(); if (show && u < T.warn + 0.35) q.shades.show(pil, T.len, 1 - (u - T.warn) / 0.35, safe); else q.shades.hide(); }
          if (show && u >= T.warn && q.shone !== n) {
            q.shone = n;
            if (u < T.warn + 0.6) { // (화면이 멈췄다 돌아온 늦은 것은 버림)
              q.flash.start();
              if (mine && safe < 0) { const s = monsterStats('kobeura', lv); onAttack?.(q.x, q.z, { ...s, atk: Math.round(s.atk * T.mul), hitEl: 'fire' }, null); }
              if (q.mirrors?.every((p) => p.on)) { dazzle(q, monsters, T.stun); q.shot = 0; setMirrors(q, false); if (mine) onHint?.('햇빛이 거울에 되비쳤어요! 몬스터가 눈부셔 멈췄어요'); }
            }
          }
          q.flash.tick(dt, q.x, q.z, q.zn.r);
          if (q.beam) { q.shot = (q.shot ?? 9) + dt; const p = q.mirrors[0], sk = Math.max(0, 1 - q.shot / 0.9); q.beam.show([p.mx, p.top, p.mz], [q.x, 0.6, q.z], sk, 2.4); }
        } else if (T.kind === 'glass') {
          const G = glassAt(T, sec);
          if (on || q.k > 0) q.glass.set(G.up, true, G.spin); else q.glass.set(0.04, false, 0);
          if (mine && q.k > 0.05) {
            flowing = true;
            flow.show(q.x, q.z, q.zn.r, G.v * 1.3, dt, q.k * Math.min(1, Math.abs(G.v) / T.v));
            if (on) { const [vx, vz] = flowPull(me, q.x, q.z, G.v, 2.1); if (vx || vz) onDrag?.(vx * dt, vz * dt); text = [q.x, 4.7, q.z, G.v < 0 ? '안으로' : '밖으로', G.v < 0 ? '#ffb08a' : '#ffe37a', 0.8]; }
          }
        } else if (T.kind === 'ice') { // 얼음 바닥: 방이 온통 미끄럽다 (iceAt → main.js 가 밀림). 가운데 화로를 켜면 둘레가 녹음
          q.melt = Math.max(0, q.melt - dt);
          const lit = heatPads(q, dt, on, people, sec, false);
          if (lit.length) { q.melt = T.off; if (mine) onHint?.('화로가 켜졌어요! 둘레 얼음이 녹아 미끄럽지 않아요'); }
          if (!q.melt && q.pads[0].on) padsOff(q);
          q.floor.mesh.visible = q.k > 0.02;
          if (q.floor.mesh.visible) { q.floor.place(q.x, q.z, 0, q.zn.r + 0.6); q.floor.fit(0.035); q.floor.mesh.material.opacity = 0.42 * q.k; }
          const w = Math.min(1, q.melt / 0.6) * q.k;
          q.wet.mesh.visible = w > 0.02;
          if (q.wet.mesh.visible) { q.wet.place(q.pads[0].x, q.pads[0].z, 0, T.melt * Math.min(1, (T.off - q.melt) / 0.5 + 0.2)); q.wet.fit(0.042); q.wet.mesh.material.opacity = 0.5 * w; }
        } else if (T.kind === 'temp') {
          q.off = Math.max(0, q.off - dt); q.good = Math.max(0, q.good - dt); q.clear = Math.max(0, q.clear - dt);
          const lit = heatPads(q, dt, on, people, sec, q.off > 0);
          const cozy = () => { q.good = T.stun; q.off = T.cool; dazzle(q, monsters, T.stun); if (mine) onHint?.('딱 좋은 온도예요! 몬스터가 노곤해졌어요'); };
          if (T.at === 'cold') {
            if (lit.length && q.pads.every((p) => p.on)) cozy();
            if (q.pads.some((p) => p.on) && q.off && q.off < T.cool - T.stun) padsOff(q);
            showTemp(q, q.good ? 'good' : 'cold', sec);
          } else if (T.at === 'hot') {
            if (lit.length) { q.clear = T.clear; if (mine) onHint?.('고드름이 물에 퐁당! 김이 걷혔어요'); }
            if (!q.clear && q.pads[0].on) padsOff(q);
            q.fk = (q.fk ?? 0) + ((on && !q.clear ? 1 : 0) - (q.fk ?? 0)) * Math.min(1, dt * 1.5);
            for (const f of q.fog) {
              f.m.visible = q.fk > 0.02 && here === q.i;
              if (!f.m.visible) continue;
              const a = f.a + sec * f.s;
              f.m.position.set(q.x + Math.sin(a) * f.r, f.y + 0.2 * Math.sin(sec * 0.7 + f.a), q.z + Math.cos(a) * f.r);
              f.m.material.opacity = 0.5 * q.fk;
            }
            showTemp(q, q.clear ? 'good' : 'hot', sec);
          } else { // swing: every 초마다 뜨거움 ↔ 차가움. 온도계를 읽고 맞는 발판을 밟는다
            const hot = Math.floor(sec / T.every) % 2 === 0;
            for (const p of lit) {
              if ((p.type === 'ice') === hot) cozy();
              else { q.off = 2; if (mine) onHint?.(hot ? '지금은 뜨거워요! 고드름 발판을 밟아요' : '지금은 차가워요! 화로 발판을 밟아요'); }
            }
            if (q.pads.some((p) => p.on) && q.off < Math.max(0.1, T.cool - T.stun)) padsOff(q);
            showTemp(q, q.good ? 'good' : hot ? 'hot' : 'cold', sec);
          }
          if (q.k <= 0.05) q.tag.hide();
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
            if (T.ice) r.m.rotation.set(0, i, 0); else r.m.rotation.set(u * 5 + i, i, u * 3);
          });
          if (show && u >= T.warn && fell !== n) {
            fell = n;
            if (u < T.warn + 0.6) for (const [dx, dz] of rockSpots(T, q.zn, n)) { // (화면이 멈췄다 돌아온 늦은 것은 버림)
              const x = q.x + dx, z = q.z + dz, gy = -curveDrop(x, z);
              FX.burst('stone', 12, x, gy + 0.4, z, { floor: gy, power: 1.2, ring: true });
              FX.burst(T.ice ? 'snowpuff' : 'dust', 10, x, gy + 0.1, z, { floor: gy, power: 1.1, ring: true });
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
        } else if (T.kind === 'gale') { // 네 방향 바람: 깃발과 화살표를 읽고, 예고가 끝나기 전에 기둥 뒤로 (reel 방은 바람이 불어오는 쪽 얼레를 감는다)
          const { n, u, dir, turned } = galeNow(q, sec), a = DIRS[dir][1], wx = Math.sin(a), wz = Math.cos(a);
          const blowing = T.dist > 0 ? u >= T.warn && u < T.warn + 0.7 : true, warn = T.dist > 0 && u < T.warn, show = q.k > 0.05 && here === q.i;
          q.pole.visible = q.k > 0.02;
          q.a += Math.atan2(Math.sin(a - q.a), Math.cos(a - q.a)) * Math.min(1, dt * 6);
          q.cloth.rotation.y = q.a - PI / 2 + 0.25 * Math.sin(sec * (blowing ? 14 : 5)); // 깃발은 바람이 불어 가는 쪽으로 날린다
          q.flag.scale.y = 1 + 0.12 * Math.sin(sec * 9);
          const strong = T.dist > 0 ? (blowing ? 1 : warn ? 0.25 + 0.5 * (u / T.warn) : 0.12) : 0.6;
          q.arrows.forEach((m, i) => {
            m.mesh.visible = show;
            if (!show) return;
            const p = (sec * (0.12 + 0.3 * strong) + i / 6) % 1, side = ((i * 2 + 1) / 12 - 0.5) * 2 * q.zn.r * 0.75, along = (p * 2 - 1) * q.zn.r * 0.8;
            m.place(q.x + wx * along + wz * side, q.z + wz * along - wx * side, a, 1.5); m.fit(0.05);
            m.mesh.material.opacity = q.k * Math.sin(PI * p) * (0.35 + 0.5 * strong);
          });
          for (const g of q.gusts) {
            g.m.visible = show && strong > 0.2;
            if (!g.m.visible) continue;
            g.p = (g.p + dt * (blowing && T.dist > 0 ? 1.9 : 0.4)) % 1;
            const along = (g.p * 2 - 1) * (q.zn.r + 2), side = g.z * q.zn.r * 0.9;
            g.m.position.set(q.x + wx * along + wz * side, g.y, q.z + wz * along - wx * side);
            g.m.rotation.y = a - PI / 2;
            g.m.scale.x = blowing && T.dist > 0 ? 2.2 : 0.8;
            g.m.material.opacity = Math.sin(PI * g.p) * (blowing && T.dist > 0 ? 0.85 : 0.5 * strong);
          }
          if (q.floor) { q.floor.mesh.visible = q.k > 0.02; if (q.floor.mesh.visible) { q.floor.place(q.x, q.z, 0, q.zn.r + 0.6); q.floor.fit(0.035); q.floor.mesh.material.opacity = 0.42 * q.k; } }
          if (T.dist > 0) {
            if (on && mine && warn) { const ok = galeSafe(q, me, dir); text = [q.pole.position.x, 5.3, q.pole.position.z, ok ? '좋아요!' : `${DIRS[dir][0]}쪽으로 불어요! 기둥 뒤로 ${Math.ceil(T.warn - u)}`, ok ? '#8df09a' : turned ? '#ffb08a' : '#ffe37a', 0.9]; }
            if (on && u >= T.warn && q.blew !== n) {
              q.blew = n;
              if (u < T.warn + 0.6 && mine && !galeSafe(q, me, dir)) onPush?.(me.x - wx * 20, me.z - wz * 20, T.dist, '휘이잉! 바람에 밀려나요');
            }
          }
          if (q.reels) { // 바람이 불어오는 쪽(깃발이 날리는 반대쪽) 얼레: DIRS 에서 마주 보는 번호
            const up = (dir + 2) % 4;
            q.kiteT += dt;
            q.reels.forEach((p, i) => {
              const step = on && q.done !== n && people.some((e) => Math.hypot(e.x - p.x, e.z - p.z) < 1.35);
              p.stay = step ? p.stay + dt : Math.max(0, p.stay - dt * 2);
              if (step) p.drum.rotation.x += dt * (i === up ? 9 : 2); // 맞는 얼레는 팽팽하게 감기고, 다른 얼레는 헛돈다
              if (p.stay >= T.stay) {
                p.stay = 0;
                if (i === up) {
                  q.done = n; q.kiteT = 0;
                  for (const m of monsters) if (m.stun && m.kind !== 'yeonyong' && Math.hypot(m.root.position.x - q.x, m.root.position.z - q.z) < q.zn.r + 1.5) m.stun(T.stun);
                  const gy = -curveDrop(p.x, p.z); FX.burst('star', 12, p.x, gy + 1, p.z, { floor: gy, power: 0.9, ring: true });
                  if (mine) onHint?.('연이 떠올랐어요! 몬스터가 올려다봐요');
                } else if (q.wrong !== n) { q.wrong = n; if (mine) onHint?.('바람을 등지면 연이 안 떠요. 깃발이 날리는 반대쪽 얼레예요'); }
              }
              p.rim.mesh.visible = q.k > 0.05;
              if (p.rim.mesh.visible) { p.rim.place(p.x, p.z, 0, 1.35); p.rim.fit(0.05); p.rim.mesh.material.opacity = q.k * (q.done === n ? 0.3 : 0.6 + 0.25 * Math.sin(sec * 4 + i)); }
              const f = p.stay / T.stay;
              p.fill.mesh.visible = q.k > 0.05 && f > 0.02;
              if (p.fill.mesh.visible) { p.fill.place(p.x, p.z, 0, 1.15 * f); p.fill.fit(0.045); }
            });
            q.kite.visible = q.kiteT < T.stun;
            if (q.kite.visible) { const k = Math.min(1, q.kiteT / 0.8); q.kite.position.set(q.x - wx * 3 * (1 - k), 2 + 5 * k + 0.3 * Math.sin(sec * 3), q.z - wz * 3 * (1 - k)); q.kite.rotation.set(-0.5, a, 0.15 * Math.sin(sec * 4)); }
            if (on && mine && q.done !== n) text = [q.x, 5.3, q.z, '바람이 불어오는 쪽 얼레!', '#ffe37a', 0.85];
          }
        } else if (T.kind === 'eaves') { // 눈처마: every 초마다 방의 절반(북·동·남·서 쪽)에 눈이 쏟아진다
          const n = Math.floor(sec / T.every), u = sec % T.every, dir = Math.floor(rnd(n * 5.1 + q.i * 2.3) * 4) % 4, a = DIRS[dir][1];
          const inHalf = (p) => Math.hypot(p.x - q.x, p.z - q.z) < q.zn.r + 0.5 && (p.x - q.x) * Math.sin(a) + (p.z - q.z) * Math.cos(a) > 0;
          if (on && here === q.i && u < T.warn) q.half.show(q.x, q.z, a, q.zn.r, q.zn.r, Math.max(0.02, u / T.warn)); else q.half.hide();
          if (on && mine && u < T.warn) text = [q.x, 3.2, q.z, inHalf(me) ? `${DIRS[dir][0]}쪽에 눈! 반대쪽으로 ${Math.ceil(T.warn - u)}` : '좋아요!', inHalf(me) ? '#ffe37a' : '#8df09a', 0.9];
          if (on && u >= T.warn && q.fell !== n) {
            q.fell = n; q.snowT = 0; q.snowA = a;
            if (u < T.warn + 0.6) {
              if (here === q.i) for (let i = 0; i < 14; i++) { const r = q.zn.r * Math.sqrt(rnd(n + i * 1.7)), b = a + (rnd(n * 3 + i) - 0.5) * PI * 0.95, x = q.x + Math.sin(b) * r, z = q.z + Math.cos(b) * r, gy = -curveDrop(x, z); FX.burst('snowpuff', 8, x, gy + 0.4, z, { floor: gy, power: 1.2, ring: true }); }
              onQuake?.(q.x, q.z, 0.6, 12);
              if (mine && inHalf(me)) { const s = monsterStats('seorin', lv); onAttack?.(q.x, q.z, { ...s, atk: Math.round(s.atk * T.mul) }, null); onSlow?.(T.slow, '눈에 파묻혔어요! 잠깐 느려져요'); }
            }
          }
          q.snowT += dt;
          q.snow.mesh.visible = q.snowT < 2.5 && here === q.i;
          if (q.snow.mesh.visible) { q.snow.place(q.x, q.z, q.snowA, q.zn.r); q.snow.fit(0.05); q.snow.mesh.material.opacity = 0.75 * (1 - q.snowT / 2.5); }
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
          if (show && u < T.warn && mine) { const x = sx + block.dx, z = oz + block.dz; text = [x, 2.7, z, sheltered(me) ? '좋아요!' : `바위 뒤로! ${Math.ceil(T.warn - u)}`, sheltered(me) ? '#8df09a' : '#ffe37a', 0.9]; }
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
      for (const q of Z) { q.hinted = false; q.k = 0; q.off = 0; for (const p of q.pads ?? []) Object.assign(p, q.T.kind === 'flow' ? { on: 0, stay: 0, flip: 9 } : { on: false, stay: 0, drop: 9, k: 0 }); q.good = q.clear = q.melt = 0; if (q.mirrors) { setMirrors(q, false); q.shot = 9; q.lk = null; } for (const c of q.torch ?? []) c.k = 0; }
      for (const c of cracks) { c.sid = null; c.sunk = -1; c.t = 0; c.seen = 0; }
      for (const q of Z) if (q.T.kind === 'gale') { q.blew = q.done = q.wrong = -1; q.kiteT = 9; for (const p of q.reels ?? []) p.stay = 0; } else if (q.T.kind === 'eaves') { q.fell = -1; q.snowT = 9; }
    },
  };
}
const seg = (u, a, b) => Math.min(1, Math.max(0, (u - a) / (b - a)));
