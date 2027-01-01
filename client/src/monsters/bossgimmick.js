// 사막 필드보스 기믹 (docs/사막_몬스터_설계.md 2-0): 정해진 체력(문턱)에서 시작 → 풀면 무너짐(공격을 멈추고 받는 피해가 늚) · 못 풀면 큰 공격 한 번
// forestboss.js 가 SP.gimmick 이 있는 보스마다 하나 만든다. 보스를 맡은 화면이 판정하고, 상태는 숫자 하나(pack)로 묶어 monSync 로 다른 화면에 전한다
// (서버가 한 줄을 12칸까지만 전함). 늦게 온 화면은 지나간 동작을 틀지 않으므로, 껍데기·무너짐은 동작이 아니라 이 숫자로 안다
// 문턱: 기믹이 끝날 때까지 체력이 그 아래로 내려가지 않는다 (여럿이 한꺼번에 때려도 건너뛰지 못함)
// 때린 쪽: 화살·마법은 맞은 자리가 아니라 쏜 학생이 선 자리로 본다 (forestboss.js 가 학생 자리를 찾아 hit 에 넘김)
//
// 지금 있는 기믹 (kind)
//   compass 껍데기 나침반 (소라게): 등의 바늘이 가리키는 쪽 90° 안에서 need 대를 맞히면 금 하나 · 바늘이 needles 번 바뀌면 풀림
//   tape 눈금 밟기 (줄자 모래지렁이): 몸이 len m 줄자로 드러누움 → 불러 준 길이의 눈금 위에 stay 초 서면 못이 박힘 · n 개 모두 박으면 풀림
//   lure 금 간 얼음으로 끌어들이기 (설산 압정 일각고래): 잠수한 보스가 금 간 얼음판 밑에서 솟게 함
//   echo 메아리 따라 밟기 (설산 실로폰 큰사슴): 보스가 울린 건반 차례대로 둘레의 발판을 밟음 · 틀리면 처음부터
//   crystal 눈 결정 완성하기 (설산 눈꽃 매머드): 빈 가지 끝 발판 둘 가운데 마주 보는 가지와 같은 모양을 밟음
//   reel 바람을 마주 보고 감기 (바람 끝 둥지 연 꼬리 용): 하늘로 떠오른 보스를 바람이 불어오는 쪽 얼레로 감아 내림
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

