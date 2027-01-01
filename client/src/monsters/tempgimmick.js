// 온천지기 원숭이의 기믹 '딱 좋은 온도' (김 서린 온천 굴 보스, docs/설산_사냥터_설계.md 5-1): 문턱 없이 싸우는 내내 이어진다. pitgimmick.js 와 같은 꼴이라 forestboss.js 가 똑같이 쓴다
// 탕에 김이 자욱해 받는 피해가 steam 배. 북쪽 벽 온도계 바늘(0~cells)은 가만두면 1초에 rise 칸 오르고, 벽 둘레 고드름 발판에 선 사람마다 1초에 drop 칸 내려간다
// 바늘이 초록 칸(green)에 hold 초 머물면 원숭이가 노곤해져 down 초 무너짐 (downMul 배). 끝나면 달군 돌을 넣어 바늘이 빨강으로 튄다
// 너무 내리면(cold 칸 아래) 물벼락(burst). 매우 어려움: pour.every 초마다 뜨거운 물을 부어 바늘이 pour.up 칸 뛴다
// 판정은 보스를 맡은 화면이, 상태는 숫자 하나(pack)로: 바늘 반 칸 단위(6비트) · 무너짐(1) · 지난 초(4)
import * as THREE from 'three';
import { curveDrop, toon, noSnow, basic, addOutline } from '../materials.js';
import { groundMark, shape } from './groundmark.js';
import { floatText } from './bossgimmick.js';
import { FX } from '../fx.js';

const PI = Math.PI;
const COUNT = 3;
const START = 16; // 처음 바늘 (뜨거움)

