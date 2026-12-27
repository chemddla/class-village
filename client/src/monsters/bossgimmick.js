// 사막 필드보스 기믹 (docs/사막_몬스터_설계.md 2-0): 정해진 체력(문턱)에서 시작 → 풀면 무너짐(공격을 멈추고 받는 피해가 늚) · 못 풀면 큰 공격 한 번
// forestboss.js 가 SP.gimmick 이 있는 보스마다 하나 만든다. 보스를 맡은 화면이 판정하고, 상태는 숫자 하나(pack)로 묶어 monSync 로 다른 화면에 전한다
// (서버가 한 줄을 12칸까지만 전함). 늦게 온 화면은 지나간 동작을 틀지 않으므로, 껍데기·무너짐은 동작이 아니라 이 숫자로 안다
// 문턱: 기믹이 끝날 때까지 체력이 그 아래로 내려가지 않는다 (여럿이 한꺼번에 때려도 건너뛰지 못함)
// 때린 쪽: 화살·마법은 맞은 자리가 아니라 쏜 학생이 선 자리로 본다 (forestboss.js 가 학생 자리를 찾아 hit 에 넘김)
//
// 지금 있는 기믹 (kind)
//   compass 껍데기 나침반 (소라게): 등의 바늘이 가리키는 쪽 90° 안에서 need 대를 맞히면 금 하나 · 바늘이 needles 번 바뀌면 풀림
import * as THREE from 'three';
import { curveDrop } from '../materials.js';
import { fillTextEmoji } from '../emoji-icons.js';
import { groundMark, shape } from './groundmark.js';
import { FX } from '../fx.js';

const PI = Math.PI;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const outBack = (x) => { const k = Math.min(1, Math.max(0, x)) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };
export const DIRS = [['북', PI], ['동', PI / 2], ['남', 0], ['서', -PI / 2]]; // 큰 지도와 같게: 북은 -z, 동은 +x
export const dirOf = (a) => DIRS.reduce((b, [, d], i) => (Math.abs(wrap(a - d)) < Math.abs(wrap(a - DIRS[b][1])) ? i : b), 0); // 가장 가까운 방위
const NONE = 0, PUZZLE = 1, FAIL = 2, DOWN = 3; // 상태 번호

// 떠 있는 글자판: 늘 화면을 보고, 글이 바뀔 때만 다시 그린다 · pips [채운 수, 모두] 는 아래 점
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
    let size = 96;
    do { g.font = `900 ${size}px "Maplestory","Apple SD Gothic Neo","Malgun Gothic",sans-serif`; size -= 6; } while (g.measureText(text).width > 480 && size > 24);
    const y = pips ? 74 : 96;
    g.lineWidth = 18; g.strokeStyle = '#3a2318'; g.strokeText(text, 256, y);
    g.fillStyle = color;
    fillTextEmoji(g, text, 256, y, () => { tex.needsUpdate = true; });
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

