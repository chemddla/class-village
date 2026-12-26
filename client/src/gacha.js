// 가차샵 (화면): 경품 카운터 창 (인형 목록 · 도감) · 인형뽑기 게임 창 (유리 상자 안을 비추는 3D · 집게를 옮겨 내린다)
// 규칙은 shared/gacha.js · 결과는 서버(server/gacha.js)가 정하고 이 화면은 그대로 움직여 보여 준다
// 조작: 방향키(WASD)·화면 십자 버튼으로 집게 옮기기 · X·스페이스·'내리기' 버튼으로 내리기 (CLAW_TIME 초가 지나면 저절로)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DOLLS, DOLL_BY_ID, DOLL_RARITY, GACHA_PRICE, CLAW_TIME, CLAW_BOX, CLAW_MOVE, CHUTE, CHUTE_AT } from '../../shared/gacha.js';
import { paint } from './materials.js';
import { plushParts } from './plush.js';
import { houseSvg } from './item-icons.js';
import { ICO } from './icons.js';
import { fmtC } from './shop.js';
import { lvGa } from '../../shared/shop.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const stars = (r) => '★'.repeat({ common: 1, uncommon: 2, rare: 3, legend: 4 }[r] ?? 1);

// ── 경품 카운터 창: 이 가게 레벨에서 기계에 드는 인형 · 뽑아 본 인형 (도감) ──
export function renderGachaPanel(el, { lv = 0, money = 0, dex = new Map() }) {
  const got = DOLLS.filter((d) => dex.get(d.id) > 0).length;
  let h = `<h3>가차샵 Lv${lv} <small>가진 돈 <b class="shop-money">${fmtC(money)}</b></small></h3>`;
  h += `<p class="inv-help">양쪽 <b>인형뽑기 기계</b> 앞에서 <b>X</b>를 누르면 한 판 <b>${fmtC(GACHA_PRICE)}</b>로 해요.<br>방향키로 집게를 옮기고 <b>X</b>로 내려요. 집게 그림자가 인형 한가운데에 오면 잘 잡혀요.<br>뽑은 인형은 가방에 들어가요. 집에 놓거나 상점에 팔 수 있어요.</p>`;
  h += `<p class="inv-help">인형 도감 <b>${got} / ${DOLLS.length}</b></p><div class="gacha-dolls">`;
  for (const d of DOLLS) {
    const n = dex.get(d.id) ?? 0, open = d.lv <= lv, R = DOLL_RARITY[d.rarity];
    h += `<div class="gacha-doll${n ? '' : ' unknown'}${open ? '' : ' locked'}">${n ? houseSvg(d.id) ?? '' : open ? '<b class="q">?</b>' : ICO.lock}`
      + `<span class="nm">${n || open ? esc(d.name) : '???'}</span><span class="stars">${stars(d.rarity)}</span>`
      + `<span class="meta">${open ? `${R.name}${n ? ` · ${n}번 뽑음` : ''}` : `가차샵 ${lvGa(d.lv)} 되면`}</span></div>`;
  }
  h += '</div>';
  if (lv < 5) h += '<p class="inv-help">가차샵 레벨이 오르면 기계에 새 인형이 들어가요. 위 [건물 업그레이드] 탭에서 다 같이 키워요.</p>';
  el.innerHTML = h;
}