// 메아리 따라 밟기 (설산 실로폰 큰사슴 · docs/설산_사냥터_설계.md 4-1): 보스가 건반을 차례로 울림 → 싸움터 둘레의 같은 색 얼음 기둥 앞 발판을 같은 차례로 밟는다
// 발판에 stay 초 서면 울린다. 틀리면 벌 없이 처음부터, 보스가 한 번 더 들려준다. 소리 없이도 풀 수 있게 빛 · 글자 · 차례 숫자 · 기둥 길이로 모두 알린다
// 마지막 문턱에서는 기둥의 글자가 사라져 색과 길이만 보고 찾는다. 기둥 자리는 보스가 아니라 싸움터 가운데(E.x, E.z) 둘레라 모든 화면이 같다
PUZZLES.echo = ({ G, E, label, last, idx }) => {
  const NOTES = G.notes, N = NOTES.length;
  let seed = 0, seq = [], prog = 0, bad = 0; // 뽑은 씨앗 (모든 화면이 같은 차례) · 울릴 차례 · 맞힌 수 · 틀린 횟수
  let T = 0, playT = 0, stay = 0, on = -1, flashI = -1, flashT = 9, badT = 9; // 지난 시간 · 들려주기 시작한 때 · 지금 발판에 선 시간 · 울리려는 발판 · 방금 울린 발판
  const held = new Set(); // 울린 뒤 아직 누가 서 있는 발판 (내려섰다 다시 올라야 또 울린다. 한 명이 서 있어도 다른 발판은 울린다)
  const count = () => G.n[Math.min(idx(), G.n.length - 1)];
  const make = () => {
    let v = seed * 7919 + 17;
    const rnd = (n) => { v = (v * 16807) % 2147483647; return v % n; };
    for (let i = 0; i < 4; i++) rnd(2);
    seq = [];
    while (seq.length < count()) { const k = rnd(N); if (seq.at(-1) !== k) seq.push(k); } // 같은 음이 이어지지 않게
  };
  const spot = (i, r = G.padR) => { const a = G.a0 + (i / N) * PI * 2; return [E.x + Math.sin(a) * r, E.z + Math.cos(a) * r]; };
  const pads = NOTES.map((nt, i) => {
    const mk = (kind, opts, opacity) => { const [l, ix] = shape(kind, opts); const m = groundMark(l, ix, new THREE.MeshBasicMaterial({ color: nt.color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); E.scene.add(m.mesh); m.mesh.visible = false; return m; };
    const h = 1.1 + 2.1 * nt.len; // 길수록 낮은 소리
    const mat = new THREE.MeshStandardMaterial({ color: nt.color, roughness: 0.35, emissive: nt.color, emissiveIntensity: 0.15 });
    const bar = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, h, 6).translate(0, h / 2, 0), mat);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.5, 6).translate(0, h + 0.25, 0), mat);
    const snow = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 6).scale(1, 0.32, 1), new THREE.MeshStandardMaterial({ color: '#f4f8fd', roughness: 1 }));
    body.castShadow = tip.castShadow = true;
    bar.add(body, tip, snow);
    bar.visible = false;
    E.scene.add(bar);
    return { disc: mk('disc', {}, 0.45), rim: mk('ring', { inner: 0.86 }, 0.95), bar, mat, h, tag: floatText(E.scene, 2.4) };
  });
  const off = () => { for (const p of pads) { p.disc.mesh.visible = p.rim.mesh.visible = p.bar.visible = false; p.tag.hide(); } };
  const ding = (i) => { flashI = i; flashT = 0; const [x, z] = spot(i), y = -curveDrop(x, z); FX.burst('sparkle', 10, x, y + 0.6, z, { floor: y, power: 0.9, ring: true }); FX.burst('star', 4, x, y + pads[i].h, z, { floor: y, power: 0.7 }); };
  const again = () => { playT = T; badT = 0; stay = 0; };
  const playing = () => { const u = (T - playT - G.lead) / G.beat, j = Math.floor(u); return u >= 0 && j < seq.length && u - j < 0.78 ? j : -1; }; // 지금 들려주는 차례 (쉬는 틈은 -1)
  const heard = () => T - playT > G.lead + seq.length * G.beat - 0.2; // 다 들려줬나
  return {
    get seq() { return [...seq]; }, // (점검용)
    get prog() { return prog; },
    get chime() { const j = playing(); return j >= 0 ? seq[j] : flashT < 0.45 ? flashI : -1; }, // 보스 뿔에서 빛나는 건반
    spot,
    begin() { seed = 1 + Math.floor(Math.random() * 120); },
    enter() { prog = bad = 0; T = playT = stay = 0; on = flashI = -1; flashT = badT = 9; held.clear(); make(); },
    step(dt, V, own) {
      T += dt; flashT += dt; badT += dt;
      const all = [...V.people, ...(V.me ? [V.me] : [])];
      const stood = pads.map((_, i) => { const [x, z] = spot(i); return all.some((p) => Math.hypot(p.x - x, p.z - z) < G.r); });
      for (const i of [...held]) if (!stood[i]) held.delete(i);
      if (!heard()) { on = -1; stay = 0; return false; } // 들려주는 동안은 밟아도 울리지 않는다
      const now = stood.findIndex((s, i) => s && !held.has(i));
      if (now !== on) { on = now; stay = 0; }
      if (on < 0) return false;
      stay += dt;
      if (!own || stay < G.stay) return false;
      held.add(on); stay = 0;
      if (on !== seq[prog]) { prog = 0; bad++; again(); return false; } // 틀림: 처음부터, 한 번 더 들려줌
      prog++; ding(on);
      return prog >= seq.length;
    },
    hit: () => false,
    right: () => false,
    draw(V, t) {
      const j = playing(), grow = outBack(t / 0.5), lit = this.chime;
      const y0 = V.gy + E.top - 0.9;
      if (j >= 0) { const nt = NOTES[seq[j]], u = (T - playT - G.lead) / G.beat - j; label.show(V.px, y0, V.pz, last() ? `${j + 1}번째` : `${j + 1}. ${nt.name}`, nt.color, [j + 1, seq.length], 1.25 - 0.3 * Math.min(1, u / 0.25)); }
      else if (!heard()) label.show(V.px, y0, V.pz, badT < 2.5 ? '다시 들어 봐요' : '잘 들어 봐요', '#fff6e2', null, 0.85);
      else label.show(V.px, y0, V.pz, '같은 차례로 밟아요!', '#ffe37a', [prog, seq.length], 0.85 + 0.12 * Math.max(0, 1 - flashT / 0.3));
      pads.forEach((p, i) => {
        const [x, z] = spot(i), [bx, bz] = spot(i, G.padR + G.r + 0.9), by = -curveDrop(bx, bz), hot = lit === i, mine = on === i && heard();
        p.disc.mesh.visible = p.rim.mesh.visible = p.bar.visible = true;
        p.disc.place(x, z, 0, Math.max(0.01, G.r * grow)); p.disc.fit(0.05);
        p.rim.place(x, z, 0, Math.max(0.01, G.r * grow)); p.rim.fit(0.07);
        p.disc.mesh.material.opacity = hot ? 0.95 : mine ? 0.45 + 0.45 * Math.min(1, stay / G.stay) : 0.38;
        p.bar.position.set(bx, by, bz);
        p.bar.scale.set(hot ? 1.18 : 1, Math.max(0.01, grow) * (hot ? 1.06 : 1), hot ? 1.18 : 1);
        p.mat.emissiveIntensity = hot ? 0.95 : 0.15;
        if (last()) p.tag.hide(); else p.tag.show(bx, by + p.h + 1.1, bz, NOTES[i].name, hot ? '#ffffff' : NOTES[i].color, null, (hot ? 1.2 : 0.9) * Math.min(1, t / 0.4));
      });
    },
    hide(all) { if (all) off(); else for (const p of pads) { p.tag.hide(); p.mat.emissiveIntensity = 0.15; } },
    get key() { return `${seed},${prog},${bad}`; },
    pack() { return seed | prog << 7 | (bad & 7) << 10; }, // 씨앗(7비트) · 맞힌 수(3) · 틀린 횟수(3)
    unpack(n, sec, fresh) {
      const s = n & 127, p = n >> 7 & 7, b = n >> 10 & 7;
      if (s !== seed || fresh) { seed = s; make(); if (fresh) T = sec; }
      if (b !== (bad & 7)) { bad = b; prog = p; again(); }
      else if (p > prog) { prog = p; stay = 0; if (on >= 0) held.add(on); ding(seq[p - 1] ?? 0); }
      else prog = p;
    },
    dispose() { for (const p of pads) { p.tag.dispose(); for (const m of [p.disc, p.rim]) { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); } p.bar.removeFromParent(); p.bar.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); } },
  };
};

