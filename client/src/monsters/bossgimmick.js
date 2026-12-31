// 사막 필드보스 기믹 (docs/사막_몬스터_설계.md 2-0): 정해진 체력(문턱)에서 시작 → 풀면 무너짐(공격을 멈추고 받는 피해가 늚) · 못 풀면 큰 공격 한 번
// forestboss.js 가 SP.gimmick 이 있는 보스마다 하나 만든다. 보스를 맡은 화면이 판정하고, 상태는 숫자 하나(pack)로 묶어 monSync 로 다른 화면에 전한다
// (서버가 한 줄을 12칸까지만 전함). 늦게 온 화면은 지나간 동작을 틀지 않으므로, 껍데기·무너짐은 동작이 아니라 이 숫자로 안다
// 문턱: 기믹이 끝날 때까지 체력이 그 아래로 내려가지 않는다 (여럿이 한꺼번에 때려도 건너뛰지 못함)
// 때린 쪽: 화살·마법은 맞은 자리가 아니라 쏜 학생이 선 자리로 본다 (forestboss.js 가 학생 자리를 찾아 hit 에 넘김)
//
// 지금 있는 기믹 (kind)
//   compass 껍데기 나침반 (소라게): 등의 바늘이 가리키는 쪽 90° 안에서 need 대를 맞히면 금 하나 · 바늘이 needles 번 바뀌면 풀림
//   tape 눈금 밟기 (줄자 모래지렁이): 몸이 len m 줄자로 드러누움 → 불러 준 길이의 눈금 위에 stay 초 서면 못이 박힘 · n 개 모두 박으면 풀림
//   riddle 수수께끼 (스핑크스): 앞쪽 발판 셋에 답이 뜸 → time 초 뒤 맞는 발판에 선 학생은 안 맞고, 절반 이상 맞히면 풀림. 맞힌 문제마다 돌이 하나 떨어짐 (broken)
// 새 기믹은 PUZZLES 에 하나 더하면 된다 (시작·판정·그림·숫자로 묶기만 다르고 문턱·무너짐·고리·글자판은 같이 씀)
import * as THREE from 'three';
import { curveDrop } from '../materials.js';
import { fillTextEmoji } from '../emoji-icons.js';
import { groundMark, shape } from './groundmark.js';
import { FX } from '../fx.js';
import { RIDDLES, RIDDLE_ORDERS } from '../../../shared/riddles.js';

const PI = Math.PI;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const outBack = (x) => { const k = Math.min(1, Math.max(0, x)) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };
export const DIRS = [['북', PI], ['동', PI / 2], ['남', 0], ['서', -PI / 2]]; // 큰 지도와 같게: 북은 -z, 동은 +x
export const dirOf = (a) => DIRS.reduce((b, [, d], i) => (Math.abs(wrap(a - d)) < Math.abs(wrap(a - DIRS[b][1])) ? i : b), 0); // 가장 가까운 방위
const NONE = 0, PUZZLE = 1, FAIL = 2, DOWN = 3; // 상태 번호

// 떠 있는 글자판: 늘 화면을 보고, 글이 바뀔 때만 다시 그린다 · 줄바꿈(\n)으로 두 줄까지 · pips [채운 수, 모두] 는 아래 점
export function floatText(scene, w = 3.4) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 192;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  m.scale.set(w, w * 192 / 512, 1);
  m.renderOrder = 20;
  m.visible = false;
  scene.add(m);
  let cur = '';
  const draw = (text, color, pips) => {
    const g = cv.getContext('2d');
    g.clearRect(0, 0, 512, 192);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const lines = text.split('\n');
    let size = lines.length > 1 ? 72 : 96;
    do { g.font = `900 ${size}px "Maplestory","Apple SD Gothic Neo","Malgun Gothic",sans-serif`; size -= 6; } while (lines.some((l) => g.measureText(l).width > 480) && size > 24);
    const y = pips ? 74 : 96;
    g.lineWidth = lines.length > 1 ? 13 : 18; g.strokeStyle = '#3a2318';
    lines.forEach((l, i) => { const ly = y + (i - (lines.length - 1) / 2) * (size + 6) * 1.12; g.fillStyle = color; g.strokeText(l, 256, ly); fillTextEmoji(g, l, 256, ly, () => { tex.needsUpdate = true; }); });
    if (pips) for (let i = 0; i < pips[1]; i++) {
      g.beginPath(); g.arc(256 + (i - (pips[1] - 1) / 2) * 46, 158, 15, 0, PI * 2);
      g.fillStyle = i < pips[0] ? '#ffd84d' : 'rgba(255,250,240,0.85)'; g.fill();
      g.lineWidth = 7; g.stroke();
    }
    tex.needsUpdate = true;
  };
  return {
    mesh: m,
    show(x, y, z, text, color = '#ffe37a', pips = null, k = 1) {
      const key = `${text}|${color}|${pips}`;
      if (key !== cur) { cur = key; draw(text, color, pips); }
      m.position.set(x, y, z);
      m.scale.set(w * k, w * k * 192 / 512, 1);
      m.visible = k > 0.01;
    },
    hide() { m.visible = false; },
    dispose() { m.removeFromParent(); tex.dispose(); m.material.dispose(); },
  };
}