// ── 인형뽑기 게임 창 ──
const TOP = 0.95; // 집게 레일 높이 (기계 안 바닥에서)
const REST = 0.14; // 쉬는 집게 줄 길이
const DOWN = 0.7; // 다 내린 줄 길이 (집게 몸이 바닥에서 0.25m · 발끝이 인형 허리)
const SPEED = 0.38; // 집게 옮기는 빠르기 (m/초)
const K = 0.34; // 인형 크기 (집에 놓는 인형의 0.34 배 · gacha-room.js 와 같다)
const LEAN = 0.4; // 인형이 뒤로 기댄 각도: 위에서 내려다봐도 얼굴이 보이게
const HOLD_Y = -0.25; // 집게 몸에서 잡은 인형 바닥까지 (다 내렸을 때 바닥 그대로)
const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
const merge = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
function dollMesh(id, ry) {
  const m = new THREE.Mesh(merge((plushParts(id) ?? []).map((g) => g.scale(K, K, K).rotateX(LEAN).rotateY(Math.PI + ry))), mat);
  return m;
}
// 기계 안: 분홍 펠트 바닥 · 뒤 벽 별 무늬 · 옆 낮은 판 · 경품 구멍 (은빛 낮은 벽) · 위 레일
function machineInside() {
  const { w: W, d: D } = CLAW_BOX, parts = [];
  parts.push(box(W + 0.1, 0.04, D + 0.1, 0, -0.02, 0, 0xf7c6d6));
  parts.push(box(W + 0.1, TOP + 0.2, 0.04, 0, (TOP + 0.2) / 2 - 0.04, -D / 2 - 0.04, 0xfde6ee));
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) parts.push(paint(new THREE.OctahedronGeometry(0.03).scale(1, 1, 0.3).translate(-0.45 + i * 0.18 + (j % 2) * 0.09, 0.15 + j * 0.22, -D / 2 - 0.015), [0xffd86b, 0xf28aa0, 0x7ab8f0][(i + j) % 3]));
  for (const s of [-1, 1]) parts.push(box(0.04, TOP + 0.2, D + 0.1, s * (W / 2 + 0.04), (TOP + 0.2) / 2 - 0.04, 0, 0xf6c1cf));
  const { x0, x1, z0, z1 } = CHUTE;
  parts.push(box(x1 - x0, 0.005, z1 - z0, (x0 + x1) / 2, 0.003, (z0 + z1) / 2, 0x2a2230));
  parts.push(box(0.02, 0.12, z1 - z0, x1, 0.06, (z0 + z1) / 2, 0xc0c8d0), box(x1 - x0, 0.12, 0.02, (x0 + x1) / 2, 0.06, z0, 0xc0c8d0));
  for (const s of [-1, 1]) parts.push(box(W, 0.025, 0.025, 0, TOP, s * (D / 2 - 0.02), 0x8a949c));
  return new THREE.Mesh(merge(parts), mat);
}
// 집게: 움직이는 틀 (레일을 가로지르는 막대 + 바퀴 상자) · 줄 · 몸 · 세 갈래 발 (벌림 각도로 열고 닫는다)
function makeClaw() {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(merge([box(0.025, 0.025, CLAW_BOX.d, 0, 0, 0, 0x8a949c)]), mat);
  const cart = new THREE.Mesh(merge([box(0.08, 0.05, 0.08, 0, -0.03, 0, 0xd4dbe0)]), mat);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 5).translate(0, -0.5, 0), new THREE.MeshLambertMaterial({ color: 0x3a3442 }));
  const head = new THREE.Group();
  head.add(new THREE.Mesh(merge([paint(new THREE.CylinderGeometry(0.035, 0.045, 0.06, 12).translate(0, -0.03, 0), 0xd4dbe0), paint(new THREE.SphereGeometry(0.02, 8, 6).translate(0, -0.065, 0), 0xf28aa0)]), mat));
  const prongs = [];
  for (let k = 0; k < 3; k++) {
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YXZ';
    pivot.rotation.y = (k * Math.PI * 2) / 3;
    pivot.position.y = -0.06;
    const arm = new THREE.Mesh(merge([box(0.012, 0.09, 0.016, 0, -0.045, 0.03, 0x8a949c), paint(new THREE.BoxGeometry(0.012, 0.05, 0.016).rotateX(-0.6).translate(0, -0.1, 0.018), 0x8a949c)]), mat);
    pivot.add(arm);
    head.add(pivot);
    prongs.push(pivot);
  }
  g.add(bar, cart, cable, head);
  return { g, bar, cart, cable, head, prongs };
}