// 금 간 얼음으로 끌어들이기 (설산 압정 일각고래 · docs/설산_사냥터_설계.md 4-2): 푸는 동안 고래는 얼음 밑으로 잠겨 학생을 따라오다 솟구치기(dive)를 되풀이한다
// 싸움터 가운데 둘레에 금 간 얼음판이 n 장 뜬다. 고래가 그 판 밑에서 솟으면 판이 깨진다 (pop: 맡은 화면이 솟는 순간 알려 줌). 다 깨면 풀린다
// 요령: 금 간 판 위에 서서 그림자가 멈출 때까지 기다렸다가 빠져나오기. 판 자리는 씨앗으로 정해 모든 화면이 같다
PUZZLES.lure = ({ G, E, label, idx }) => {
  let seed = 0, broken = 0; // 판 자리 씨앗 · 깨진 판 (비트)
  const need = () => G.n[Math.min(idx(), G.n.length - 1)];
  const count = () => { let c = 0; for (let i = 0; i < need(); i++) if (broken >> i & 1) c++; return c; };
  const spot = (i) => { const a = seed * 0.61 + (i / need()) * PI * 2, r = G.ringR * (0.82 + 0.09 * ((seed * (i + 3)) % 5)); return [E.x + Math.sin(a) * r, E.z + Math.cos(a) * r]; };
  const mk = (kind, opts, color, opacity) => { const [l, ix] = shape(kind, opts); const m = groundMark(l, ix, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); E.scene.add(m.mesh); m.mesh.visible = false; return m; };
  const plates = Array.from({ length: Math.max(...G.n) }, () => ({ disc: mk('disc', {}, '#e9f8ff', 0.5), rim: mk('ring', { inner: 0.9 }, '#3f6a9a', 0.9), cracks: [0, 1, 2].map(() => mk('lane', {}, '#3f6a9a', 0.85)), tag: floatText(E.scene, 2.6) }));
  const off = (p) => { for (const m of [p.disc, p.rim, ...p.cracks]) m.mesh.visible = false; p.tag.hide(); };
  const smash = (i) => { const [x, z] = spot(i), y = -curveDrop(x, z); FX.burst('snowpuff', 18, x, y + 0.2, z, { floor: y, power: 1.3, ring: true }); FX.burst('stone', 10, x, y + 0.3, z, { floor: y, power: 1.1, ring: true }); FX.burst('sparkle', 12, x, y + 0.8, z, { floor: y, power: 1 }); FX.damage('쩍!', x, y + 2.2, z, '#9fdcf5', 1.1); };
  return {
    motion: 'dive', // 푸는 동안 틀 동작 (껍데기 대신 잠수를 되풀이)
    get broken() { return broken; }, // (점검용)
    spot,
    begin() { seed = 1 + Math.floor(Math.random() * 60); },
    enter() { broken = 0; },
    step: () => false,
    hit: () => false,
    right: () => false,
    // 맡은 화면: 고래가 (x, z) 에서 솟음. 안 깨진 판 위면 깨고, 다 깼으면 true
    pop(x, z) {
      for (let i = 0; i < need(); i++) { const [sx, sz] = spot(i); if (!(broken >> i & 1) && Math.hypot(x - sx, z - sz) < G.plateR + G.slack) { broken |= 1 << i; smash(i); break; } }
      return count() >= need();
    },
    draw(V, t) {
      const grow = outBack(t / 0.5), R = Math.max(0.01, G.plateR * grow);
      label.show(E.x, -curveDrop(E.x, E.z) + 3.6, E.z, '금 간 얼음 밑에서 솟게 해요', '#ffe37a', [count(), need()], 0.9);
      plates.forEach((p, i) => {
        if (i >= need() || broken >> i & 1) { off(p); return; }
        const [x, z] = spot(i), on = V.me && Math.hypot(V.me.x - x, V.me.z - z) < G.plateR;
        for (const m of [p.disc, p.rim]) { m.mesh.visible = true; m.place(x, z, 0, R); m.fit(0.05); }
        p.disc.mesh.material.opacity = on ? 0.75 : 0.45 + 0.1 * Math.sin(t * 4 + i);
        p.cracks.forEach((c, k) => { const a = seed + i * 1.3 + k * 1.05, L = R * (0.75 + 0.2 * ((k + i) % 2)); c.mesh.visible = true; c.place(x - Math.sin(a) * L, z - Math.cos(a) * L, a, 0.07, L * 2); c.fit(0.06); });
        p.tag.show(x, -curveDrop(x, z) + 1.5, z, on ? '여기서 기다려요' : '쩍', on ? '#ffffff' : '#bfe6f5', null, (on ? 1 : 0.85) * Math.min(1, t / 0.4));
      });
    },
    hide() { for (const p of plates) off(p); },
    get key() { return `${seed},${broken}`; },
    pack() { return seed | broken << 6; }, // 씨앗(6비트) · 깨진 판(3)
    unpack(n) {
      const s = n & 63, b = n >> 6 & 7;
      if (s === seed) for (let i = 0; i < 3; i++) if ((b >> i & 1) && !(broken >> i & 1)) smash(i); // 다른 화면에서 깨짐
      seed = s; broken = b;
    },
    dispose() { for (const p of plates) { p.tag.dispose(); for (const m of [p.disc, p.rim, ...p.cracks]) { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); } } },
  };
};