// 화면 위 가운데 카드: 싸움터 안 학생에게 문제를 보여 준다 (보스 둘레에 띄운 글은 보스가 화면 가장자리에 있으면 잘려서 못 읽는다)
function hudCard() {
  const el = document.createElement('div');
  el.id = 'quizHud';
  let was = '';
  return {
    show(key, fill) { // key 가 바뀔 때만 다시 채운다 · put(태그, 글, 넣을 곳)
      if (key === was) return;
      was = key;
      el.replaceChildren();
      fill((tag, text, to = el) => { const e = document.createElement(tag); e.textContent = text; to.appendChild(e); return e; });
      if (!el.isConnected) document.body.appendChild(el);
    },
    hide() { if (was) { was = ''; el.remove(); } },
  };
}

// ── 종류마다 다른 부분 ── X: { G, E, label, last() 마지막 문턱인지, idx() 몇 번째 문턱인지 }
//   begin 맡은 화면에서 새로 뽑음 · enter 풀기 시작 (모든 화면) · step(dt, V, own) 맡은 화면이면 다 풀었을 때 true · hit 때림 (다 풀면 true)
//   draw(V, t) · hide · pack 22비트까지 · unpack(n, 지난 초) · key 바뀌면 바로 보냄 · motion 틀고 있을 동작
//   after(V, 상태) 풀기가 끝난 뒤(무너짐·실패) 매 장면 · quiet 안내 글을 스스로 띄움 · reset 처음부터
// V: { limit 이번 풀기 시간, px, pz, gy 땅 높이, head 몸 방향, people 학생들, me 내 자리 }
const PUZZLES = {
  compass({ G, E, label, last }) {
    let crack = 0, hits = 0, dir = 0, dirT = 0; // 금 · 이번 바늘에 맞힌 수 · 방위 · 바늘이 바뀐 지
    const lastHit = new Map(); // 때린 학생 → 마지막으로 센 때 (한 번 휘둘러 여러 번 닿는 것은 한 대로)
    const letters = DIRS.map((_, i) => floatText(E.scene, i ? 3.2 : 4.4)) /* 북은 크게: 마지막에는 북만 보고 방향을 읽는다 */;
    const newDir = () => { let d = Math.floor(Math.random() * 3); if (d >= dir) d++; dir = d; dirT = 0; hits = 0; };
    return {
      get dir() { return dir; },
      get cracks() { return crack; },
      get needle() { return { a: DIRS[dir][1], spin: dirT < G.spin }; },
      begin() { dir = Math.floor(Math.random() * 4); },
      enter() { crack = hits = 0; dirT = 0; lastHit.clear(); },
      step(dt) { dirT += dt; return false; },
      // 누가(who) 보스에서 as 쪽에서 때림. 남이 때린 것은 전해 온 자리와 이 화면에 보이는 자리가 조금 다르므로 하나라도 맞으면 됨
      hit(as, who) {
        if (!as.some((a) => this.right(a))) return false;
        const now = performance.now();
        if (now - (lastHit.get(who) ?? -1e9) < 250) return false;
        lastHit.set(who, now);
        if (++hits < G.need) return false;
        crack++;
        if (crack >= G.needles) return true;
        newDir();
        return false;
      },
      right(a) { return dirT >= G.spin && Math.abs(wrap(a - DIRS[dir][1])) <= G.half; },
      draw({ px, pz, gy }, t) {
        const spin = dirT < G.spin;
        label.show(px, gy + E.top - 0.9, pz, spin ? '빙글빙글…' : `${DIRS[dir][0]}쪽!`, '#ffe37a', [hits, G.need], spin ? 0.75 : 0.95 + 0.25 * (1 - Math.min(1, (dirT - G.spin) / 0.3)));
        letters.forEach((l, i) => { // 둘레의 방위 글자: 마지막 기믹에는 '북'만 · 북은 조금 띄움 (남쪽에서 보면 가운데 글자판과 겹쳐서)
          if (last() && i) { l.hide(); return; }
          const x = px + Math.sin(DIRS[i][1]) * G.letterR, z = pz + Math.cos(DIRS[i][1]) * G.letterR;
          l.show(x, -curveDrop(x, z) + (i ? 0.45 : 2.2), z, DIRS[i][0], i ? '#fff6e2' : '#ff8d7a', null, outBack(t / 0.4));
        });
      },
      hide() { for (const l of letters) l.hide(); },
      get key() { return `${crack}${hits}${dir}`; },
      pack() { return crack | hits << 2 | dir << 5; }, // 금(2비트) · 맞힌 수(3) · 방위(2)
      unpack(n, sec, fresh) {
        const c = n & 3, d = n >> 5 & 3;
        if (fresh && sec > 1) dirT = G.spin; // 늦게 온 화면: 이미 가리키고 있음
        else if (d !== dir || c !== crack) dirT = sec < 1 ? dirT : 0;
        crack = c; hits = n >> 2 & 7; dir = d;
      },
      dispose() { for (const l of letters) l.dispose(); },
    };
  },

  tape({ G, E, label, last, idx }) {
    let seed = 0, locked = 0, list = [], stay = 0, bornT = 0; // 뽑은 씨앗 (모든 화면이 같은 눈금) · 박은 수 · [길이, 글] 들 · 지금 눈금에 선 시간
    const nums = [5, 10].map(() => floatText(E.scene, 2.7)), here = floatText(E.scene, 2.9); // 5·10 숫자 · 내가 밟은 눈금
    const pins = Array.from({ length: 3 }, () => { // 눈금에 박히는 못
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.9, 12).translate(0, 0.45, 0), new THREE.MeshStandardMaterial({ color: '#c9d2dc', roughness: 0.3 })),
        new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 12).scale(1, 0.6, 1).translate(0, 0.95, 0), new THREE.MeshStandardMaterial({ color: '#e5383b', roughness: 0.35 })));
      g.visible = false; g.userData.t = 0;
      E.scene.add(g);
      return g;
    });
    const spot = (() => { const [l, i] = shape('disc'); return groundMark(l, i, new THREE.MeshBasicMaterial({ color: '#7be08a', transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide })); })(); // 맞는 눈금에 서면 차오르는 초록 원
    E.scene.add(spot.mesh);
    const card = hudCard(); // 부르는 길이: 싸움터 안 학생에게는 화면 위 카드로, 구경하는 학생에게는 줄자 위에
    const count = () => G.n[Math.min(idx(), G.n.length - 1)];
    // 눈금 뽑기: 숫자가 적힌 5·10은 빼고, 앞 눈금과 2m 넘게 떨어지게 · 마지막 기믹의 마지막 눈금은 더하기나 빼기로
    const make = () => {
      let v = seed * 7919 + 17;
      const rnd = (n) => { v = (v * 16807) % 2147483647; return v % n; };
      for (let i = 0; i < 4; i++) rnd(2);
      const all = Array.from({ length: G.len - 1 }, (_, i) => i + 1).filter((m) => m % 5);
      list = [];
      while (list.length < count()) {
        const m = all[rnd(all.length)];
        if (list.some(([q]) => q === m) || (list.length && Math.abs(list.at(-1)[0] - m) < 3)) continue;
        list.push([m, `${m}m`]);
      }
      if (last()) {
        const [m] = list.at(-1), minus = m < 3 || rnd(2);
        if (minus) { const b = 1 + rnd(Math.max(1, Math.min(5, G.len + 3 - m))); list.at(-1)[1] = `${m + b}m - ${b}m`; } else { const a = 1 + rnd(m - 1); list.at(-1)[1] = `${a}m + ${m - a}m`; }
      }
    };
    const pos = (V, m) => [V.px + Math.sin(V.head) * m, V.pz + Math.cos(V.head) * m];
    const along = (V, p) => { const dx = p.x - V.px, dz = p.z - V.pz, s = Math.sin(V.head), c = Math.cos(V.head); return [dx * s + dz * c, Math.abs(dx * c - dz * s)]; }; // [꼬리에서 잰 길이, 옆으로 벗어난 거리]
    const lock = (n) => { while (locked < n) { pins[locked] && (pins[locked].userData.t = 0); locked++; bornT = 0; if (locked <= list.length) pinFx = locked; } stay = 0; };
    let pinFx = 0;
    return {
      get list() { return list.map(([m]) => m); }, // (점검용)
      get locked() { return locked; },
      len: G.len, // 드러누운 길이 (어디를 때려도 맞고, 글자판은 가운데에)
      begin() { seed = 1 + Math.floor(Math.random() * 1000); },
      enter() { locked = 0; stay = 0; bornT = 0; pinFx = 0; make(); for (const g of pins) g.visible = false; },
      step(dt, V, own) {
        bornT += dt;
        const t = list[locked];
        if (!t || V.t < G.lay) return false;
        const on = [...V.people, ...(V.me ? [V.me] : [])].some((p) => { const [f, r] = along(V, p); return Math.abs(f - t[0]) <= G.near && r <= G.side; });
        stay = on ? stay + dt : Math.max(0, stay - dt * 2);
        if (!own || stay < G.stay) return false;
        lock(locked + 1);
        return locked >= list.length;
      },
      hit: () => false,
      right: () => false,
      draw(V, t) {
        const up = t > G.lay, [mx, mz] = pos(V, G.len / 2), my = -curveDrop(mx, mz), cur = list[locked];
        const inside = up && cur && V.me && (E.inArena?.(V.me) ?? true);
        if (inside) card.show(`${locked},${cur[1]}`, (put) => { put('i', `눈금 ${locked + 1}/${list.length}`); put('b', cur[1]); }); else card.hide();
        if (up && cur && !inside) label.show(mx, my + 3.4, mz, cur[1], '#ffe37a', [locked, list.length], 1.15 + 0.3 * (1 - Math.min(1, bornT / 0.3))); else label.hide();
        nums.forEach((l, i) => { if (!up) { l.hide(); return; } const [x, z] = pos(V, 5 * (i + 1)); l.show(x, -curveDrop(x, z) + 1.0, z, `${5 * (i + 1)}`, '#ff8d7a', null, outBack((t - G.lay) / 0.3)); });
        // 내가 밟은 눈금의 숫자 (맞든 틀리든: 세는 것을 돕는다. 틀려도 벌은 없음)
        const [f, r] = V.me ? along(V, V.me) : [0, 99], k = Math.round(f);
        if (up && r <= G.side && k >= 1 && k <= G.len && k % 5) { const [x, z] = pos(V, k), sx = Math.cos(V.head), sz = -Math.sin(V.head); here.show(x + sx * 1.5, -curveDrop(x, z) + 0.6, z + sz * 1.5, `${k}`, cur && k === cur[0] ? '#8df09a' : '#ffffff'); } else here.hide();
        spot.mesh.visible = up && !!cur && stay > 0.05;
        if (spot.mesh.visible) { const [x, z] = pos(V, cur[0]); spot.place(x, z, 0, 1.1 * Math.min(1, stay / G.stay)); spot.fit(0.3); } // 줄자 두께(0.2m) 위로
        this.pins(V);
      },
      pins(V) { // 박은 못 (무너진 동안에도 보임)
        pins.forEach((g, i) => {
          g.visible = i < locked && i < list.length;
          if (!g.visible) return;
          const [x, z] = pos(V, list[i][0]), y = -curveDrop(x, z);
          g.userData.t += V.dt;
          g.position.set(x, y + 2.2 * Math.max(0, 1 - g.userData.t / 0.16), z);
          if (pinFx === i + 1 && g.userData.t > 0.16) { pinFx = 0; FX.burst('star', 10, x, y + 0.6, z, { floor: y, power: 0.9, ring: true }); FX.burst('redsand', 10, x, y + 0.1, z, { floor: y, power: 0.8, ring: true }); }
        });
      },
      hide(all) { spot.mesh.visible = false; card.hide(); here.hide(); for (const l of nums) l.hide(); if (all) for (const g of pins) g.visible = false; },
      get key() { return `${seed},${locked}`; },
      pack() { return locked | seed << 2; }, // 박은 수(2비트) · 씨앗(10)
      unpack(n) {
        const s = n >> 2 & 1023, k = n & 3;
        if (s !== seed || !list.length) { seed = s; locked = 0; make(); }
        if (k > locked) lock(k); else if (k < locked) locked = k;
      },
      dispose() { card.hide(); for (const l of [...nums, here]) l.dispose(); for (const g of pins) { g.removeFromParent(); for (const m of g.children) { m.geometry.dispose(); m.material.dispose(); } } spot.mesh.removeFromParent(); spot.mesh.geometry.dispose(); spot.mesh.material.dispose(); },
    };
  },
};