export function createClawGame({ getRoom, setInput, toast }) {
  const send = (t, m) => getRoom()?.send(t, m);
  const root = document.createElement('div');
  root.id = 'claw-game';
  root.className = 'hidden';
  root.innerHTML = `<div class="claw-card">
    <div class="claw-top"><b>인형뽑기</b><span class="claw-time"></span><button type="button" class="claw-x" title="그만하기">${ICO.x}</button></div>
    <div class="claw-view"><canvas></canvas><p class="claw-msg"></p></div>
    <div class="claw-ctl">
      <div class="claw-pad"><button type="button" data-d="up">↑</button><button type="button" data-d="left">←</button><button type="button" data-d="down">↓</button><button type="button" data-d="right">→</button></div>
      <button type="button" class="claw-drop"><em class="pc">X </em>내리기</button>
      <div class="claw-after hidden"><button type="button" class="claw-again">한 판 더 (${GACHA_PRICE}원)</button><button type="button" class="claw-quit">그만하기</button></div>
    </div>
    <p class="claw-help">화살표로 집게를 옮기고 내리기를 눌러요 · 바닥의 집게 그림자를 인형 한가운데에 맞춰요</p></div>`;
  document.body.append(root);
  const $ = (q) => root.querySelector(q);
  const canvas = $('canvas'), msg = $('.claw-msg'), timeEl = $('.claw-time');

  let renderer = null, scene = null, camera = null, claw = null, shadow = null, dollGroup = null, raf = 0, last = 0;
  let g = null; // 한 판 { m, lay, dolls: [mesh], x, z, left, st: 'aim'|'down'|'close'|'up'|'move'|'open'|'done', t, len, open, res, held, falls: [], from: [x, z] }
  const keys = new Set(), padHeld = new Set();
  function setup() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfff3f7);
    camera = new THREE.PerspectiveCamera(40, 4 / 3, 0.05, 20);
    camera.position.set(0, 1.32, 1.5); // 집게 레일까지 보이게 조금 위에서 내려다본다
    camera.lookAt(0, 0.4, -0.05);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xe8d8e0, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(0.6, 2, 1.4);
    scene.add(sun, machineInside());
    claw = makeClaw();
    claw.g.position.y = TOP;
    scene.add(claw.g);
    shadow = new THREE.Mesh(new THREE.CircleGeometry(0.07, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5a3a5a, transparent: true, opacity: 0.5, depthWrite: false }));
    shadow.position.y = 0.012;
    scene.add(shadow);
    dollGroup = new THREE.Group();
    scene.add(dollGroup);
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function placeDolls(lay) {
    for (const m of dollGroup.children) m.geometry.dispose();
    dollGroup.clear();
    g.dolls = lay.map(([id, x, z, ry], i) => { const m = dollMesh(id, ry); m.position.set(x, 0, z); dollGroup.add(m); return m; });
  }
  const isOpen = () => !root.classList.contains('hidden');
  function show(on) {
    root.classList.toggle('hidden', !on);
    setInput(!on);
    keys.clear(); padHeld.clear();
    if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }
  // 서버가 판을 열어 줌: [기계 번호, 배치, 레벨]
  function start(m, lay) {
    if (!renderer) setup();
    g = { m, lay, dolls: [], x: 0.25, z: -0.1, left: CLAW_TIME, st: 'aim', t: 0, len: REST, open: 0.15, res: null, held: -1, off: [0, 0], falls: [], from: null };
    placeDolls(lay);
    msg.textContent = '';
    msg.className = 'claw-msg';
    $('.claw-drop').classList.remove('hidden');
    $('.claw-after').classList.add('hidden');
    $('.claw-pad').classList.remove('off');
    show(true);
  }
  function drop() {
    if (!g || g.st !== 'aim') return;
    g.st = 'down'; g.t = 0;
    send('clawDrop', [Math.round(g.x * 1000) / 1000, Math.round(g.z * 1000) / 1000]);
    $('.claw-drop').classList.add('hidden');
    $('.claw-pad').classList.add('off');
  }
  function result(res) { if (g && !g.res) g.res = res; }
  function finish() {
    const r = g.res;
    g.st = 'done';
    placeDolls(r.lay);
    const name = r.name || DOLL_BY_ID[r.id]?.name || '';
    msg.className = `claw-msg ${r.r === 'win' ? 'win' : 'miss'}`;
    msg.innerHTML = r.r === 'win'
      ? `${houseSvg(r.id) ?? ''}<b>${esc(name)}</b>${r.lucky ? ' 떨어지다가 구멍에 쏙!' : ''} 뽑았어요!<small>${DOLL_RARITY[DOLL_BY_ID[r.id]?.rarity]?.name ?? ''} · 가방에 넣었어요${r.n === 1 ? ' · 도감에 새로 올렸어요' : ` · ${r.n}번째`}</small>`
      : r.r === 'miss' ? '집게가 허공을 잡았어요<small>그림자를 인형 한가운데에 맞춰 봐요</small>'
        : r.r === 'lift' ? `아깝다! ${esc(name)}가 들자마자 미끄러졌어요<small>가운데를 잡을수록 꽉 잡혀요</small>`
          : `아깝다! ${esc(name)}를 옮기다 떨어뜨렸어요<small>조금만 더 가운데였으면…</small>`;
    $('.claw-after').classList.remove('hidden');
  }
  function quit() {
    if (g && g.st === 'aim') drop(); // 돈은 냈으니 그 자리에서 내린다
    if (g && g.st !== 'done') return; // 집게가 움직이는 동안은 기다린다
    g = null;
    show(false);
  }
  const fall = (i, to) => { const m = g.dolls[i]; if (m) g.falls.push({ m, from: m.position.clone(), to, t: 0 }); };
  const ease = (t) => t * t * (3 - 2 * t);
  function step(dt) {
    if (!g) return;
    const tip = () => [claw.g.position.x, TOP - g.len, claw.g.position.z];
    if (g.st === 'aim') {
      let dx = 0, dz = 0;
      const on = (k) => keys.has(k) || padHeld.has(k);
      if (on('left')) dx -= 1; if (on('right')) dx += 1; if (on('up')) dz -= 1; if (on('down')) dz += 1;
      g.x = Math.max(-CLAW_MOVE.x, Math.min(CLAW_MOVE.x, g.x + dx * SPEED * dt));
      g.z = Math.max(-CLAW_MOVE.z, Math.min(CLAW_MOVE.z, g.z + dz * SPEED * dt));
      g.left -= dt;
      timeEl.textContent = `${Math.max(0, Math.ceil(g.left))}초`;
      if (g.left <= 0) drop();
    } else timeEl.textContent = '';
    if (g.st === 'aim' || g.st === 'down' || g.st === 'close' || g.st === 'up') { claw.g.position.x = g.x; claw.g.position.z = g.z; }
    g.t += dt;
    if (g.st === 'down') { g.open = Math.min(0.75, g.open + dt * 2); g.len = REST + (DOWN - REST) * ease(Math.min(1, g.t / 1.1)); if (g.t >= 1.1) { g.st = 'close'; g.t = 0; } }
    else if (g.st === 'close') {
      if (g.res && g.res.r !== 'miss' && g.held < 0 && g.dolls[g.res.i]) { // 잡음: 인형이 집게 가운데로 조금씩 끌려온다
        g.held = g.res.i;
        const p = g.dolls[g.held].position;
        g.off = [p.x - g.x, p.z - g.z];
      }
      g.open = Math.max(g.held >= 0 ? 0.22 : 0, 0.75 - (g.t / 0.45) * 0.75);
      if (g.t >= 0.45 && g.res) { g.st = 'up'; g.t = 0; }
    } else if (g.st === 'up') {
      g.len = DOWN - (DOWN - REST) * ease(Math.min(1, g.t / 1.0));
      if (g.res.r === 'lift' && g.held >= 0 && g.t > 0.35) { fall(g.held, new THREE.Vector3(g.res.at[0], 0, g.res.at[1])); g.held = -1; g.open = 0.05; }
      if (g.t >= 1.0) { g.st = 'move'; g.t = 0; g.from = [g.x, g.z]; }
    } else if (g.st === 'move') {
      const k = ease(Math.min(1, g.t / 1.3));
      claw.g.position.x = g.from[0] + (CHUTE_AT[0] - g.from[0]) * k;
      claw.g.position.z = g.from[1] + (CHUTE_AT[1] - g.from[1]) * k;
      if (g.res.r === 'carry' && g.held >= 0 && k >= g.res.k) { fall(g.held, new THREE.Vector3(g.res.at[0], 0, g.res.at[1])); g.held = -1; g.open = 0.05; }
      if (g.t >= 1.3) { g.st = 'open'; g.t = 0; }
    } else if (g.st === 'open') {
      g.open = Math.min(0.75, g.open + dt * 2);
      if (g.held >= 0) { fall(g.held, new THREE.Vector3(CHUTE_AT[0], -0.35, CHUTE_AT[1])); g.held = -1; }
      if (g.t >= 0.9 && !g.falls.length) finish();
    }
    // 잡은 인형은 집게 아래에 매달려 간다
    if (g.held >= 0 && g.dolls[g.held]) {
      const [x, y, z] = tip(), f = Math.exp(-dt * 5);
      g.off = [g.off[0] * f, g.off[1] * f];
      g.dolls[g.held].position.set(x + g.off[0], Math.max(0, y + HOLD_Y), z + g.off[1]);
    }
    // 떨어지는 인형: 아래로 가속 · 바닥에 닿으면 살짝 튐 (구멍으로 떨어진 것은 사라짐)
    for (const f of g.falls) {
      f.t += dt;
      const k = Math.min(1, f.t / 0.5);
      f.m.position.x = f.from.x + (f.to.x - f.from.x) * k;
      f.m.position.z = f.from.z + (f.to.z - f.from.z) * k;
      f.m.position.y = f.from.y + (f.to.y - f.from.y) * k * k + (k === 1 ? Math.max(0, Math.sin(Math.min(1, (f.t - 0.5) / 0.25) * Math.PI)) * 0.03 : 0);
      if (f.to.y < 0 && k === 1) f.m.visible = false;
    }
    g.falls = g.falls.filter((f) => f.t < 0.8);
    // 집게 그리기: 줄 길이 · 몸 높이 · 발 벌림 · 바닥 그림자
    claw.cable.scale.y = g.len;
    claw.head.position.y = -g.len;
    for (const p of claw.prongs) p.rotation.x = -g.open * 0.9;
    claw.bar.position.set(0, 0, -claw.g.position.z); // 가로 막대는 늘 기계 앞뒤를 가로지른다
    shadow.position.x = claw.g.position.x;
    shadow.position.z = claw.g.position.z;
    shadow.visible = g.st === 'aim' || g.st === 'down';
  }
  function loop(now) {
    raf = 0;
    if (!isOpen()) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    resize();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }
  const KEY = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
  window.addEventListener('keydown', (e) => {
    if (!isOpen()) return;
    e.stopPropagation(); // 창이 떠 있는 동안 다른 단축키(가방·도감 …)는 받지 않는다
    if (KEY[e.code]) { keys.add(KEY[e.code]); e.preventDefault(); e.stopPropagation(); return; }
    if (e.code === 'KeyX' || e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      if (g?.st === 'aim') drop();
      else if (g?.st === 'done' && e.code !== 'Space') again();
      return;
    }
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); quit(); }
  }, true);
  window.addEventListener('keyup', (e) => { if (KEY[e.code]) keys.delete(KEY[e.code]); }, true);
  window.addEventListener('blur', () => keys.clear());
  for (const b of root.querySelectorAll('.claw-pad button')) {
    const d = b.dataset.d;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); padHeld.add(d); b.setPointerCapture?.(e.pointerId); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => padHeld.delete(d));
  }
  function again() { if (g?.st === 'done') send('clawStart', g.m); }
  $('.claw-drop').onclick = drop;
  $('.claw-again').onclick = again;
  $('.claw-quit').onclick = quit;
  $('.claw-x').onclick = quit;
  return { start, result, open: isOpen, close: quit };
}