// G: 보스 표의 gimmick (forestboss.js FOREST_BOSS_SPECS) — { kind, at: [체력 비율…], time(초, 문턱마다 다르면 배열), down, downMul, hint, burst: { mul, … }, … }
// E: { scene, hpMax, bodyR, top: 글자판 높이(m), play(동작), hint(글) }
// 눈 결정 완성하기 (설산 눈꽃 매머드 · docs/설산_사냥터_설계.md 4-3): 싸움터 바닥에 여섯 갈래 눈 결정이 그려지는데 가지 몇 개가 비어 있다
// 눈 결정은 마주 보는 가지끼리 모양이 같다. 빈 가지 끝의 발판 둘 가운데 **마주 보는 가지와 같은 모양**이 그려진 발판에 stay 초 서면 가지가 채워진다
// 틀린 발판은 삐뚤게 붙었다가 떨어진다 (벌 없음). 결정 자리는 보스가 아니라 싸움터 가운데(E.x, E.z)라 모든 화면이 같다
// 가지 모양 넷 (길이 1 기준 · 줄기는 모두 같고 잔가지가 다름): 0 브이 둘 · 1 끝 마름모 · 2 짧은 가로 셋 · 3 뒤로 꺾인 화살과 네모
const TWIGS = [
  [[0.42, 0.9, 0.3], [0.7, 0.9, 0.2]],
  [[0.45, 1.05, 0.26], [0.7, 0.7, 0.2], [1.0, PI - 0.7, 0.2]], // 뒤의 둘이 끝에서 만나 마름모가 된다
  [[0.34, PI / 2, 0.15], [0.57, PI / 2, 0.15], [0.8, PI / 2, 0.15]],
  [[0.97, PI - 0.75, 0.32]],
];
const branchShape = (kind) => {
  const loc = [], idx = [];
  const line = (x0, z0, x1, z1, w, n) => { // 굵기 w 인 선을 n 칸으로 나눠 놓는다 (꼭짓점만 땅 높이에 맞추므로)
    const L = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / L * w, nz = -(x1 - x0) / L * w, b = loc.length;
    for (let i = 0; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u; loc.push([x + nx, z + nz], [x - nx, z - nz]); }
    for (let i = 0; i < n; i++) { const a = b + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  };
  line(0, 0.1, 0, 1, 0.034, 10);
  for (const [z, ang, len] of TWIGS[kind]) for (const s of [1, -1]) line(0, z, s * Math.sin(ang) * len, z + Math.cos(ang) * len, 0.028, 3);
  if (kind === 3) line(-0.1, 0.5, 0.1, 0.5, 0.07, 2); // 네모 마디
  return [loc, idx];
};
PUZZLES.crystal = ({ G, E, label, idx }) => {
  let seed = 0, fill = 0, bad = 0; // 뽑은 씨앗 · 채운 빈 가지 (비트) · 틀린 횟수
  let kinds = [0, 0, 0, 0, 0, 0], holes = [], T = 0, badT = 9, badAt = -1, doneT = [9, 9, 9]; // holes: { b 가지 번호, right 맞는 발판(0 왼쪽·1 오른쪽), wrong 틀린 모양 }
  const stay = [0, 0, 0, 0, 0, 0], held = new Set();
  const count = () => G.n[Math.min(idx(), G.n.length - 1)];
  const ang = (b) => G.a0 + b * PI / 3;
  const make = () => {
    let v = seed * 7919 + 17;
    const rnd = (n) => { v = (v * 16807) % 2147483647; return v % n; };
    for (let i = 0; i < 4; i++) rnd(2);
    const pool = [0, 1, 2, 3], three = [];
    while (three.length < 3) three.push(pool.splice(rnd(pool.length), 1)[0]);
    kinds = [0, 1, 2, 3, 4, 5].map((b) => three[b % 3]);
    const pairs = [0, 1, 2];
    holes = [];
    while (holes.length < count()) {
      const p = pairs.splice(rnd(pairs.length), 1)[0], b = p + 3 * rnd(2);
      const others = [0, 1, 2, 3].filter((k) => k !== kinds[b]);
      holes.push({ b, right: rnd(2), wrong: others[rnd(3)] });
    }
  };
  // 발판 자리: 빈 가지 끝에서 조금 더 나간 곳의 왼쪽·오른쪽
  const padAt = (h, side) => { const a = ang(h.b), r = G.R + G.padOut, s = (side ? 1 : -1) * G.padGap; return [E.x + Math.sin(a) * r + Math.cos(a) * s, E.z + Math.cos(a) * r - Math.sin(a) * s]; };
  const mat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const mark = (loc, ix, color, opacity) => { const m = groundMark(loc, ix, mat(color, opacity)); m.mesh.visible = false; E.scene.add(m.mesh); return m; };
  const SHAPES = [0, 1, 2, 3].map(branchShape);
  // 가지 여섯 × 모양 넷 (씨앗마다 다른 모양이 놓이므로 미리 다 만들어 두고 맞는 것만 켠다) · 발판 여섯 (빈 가지 셋 × 둘)
  const arms = [0, 1, 2, 3, 4, 5].map(() => SHAPES.map(([l, i]) => mark(l, i, '#bfe9ff', 0.9)));
  const stems = [0, 1, 2, 3, 4, 5].map(() => { const [l, i] = shape('lane'); return mark(l, i, '#ffffff', 0.25); });
  const hub = (() => { const [l, i] = shape('disc'); return mark(l, i, '#bfe9ff', 0.9); })();
  const pads = [0, 1, 2, 3, 4, 5].map(() => {
    const [dl, di] = shape('disc'), [rl, ri] = shape('ring', { inner: 0.86 });
    return { disc: mark(dl, di, '#4f8fd8', 0.45), rim: mark(rl, ri, '#ffffff', 0.95), icons: SHAPES.map(([l, i]) => mark(l, i, '#ffffff', 1)) };
  });
  const all = [hub, ...stems, ...arms.flat(), ...pads.flatMap((p) => [p.disc, p.rim, ...p.icons])];
  const off = () => { for (const m of all) m.mesh.visible = false; };
  const put = (m, x, z, a, k, lift, color, opacity) => { m.mesh.visible = true; m.place(x, z, a, k); m.fit(lift); if (color) m.mesh.material.color.set(color); if (opacity != null) m.mesh.material.opacity = opacity; };
  const sparkle = (b) => { for (let j = 1; j <= 4; j++) { const r = G.R * j / 4, x = E.x + Math.sin(ang(b)) * r, z = E.z + Math.cos(ang(b)) * r, y = -curveDrop(x, z); FX.burst('sparkle', 5, x, y + 0.4, z, { floor: y, power: 0.8 }); } };
  // 결정 그리기: glow 0~1 (다 채워 빛남) · crack 0~1 (못 풀어 깨짐)
  const crystal = (grow, glow = 0, crack = 0) => {
    const col = crack ? '#ff8a7a' : glow ? '#fff3b0' : '#bfe9ff', L = G.R * Math.max(0.01, grow);
    put(hub, E.x, E.z, 0, 0.9 * Math.max(0.01, grow), 0.07, col, 0.9);
    for (let b = 0; b < 6; b++) {
      const hi = holes.findIndex((h) => h.b === b), empty = hi >= 0 && !(fill >> hi & 1) && !glow;
      for (const m of arms[b]) m.mesh.visible = false;
      stems[b].mesh.visible = false;
      if (empty) { // 빈 가지: 옅은 줄만 · 방금 틀린 모양은 삐뚤게 붙었다가 떨어진다
        stems[b].mesh.visible = true; stems[b].place(E.x, E.z, ang(b), 0.14, L); stems[b].fit(0.06);
        if (badAt === hi && badT < 0.9) put(arms[b][holes[hi].wrong], E.x, E.z, ang(b) + 0.3 + 0.5 * badT, L * (1 - 0.3 * badT), 0.08, '#ff9a8a', 0.9 * (1 - badT / 0.9));
        continue;
      }
      const fresh = hi >= 0 ? Math.min(1, doneT[hi] / 0.35) : 1;
      put(arms[b][kinds[b]], E.x, E.z, ang(b) + (crack ? 0.05 * Math.sin(T * 40 + b) : 0), L * (hi >= 0 ? outBack(fresh) : 1), 0.08, fresh < 1 ? '#ffffff' : col, 0.9);
    }
  };
  return {
    get holes() { return holes.map((h) => ({ ...h })); }, // (점검용)
    get kinds() { return [...kinds]; },
    get fill() { return fill; },
    padAt: (i, side) => padAt(holes[i], side),
    begin() { seed = 1 + Math.floor(Math.random() * 120); },
    enter() { fill = bad = 0; T = 0; badT = 9; badAt = -1; doneT = [9, 9, 9]; stay.fill(0); held.clear(); make(); },
    step(dt, V, own) {
      T += dt; badT += dt;
      for (let i = 0; i < 3; i++) doneT[i] += dt;
      const people = [...V.people, ...(V.me ? [V.me] : [])];
      holes.forEach((h, hi) => {
        for (const side of [0, 1]) {
          const k = hi * 2 + side, [x, z] = padAt(h, side), on = !(fill >> hi & 1) && people.some((p) => Math.hypot(p.x - x, p.z - z) < G.padR);
          if (!on) { stay[k] = 0; held.delete(k); continue; }
          if (held.has(k)) continue; // 틀린 발판: 내려섰다 다시 올라야 또 센다
          stay[k] += dt;
          if (!own || stay[k] < G.stay) continue;
          stay[k] = 0;
          if (side === h.right) { fill |= 1 << hi; doneT[hi] = 0; sparkle(h.b); }
          else { held.add(k); bad++; badT = 0; badAt = hi; }
        }
      });
      return holes.length > 0 && holes.every((_, hi) => fill >> hi & 1);
    },
    hit: () => false,
    right: () => false,
    draw(V, t) {
      const grow = outBack(t / 0.6), left = holes.filter((_, hi) => !(fill >> hi & 1)).length;
      crystal(Math.min(1, t / 0.6));
      label.show(V.px, V.gy + E.top - 0.9, V.pz, badT < 1.2 ? '모양이 달라요' : '마주 보는 가지와\n같은 모양을 밟아요', badT < 1.2 ? '#ffb0a0' : '#dff3ff', [holes.length - left, holes.length], 0.95);
      pads.forEach((p, k) => {
        const hi = k >> 1, side = k & 1, h = holes[hi], show = h && !(fill >> hi & 1);
        for (const m of [p.disc, p.rim, ...p.icons]) m.mesh.visible = false;
        if (!show) return;
        const [x, z] = padAt(h, side), r = Math.max(0.01, G.padR * grow), kind = side === h.right ? kinds[h.b] : h.wrong, a = ang(h.b);
        put(p.disc, x, z, 0, r, 0.05, null, held.has(k) ? 0.2 : 0.4 + 0.5 * Math.min(1, stay[k] / G.stay));
        put(p.rim, x, z, 0, r, 0.07);
        const len = G.padR * 1.5 * Math.max(0.01, grow); // 발판 위 작은 가지 (결정의 가지와 같은 쪽을 보게)
        put(p.icons[kind], x - Math.sin(a) * len * 0.55, z - Math.cos(a) * len * 0.55, a, len, 0.09, '#ffffff', held.has(k) ? 0.45 : 1);
      });
    },
    // 풀기가 끝난 뒤: 무너진 동안은 다 채운 결정이 빛나고, 못 풀었으면 붉게 떨리다 깨진다
    after(V, mode) {
      T += V.dt;
      for (const p of pads) for (const m of [p.disc, p.rim, ...p.icons]) m.mesh.visible = false;
      if (mode === DOWN) crystal(1, 1); else if (mode === FAIL && V.t < 1.2) crystal(1, 0, 1); else off();
    },
    hide(everything) { if (everything) off(); },
    get key() { return `${seed},${fill},${bad}`; },
    pack() { return seed | fill << 7 | (bad & 7) << 10 | (badAt < 0 ? 0 : badAt) << 13; }, // 씨앗(7비트) · 채운 가지(3) · 틀린 횟수(3) · 틀린 가지(2)
    unpack(n, sec, fresh) {
      const s = n & 127, f = n >> 7 & 7, b = n >> 10 & 7;
      if (s !== seed || fresh) { seed = s; make(); }
      if (b !== (bad & 7)) { bad = b; badT = 0; badAt = n >> 13 & 3; }
      for (let hi = 0; hi < holes.length; hi++) if ((f >> hi & 1) && !(fill >> hi & 1)) { doneT[hi] = 0; sparkle(holes[hi].b); }
      fill = f;
    },
    dispose() { for (const m of all) { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); } },
  };
};