PUZZLES.riddle = ({ G, E, idx }) => {
  const COL = ['#5aa9e0', '#f2c033', '#f08aa0'];
  let no = 0, ord = 0, broken = 0; // 문제 번호 · 답 차례 · 떨어진 돌 (비트: 문턱마다 하나)
  let settled = true, told = true, lastRight = -1; // 이번 문제를 내 화면에서 매겼나 · 문제를 알렸나
  const used = new Set();
  const quiz = floatText(E.scene, 8.4), clock = floatText(E.scene, 3.6), tags = COL.map(() => floatText(E.scene, 5.4));
  const pads = COL.map((color) => {
    const mk = (kind, opts, opacity) => { const [l, i] = shape(kind, opts); const m = groundMark(l, i, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); E.scene.add(m.mesh); m.mesh.visible = false; return m; };
    return { disc: mk('disc', {}, 0.45), rim: mk('ring', { inner: 0.88 }, 0.95), color };
  });
  // 싸움터 안 학생에게는 문제를 화면 위 카드로, 구경하는 학생에게는 보스 머리 위에
  const card = hudCard();
  const showCard = (left, mine) => card.show(`${no},${ord},${left},${mine}`, (put) => {
    put('i', `${left}초`).className = left <= 3 ? 'soon' : '';
    put('b', R().q);
    const row = put('div', '');
    answers().forEach((a, i) => { const e = put('span', a, row); e.style.setProperty('--pad', COL[i]); e.className = i === mine ? 'on' : ''; });
  });
  const R = () => RIDDLES[no % RIDDLES.length], answers = () => RIDDLE_ORDERS[ord].map((i) => R().a[i]), rightPad = () => RIDDLE_ORDERS[ord].indexOf(R().ok);
  const two = (q) => { // 가운데에 가까운 띄어쓰기에서 두 줄로
    if (q.length < 12) return q;
    let best = -1;
    for (let i = 0; i < q.length; i++) if (q[i] === ' ' && (best < 0 || Math.abs(i - q.length / 2) < Math.abs(best - q.length / 2))) best = i;
    return best < 0 ? q : `${q.slice(0, best)}\n${q.slice(best + 1)}`;
  };
  const pos = (V, i) => { const s = Math.sin(V.head), c = Math.cos(V.head), k = (i - 1) * G.gap; return [V.px + s * G.far + c * k, V.pz + c * G.far - s * k]; };
  const onPad = (V, p, i, slack = 0.2) => { const [x, z] = pos(V, i); return Math.hypot(p.x - x, p.z - z) < G.r + slack; };
  // 내 화면에서 한 번: 틀린 곳에 있으면 한 대 · 정답과 까닭 한 줄
  const settle = (V) => {
    if (settled) return;
    settled = true;
    lastRight = rightPad();
    if (!V.me || !E.inArena?.(V.me)) return;
    const ok = onPad(V, V.me, lastRight);
    if (!ok) E.smite?.();
    E.hint?.(`${ok ? '맞았어요!' : '아쉬워요!'} 정답은 '${R().a[R().ok]}' — ${R().why}`);
  };
  const place = (V, i, r, opacity) => { const [x, z] = pos(V, i), p = pads[i]; p.disc.mesh.visible = p.rim.mesh.visible = true; p.disc.place(x, z, 0, r); p.disc.fit(0.05); p.rim.place(x, z, 0, r); p.rim.fit(0.07); p.disc.mesh.material.opacity = opacity; return [x, z]; };
  const off = (i) => { pads[i].disc.mesh.visible = pads[i].rim.mesh.visible = false; tags[i].hide(); };
  return {
    quiet: true,
    get broken() { return broken; },
    get right() { return () => false; },
    get answer() { return rightPad(); }, // (점검용)
    spot: pos,
    begin() {
      if (used.size >= RIDDLES.length) used.clear();
      do no = Math.floor(Math.random() * RIDDLES.length); while (used.has(no));
      ord = Math.floor(Math.random() * 6);
    },
    enter() { settled = told = false; lastRight = -1; },
    step(dt, V, own) {
      if (V.t < V.limit) return false;
      settle(V);
      if (!own) return false;
      const all = V.people.filter((p) => E.inArena?.(p) ?? true);
      if (V.me && (E.inArena?.(V.me) ?? true) && !all.some((p) => Math.hypot(p.x - V.me.x, p.z - V.me.z) < 0.5)) all.push(V.me); // 은신한 나도 셈
      const good = all.filter((p) => onPad(V, p, rightPad(), 0.4)).length;
      if (!good || good * 2 < all.length) return 'fail';
      broken |= 1 << idx();
      return true;
    },
    hit: () => false,
    draw(V, t) {
      used.add(no);
      if (!told) { told = true; E.hint?.('수수께끼! 맞는 답 발판 위에 서요'); }
      const grow = outBack(t / 0.4), left = Math.max(0, V.limit - t), A = answers();
      if (V.me && (E.inArena?.(V.me) ?? true)) { quiz.hide(); showCard(Math.ceil(left), pads.findIndex((_, i) => onPad(V, V.me, i))); }
      else { card.hide(); quiz.show(V.px, V.gy + E.top + 2.3, V.pz, two(R().q), '#fff6e2', null, Math.min(1, t / 0.25)); }
      clock.show(V.px, V.gy + E.top + 0.35, V.pz, `${Math.ceil(left)}초`, left < 3.5 ? '#ff8d7a' : '#ffe37a', null, left < 3.5 ? 1 + 0.15 * Math.abs(Math.sin(t * 5)) : 0.9);
      pads.forEach((p, i) => {
        p.disc.mesh.material.color.set(p.color); p.rim.mesh.material.color.set(p.color);
        const mine = V.me && onPad(V, V.me, i), [x, z] = place(V, i, Math.max(0.01, G.r * grow), mine ? 0.8 : 0.4);
        tags[i].show(x, -curveDrop(x, z) + 1.9, z, A[i], mine ? '#ffffff' : '#fff0cf', null, mine ? 1.12 : 0.95);
      });
    },
    // 답 보기: 맞는 발판만 초록으로 잠깐
    after(V) {
      settle(V);
      if (lastRight < 0 || V.t > 2.6) { for (let i = 0; i < 3; i++) off(i); return; }
      for (let i = 0; i < 3; i++) if (i !== lastRight) off(i);
      const p = pads[lastRight], fade = Math.min(1, (2.6 - V.t) / 0.4), [x, z] = place(V, lastRight, G.r, 0.75 * fade);
      p.disc.mesh.material.color.set('#7be08a'); p.rim.mesh.material.color.set('#3fae55');
      tags[lastRight].show(x, -curveDrop(x, z) + 1.9, z, `★ ${R().a[R().ok]}`, '#8df09a', null, 1.1 * fade);
    },
    hide(all) { quiz.hide(); clock.hide(); card.hide(); if (all) for (let i = 0; i < 3; i++) off(i); },
    reset() { broken = 0; },
    get key() { return `${no},${ord},${broken}`; },
    pack() { return broken | no << 3 | ord << 10; }, // 돌(3비트) · 문제(7) · 차례(3)
    unpack(n) { broken = n & 7; no = n >> 3 & 127; ord = Math.min(5, n >> 10 & 7); },
    dispose() { card.hide(); for (const l of [quiz, clock, ...tags]) l.dispose(); for (const p of pads) for (const m of [p.disc, p.rim]) { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); } },
  };
};