// G: 보스 표의 gimmick · E: { scene, bodyR, top, play, hint, x, z: 싸움터 가운데, r: 싸움터 반지름, diff: 난이도 번호 }
export function createTemp(G, E) {
  const [lo, hi] = E.diff > 0 ? G.green : G.greenEasy, hold = E.diff > 0 ? G.hold : G.holdEasy;
  let temp = START, want = START, held = 0, down = false, t = 0, starT = 0, pourT = G.pour.every, chill = 0, steam = 1, born = 0, dripT = 0;
  const label = floatText(E.scene, 3.8), tag = floatText(E.scene, 3);
  const [dl, di] = shape('disc'), [rl, ri] = shape('ring', { inner: 0.86 });
  const mark = (l, i, color, opacity) => { const m = groundMark(l, i, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); E.scene.add(m.mesh); m.mesh.visible = false; return m; };
  const ring = mark(rl, ri, '#ffd23e', 0.8); // 무너진 동안 줄어드는 고리
  const water = mark(dl, di, '#8fdcea', 0.5), rim = mark(...shape('ring', { inner: 0.93 }), '#8a8f98', 0.9); // 탕: 물 · 돌 테두리
  const pads = Array.from({ length: COUNT }, (_, i) => {
    const a = i * PI * 2 / COUNT, x = E.x + Math.sin(a) * G.at, z = E.z + Math.cos(a) * G.at; // 남쪽 하나 · 북동 · 북서
    const g = new THREE.Group(); // 발판 바깥쪽 천장에 매달린 고드름
    g.position.set(E.x + Math.sin(a) * (G.at + G.padR + 0.8), 0, E.z + Math.cos(a) * (G.at + G.padR + 0.8));
    for (const [ox, oz, s] of [[0, 0, 1], [-0.4, 0.15, 0.7], [0.38, -0.12, 0.8], [0.05, 0.4, 0.55]]) { const m = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.24 * s, 1.8 * s, 7).rotateX(PI).translate(ox, 4 - 0.9 * s, oz), noSnow(toon(0xd8f1fb))), 0.02); m.frustumCulled = false; g.add(m); }
    g.visible = false;
    E.scene.add(g);
    return { x, z, g, rim: mark(rl, ri, '#9fdcf5', 0.8), fill: mark(dl, di, '#bfe9ff', 0.5), on: 0 };
  });
  // 온도계: 북쪽 벽 앞 칸 스무 개 (파랑 · 초록 · 빨강) · 옆에서 가리키는 바늘
  const CELL = 0.24, BASE = 0.7;
  const meter = new THREE.Group();
  meter.position.set(E.x, 0, E.z - E.r + 0.9);
  meter.visible = false;
  const board = addOutline(new THREE.Mesh(new THREE.BoxGeometry(1.1, G.cells * CELL + 0.5, 0.18).translate(0, BASE + G.cells * CELL / 2, -0.1), noSnow(toon(0xf4f1ea))), 0.03);
  const bulb = addOutline(new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10).translate(0, BASE - 0.3, 0), noSnow(toon(0x4aa3ff))), 0.03);
  meter.add(board, bulb);
  for (let i = 0; i < G.cells; i++) meter.add(new THREE.Mesh(new THREE.BoxGeometry(0.62, CELL * 0.84, 0.06).translate(0, BASE + (i + 0.5) * CELL, 0.02), basic(i < lo ? 0x4aa3ff : i < hi ? 0x5fd06e : 0xf0563a)));
  const needle = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 3).rotateZ(PI / 2).translate(-0.75, 0, 0.05), noSnow(toon(0x3b3230))), 0.025);
  meter.add(needle);
  for (const m of meter.children) m.frustumCulled = false;
  E.scene.add(meter);

  const word = () => (temp < lo ? ['차가움', '#6fb8ff'] : temp < hi ? ['딱 좋음', '#8df09a'] : ['뜨거움', '#ff8a6a']);
  const fall = () => { down = true; t = 0; held = 0; E.hint?.(G.downHint); };
  const rise = () => { down = false; t = 0; temp = want = START + 1; held = 0; pourT = G.pour.every; };

  return {
    pads, // (점검용)
    get temp() { return temp; },
    get steam() { return steam; }, // 몸 둘레 김의 짙기 (무너지면 걷힘)
    get active() { return down; },
    get mode() { return down ? 'down' : 'none'; },
    get index() { return 0; },
    dir: 0, cracks: 0, needle: null, lying: 0, floor: 0, shelled: false,
    get motion() { return down ? 'down' : null; },
    ready: () => false,
    start() {},
    dmg: (d) => d * (down ? G.downMul : G.steam),
    hit() {},
    right: () => false,
    judge(_, key) {
      if (key !== 'down') E.play('down');
      if (t > G.down) { rise(); E.play('idle'); E.hint?.('원숭이가 달군 돌을 넣었어요! 다시 뜨거워졌어요'); }
    },
    update(dt, px, pz, shown, { people = [], me = null, own = false, rage = false, there = shown } = {}) { // there: 보스방이 화면에 있는지 (싸우기 전에도 탕은 보인다)
      t += dt; chill = Math.max(0, chill - dt);
      const all = me ? [...people, me] : people;
      let cool = 0;
      pads.forEach((p) => { const n = shown && !down ? all.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < G.padR).length : 0; p.on += ((n ? 1 : 0) - p.on) * Math.min(1, dt * 6); cool += n; });
      if (own && !down) { // 맡은 화면: 바늘 · 머문 시간 · 물벼락 · (매우 어려움) 뜨거운 물
        want = Math.max(0, Math.min(G.cells, want + (G.rise * (rage ? G.rage : 1) - G.drop * cool) * dt));
        temp = want;
        held = temp >= lo && temp < hi ? held + dt : 0;
        if (held >= hold) { fall(); E.play('down'); }
        else if (temp <= G.cold && chill <= 0) { chill = 4; want = temp = hi + 2; E.play('burst'); }
        else if (E.diff >= 3 && (pourT -= dt) <= 0) { pourT = G.pour.every; want = temp = Math.min(G.cells, temp + G.pour.up); E.hint?.('원숭이가 뜨거운 물을 부었어요! 바늘이 뛰었어요'); }
      } else if (!own) temp += (want - temp) * Math.min(1, dt * 4); // 따르는 화면: 받은 값으로 부드럽게
      steam += ((down ? 0 : 1) - steam) * Math.min(1, dt * 2);
      born = shown ? Math.min(1, born + dt * 2) : Math.max(0, born - dt * 2);

      const vis = born > 0.01;
      meter.visible = vis;
      meter.position.y = -curveDrop(meter.position.x, meter.position.z) - 6 * (1 - born) ** 2;
      needle.position.y = BASE + temp * CELL;
      water.mesh.visible = rim.mesh.visible = there;
      if (there) {
      water.place(E.x, E.z, 0, G.tub); water.fit(0.04); water.mesh.material.opacity = 0.5 + 0.06 * Math.sin(t * 1.7);
      rim.place(E.x, E.z, 0, G.tub + 0.45); rim.fit(0.05);
      }
      pads.forEach((p, i) => {
        p.g.visible = vis;
        p.g.position.y = -curveDrop(p.g.position.x, p.g.position.z) + 3 * (1 - born) ** 2 + 0.06 * p.on * Math.sin(t * 22 + i);
        const show = shown && !down;
        p.rim.mesh.visible = show;
        if (show) { p.rim.place(p.x, p.z, 0, G.padR); p.rim.fit(0.05); p.rim.mesh.material.opacity = 0.6 + 0.25 * Math.sin(t * 4 + i) + 0.15 * p.on; }
        p.fill.mesh.visible = show && p.on > 0.03;
        if (p.fill.mesh.visible) { p.fill.place(p.x, p.z, 0, G.padR * 0.86 * p.on); p.fill.fit(0.045); }
      });
      if (shown && !down && cool && (dripT -= dt) <= 0) { // 고드름 녹은 물이 탕으로 똑똑
        dripT = 0.3;
        const gy = -curveDrop(E.x, E.z), a = Math.random() * PI * 2;
        FX.burst('splash', 2, E.x + Math.sin(a) * G.tub * 0.8, gy + 0.2, E.z + Math.cos(a) * G.tub * 0.8, { floor: gy, power: 0.5 });
      }
      ring.mesh.visible = shown && down;
      if (!shown) { label.hide(); tag.hide(); return; }
      const gy = -curveDrop(px, pz), [w, color] = word();
      tag.show(meter.position.x, -curveDrop(meter.position.x, meter.position.z) + BASE + G.cells * CELL + 1, meter.position.z + 0.4, w, color, null, 1);
      if (down) {
        ring.place(px, pz, 0, E.bodyR + 0.3 + 2.4 * Math.max(0, 1 - t / G.down)); ring.fit(0.05);
        label.show(px, gy + E.top + 0.2, pz, '지금이에요!', '#ffd23e', null, 0.85 + 0.06 * Math.sin(t * 8));
        if ((starT -= dt) <= 0) { starT = 0.35; FX.burst('star', 3, px, gy + E.top * 0.75, pz, { floor: gy, power: 0.6 }); }
      } else label.show(px, gy + E.top + 1.2, pz, temp < lo ? '차가움 · 발판에서 내려와요' : temp < hi ? '딱 좋음 · 그대로!' : '뜨거움 · 고드름 발판으로', color, temp >= lo && temp < hi ? [Math.min(hold, Math.floor(held)), hold] : null, 0.8);
    },
    cancel() { down = false; t = 0; held = 0; label.hide(); ring.mesh.visible = false; },
    reset() { this.cancel(); temp = want = START; pourT = G.pour.every; chill = 0; },
    pack: () => Math.round(temp * 2) | (down ? 64 : 0) | Math.min(15, Math.floor(t)) << 7,
    get key() { return `${Math.round(temp)}${down}`; },
    unpack(n) {
      const d = !!(n & 64), sec = n >> 7 & 15;
      want = (n & 63) / 2;
      if (d && !down) { fall(); t = sec; } else if (!d && down) { down = false; t = 0; }
      if (d && Math.abs(t - sec) > 1.5) t = sec;
    },
    dispose() {
      label.dispose(); tag.dispose();
      for (const m of [ring, water, rim, ...pads.flatMap((p) => [p.rim, p.fill])]) { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); }
      for (const o of [meter, ...pads.map((p) => p.g)]) { o.removeFromParent(); o.traverse((c) => { c.geometry?.dispose(); }); }
    },
  };
}
