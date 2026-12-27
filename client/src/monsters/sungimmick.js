// 파라오 고양이의 기믹 (모래 피라미드 보스, docs/사막_몬스터_설계.md 3-2): 햇빛 되돌려 주기. 문턱 없이 싸우는 내내 이어진다. pitgimmick.js 와 같은 꼴이라 forestboss.js 가 똑같이 쓴다
// 태양 방패로 받는 피해가 shield 배. 동·서 벽 거울 앞 발판에 stay 초 서면 거울이 돌아가고, 한낮의 해가 번쩍일 때 need 개가 돌아가 있으면 무너짐 down 초 (downMul 배) → 거울은 제자리로
// 번쩍임은 기둥 그림자(len m)에 서면 안전 (shaded). 화나면 마주 보는 기둥 둘에만 · 매우 어려움: 해가 뜨기 전에 거울 하나를 톡 쳐 되돌림 (turn)
// 판정은 보스를 맡은 화면이, 상태는 숫자 하나(pack)로: 돌린 거울(2비트) · 무너짐(1) · 지난 초(4). 그림자 쪽은 동작 횟수로 뽑아 모든 화면이 같다
import * as THREE from 'three';
import { curveDrop } from '../materials.js';
import { groundMark, shape, warning } from './groundmark.js';
import { propMirror, createShades, createFlash, createBeam, inShade } from '../sunlight.js';
import { PARAO_ROOM } from '../../../shared/dungeon.js';
import { floatText } from './bossgimmick.js';
import { FX } from '../fx.js';

