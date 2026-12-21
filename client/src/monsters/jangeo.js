// 찌릿 장어: 안개 늪 안개 수렁(Lv33~)의 길쭉한 전기뱀장어. 진흙에서 S 자로 몸을 세우고, 양 옆구리를 따라 노란 번개 줄무늬가 빛난다
// 몸은 이음새 없는 한 덩어리 관(마디를 따라 매 프레임 다시 휨) · 등에서 꼬리 끝까지 이어지는 긴 지느러미 · 이마에 번개 무늬
// 몸을 물결치며 스르르 다닌다. 특기: 온몸이 번쩍번쩍 찌릿 · 공격: 몸을 뒤로 감았다 앞으로 확 물기 (0.47초에 닿음)
// 스킬 '찌릿 고리': 똬리 틀듯 웅크려 부르르 전기를 모았다가 몸을 쫙 펴며 사방으로 번쩍 (1.1초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, lerp, wobble, bounce, outBack } from './forestkit.js';
import { angerPulse } from './anger.js';

export const JANGEO_MOTIONS = {
  walk: { label: '걷기 (스르르)', loop: true },
  zap: { label: '찌릿찌릿 번쩍', dur: 2.4 },
  attack: { label: '공격 (확 물기)', dur: 1.4 },
  skill: { label: '스킬 (찌릿 고리)', dur: 2.5 }, // 닿는 순간 1.1초 (monskill.js SKILL_HIT)
};

const TOP = 0.13;
const N = 9; // 몸 마디 수 (꼬리 → 머리): 몸 관이 지나는 자리
const HEAD = { c: [0, 0.001, 0.006], r: [0.0175, 0.0155, 0.023] }; // 머리: 위아래로 살짝 납작하고 앞으로 길쭉
const NR = 72, NA = 36; // 몸 관: 길이 방향 고리 수 · 둘레 칸 수
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ss = (x, a, b) => smooth(clamp01((x - a) / (b - a)));
// 몸 굵기 (t: 0 꼬리 끝 → 1 머리): 꼬리는 가늘게 뾰족, 머리 쪽으로 굵어짐
const radius = (t) => lerp(0.0016, 0.0148, smooth(clamp01(t * 1.25)) ** 0.8);

