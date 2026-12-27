// 개미귀신의 기믹 (모래시계 굴 보스, docs/사막_몬스터_설계.md 3-1): 문턱 없이 싸우는 내내 이어진다. bossgimmick.js 와 같은 꼴이라 forestboss.js 가 똑같이 쓴다
// 모래에 묻혀 있어 받는 피해가 buried 배. 벽 둘레 모래시계 셋의 발판에 stay 초 서면 켜지고, need 개를 켜면 모래에서 밀려나와 down 초 무너짐 (downMul 배)
// 무너짐이 끝나면 다시 묻히고 모래시계가 모두 꺼진다 · 매우 어려움: 보스가 등의 모래시계를 뒤집을 때마다 켠 것 하나가 꺼짐
// 판정은 보스를 맡은 화면이, 상태는 숫자 하나(pack)로: 켠 것(3비트) · 무너짐(1) · 지난 초(4) · 모래 방향(1)
import * as THREE from 'three';
import { curveDrop } from '../materials.js';
import { groundMark, shape } from './groundmark.js';
import { propHourglass } from '../hourglass.js';
import { floatText } from './bossgimmick.js';
import { FX } from '../fx.js';

const PI = Math.PI;
const COUNT = 3;
const ones = (n) => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1);

// G: 보스 표의 gimmick · E: { scene, bodyR, top, play, hint, x, z: 싸움터 가운데, diff: 난이도 번호 }
export function createPit(G, E) {
  const need = E.diff > 0 ? G.need : G.needEasy;
  let lit = 0, down = false, t = 0, sandIn = false, starT = 0, noteT = 5, born = 0;
  const label = floatText(E.scene, 4.4);
  const [dl, di] = shape('disc'), [rl, ri] = shape('ring', { inner: 0.86 });
  const mark = (l, i, color, opacity) => { const m = groundMark(l, i, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); E.scene.add(m.mesh); return m; };
  const ring = mark(rl, ri, '#ffd23e', 0.8); // 무너진 동안 줄어드는 고리
  const pads = Array.from({ length: COUNT }, (_, i) => {
    const a = i * PI * 2 / COUNT, x = E.x + Math.sin(a) * G.at, z = E.z + Math.cos(a) * G.at; // 남쪽 하나 · 북동 · 북서 (들어오는 길 둘 사이)
    const glass = propHourglass(1.7), gx = E.x + Math.sin(a) * (G.at + G.padR + 0.7), gz = E.z + Math.cos(a) * (G.at + G.padR + 0.7);
    glass.group.position.set(gx, 0, gz);
    glass.group.visible = false;
    E.scene.add(glass.group);
    return { x, z, gx, gz, glass, rim: mark(rl, ri, '#ffe37a', 0.8), fill: mark(dl, di, '#7be08a', 0.55), stay: 0, flip: 9 };
  });
  const setLit = (n) => {
    if (n === lit) return;
    pads.forEach((p, i) => {
      const on = n >> i & 1;
      if (on === (lit >> i & 1)) return;
      p.flip = 0; p.stay = 0;
      if (on) { const gy = -curveDrop(p.gx, p.gz); FX.burst('star', 12, p.gx, gy + 1.2, p.gz, { floor: gy, power: 1, ring: true }); }
    });
    lit = n; noteT = 2.5;
  };
  const fall = () => { down = true; t = 0; E.hint?.(G.downHint); };
  const bury = () => { down = false; t = 0; setLit(0); };

  return {
    pads, need, // (점검용)
    get lit() { return lit; },
    get sandIn() { return sandIn; }, // 지금 뒤집기가 안으로 끄는지
    get active() { return down; },
    get mode() { return down ? 'down' : 'none'; },
    get index() { return 0; },
    dir: 0, cracks: 0, needle: null, lying: 0, floor: 0, shelled: false,
    get motion() { return down ? 'down' : null; },
    ready: () => false,
    start() {},
    dmg: (d) => d * (down ? G.downMul : G.buried),
    hit() {},
    right: () => false,
    // 맡은 화면: 모래시계를 뒤집음 (안 → 밖 → 안 …) · 매우 어려움이면 켠 것 하나가 꺼짐
    turn() {
      sandIn = !sandIn;
      if (E.diff >= 3 && lit) { let i = COUNT - 1; while (!(lit >> i & 1)) i--; setLit(lit & ~(1 << i)); E.hint?.('모래시계 하나가 도로 뒤집혔어요!'); }
    },
    judge(_, key) {
      if (key !== 'down') E.play('down');
      if (t > G.down) { bury(); E.play('idle'); }
    },
    update(dt, px, pz, shown, { people = [], me = null, own = false } = {}) {
      t += dt;
      const all = me ? [...people, me] : people;
      if (!down && shown) pads.forEach((p, i) => { // 발판: 화면마다 모두의 자리로 차오르고, 켜는 것은 맡은 화면이
        if (lit >> i & 1) return;
        const on = all.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < G.padR);
        p.stay = on ? Math.min(G.stay, p.stay + dt) : Math.max(0, p.stay - dt * 2);
        if (own && p.stay >= G.stay && !down) { setLit(lit | 1 << i); if (ones(lit) >= need) { fall(); E.play('down'); } }
      });
      noteT -= dt;
      born = shown ? Math.min(1, born + dt * 2) : Math.max(0, born - dt * 2); // 싸움이 시작되면 모래에서 솟아오름
      pads.forEach((p, i) => {
        const on = lit >> i & 1, k = Math.min(1, (p.flip += dt) / 0.5);
        p.glass.group.visible = born > 0.01;
        p.glass.group.position.y = -1.8 * (1 - born) ** 2;
        p.glass.set(on ? 0.15 + 0.8 * k : 0.9 - 0.8 * k, !!on, PI * (1 - k) * (p.flip < 0.5 ? 1 : 0));
        p.glass.color(on ? '#ffe14a' : '#d8b06a');
        const show = shown && !down;
        p.rim.mesh.visible = show;
        if (show) { p.rim.place(p.x, p.z, 0, G.padR); p.rim.fit(0.05); p.rim.mesh.material.color.set(on ? '#7be08a' : '#ffe37a'); p.rim.mesh.material.opacity = on ? 0.95 : 0.6 + 0.25 * Math.sin(t * 4 + i); }
        const f = on ? 1 : p.stay / G.stay;
        p.fill.mesh.visible = show && f > 0.02;
        if (p.fill.mesh.visible) { p.fill.place(p.x, p.z, 0, G.padR * 0.86 * f); p.fill.fit(0.045); p.fill.mesh.material.opacity = on ? 0.3 : 0.6; }
      });
      ring.mesh.visible = shown && down;
      if (!shown) { label.hide(); return; }
      const gy = -curveDrop(px, pz);
      if (down) {
        ring.place(px, pz, 0, E.bodyR + 0.3 + 2.4 * Math.max(0, 1 - t / G.down)); ring.fit(0.05);
        label.show(px, gy + E.top + 0.2, pz, '지금이에요!', '#ffd23e', null, 0.85 + 0.06 * Math.sin(t * 8));
        if ((starT -= dt) <= 0) { starT = 0.35; FX.burst('star', 3, px, gy + E.top * 0.75, pz, { floor: gy, power: 0.6 }); }
      } else if (noteT > 0) label.show(px, gy + E.top + 1.3, pz, '벽 쪽 모래시계', '#ffe37a', [ones(lit), need], 0.9);
      else label.hide();
    },
    cancel() { bury(); label.hide(); ring.mesh.visible = false; },
    reset() { this.cancel(); sandIn = false; noteT = 5; },
    pack: () => lit | (down ? 8 : 0) | Math.min(15, Math.floor(t)) << 4 | (sandIn ? 256 : 0),
    get key() { return `${lit}${down}${sandIn}`; },
    unpack(n) {
      const d = !!(n & 8), sec = n >> 4 & 15;
      sandIn = !!(n & 256);
      if (d && !down) { setLit(n & 7); fall(); t = sec; } else if (!d && down) bury();
      setLit(n & 7);
      if (d && Math.abs(t - sec) > 1.5) t = sec;
    },
    dispose() {
      label.dispose();
      for (const m of [ring, ...pads.flatMap((p) => [p.rim, p.fill])]) { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); }
      for (const p of pads) p.glass.dispose();
    },
  };
}