// G: 보스 표의 gimmick (forestboss.js FOREST_BOSS_SPECS) — { kind, at: [체력 비율…], time(초, 문턱마다 다르면 배열), down, downMul, hint, burst: { mul, … }, … }
// E: { scene, hpMax, bodyR, top: 글자판 높이(m), play(동작), hint(글) }
export function createGimmick(G, E) {
  let idx = 0; // 몇 번째 문턱까지 끝났나
  let mode = NONE, t = 0; // t: 이 상태로 있은 시간
  let starT = 0;
  const label = floatText(E.scene, G.kind === 'tape' ? 4.6 : 3.4);
  const last = () => idx >= G.at.length - 1; // 마지막 문턱인지 (도움말을 줄임)
  const Z = PUZZLES[G.kind]({ G, E, label, last, idx: () => idx });
  const limit = () => (Array.isArray(G.time) ? G.time[Math.min(idx, G.time.length - 1)] : G.time);
  const ring = (() => { const [l, i] = shape('ring', { inner: 0.86 }); return groundMark(l, i, new THREE.MeshBasicMaterial({ color: '#ffd23e', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); })();
  E.scene.add(ring.mesh);
  const setMode = (m) => {
    mode = m; t = 0;
    if (m === PUZZLE) { Z.enter(); if (!Z.quiet) E.hint?.(G.hint); }
    if (m === DOWN && !Z.quiet) E.hint?.(G.downHint ?? '무너졌어요! 지금 마음껏 때려요');
  };
  const finish = () => { idx++; setMode(NONE); };
  const solved = () => { setMode(DOWN); E.play('down'); };

  return {
    puzzle: Z,
    get active() { return mode !== NONE; },
    get mode() { return ['none', 'puzzle', 'fail', 'down'][mode]; }, // (점검용)
    get dir() { return Z.dir; },
    get cracks() { return Z.cracks ?? 0; },
    get index() { return idx; },
    // 이 화면에서 틀고 있어야 할 동작 (늦게 온 화면은 이것으로 맞춘다)
    get motion() { return mode === PUZZLE ? 'shell' : mode === DOWN ? 'down' : null; },
    get needle() { return mode === PUZZLE ? Z.needle ?? null : null; },
    // 길게 드러누워 있으면 그 길이 (m)
    get lying() { return Z.len && (mode === DOWN || (mode === PUZZLE && t > G.lay)) ? Z.len : 0; },
    // 지금 체력이 더 내려가지 못하는 바닥 (끝낸 문턱은 빠짐 · 무너진 동안은 다음 문턱까지 깎임)
    get floor() { const i = idx + (mode === DOWN ? 1 : 0); return i < G.at.length ? Math.ceil(G.at[i] * E.hpMax) : 0; },
    ready(hp) { return mode === NONE && idx < G.at.length && hp <= this.floor + 0.01; },
    start() { Z.begin(); setMode(PUZZLE); E.play('shell'); },
    // 받는 피해: 껍데기 속·누운 줄자는 한 대에 1 · 무너진 동안은 downMul 배
    // (스핑크스는 문제를 읽는 동안 아예 안 닳음: cap 0)
    cap: G.cap ?? 1,
    dmg(d) { return mode === PUZZLE || mode === FAIL ? Math.min(d, this.cap) : mode === DOWN ? d * G.downMul : d; },
    // 맡은 화면: 누가(who) 보스에서 as 쪽에서 때림
    hit(as, who = 'me') { if (mode === PUZZLE && Z.hit(as, who)) solved(); },
    // 때린 화면에서 바로 보이는 소리: 맞는 쪽이면 반짝, 아니면 팅
    right(a) { return mode === PUZZLE && Z.right(a); },
    get shelled() { return mode === PUZZLE || mode === FAIL; },
    // 맡은 화면만: 시간이 다 됐는지 · burstDone: burst 동작이 끝났는지
    judge(burstDone, key) {
      if (this.motion && key !== this.motion) E.play(this.motion); // 다른 일로 동작이 바뀌었으면 되돌림
      if (mode === PUZZLE && t > limit()) { setMode(FAIL); E.play('burst'); }
      else if (mode === FAIL && burstDone) { finish(); E.play('idle'); }
      else if (mode === DOWN && t > G.down) { finish(); E.play('idle'); }
    },
    // 모든 화면: 시간 · 글자 · 고리 (own: 맡은 화면이라 판정도 함)
    update(dt, px, pz, shown, { head = 0, people = [], me = null, own = false } = {}) {
      t += dt;
      const V = { px, pz, gy: -curveDrop(px, pz), head, people, me, t, dt, limit: limit() };
      if (mode === PUZZLE) { const r = Z.step(dt, V, own); if (r === 'fail') { setMode(FAIL); E.play('burst'); } else if (r) solved(); }
      const on = shown && mode !== NONE;
      if (!on) { label.hide(); ring.mesh.visible = false; Z.hide(true); return; }
      V.t = t;
      if (mode === PUZZLE) Z.draw(V, t); else { label.hide(); Z.hide(mode !== DOWN && !Z.after); Z.after?.(V, mode); }
      const far = this.lying / 2, cx = px + Math.sin(head) * far, cz = pz + Math.cos(head) * far, gy = -curveDrop(cx, cz); // 누워 있으면 몸 가운데에
      ring.mesh.visible = mode === PUZZLE || mode === DOWN; // 남은 시간만큼 줄어드는 고리 (무너짐 금색 · 푸는 중 하늘색)
      if (ring.mesh.visible) {
        const left = Math.max(0, 1 - t / (mode === DOWN ? G.down : limit()));
        ring.mesh.material.color.set(mode === DOWN ? '#ffd23e' : left < 0.25 ? '#ff6a4a' : '#8fd8ff');
        ring.place(cx, cz, 0, E.bodyR + 0.3 + (mode === DOWN ? 2.4 : 1.6) * left);
        ring.fit(0.05);
      }
      if (mode === DOWN) {
        Z.pins?.(V);
        label.show(cx, gy + (far ? 2.8 : E.top + 0.2), cz, '지금이에요!', '#ffd23e', null, 0.85 + 0.06 * Math.sin(t * 8));
        if ((starT -= dt) <= 0) { starT = 0.35; const r = far ? (Math.random() - 0.5) * Z.len : 0; FX.burst('star', 3, cx + Math.sin(head) * r, gy + (far ? 0.6 : E.top * 0.75), cz + Math.cos(head) * r, { floor: gy, power: 0.6 }); }
      }
    },
    // 싸움이 끊김(돌아감): 하던 것만 멈춤 — 다시 싸우면 체력이 문턱 아래라 처음부터 · reset: 체력이 다 차거나 다시 나타남
    cancel() { if (mode !== NONE) setMode(NONE); label.hide(); ring.mesh.visible = false; Z.hide(true); },
    reset() { this.cancel(); idx = 0; Z.reset?.(); },
    // 숫자 하나로: 문턱(2비트) · 상태(2) · 지난 초(6) · 종류마다 다른 것(20까지)
    pack() { return idx | mode << 2 | Math.min(63, Math.floor(t)) << 4 | Z.pack() << 10; },
    get key() { return `${idx}${mode}${Z.key}`; }, // 바뀌면 바로 보냄 (시간은 빼고)
    unpack(n) {
      const m = n >> 2 & 3, sec = n >> 4 & 63, fresh = m !== mode;
      idx = n & 3;
      if (fresh) { setMode(m); t = sec; }
      if (Math.abs(t - sec) > 1.5) t = sec;
      Z.unpack(n >> 10, sec, fresh);
    },
    dispose() { label.dispose(); Z.dispose(); ring.mesh.removeFromParent(); ring.mesh.geometry.dispose(); ring.mesh.material.dispose(); },
  };
}