export function createJangeo({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '찌릿 장어', motions: JANGEO_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, hooks } = C;
  const c3 = (h) => new THREE.Color(h);
  const BACK = c3('#1f3a4a'), SIDE = c3('#386b7c'), BELLY = c3('#f0dc96'), BOLT = c3('#ffd23f');

  // 번개 줄무늬만 스스로 빛나게: 꼭짓점마다 'zap'(0~1) 을 두고, 셰이더에서 그만큼 노랗게 빛을 더함
  const glowU = { value: 0.3 };
  const glowMat = (opts) => {
    const m = new THREE.MeshStandardMaterial(opts);
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uZap = glowU;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float zap;\nvarying float vZap;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZap = zap;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uZap;\nvarying float vZap;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.78, 0.15) * vZap * uZap;');
    };
    m.customProgramCacheKey = () => 'jangeo-zap';
    m.userData.paint = true; // 만화풍 재질(toon.js)로 바뀔 때도 이 셰이더 손질을 함께 옮김
    return m;
  };
  const SKIN = glowMat({ color: '#ffffff', roughness: 0.55, vertexColors: true });
  // 몸 관: 번개 줄을 꼭짓점 색이 아니라 화면 점마다 그려서 가장자리가 계단지지 않고 매끈하게
  const BODY = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, vertexColors: true });
  BODY.onBeforeCompile = (sh) => {
    sh.uniforms.uZap = glowU;
    sh.uniforms.uBolt = { value: BOLT };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 bodyUV;\nvarying vec2 vUV;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUV = bodyUV;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uZap;\nuniform vec3 uBolt;\nvarying vec2 vUV;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float tri = 2.0 * abs(fract(vUV.x * 4.2 + 0.25) - 0.5) * 2.0 - 1.0;
        float zig = 0.38 * tri + 0.12;
        float bolt = (1.0 - smoothstep(0.17, 0.22, abs(vUV.y - zig))) * smoothstep(0.1, 0.18, vUV.x) * (1.0 - smoothstep(0.86, 0.93, vUV.x));
        diffuseColor.rgb = mix(diffuseColor.rgb, uBolt, bolt);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.78, 0.15) * bolt * uZap;');
  };
  BODY.customProgramCacheKey = () => 'jangeo-body';
  BODY.userData.paint = true; // 만화풍 재질로 바뀔 때도 번개 줄을 함께 옮김

  // ── 몸 관: 둘레 색 (등 짙은 청록 → 옆 청록 → 배 크림색) + 양 옆구리의 지그재그 번개 줄 ──
  const bodyGeo = new THREE.BufferGeometry();
  {
    const col = new Float32Array((NR + 1) * NA * 3), uv = new Float32Array((NR + 1) * NA * 2), idx = [], c = new THREE.Color();
    for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) {
      const t = i / NR, a = (j / NA) * PI * 2; // a: 0 오른쪽 옆 · π/2 등 · π 왼쪽 옆 · 3π/2 배
      const up = Math.sin(a); // 1 등 · −1 배
      c.copy(SIDE).lerp(BACK, ss(up, 0.15, 0.85)).lerp(BELLY, ss(-up, 0.86, 0.97)); // 배는 가운데 좁은 띠만 크림색
      // 번개 줄 자리: 길이(t)와 옆구리 기준 높이각(양쪽 같게)을 넘겨 셰이더에서 지그재그를 그림
      const side = Math.atan2(up, Math.abs(Math.cos(a)));
      col.set([c.r, c.g, c.b], (i * NA + j) * 3);
      uv.set([t, side], (i * NA + j) * 2);
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
      const a = i * NA + j, b = i * NA + ((j + 1) % NA);
      idx.push(a, a + NA, b, b, a + NA, b + NA); // 겉면이 바깥을 보게
    }
    bodyGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NR + 1) * NA * 3), 3));
    bodyGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    bodyGeo.setAttribute('bodyUV', new THREE.BufferAttribute(uv, 2));
    bodyGeo.setIndex(idx);
  }
  const body = add(bodyGeo, BODY, core, '몸', 0.0016);
  body.userData.outlineGeometry = bodyGeo; // 외곽선도 같은 관을 써서 함께 휨
  body.frustumCulled = false;

  // ── 등지느러미: 몸 가운데쯤부터 꼬리 끝까지 등을 따라 이어지고, 꼬리 끝을 돌아 배 쪽 뒷지느러미로 (한 장의 띠) ──
  const FIN_FROM = 0.9; // 등지느러미가 시작하는 자리 (t): 머리 바로 뒤
  const finRows = []; // [고리 번호 i, 등(+1)/배(−1)/꼬리 끝 둘레(0), 높이, 꼬리 끝 둘레 각도]
  const FIN_D = 0.0125, FIN_V = 0.0055; // 등·배 지느러미의 가장 높은 곳
  // 등지느러미: 몸통 쪽에서 가장 높고, 꼬리로 갈수록 낮아져 꼬리 끝에서 뾰족하게 모임
  for (let i = Math.round(FIN_FROM * NR); i >= 1; i--) { const t = i / NR; finRows.push([i, 1, FIN_D * ss(FIN_FROM - t, 0, 0.07) * ss(t, 0, 0.55) ** 0.8, 0]); }
  for (let k = 0; k <= 4; k++) finRows.push([0, 0, 0, (k / 4) * PI]); // 꼬리 끝: 등에서 배로 이어 닫음 (높이 0)
  // 배 지느러미: 꼬리 쪽 아래에 낮게, 가운데가 가장 높고 양 끝으로 작아짐
  for (let i = 1; i <= Math.round(0.4 * NR); i++) { const t = i / NR; finRows.push([i, -1, FIN_V * (1 - ss(t, 0.22, 0.4)) * ss(t, 0, 0.18), 0]); }
  const finGeo = new THREE.BufferGeometry();
  {
    const n = finRows.length, col = new Float32Array(n * 2 * 3), idx = [];
    const BASE = c3('#25495b'), EDGE = c3('#74c4cd'); // 등 빛깔에서 끝으로 갈수록 맑은 물빛
    for (let k = 0; k < n; k++) { col.set([BASE.r, BASE.g, BASE.b], k * 6); col.set([EDGE.r, EDGE.g, EDGE.b], k * 6 + 3); }
    for (let k = 0; k < n - 1; k++) { const a = k * 2, b = a + 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    finGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    finGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    finGeo.setIndex(idx);
  }
  const fin = add(finGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, emissive: '#0c1a20' }), core, '지느러미', 0.0009);
  fin.userData.outlineGeometry = finGeo; // 가장자리 선도 함께 휨
  fin.frustumCulled = false;

  // 마디: 몸 관이 지나는 자리 (보이지 않는 묶음). 맨 앞 마디에 머리를 붙임
  const segs = [];
  for (let i = 0; i < N; i++) {
    const g = new THREE.Group();
    g.rotation.order = 'YXZ'; // 좌우로 돌고 나서 위아래로 숙임
    core.add(g);
    segs.push({ g, r: radius(0.12 + 0.88 * (i / (N - 1))) });
  }
  const head = segs[N - 1].g;

  // ── 머리: 둥글넓적한 머리 · 큰 눈 · 넓은 입 · 이마의 번개 무늬 · 볼 옆 작은 가슴지느러미 ──
  {
    const g = new THREE.SphereGeometry(1, 28, 20).scale(...HEAD.r).translate(...HEAD.c);
    const P = g.attributes.position, col = new Float32Array(P.count * 3), zap = new Float32Array(P.count), c = new THREE.Color();
    for (let k = 0; k < P.count; k++) {
      const ny = (P.getY(k) - HEAD.c[1]) / HEAD.r[1], nz = (P.getZ(k) - HEAD.c[2]) / HEAD.r[2], nx = (P.getX(k) - HEAD.c[0]) / HEAD.r[0];
      c.copy(SIDE).lerp(BACK, ss(ny, 0.0, 0.8)).lerp(BELLY, ss(-ny, 0.15, 0.6));
      // 이마의 번개: 정수리에서 뒤로 짧은 지그재그 한 획 (위에서 내려다보면 번개 모양)
      const bz = -nz; // 0 정수리 가운데 → 1 뒤통수
      const zig = bz < 0.25 ? -0.28 + bz * 2.4 : bz < 0.45 ? 0.32 - (bz - 0.25) * 2.6 : -0.2 + (bz - 0.45) * 1.6;
      const on = ny > 0.45 ? (1 - ss(Math.abs(nx - zig), 0.07, 0.13)) * ss(bz, -0.15, -0.02) * (1 - ss(bz, 0.72, 0.85)) : 0;
      c.lerp(BOLT, on);
      col.set([c.r, c.g, c.b], k * 3);
      zap[k] = on;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('zap', new THREE.BufferAttribute(zap, 1));
    add(g, SKIN, head, '머리', 0.0016);
  }
  C.makeFace({ parent: head, ...HEAD }, { eye: 0.0125, gap: 0.0088, y: 0.0045, mouth: 'wide', mouthY: -0.006, mouthW: 0.02, mouthH: 0.017, blush: [0.0125, -0.0015, 0.0075], sclera: 1.12 });
  const PEC = new THREE.MeshStandardMaterial({ color: '#e9c24a', roughness: 0.5, side: THREE.DoubleSide });
  const pecs = [-1, 1].map((s) => { // 가슴지느러미: 볼 뒤 옆에 붙은 작은 부채 (살랑살랑)
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.quadraticCurveTo(0.004, 0.0075, 0.0095, 0.0045);
    sh.quadraticCurveTo(0.0105, 0.0005, 0.0085, -0.003);
    sh.quadraticCurveTo(0.004, -0.004, 0, 0);
    const piv = new THREE.Group();
    piv.position.set(s * HEAD.r[0] * 0.82, -0.004, -0.011);
    head.add(piv);
    const f = add(new THREE.ShapeGeometry(sh, 6), PEC, piv, '가슴지느러미', 0.0007);
    f.rotation.set(0, s < 0 ? PI + 0.5 : -0.5, 0);
    return piv;
  });

  hooks.lie = 0.016;
  hooks.topY = TOP;
  hooks.sweatAt = [0.02, 0.11, 0.03];
  hooks.breath = 2.6;

  // ── 전격 (반딧불이·전격술사 번개 줄기처럼): 꺾인 번개 가닥 = 흰노랑 심 + 노란 빛 테두리 + 번진 빛 + 끝의 빛 방울 ──
  // 0.045초마다 모양을 새로 뽑아 지글지글, 깜빡이다 사라짐. 점은 모두 core 기준 자리
  const ARC_CORE = new THREE.MeshBasicMaterial({ color: '#fffbd6', transparent: true, depthWrite: false, toneMapped: false });
  const ARC_HALO = new THREE.MeshBasicMaterial({ color: '#ffc21a', transparent: true, opacity: 0.75, depthWrite: false });
  const ARC_GLOW = new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.25, depthWrite: false });
  if (!createJangeo.arcTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.35, 'rgba(255,214,60,0.6)'); gr.addColorStop(1, 'rgba(255,190,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    createJangeo.arcTex = new THREE.CanvasTexture(cv);
  }
  const arcs = [];
  const _v = new THREE.Vector3(), _w = new THREE.Vector3();
  function arcShape(a) {
    const n = 4 + Math.floor(Math.random() * 2 + a.len * 40), len = a.from.distanceTo(a.to), jag = len * 0.35;
    const pts = [a.from.clone()];
    for (let k = 1; k < n; k++) pts.push(a.from.clone().lerp(a.to, k / n).add(_v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(jag)));
    pts.push(a.to.clone());
    const path = new THREE.CurvePath();
    for (let k = 0; k < pts.length - 1; k++) path.add(new THREE.LineCurve3(pts[k], pts[k + 1]));
    a.core.geometry.dispose(); a.halo.geometry.dispose(); a.glow.geometry.dispose();
    a.core.geometry = new THREE.TubeGeometry(path, pts.length * 2, 0.0008 * a.w, 4, false);
    a.halo.geometry = new THREE.TubeGeometry(path, pts.length * 2, 0.0022 * a.w, 5, false);
    a.glow.geometry = new THREE.TubeGeometry(path, pts.length * 2, 0.0045 * a.w, 5, false);
    a.dot.position.copy(a.to); a.dot.scale.setScalar(0.014 * a.w * (0.8 + Math.random() * 0.4));
  }
  // from → to 한 가닥
  function arc(from, to, { life = 0.3, w = 1, delay = 0 } = {}) {
    const core = new THREE.Mesh(new THREE.BufferGeometry(), ARC_CORE.clone());
    const halo = new THREE.Mesh(new THREE.BufferGeometry(), ARC_HALO.clone());
    const glow = new THREE.Mesh(new THREE.BufferGeometry(), ARC_GLOW.clone());
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: createJangeo.arcTex, transparent: true, depthWrite: false }));
    [glow, halo, core, dot].forEach((m, k) => { m.userData.noOutline = true; m.userData.glow = true; m.userData.noBatch = true; m.castShadow = false; m.frustumCulled = false; m.renderOrder = 3 + k; core_.add(m); });
    arcs.push({ core, halo, glow, dot, from: from.clone(), to: to.clone(), len: from.distanceTo(to), w, t: -delay - Math.random() * 0.06, life, next: 0 });
  }
  const core_ = core;
  // c 에서 사방으로 n 가닥 (len 길이 · flat 클수록 옆으로 눕힘 · dir 이 있으면 그쪽으로 모음)
  function zap(c, n, len, { life = 0.3, w = 1, flat = 0.5, delay = 0, dir = null, spread = 1 } = {}) {
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * PI * 2 + Math.random() * 0.8;
      _w.set(Math.cos(ang), (Math.random() * 2 - 1) * (1 - flat), Math.sin(ang)).normalize();
      if (dir) _w.multiplyScalar(spread).add(dir).normalize();
      arc(c.clone().addScaledVector(_w, 0.006), c.clone().addScaledVector(_w, len * (0.6 + Math.random() * 0.6)), { life, w, delay });
    }
  }
  function arcTick(dt) {
    for (let i = arcs.length - 1; i >= 0; i--) {
      const a = arcs[i];
      a.t += dt;
      const on = a.t >= 0;
      a.core.visible = a.halo.visible = a.glow.visible = a.dot.visible = on && Math.random() > 0.12; // 깜빡깜빡
      if (!on) continue;
      if ((a.next -= dt) <= 0) { arcShape(a); a.next = 0.045; }
      const f = Math.max(0, 1 - a.t / a.life);
      a.core.material.opacity = f * 0.99; a.halo.material.opacity = f * 0.75; a.glow.material.opacity = f * 0.25; a.dot.material.opacity = f;
      if (a.t >= a.life) {
        for (const m of [a.core, a.halo, a.glow, a.dot]) { core_.remove(m); if (!m.isSprite) m.geometry.dispose(); m.material.dispose(); }
        arcs.splice(i, 1);
      }
    }
  }
  // 몸 위 자리 (core 기준): 마디 i (0 꼬리 쪽 ~ N-1 머리), 겉면에서 살짝 바깥
  const onBody = (i, out = 1) => { const g = segs[Math.max(0, Math.min(N - 1, i))]; return g.g.position.clone().add(_v.set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).normalize().multiplyScalar(g.r * out)); };
  // 머리 앞 (입) 자리와 바라보는 쪽 (core 기준)
  const mouth = (fwd = 0.026) => { head.updateWorldMatrix(true, false); core.updateWorldMatrix(true, false); return core.worldToLocal(head.localToWorld(new THREE.Vector3(0, -0.003, fwd))); };
  const headDir = () => mouth(0.05).sub(mouth(0.02)).normalize();
  // 몸을 따라 번개 줄기가 타고 흐름: 마디 a → b 사이를 몇 가닥
  const crawl = (a, b, opts) => arc(onBody(a), onBody(b), opts);
  hooks.hitFx = () => { zap(segs[5].g.position, 4, 0.03, { life: 0.22 }); crawl(3, 6, { life: 0.2, w: 0.8 }); };
  hooks.dieFx = () => { zap(segs[5].g.position, 6, 0.045, { life: 0.4, w: 1.1 }); zap(head.position, 3, 0.03, { life: 0.3, delay: 0.5, w: 0.6 }); };
  let idleZap = 1.2, zapT = 0;

  hooks.pose = (P, { state, u, t, dt, once }) => {
    P.wave = t * 2; P.amp = 0.35; P.rise = 1; P.reach = 0; P.glow = 0.3 + 0.2 * Math.sin(t * 5); // 물결 위상 · 크기 · 세운 정도 · 앞으로 뻗음 · 번개 빛
    P.twist = 5; P.shiver = 0; P.coil = 0; P.nod = 0; P.bob = 0; // 몸 굽이 촘촘함(클수록 S 가 여러 번) · 부르르 떨림
    if (state === 'idle' || state === 'walk') { // 평소에도 가끔 몸에서 잔 전기가 지직
      if ((idleZap -= dt) <= 0) { const i = 2 + Math.floor(Math.random() * 6); if (Math.random() < 0.5) crawl(i, i + 1 + Math.floor(Math.random() * 2), { life: 0.18, w: 0.6 }); else zap(onBody(i, 0.8), 1 + (Math.random() < 0.4), 0.02, { life: 0.16, w: 0.6 }); idleZap = 1.4 + Math.random() * 2; }
    }
    if (state === 'idle') return false;
    if (state === 'walk') { P.wave = u * 6; P.amp = 0.6; P.rise = 0.8; P.bob = 1; return true; } // bob: 일어선 몸이 위아래로도 굽이쳐 기어가는 느낌
    if (state === 'zap') {
      const on = seg(u, 0.3, 1.9);
      P.glow = on > 0 && on < 1 ? 0.6 + 0.6 * Math.abs(Math.sin(u * 30)) : P.glow;
      P.amp = 0.35 + (on > 0 && on < 1 ? 0.15 * Math.sin(u * 50) : 0);
      P.rise = 1 + 0.15 * Math.sin(on * PI);
      if (on > 0 && on < 1) { P.eyes = 'squint'; P.mouth = 'grit'; }
      if (on > 0 && on < 1 && (zapT -= dt) <= 0) { // 번쩍이는 동안 온몸에서 지글지글: 몸을 타고 흐르는 줄기 + 옆으로 튀는 가닥
        const i = 1 + Math.floor(Math.random() * 6);
        crawl(i, i + 2, { life: 0.22, w: 1 });
        zap(onBody(2 + Math.floor(Math.random() * 6)), 2, 0.035, { life: 0.2, w: 0.9 });
        zapT = 0.09 + Math.random() * 0.06;
      }
      if (once('s1', 0.6) || once('s2', 1.1) || once('s3', 1.6)) zap(head.position, 5, 0.04, { life: 0.3, w: 1.1, flat: 0.3 }); // 크게 번쩍할 때마다 머리 둘레로 팍
      if (u > 1.9) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') {
      const coil = smooth(seg(u, 0, 0.27));
      const go = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.75, 1.15));
      P.eyes = 'angry';
      P.mouth = u < 0.47 ? 'o' : 'grit';
      P.reach = (-0.6 * coil * (1 - go) + 1 * smooth(go)) * (1 - back);
      P.nod = (-0.35 * coil * (1 - go) + Math.sin(Math.min(1, seg(u, 0.3, 0.75)) * PI)) * (1 - back); // 감을 땐 머리를 젖혔다가, 뻗으며 콱 숙여 묾
      P.rise = 1 + 0.25 * coil * (1 - go);
      P.glow = 0.4 + 0.8 * go * (1 - back);
      if (once('coilz', 0.2)) { crawl(2, 5, { life: 0.25, w: 0.8 }); crawl(5, 8, { life: 0.25, w: 0.8, delay: 0.08 }); } // 감으며 몸에 전기를 모음
      if (once('bite', 0.47)) { const m = mouth(), d = headDir(); zap(m, 5, 0.06, { life: 0.35, w: 1.3, dir: d, spread: 0.7 }); zap(m, 4, 0.03, { life: 0.3, w: 0.9 }); } // 무는 순간 입 앞으로 번개가 팍
      return true;
    }
    if (state === 'skill') {
      // 찌릿 고리: 똬리 틀듯 굽이를 촘촘히 감고 낮게 웅크려 부르르 (번개 빛이 점점 세짐) → 1.1초에 몸을 쫙 펴며 사방으로 번쩍 → 남은 찌릿함에 잔떨림, 제자리
      const HIT = 1.1;
      const coil = smooth(seg(u, 0, 0.4)) * (1 - smooth(seg(u, HIT - 0.06, HIT + 0.16))); // 감기 → 닿는 순간 풀림 (번개와 함께 확, 그래도 한 장면에 튀지 않게)
      const charge = smooth(seg(u, 0.3, HIT)) * (u < HIT ? 1 : 0);
      const k = u - HIT;
      const open = u < HIT ? 0 : Math.exp(-3 * k) * smooth(seg(k, 0, 0.06)); // 쫙 편 정도 (잦아들며 제자리로)
      const back = smooth(seg(u, HIT + 0.5, 2.3));
      P.coil = coil; // 똬리: 꼬리 쪽을 땅에 둥글게 말고 머리는 그 가운데서 낮게 세움 (apply)
      P.wave = lerp(1.2, t * 2, back);
      P.amp = lerp(0.35 - 0.3 * open, 0.35, back);
      P.rise = 1 + 0.12 * open;
      P.reach = -0.3 * coil + 0.3 * open; // 펼 때 앞으로도 조금 뻗어야 머리가 옆으로 돌지 않음
      P.shiver = u < HIT ? smooth(seg(u, 0.35, 0.55)) * (0.4 + 0.6 * charge) : 0.7 * Math.exp(-2.5 * k) * (1 - back);
      P.glow = u < HIT ? 0.4 + 1.0 * charge * (0.7 + 0.3 * Math.abs(Math.sin(u * 40))) : lerp(0.4 + 1.8 * Math.exp(-4 * k) + 0.4 * Math.abs(Math.sin(u * 35)) * Math.exp(-2 * k), P.glow, back);
      P.eyes = u < HIT ? 'squint' : u < HIT + 0.7 ? 'wide' : 'open';
      P.mouth = u < HIT ? 'grit' : u < HIT + 0.9 ? 'wavy' : 'smile';
      if (u > 0.35 && u < HIT && (zapT -= dt) <= 0) { // 모으는 동안 감은 몸을 따라 지글지글 (점점 잦고 굵게)
        const i = Math.floor(Math.random() * 6);
        crawl(i, i + 2 + Math.floor(Math.random() * 2), { life: 0.18, w: 0.6 + 0.6 * charge });
        if (Math.random() < charge) zap(onBody(1 + Math.floor(Math.random() * 7)), 1, 0.025, { life: 0.15, w: 0.7 });
        zapT = 0.13 - 0.08 * charge;
      }
      if (once('ring', HIT)) { // 쫙 펴며 사방으로 번쩍: 몸 곳곳에서 바닥 쪽으로 넓게 뻗는 긴 번개
        for (const i of [1, 3, 5, 7]) zap(segs[i].g.position, 4, 0.09, { life: 0.45, w: 1.5, flat: 0.85 });
        zap(head.position, 5, 0.07, { life: 0.4, w: 1.3, flat: 0.6 });
        for (const i of [2, 4, 6]) zap(segs[i].g.position, 3, 0.06, { life: 0.35, w: 1.1, flat: 0.8, delay: 0.12 });
      }
      if (u > HIT + 0.15 && u < HIT + 0.9 && (zapT -= dt) <= 0) { const i = 1 + Math.floor(Math.random() * 6); crawl(i, i + 2, { life: 0.16, w: 0.7 }); zapT = 0.12 + Math.random() * 0.1; } // 남은 찌릿함
      return true;
    }
    if (state === 'notice') {
      // 깜짝: 몸을 꼿꼿이 쭉 세우며 머리를 쳐들고, 몸에서 찌릿 한 번 (긴 몸이라 폴짝 뛰지 않음)
      const up = outBack(seg(u, 0.05, 0.3)) * (1 - smooth(seg(u, 1.0, 1.35)));
      P.rise = 1 + 0.18 * up;
      P.amp = 0.35 * (1 - 0.7 * up);
      P.nod = -0.35 * up;
      P.glow = 0.3 + 0.6 * up * Math.exp(-3 * Math.max(0, u - 0.2));
      if (once('spark', 0.12)) { crawl(2, 7, { life: 0.22, w: 0.8 }); zap(head.position, 3, 0.03, { life: 0.22, w: 0.8, flat: 0.2 }); }
      P.eyeS = 1 + 0.35 * up;
      P.blink = 1;
      P.mouth = 'o';
      P.bang = u < 0.08 ? 0 : u < 1.0 ? outBack(seg(u, 0.08, 0.28)) : 1 - seg(u, 1.0, 1.3);
      P.perk = up;
      return true;
    }
    if (state === 'angry') {
      // 성남: 머리를 낮추고 몸을 부르르 떨며 번개 줄이 번쩍번쩍, 몸 곳곳에서 지직 (몸은 살짝만 붉게)
      const on = smooth(seg(u, 0.08, 0.22)) * (1 - smooth(seg(u, 0.85, 1.05)));
      P.rise = 1 - 0.12 * on;
      P.reach = -0.25 * on;
      P.nod = 0.25 * on;
      P.shiver = on;
      P.amp = 0.35 + 0.15 * on * Math.sin(u * 40);
      P.glow = 0.3 + on * (0.6 + 0.5 * Math.abs(Math.sin(u * 28)));
      if (on > 0.5 && (zapT -= dt) <= 0) { const i = 1 + Math.floor(Math.random() * 6); crawl(i, i + 2, { life: 0.18, w: 0.8 }); zapT = 0.12 + Math.random() * 0.08; }
      P.eyes = 'angry';
      P.blink = 1;
      P.mouth = 'grit';
      P.anger = angerPulse(u - 0.12, t);
      P.red = 0.15 * on;
      P.perk = on;
      return true;
    }
    if (state === 'hit') {
      // 맞음: 머리가 뒤로 휙 젖혀지고 몸이 물결치듯 휘청, 찌직 (몸 전체가 뒤로 넘어가지 않게)
      if (once('fx', 0)) hooks.hitFx();
      const w = wobble(u, 6, 22);
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      P.nod = -0.6 * Math.exp(-6 * u);
      P.reach = -0.35 * Math.exp(-5 * u);
      P.wave = t * 2 + 3 * w;
      P.amp = 0.35 + 0.5 * Math.abs(w);
      P.shiver = 0.6 * Math.exp(-4 * u);
      P.eyes = u < 0.6 ? 'squint' : 'open';
      P.mouth = u < 0.5 ? 'o' : 'frown';
      return true;
    }
    if (state === 'die') {
      // 쓰러짐: 부르르 떨며 비틀 → 몸이 스르르 무너져 땅에 길게 뻗고 살짝 배를 보이며 뒤집힘 · 찌직, 마지막으로 피식 → 펑
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const fall = smooth(seg(u, 0.2, 0.6));
      P.shiver = (1 - seg(u, 0, 0.35)) * 0.8;
      P.wave = t * 2 + 2 * seg(u, 0, 0.6);
      P.amp = 0.35 + 0.3 * Math.sin(seg(u, 0, 0.5) * PI);
      P.nod = 0.4 * fall;
      P.limp = fall;
      P.rz = 0.45 * smooth(seg(u, 0.5, 0.75)) - 0.05 * bounce(u - 0.6, 7, 20); // 살짝 배를 보이며 뒤집힘
      P.glow = 0.3 * (1 - fall) + 0.5 * Math.exp(-8 * Math.abs(u - 0.55));
      P.eyes = u < 0.3 ? 'squint' : 'dead';
      P.mouth = 'wavy';
      P.blink = 1;
      if (once('dz2', 0.55)) crawl(2, 6, { life: 0.25, w: 0.6 });
      if (once('dz3', 0.9)) zap(head.position, 2, 0.02, { life: 0.2, w: 0.5 });
      if (u > 1.25) P.show = u < 1.4 ? 1 + 0.12 * seg(u, 1.25, 1.4) : 1.12 * (1 - smooth(seg(u, 1.4, 1.52)));
      if (once('puff', 1.4)) { C.poof(core, 0.03); hooks.dieFx(); }
      return true;
    }
    return false;
  };

  // ── 몸 관 다시 휘기: 마디 자리 + 꼬리 끝을 잇는 매끈한 곡선을 따라 고리를 놓음 (고리 방향은 앞 고리에서 이어받아 비틀리지 않게) ──
  const pts = Array.from({ length: N + 1 }, () => new THREE.Vector3());
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _back = new THREE.Vector3();
  const ringP = Array.from({ length: NR + 1 }, () => new THREE.Vector3());
  const ringN = Array.from({ length: NR + 1 }, () => new THREE.Vector3());
  const ringB = Array.from({ length: NR + 1 }, () => new THREE.Vector3());
  const ringR = new Float32Array(NR + 1);
  let coilNow = 0;
  const bend = (time, glow) => {
    for (let i = 0; i < N; i++) pts[i + 1].copy(segs[i].g.position);
    pts[0].copy(pts[1]).sub(pts[2]).multiplyScalar(0.9 * (1 - 0.75 * coilNow)).add(pts[1]); // 꼬리 끝: 첫 마디 뒤로 조금 더 (똬리 땐 짧게: 곧게 삐져나오지 않게)
    if (coilNow > 0) { _v.set(-pts[1].x, 0, -0.02 - pts[1].z).normalize().multiplyScalar(0.007 * coilNow); pts[0].add(_v); } // 끝을 똬리 안쪽으로 살짝 휘어 감김
    pts[0].y = Math.max(0.0045, pts[0].y - 0.003); // 꼬리 끝은 땅 가까이 (배 쪽 지느러미가 땅에 묻히지 않을 만큼)
    curve.updateArcLengths();
    const P = bodyGeo.attributes.position;
    _n.set(0, 1, 0);
    for (let i = 0; i <= NR; i++) {
      const t = i / NR;
      curve.getPointAt(Math.min(t, 0.999), _p);
      curve.getTangentAt(Math.min(t, 0.999), _t);
      _n.addScaledVector(_t, -_n.dot(_t)).normalize(); // 등 방향: 앞 고리에서 이어받아 곡선에 수직으로 맞춤
      _b.crossVectors(_t, _n).normalize(); // 옆 방향
      let r = radius(t);
      if (t > 0.97) r *= 1 - 0.35 * ss(t, 0.97, 1); // 머리 속으로 살짝 오므라듦
      r *= Math.sqrt(clamp01(t / 0.035)); // 꼬리 끝은 한 점으로 둥글게 오므려 닫음 (열린 구멍이 보이지 않게)
      const rw = r * (0.86 + 0.1 * ss(t, 0.75, 1)), rh = r * 1.12; // 옆으로 살짝 납작 (뱀장어처럼) · 목은 머리처럼 둥글게
      ringP[i].copy(_p); ringN[i].copy(_n); ringB[i].copy(_b); ringR[i] = rh;
      for (let j = 0; j < NA; j++) {
        const a = (j / NA) * PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        P.setXYZ(i * NA + j, _p.x + _b.x * ca * rw + _n.x * sa * rh, _p.y + _b.y * ca * rw + _n.y * sa * rh, _p.z + _b.z * ca * rw + _n.z * sa * rh);
      }
    }
    P.needsUpdate = true;
    bodyGeo.computeVertexNormals();
    bodyGeo.computeBoundingSphere();
    // 지느러미: 등(배) 위에 서서, 끝자락이 물결처럼 살랑
    const F = finGeo.attributes.position;
    _back.copy(ringP[0]).sub(ringP[2]).normalize(); // 꼬리 끝에서 뒤쪽
    for (const [k, [i, s, h, th]] of finRows.entries()) {
      const p = ringP[i], b = ringB[i], base = ringR[i] * 0.85, flap = Math.sin(i * 0.45 - time * 7) * h * 0.25;
      if (s) _d.copy(ringN[i]).multiplyScalar(s);
      else _d.copy(ringN[0]).multiplyScalar(Math.cos(th)).addScaledVector(_back, Math.sin(th)); // 꼬리 끝 둘레: 등 → 뒤 → 배
      F.setXYZ(k * 2, p.x + _d.x * base, p.y + _d.y * base, p.z + _d.z * base);
      F.setXYZ(k * 2 + 1, p.x + _d.x * (base + h) + b.x * flap, p.y + _d.y * (base + h) + b.y * flap, p.z + _d.z * (base + h) + b.z * flap);
    }
    F.needsUpdate = true;
    finGeo.computeVertexNormals();
    glowU.value = glow;
  };

  // 선 자세의 마디 자리 (z, 높이): 꼬리 쪽은 땅에 눕고, 부드럽게 휘어 올라 곧추서고, 목 끝은 앞으로 살짝 숙임
  // 같은 마디 간격으로 이어 그려서 꺾임 없는 매끈한 S (비스듬한 막대나 꺾인 장화처럼 보이지 않게)
  const STAND = [];
  {
    const STEP = 0.0215;
    let z = -0.085, y = 0;
    STAND.push([z, y]);
    for (let i = 1; i < N; i++) {
      const kk = (i - 0.5) / (N - 1);
      const th = PI * 0.47 * smooth(seg(kk, 0.15, 0.72)) - 0.55 * smooth(seg(kk, 0.78, 1)); // 땅과 이룬 각
      z += STEP * Math.cos(th); y += STEP * Math.sin(th);
      STAND.push([z, y]);
    }
  }
  hooks.apply = (P, { t, dt }) => {
    arcTick(dt);
    // 꼬리는 뒤쪽 땅에 눕고, 몸 앞쪽은 점점 일어나 머리가 앞을 본다. 좌우로 물결
    let prev = null;
    for (const [i, { g }] of segs.entries()) {
      const k = i / (N - 1);
      const up = smooth(seg(k, 0.4, 1)) ** 0.85 * P.rise * (1 - P.limp);
      const L = P.limp ?? 0; // 쓰러지면 몸이 땅에 길게 뻗음 (선 몸 길이만큼 펴야 뭉툭한 덩어리처럼 줄어 보이지 않음)
      let z = lerp(STAND[i][0], lerp(-0.115, 0.08, k), L) + 0.045 * P.reach * k * k;
      let y = segs[i].r + 0.0005 + STAND[i][1] * P.rise * (1 - L) + Math.sin(P.wave * 1.0 - k * 4 + 1) * 0.006 * P.bob * up; // 걷기: 선 몸이 위아래로 굽이침
      let x = Math.sin(P.wave - k * P.twist) * 0.018 * P.amp * (1 - 0.6 * up) + Math.sin(t * 70 + i * 0.6) * 0.0012 * P.shiver; // 부르르: 몸을 따라 잘게 떨림
      x += Math.sin(k * PI * 1.6 + 0.4) * 0.014 * L; // 쓰러진 몸은 느슨한 S 자
      if (P.coil > 0) { // 똬리 자리와 섞음: 꼬리(s=1)는 바깥, 머리 쪽으로 갈수록 안으로 감겨 들어가 가운데서 일어섬
        const s = 1 - k, ang = 0.6 + s * 1.45 * PI * 2, rad = 0.006 + 0.03 * s;
        const lift = smooth(seg(k, 0.68, 1)) * (1 - P.limp);
        const cx = Math.sin(ang) * rad * (1 - lift), cz = -0.02 + Math.cos(ang) * rad * (1 - lift) + 0.012 * lift;
        const cy = segs[i].r + 0.0005 + 0.055 * lift; // 가운데 머리는 평소보다 낮게
        const w = smooth(P.coil);
        x = lerp(x, cx + Math.sin(t * 70 + i * 0.6) * 0.0012 * P.shiver, w); y = lerp(y, cy, w); z = lerp(z, cz, w);
      }
      g.position.set(x, y, z);
      if (prev) { // 앞 마디에서 이 마디로 가는 쪽을 바라봄 (core 기준 각도로: lookAt 은 월드 좌표라 못 씀)
        const dx = x - prev.x, dy = y - prev.y, dz = z - prev.z;
        g.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0);
      }
      prev = g.position;
    }
    head.rotation.x = 0.05 + 0.25 * P.reach + 0.45 * P.nod; // 머리는 몸이 서 있어도 늘 앞을 봄 (물 때는 조금 숙임)
    for (const [i, p] of pecs.entries()) p.rotation.y = (i ? -1 : 1) * (0.25 * Math.sin(t * 6 + i * 1.3) + 0.4 * P.shiver * Math.sin(t * 40));
    coilNow = P.coil;
    bend(t, P.glow);
  };

  return C.api;
}