// G: 보스 표의 gimmick (forestboss.js FOREST_BOSS_SPECS) — { kind, at: [체력 비율…], time, down, downMul, hint, burst: { r, mul }, … }
// E: { scene, hpMax, bodyR, top: 글자판 높이(m), play(동작), hint(글) }
export function createGimmick(G, E) {
  let idx = 0; // 몇 번째 문턱까지 끝났나
  let mode = NONE, t = 0; // t: 이 상태로 있은 시간
  let crack = 0, hits = 0, dir = 0, dirT = 0; // 나침반: 금 · 이번 바늘에 맞힌 수 · 방위 · 바늘이 바뀐 지
  const lastHit = new Map(); // 때린 학생 → 마지막으로 센 때 (한 번 휘둘러 여러 번 닿는 것은 한 대로)
  let starT = 0;
  const label = floatText(E.scene);
  const letters = DIRS.map((_, i) => floatText(E.scene, i ? 3.2 : 4.4)) /* 북은 크게: 마지막에는 북만 보고 방향을 읽는다 */;
  const ring = (() => { const [l, i] = shape('ring', { inner: 0.86 }); return groundMark(l, i, new THREE.MeshBasicMaterial({ color: '#ffd23e', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); })();
  E.scene.add(ring.mesh);
  const last = () => idx >= G.at.length - 1; // 마지막 문턱인지 (도움말을 줄임)
  const setMode = (m) => {
    mode = m; t = 0;
    if (m === PUZZLE) { crack = hits = 0; dirT = 0; lastHit.clear(); E.hint?.(G.hint); }
    if (m === DOWN) E.hint?.(G.downHint ?? '무너졌어요! 지금 마음껏 때려요');
  };
  const newDir = () => { let d = Math.floor(Math.random() * 3); if (d >= dir) d++; dir = d; dirT = 0; hits = 0; };
  const finish = () => { idx++; setMode(NONE); };

  return {
    get active() { return mode !== NONE; },
    get mode() { return ['none', 'puzzle', 'fail', 'down'][mode]; }, // (점검용)
    get dir() { return dir; },
    get cracks() { return crack; },
    get index() { return idx; },
    // 이 화면에서 틀고 있어야 할 동작 (늦게 온 화면은 이것으로 맞춘다)
    get motion() { return mode === PUZZLE ? 'shell' : mode === DOWN ? 'down' : null; },
    get needle() { return mode === PUZZLE ? { a: DIRS[dir][1], spin: dirT < G.spin } : null; },
    // 지금 체력이 더 내려가지 못하는 바닥 (끝낸 문턱은 빠짐 · 무너진 동안은 다음 문턱까지 깎임)
    get floor() { const i = idx + (mode === DOWN ? 1 : 0); return i < G.at.length ? Math.ceil(G.at[i] * E.hpMax) : 0; },
    ready(hp) { return mode === NONE && idx < G.at.length && hp <= this.floor + 0.01; },
    start() { dir = Math.floor(Math.random() * 4); setMode(PUZZLE); E.play('shell'); },
    // 받는 피해: 껍데기 속에서는 한 대에 1 · 무너진 동안은 downMul 배
    dmg(d) { return mode === PUZZLE || mode === FAIL ? Math.min(d, 1) : mode === DOWN ? d * G.downMul : d; },
    // 맡은 화면: 누가(who) 보스에서 as 쪽에서 때림. 남이 때린 것은 전해 온 자리와 이 화면에 보이는 자리가 조금 다르므로 하나라도 맞으면 됨
    hit(as, who = 'me') {
      if (mode !== PUZZLE || dirT < G.spin || !as.some((a) => Math.abs(wrap(a - DIRS[dir][1])) <= G.half)) return;
      const now = performance.now();
      if (now - (lastHit.get(who) ?? -1e9) < 250) return;
      lastHit.set(who, now);
      if (++hits < G.need) return;
      crack++;
      if (crack >= G.needles) { setMode(DOWN); E.play('down'); } else newDir();
    },
    // 때린 화면에서 바로 보이는 소리: 맞는 쪽이면 반짝, 아니면 팅
    right(a) { return mode === PUZZLE && dirT >= G.spin && Math.abs(wrap(a - DIRS[dir][1])) <= G.half; },
    get shelled() { return mode === PUZZLE || mode === FAIL; },
    // 맡은 화면만: 시간이 다 됐는지 · hitT: burst 동작이 끝났는지
    judge(burstDone, key) {
      if (this.motion && key !== this.motion) E.play(this.motion); // 다른 일로 동작이 바뀌었으면 되돌림
      if (mode === PUZZLE && t > G.time) { setMode(FAIL); E.play('burst'); }
      else if (mode === FAIL && burstDone) { finish(); E.play('idle'); }
      else if (mode === DOWN && t > G.down) { finish(); E.play('idle'); }
    },
    // 모든 화면: 시간 · 글자 · 고리
    update(dt, px, pz, shown) {
      t += dt; dirT += dt;
      const gy = -curveDrop(px, pz);
      const on = shown && mode !== NONE;
      if (!on) { label.hide(); ring.mesh.visible = false; for (const l of letters) l.hide(); return; }
      if (mode === PUZZLE) {
        const spin = dirT < G.spin;
        label.show(px, gy + E.top - 0.9, pz, spin ? '빙글빙글…' : `${DIRS[dir][0]}쪽!`, '#ffe37a', [hits, G.need], spin ? 0.75 : 0.95 + 0.25 * (1 - Math.min(1, (dirT - G.spin) / 0.3)));
        letters.forEach((l, i) => { // 둘레의 방위 글자: 마지막 기믹에는 '북'만 · 북은 조금 띄움 (남쪽에서 보면 가운데 글자판과 겹쳐서)
          if (last() && i) { l.hide(); return; }
          const x = px + Math.sin(DIRS[i][1]) * G.letterR, z = pz + Math.cos(DIRS[i][1]) * G.letterR;
          l.show(x, -curveDrop(x, z) + (i ? 0.45 : 2.2), z, DIRS[i][0], i ? '#fff6e2' : '#ff8d7a', null, outBack(t / 0.4));
        });
      } else { label.hide(); for (const l of letters) l.hide(); }
      ring.mesh.visible = mode === PUZZLE || mode === DOWN; // 남은 시간만큼 줄어드는 고리 (무너짐 금색 · 푸는 중 하늘색)
      if (ring.mesh.visible) {
        const left = Math.max(0, 1 - t / (mode === DOWN ? G.down : G.time));
        ring.mesh.material.color.set(mode === DOWN ? '#ffd23e' : left < 0.25 ? '#ff6a4a' : '#8fd8ff');
        ring.place(px, pz, 0, E.bodyR + 0.3 + (mode === DOWN ? 2.4 : 1.6) * left);
        ring.fit(0.05);
      }
      if (mode === DOWN) {
        label.show(px, gy + E.top + 0.2, pz, '지금이에요!', '#ffd23e', null, 0.85 + 0.06 * Math.sin(t * 8));
        if ((starT -= dt) <= 0) { starT = 0.35; FX.burst('star', 3, px, gy + E.top * 0.75, pz, { floor: gy, power: 0.6 }); }
      }
    },
    // 싸움이 끊김(돌아감): 하던 것만 멈춤 — 다시 싸우면 체력이 문턱 아래라 처음부터 · reset: 체력이 다 차거나 다시 나타남
    cancel() { if (mode !== NONE) setMode(NONE); label.hide(); ring.mesh.visible = false; for (const l of letters) l.hide(); },
    reset() { this.cancel(); idx = 0; },
    // 숫자 하나로: 문턱(2비트) · 상태(2) · 지난 초(6) · 금(2) · 맞힌 수(3) · 방위(2)
    pack() { return idx | mode << 2 | Math.min(63, Math.floor(t)) << 4 | crack << 10 | hits << 12 | dir << 15; },
    get key() { return `${idx}${mode}${crack}${hits}${dir}`; }, // 바뀌면 바로 보냄 (시간은 빼고)
    unpack(n) {
      const m = n >> 2 & 3, sec = n >> 4 & 63, d = n >> 15 & 3;
      idx = n & 3;
      if (m !== mode) { setMode(m); t = sec; if (sec > 1) dirT = G.spin; } // 늦게 온 화면: 이미 가리키고 있음
      if (Math.abs(t - sec) > 1.5) t = sec;
      if (d !== dir || (n >> 10 & 3) !== crack) dirT = sec < 1 || m !== PUZZLE ? dirT : 0;
      crack = n >> 10 & 3; hits = n >> 12 & 7; dir = d;
    },
    dispose() { label.dispose(); for (const l of letters) l.dispose(); ring.mesh.removeFromParent(); ring.mesh.geometry.dispose(); ring.mesh.material.dispose(); },
  };
}