// 바람을 마주 보고 감기 (바람 끝 둥지 연 꼬리 용 · docs/설산_사냥터_설계.md 5-2): 용이 하늘로 떠올라 아무도 때릴 수 없다
// 방 가운데 깃대의 깃발이 바람이 불어 가는 쪽으로 날린다. **바람이 불어오는 쪽**(깃발이 날리는 반대쪽) 얼레 발판에 stay 초 서면 줄이 감긴다
// need 번(쉬움 1 · 그 밖 2) 감으면 용이 끌려 내려와 무너진다. 한 번 감으면 바람이 바뀐다. 다른 얼레는 헛돌 뿐 벌은 없다. 매우 어려움은 바닥 화살표가 없어 깃발만 보고 읽는다
// 얼레 자리는 보스가 아니라 방 가운데(E.x, E.z)의 북·동·남·서 padR m 라 모든 화면이 같다
const WINDS = DIRS.map(([name, a]) => ({ name, a })); // 바람이 불어 가는 쪽
const WIND_ARROW = [[[-0.16, 0], [0.16, 0], [-0.16, 0.6], [0.16, 0.6], [-0.46, 0.6], [0.46, 0.6], [0, 1]], [0, 2, 1, 1, 2, 3, 4, 6, 5]];
PUZZLES.reel = ({ G, E, label }) => {
  const need = G.need[Math.min(E.diff ?? 0, G.need.length - 1)];
  let seed = 0, wound = 0, bad = 0, dirs = [0, 2], T = 0, badT = 9, doneT = 9, flagA = 0;
  const stay = [0, 0, 0, 0], held = new Set();
  const make = () => {
    let v = seed * 7919 + 17;
    const rnd = (n) => { v = (v * 16807) % 2147483647; return v % n; };
    for (let i = 0; i < 4; i++) rnd(2);
    const d0 = rnd(4);
    dirs = [d0, (d0 + 1 + rnd(3)) % 4, (d0 + 2) % 4];
  };
  const dir = () => dirs[Math.min(wound, dirs.length - 1)], up = () => (dir() + 2) % 4;
  const spot = (i, r = G.padR) => [E.x + Math.sin(WINDS[i].a) * r, E.z + Math.cos(WINDS[i].a) * r];
  const mat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const mark = (loc, ix, color, opacity) => { const m = groundMark(loc, ix, mat(color, opacity)); m.mesh.visible = false; E.scene.add(m.mesh); return m; };
  const solid = (geo, color) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })); m.frustumCulled = false; return m; };
  // 깃대와 깃발 (방 가운데) · 얼레 넷
  const pole = new THREE.Group(), cloth = new THREE.Group();
  cloth.add(solid(new THREE.PlaneGeometry(2.2, 1.2).translate(1.15, 0, 0), '#e8453f'));
  cloth.position.y = 6.2;
  pole.add(solid(new THREE.CylinderGeometry(0.1, 0.13, 7, 8).translate(0, 3.5, 0), '#8a6238'), cloth);
  pole.visible = false;
  E.scene.add(pole);
  const reels = WINDS.map((w, i) => {
    const [dl, di] = shape('disc'), [rl, ri] = shape('ring', { inner: 0.86 }), g = new THREE.Group();
    const drum = solid(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 12).rotateZ(PI / 2), '#f4f1ea');
    drum.position.y = 0.95; // 제자리에서 돌도록 자리는 mesh 에 준다
    g.add(drum, solid(new THREE.BoxGeometry(1.3, 0.95, 0.2).translate(0, 0.475, 0), '#8a6238'));
    g.rotation.y = w.a; g.visible = false;
    E.scene.add(g);
    return { g, drum, disc: mark(dl, di, '#4f8fd8', 0.45), rim: mark(rl, ri, '#ffffff', 0.95), tag: floatText(E.scene, 2.2), i };
  });
  const arrows = Array.from({ length: 8 }, () => mark(WIND_ARROW[0], WIND_ARROW[1], '#ffffff', 0));
  const off = () => { pole.visible = false; for (const r of reels) { r.g.visible = r.disc.mesh.visible = r.rim.mesh.visible = false; r.tag.hide(); } for (const a of arrows) a.mesh.visible = false; };
  return {
    motion: 'soar',
    get dirNow() { return dir(); }, // (점검용)
    get wound() { return wound; },
    need, spot,
    begin() { seed = 1 + Math.floor(Math.random() * 120); },
    enter() { wound = bad = 0; T = 0; badT = doneT = 9; stay.fill(0); held.clear(); make(); flagA = WINDS[dir()].a; },
    step(dt, V, own) {
      T += dt; badT += dt; doneT += dt;
      const people = [...V.people, ...(V.me ? [V.me] : [])];
      for (let i = 0; i < 4; i++) {
        const [x, z] = spot(i), on = people.some((p) => Math.hypot(p.x - x, p.z - z) < G.r);
        if (!on) { stay[i] = Math.max(0, stay[i] - dt * 2); held.delete(i); continue; }
        if (held.has(i)) continue; // 헛돈 얼레: 내려섰다 다시 올라야 또 센다
        stay[i] += dt;
        if (!own || stay[i] < G.stay) continue;
        stay[i] = 0;
        if (i === up()) { wound++; doneT = 0; stay.fill(0); for (let k = 0; k < 4; k++) held.add(k); const y = -curveDrop(x, z); FX.burst('star', 12, x, y + 1, z, { floor: y, power: 1, ring: true }); if (wound >= need) return true; }
        else { held.add(i); bad++; badT = 0; }
      }
      return false;
    },
    hit: () => false,
    right: () => false,
    draw(V, t) {
      const grow = outBack(t / 0.6), w = WINDS[dir()], cy = -curveDrop(E.x, E.z);
      pole.visible = true;
      pole.position.set(E.x, cy - 7 * (1 - Math.min(1, t / 0.6)), E.z);
      flagA += Math.atan2(Math.sin(w.a - flagA), Math.cos(w.a - flagA)) * Math.min(1, V.dt * 6);
      cloth.rotation.y = flagA - PI / 2 + 0.25 * Math.sin(T * 12);
      label.show(E.x, cy + 8.4, E.z, badT < 1.6 ? '바람을 등지면\n연이 안 떠요' : doneT < 1.6 ? '바람이 바뀌었어요!' : '바람이 불어오는 쪽\n얼레를 감아요!', badT < 1.6 ? '#ffb0a0' : '#dff3ff', [wound, need], 1.1);
      reels.forEach((r, i) => {
        const [x, z] = spot(i), [gx, gz] = spot(i, G.padR + G.r + 0.9), k = Math.max(0.01, G.r * grow), on = stay[i] > 0 && !held.has(i);
        r.g.visible = r.disc.mesh.visible = r.rim.mesh.visible = true;
        r.g.position.set(gx, -curveDrop(gx, gz), gz);
        r.g.scale.setScalar(Math.max(0.01, grow));
        if (on) r.drum.rotation.x += V.dt * (i === up() ? 10 : 2.5); // 맞는 얼레는 팽팽하게 감기고, 다른 얼레는 헛돈다
        r.disc.place(x, z, 0, k); r.disc.fit(0.05); r.disc.mesh.material.opacity = held.has(i) ? 0.2 : 0.4 + 0.5 * Math.min(1, stay[i] / G.stay);
        r.rim.place(x, z, 0, k); r.rim.fit(0.07);
        r.tag.show(gx, -curveDrop(gx, gz) + 2.6, gz, `${WINDS[i].name}쪽 얼레`, '#fff6e2', null, 0.9 * Math.min(1, t / 0.4));
      });
      arrows.forEach((m, i) => { // 바닥 화살표: 바람이 불어 가는 쪽으로 흐른다 (매우 어려움은 없음)
        m.mesh.visible = (E.diff ?? 0) < 3;
        if (!m.mesh.visible) return;
        const p = (T * 0.35 + i / 8) % 1, side = ((i * 2 + 1) / 16 - 0.5) * 2 * E.r * 0.7, along = (p * 2 - 1) * E.r * 0.75, wx = Math.sin(w.a), wz = Math.cos(w.a);
        m.place(E.x + wx * along + wz * side, E.z + wz * along - wx * side, w.a, 1.8); m.fit(0.05);
        m.mesh.material.opacity = 0.75 * Math.sin(PI * p);
      });
    },
    hide() { off(); },
    get key() { return `${seed},${wound},${bad}`; },
    pack() { return seed | wound << 7 | (bad & 7) << 9; }, // 씨앗(7비트) · 감은 수(2) · 헛돈 횟수(3)
    unpack(n, sec, fresh) {
      const s = n & 127, wv = n >> 7 & 3, b = n >> 9 & 7;
      if (s !== seed || fresh) { seed = s; make(); }
      if (b !== (bad & 7)) { bad = b; badT = 0; }
      if (wv > wound) { doneT = 0; stay.fill(0); }
      wound = wv;
    },
    dispose() {
      for (const m of [...arrows, ...reels.flatMap((r) => [r.disc, r.rim])]) { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); }
      for (const r of reels) { r.tag.dispose(); r.g.removeFromParent(); r.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
      pole.removeFromParent(); pole.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    },
  };
};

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
    get motion() { return mode === PUZZLE ? Z.motion ?? 'shell' : mode === DOWN ? 'down' : null; },
    get needle() { return mode === PUZZLE ? Z.needle ?? null : null; },
    get chime() { return mode === PUZZLE ? Z.chime ?? -1 : -1; }, // 큰사슴: 빛나는 건반 (없으면 -1)
    // 길게 드러누워 있으면 그 길이 (m)
    get lying() { return Z.len && (mode === DOWN || (mode === PUZZLE && t > G.lay)) ? Z.len : 0; },
    // 지금 체력이 더 내려가지 못하는 바닥 (끝낸 문턱은 빠짐 · 무너진 동안은 다음 문턱까지 깎임)
    get floor() { const i = idx + (mode === DOWN ? 1 : 0); return i < G.at.length ? Math.ceil(G.at[i] * E.hpMax) : 0; },
    ready(hp) { return mode === NONE && idx < G.at.length && hp <= this.floor + 0.01; },
    start() { Z.begin(); setMode(PUZZLE); E.play(Z.motion ?? 'shell'); },
    // 맡은 화면: 보스가 (x, z) 에서 솟음 (일각고래: 금 간 얼음판 밑이면 깨짐)
    pop(x, z) { if (mode === PUZZLE && Z.pop?.(x, z)) solved(); },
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