const PI = Math.PI;
const ones = (n) => (n & 1) + (n >> 1 & 1);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// G: 보스 표의 gimmick · E: { scene, bodyR, top, play, hint, x, z: 방 가운데, diff: 난이도 번호, r: 싸움터 반지름 }
export function createSun(G, E) {
  const need = E.diff > 0 ? G.need : G.needEasy, padR = PARAO_ROOM.padR;
  let lit = 0, down = false, t = 0, starT = 0, noteT = 5, born = 0, beamT = 9;
  let sunA = 0, only = -1, litT = 9; // 이번 그림자 쪽 · 화났을 때 그림자가 생기는 대각선 짝 (0·1, -1 은 넷 모두)
  const label = floatText(E.scene, 4.4), cry = floatText(E.scene, 3.8);
  const [dl, di] = shape('disc'), [rl, ri] = shape('ring', { inner: 0.86 });
  const mark = (l, i, color, opacity) => { const m = groundMark(l, i, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); E.scene.add(m.mesh); return m; };
  const ring = mark(rl, ri, '#ffd23e', 0.8);
  const glare = warning('disc', { color: '#ffd23e' }), flash = createFlash(E.scene), shades = createShades(E.scene, 4);
  for (const m of glare.meshes) E.scene.add(m);
  const pillars = PARAO_ROOM.pillars.map(([x, z]) => ({ x: E.x + x, z: E.z + z, r: PARAO_ROOM.r, a: 0 }));
  const casting = () => pillars.filter((_, i) => only < 0 || (i === 0 || i === 3) === (only === 0)); // 마주 보는(대각선) 기둥 둘
  const pads = PARAO_ROOM.pads.map(([dx, dz]) => {
    const x = E.x + dx, z = E.z + dz, s = Math.sign(dx), m = propMirror(3), mx = x + s * (padR + 0.75);
    m.group.position.set(mx, 0, z);
    m.group.visible = false;
    E.scene.add(m.group);
    return { x, z, mx, m, a: -s * PI / 2 + s * 1.5, home: -s * PI / 2 + s * 1.5, stay: 0, beam: createBeam(E.scene, '#ffe58a', 0.24), rim: mark(rl, ri, '#ffe37a', 0.8), fill: mark(dl, di, '#7be08a', 0.55) };
  });
  const setLit = (n) => {
    if (n === lit) return;
    pads.forEach((p, i) => {
      const on = n >> i & 1;
      if (on === (lit >> i & 1)) return;
      p.stay = 0;
      if (on && born > 0.5) { const gy = -curveDrop(p.mx, p.z); FX.burst('star', 12, p.mx, gy + 1.8, p.z, { floor: gy, power: 1, ring: true }); }
    });
    lit = n; noteT = 2.5;
  };
  const fall = () => { down = true; t = 0; beamT = 0; E.hint?.(G.downHint); };
  const rise = () => { down = false; t = 0; setLit(0); };

  return {
    pads, need, casting, // (점검용)
    get lit() { return lit; },
    get active() { return down; },
    get mode() { return down ? 'down' : 'none'; },
    get index() { return 0; },
    dir: 0, cracks: 0, needle: null, lying: 0, floor: 0, shelled: false,
    get motion() { return down ? 'down' : null; },
    ready: () => false,
    start() {},
    dmg: (d) => d * (down ? G.downMul : G.shield),
    hit() {},
    right: () => false,
    // 매우 어려움 · 맡은 화면: 지팡이로 톡 쳐서 거울 하나가 제자리로
    turn() { if (lit) { setLit(lit & 2 ? lit & 1 : 0); E.hint?.('파라오가 거울 하나를 되돌렸어요!'); } },
    // 한낮의 해가 뜨기 시작 (모든 화면): a 그림자가 뻗는 쪽 · pair 화났을 때의 짝
    open(a, pair) { sunA = a; only = pair; for (const p of pillars) p.a = sunA; },
    shaded: (p) => casting().some((c) => inShade(p, c.x, c.z, c.r, c.a, G.len)),
    // 번쩍! (모든 화면은 효과만, own: 맡은 화면이 거울을 봄)
    flash(own) {
      flash.start(); litT = 0;
      if (own && ones(lit) >= need) { fall(); E.play('down'); }
    },
    judge(_, key) {
      if (key !== 'down') E.play('down');
      if (t > G.down) { rise(); E.play('idle'); }
    },
    // sun: 한낮의 해 예고가 흐른 정도 0~1 (아니면 null) · left: 남은 초
    update(dt, px, pz, shown, { people = [], me = null, own = false, sun = null, left = 0 } = {}) {
      t += dt; beamT += dt; litT += dt; noteT -= dt;
      const all = me ? [...people, me] : people, gy = -curveDrop(px, pz);
      if (!down && shown) pads.forEach((p, i) => { // 발판: 화면마다 모두의 자리로 차오르고, 돌리는 것은 맡은 화면이
        if (lit >> i & 1) return;
        const on = all.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < padR);
        p.stay = on ? Math.min(G.stay, p.stay + dt) : Math.max(0, p.stay - dt * 2);
        if (own && p.stay >= G.stay) setLit(lit | 1 << i);
      });
      born = shown ? Math.min(1, born + dt * 2) : Math.max(0, born - dt * 2); // 싸움이 시작되면 벽 앞에서 솟아오름
      pads.forEach((p, i) => {
        const on = lit >> i & 1;
        p.m.group.visible = born > 0.01;
        p.m.group.position.y = -3.4 * (1 - born) ** 2;
        p.a += wrap((on ? Math.atan2(px - p.mx, pz - p.z) : p.home) - p.a) * Math.min(1, dt * 5);
        p.m.turn(p.a);
        p.m.glow(on ? 0.6 + 0.2 * Math.sin(t * 4) : 0.08);
        const show = shown && !down;
        p.rim.mesh.visible = show;
        if (show) { p.rim.place(p.x, p.z, 0, padR); p.rim.fit(0.05); p.rim.mesh.material.color.set(on ? '#7be08a' : '#ffe37a'); p.rim.mesh.material.opacity = on ? 0.95 : 0.6 + 0.25 * Math.sin(t * 4 + i); }
        const f = on ? 1 : p.stay / G.stay;
        p.fill.mesh.visible = show && f > 0.02;
        if (p.fill.mesh.visible) { p.fill.place(p.x, p.z, 0, padR * 0.86 * f); p.fill.fit(0.045); p.fill.mesh.material.opacity = on ? 0.3 : 0.6; }
        // 돌린 거울은 가는 빛으로 파라오를 비춤 · 되돌아가는 순간은 굵게
        const back = shown && on && beamT < 1.2 ? 1 - beamT / 1.2 : 0;
        p.beam.show([p.mx, 1.85, p.z], [px, E.top * 0.5, pz], back || (shown && on && !down ? 0.35 : 0), back ? 1 + 2.4 * back : 0.5);
      });
      const casts = casting(), safe = shown && sun !== null && me ? casts.findIndex((c) => inShade(me, c.x, c.z, c.r, c.a, G.len)) : -1;
      if (shown && sun !== null) {
        glare.show(E.x, E.z, 0, E.r, E.r, Math.max(0.02, 0.85 * sun));
        shades.show(casts, G.len, Math.min(1, sun * 6), safe);
        cry.show(px, gy + E.top + 0.7, pz, safe >= 0 ? '좋아요! 그대로' : `그림자로! ${Math.ceil(left)}`, safe >= 0 ? '#8df09a' : '#ffe37a', null, 1.05);
      } else { glare.hide(); cry.hide(); if (shown && litT < 0.6) shades.show(casts, G.len, 1 - litT / 0.6); else shades.hide(); } // 번쩍인 뒤 잠깐 그림자가 남아 어디가 안전했는지 보임
      flash.tick(dt, E.x, E.z, E.r);
      ring.mesh.visible = shown && down;
      if (!shown) { label.hide(); return; }
      if (down) {
        ring.place(px, pz, 0, E.bodyR + 0.3 + 2.4 * Math.max(0, 1 - t / G.down)); ring.fit(0.05);
        label.show(px, gy + E.top + 0.2, pz, t < 1.3 ? '눈부셔!' : '지금이에요!', '#ffd23e', null, 0.85 + 0.06 * Math.sin(t * 8));
        if ((starT -= dt) <= 0) { starT = 0.35; FX.burst('star', 3, px, gy + E.top * 0.75, pz, { floor: gy, power: 0.6 }); }
      } else if (noteT > 0 && sun === null) label.show(px, gy + E.top + 1.3, pz, '벽 쪽 거울', '#ffe37a', [ones(lit), need], 0.9);
      else label.hide();
    },
    cancel() { rise(); label.hide(); cry.hide(); glare.hide(); shades.hide(); ring.mesh.visible = false; beamT = 9; },
    reset() { this.cancel(); noteT = 5; },
    pack: () => lit | (down ? 4 : 0) | Math.min(15, Math.floor(t)) << 3,
    get key() { return `${lit}${down}`; },
    unpack(n) {
      const d = !!(n & 4), sec = n >> 3 & 15;
      if (d && !down) { setLit(n & 3); fall(); t = sec; } else if (!d && down) rise();
      setLit(n & 3);
      if (d && Math.abs(t - sec) > 1.5) t = sec;
    },
    dispose() {
      label.dispose(); cry.dispose(); shades.dispose(); flash.dispose();
      for (const m of [ring.mesh, ...glare.meshes, ...pads.flatMap((p) => [p.rim.mesh, p.fill.mesh])]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
      for (const p of pads) { p.m.dispose(); p.beam.dispose(); }
    },
  };
}
