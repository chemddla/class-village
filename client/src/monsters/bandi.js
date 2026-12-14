// 반딧불이: 깊은 숲 반딧불 숲속(Lv33~)에 사는 통통한 반딧불이. 늘 땅 위에 둥실 떠서 날갯짓하고, 꽁무니 등불이 은은히 빛난다
// 특기: 등불을 반짝반짝 켜며 빙그르르 · 공격: 뒤로 물러섰다가 찌릿! 하고 앞으로 들이받음 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js. 등불은 번쩍임(맞을 때 하얗게)에서 빼고 따로 밝기를 바꾼다
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, lerp } from './forestkit.js';
import { GLOWS } from '../materials.js';

export const BANDI_MOTIONS = {
  walk: { label: '날기 (둥실)', loop: true },
  glow: { label: '반짝반짝 빙그르르', dur: 2.4 },
  attack: { label: '공격 (찌릿 들이받기)', dur: 1.4 },
  skill: { label: '스킬 (찌릿 번개 고리)', dur: 2.6 },
  air: { label: '숲 나들이 (높이 날기)', loop: true }, // 부엉이처럼 숲을 날아다님: 높이·빠르기는 게임이 setAir 로 (plaza-monsters.js)
  perch: { label: '나무 위에 앉아 쉬기', loop: true }, // 나뭇가지에 내려앉아 날개 접고 등불만 깜박 // 0.8초에 번쩍 → 1.5초 불이 꺼져 지침 (monskill.js SKILL_HIT)
};

const HOVER = 0.045; // 땅에서 떠 있는 높이
const BODY = 0.65; // 몸 전체 크기 배율 (떠 있는 높이는 그대로)
const TOP = HOVER + 0.06 * BODY;

export function createBandi({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '반딧불이', motions: BANDI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const BLACK = mat('#2b2730', 0.5);
  const SHELL = mat('#3a2f2c', 0.4); // 겉날개: 살짝 윤기 나는 검정
  const HOOD = mat('#f08a3c', 0.55); // 앞가슴 등판 (주황 방패)
  const WING = new THREE.MeshStandardMaterial({ color: '#e6f4ff', roughness: 0.3, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
  const LAMP = new THREE.MeshStandardMaterial({ color: '#b5e03c', emissive: '#8fd020', emissiveIntensity: 0.6, roughness: 0.4 });
  const HALO = new THREE.MeshBasicMaterial({ color: '#9fe03a', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending });
  const sph = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
  // 휘어진 얇은 판 (등판·겉날개): at(t, v) 가 판 아랫면 자리 [x, y, z] 를 주면 th 만큼 두께를 얹어 닫힌 판으로 만든다
  // t: 앞→뒤, v: 판 가로 (flip: v 가 -x 쪽으로 갈 때 면 방향을 뒤집음)
  function curvedPlate(N, M, at, th, flip = false) {
    const pos = [], idx = [];
    const id = (k, i, j) => k * (N + 1) * (M + 1) + i * (M + 1) + j;
    for (const k of [0, 1]) for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
      const [x, y, z] = at(i / N, j / M);
      pos.push(x, y + k * th, z);
    }
    const quad = (a, b, c, d, f) => { if (f) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); };
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      quad(id(1, i, j), id(1, i + 1, j), id(1, i, j + 1), id(1, i + 1, j + 1), !flip); // 윗면
      quad(id(0, i, j), id(0, i + 1, j), id(0, i, j + 1), id(0, i + 1, j + 1), flip); // 아랫면
    }
    for (let i = 0; i < N; i++) { // 옆 테두리 (가로 양 끝)
      quad(id(0, i, 0), id(0, i + 1, 0), id(1, i, 0), id(1, i + 1, 0), !flip);
      quad(id(0, i, M), id(0, i + 1, M), id(1, i, M), id(1, i + 1, M), flip);
    }
    for (let j = 0; j < M; j++) { // 앞·뒤 테두리
      quad(id(0, 0, j), id(0, 0, j + 1), id(1, 0, j), id(1, 0, j + 1), flip);
      quad(id(0, N, j), id(0, N, j + 1), id(1, N, j), id(1, N, j + 1), !flip);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // 떠 있는 몸 (core 안의 fly). 반딧불이답게 앞뒤로 길쭉한 한 몸:
  // 동그란 머리(얼굴) 위를 주황 방패 등판이 덮고, 등은 까만 겉날개 두 장, 꽁무니는 빛나는 등불
  const fly = new THREE.Group();
  fly.scale.setScalar(BODY);
  core.add(fly);
  const HEAD = { parent: fly, c: [0, 0.027, 0.024], r: [0.019, 0.018, 0.017] };
  add(sph(1, 22, 16).scale(...HEAD.r).translate(...HEAD.c), BLACK, fly, '머리');
  // 앞가슴 등판: 머리 위를 덮는 납작한 방패판. 앞은 반달처럼 둥글게 이마 위로 나오고, 뒤는 겉날개 앞끝을 살짝 덮으며 이어짐
  // 가운데가 볼록하고 양옆으로 갈수록 내려가 머리를 감쌈 (혹처럼 얹힌 모자로 보이지 않게)
  const HZ0 = 0.031, HZ1 = 0.014; // 앞끝 · 뒤끝 (z): 앞끝을 머리 정수리 근처에서 멈춰 얼굴이 등판 앞으로 쏙 나오게
  const hoodW = (t) => (t < 0.62 ? 0.022 * Math.sqrt(Math.max(0.02, 1 - ((0.62 - t) / 0.62) ** 2)) : 0.022 - 0.003 * (t - 0.62) / 0.38); // 앞은 반달, 뒤는 거의 곧게
  const hoodY = (x, t) => 0.0458 - 0.012 * (x / 0.022) ** 2 - Math.max(0, lerp(HZ0, HZ1, t) - 0.028) * 0.3; // 머리 정수리에 닿게 얹고 양옆은 머리를 따라 내려감 (뜨지 않게)
  add(curvedPlate(14, 12, (t, v) => {
    const x = lerp(-hoodW(t), hoodW(t), v);
    return [x, hoodY(x, t), lerp(HZ0, HZ1, t)];
  }, 0.0016), HOOD, fly, '앞가슴', 0.001);
  // 가운데 까만 띠: 앞에서 뒤까지 등판 곡면을 따라 (양쪽만 주황으로 남음)
  add(curvedPlate(12, 4, (t, v) => {
    const tt = lerp(0.04, 1, t);
    const x = lerp(-1, 1, v) * Math.min(hoodW(tt), lerp(0.0045, 0.0065, tt));
    return [x, hoodY(x, tt) + 0.0012, lerp(HZ0, HZ1, tt)];
  }, 0.0006), BLACK, fly, '띠', 0.0004);
  // 배: 앞가슴 뒤로 길쭉하게 (꽁무니를 살랑일 수 있게 따로 묶음)
  const abd = new THREE.Group();
  abd.position.set(0, 0.03, 0.006);
  fly.add(abd);
  add(sph(1, 20, 14).scale(0.0165, 0.0145, 0.03).translate(0, -0.001, -0.022), BLACK, abd, '배');
  // 겉날개 두 장: 배를 위에서 감싸는 얇은 껍질. 등 가운데 이음선에서 만나고, 옆으로 흘러내려 배 옆을 덮으며, 뒤로 갈수록 가늘어져 둥근 끝
  // 날 땐 가운데 이음선(경첩)을 축으로 위·옆으로 벌어짐 (반딧불이는 겉날개를 들고 그 밑 속날개로 남)
  const EA = 0.0168, EW = 0.0225; // 폭을 넉넉히 잡아 옆으로 흘러내림이 완만 (판 모서리처럼 각지지 않게) // 껍질 높이 · 둥근 폭
  const shells = [-1, 1].map((s) => {
    const g = new THREE.Group();
    const hinge = [s * 0.0006, EA, 0.006]; // 축을 어깨(머리 쪽) 가까이: 퍼덕일 때 앞쪽은 거의 그대로, 뒤쪽이 들림
    g.position.set(...hinge);
    abd.add(g);
    const sh = add(curvedPlate(18, 8, (t, v) => {
      const z = lerp(0.009, -0.062, t); // 배 끝(등불)까지 덮음 — 등불은 밑과 꽁무니로 비침
      const w = 0.019 * (t < 0.1 ? 0.8 + 0.2 * Math.sin(t / 0.1 * PI / 2) : t > 0.8 ? Math.sqrt(Math.max(0.03, 1 - ((t - 0.8) / 0.2) ** 2)) : 1); // 어깨는 둥글게, 옆선은 나란히, 끝은 둥글게 모임
      const x = lerp(0.0006, Math.max(0.0012, w), v);
      const A = EA * (1 - 0.25 * smooth(seg(t, 0.55, 1)));
      const y = -0.001 + A * Math.sqrt(Math.max(0, 1 - (x / EW) ** 2));
      return [s * x - hinge[0], y - hinge[1] + 0.0004, z - hinge[2]];
    }, 0.0013, s < 0), SHELL, g, '겉날개', 0.001);
    return { g, s, sh };
  });
  // 꽁무니 등불: 배 끝 아래쪽 두 마디가 연둣빛으로 빛나고, 둘레에 은은한 빛무리
  const lamp = add(sph(1, 20, 14).scale(0.0145, 0.0125, 0.0135).translate(0, -0.002, -0.046), LAMP, abd, '등불');
  lamp.userData.glow = true;
  const band = add(new THREE.TorusGeometry(0.0128, 0.0012, 6, 24), BLACK, abd, '마디', 0.0005);
  band.position.set(0, -0.002, -0.037); band.scale.set(1, 0.9, 1); band.userData.noOutline = true;
  const halo = new THREE.Mesh(sph(0.03, 16, 12), HALO);
  halo.position.set(0, -0.002, -0.046);
  halo.name = '빛무리';
  halo.userData.noOutline = true; halo.userData.glow = true; halo.userData.noBatch = true;
  halo.renderOrder = 2;
  abd.add(halo);
  // 속날개 둘: 겉날개 밑에서 비스듬히 뒤로 뻗은 투명한 날개 (붕붕 떪)
  const wings = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.011, 0.035, -0.002); // 겉날개 가장자리 바로 밑 (위로 올라와 겉날개를 가로지르지 않게)
    fly.add(g);
    const w = new THREE.Mesh(new THREE.CircleGeometry(1, 24).scale(0.013, 0.027, 1).rotateX(-PI / 2), WING);
    w.position.set(s * 0.01, 0, -0.016);
    w.rotation.y = -s * 0.55; // 끝이 바깥 뒤쪽으로 벌어지게 (반대로 몸 안쪽을 가리키지 않게)
    w.name = '날개'; w.userData.noOutline = true; w.userData.noBatch = true;
    g.add(w);
    return { g, s, k: 0 };
  });
  // 더듬이 둘: 이마에서 앞으로 활처럼 휘어 뻗고 끝이 동그람
  for (const s of [-1, 1]) {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * 0.006, 0.036, 0.039), new THREE.Vector3(s * 0.012, 0.0444, 0.0528), new THREE.Vector3(s * 0.0204, 0.0516, 0.0624)); // 길이 약 60%
    add(new THREE.TubeGeometry(curve, 12, 0.0009, 5), BLACK, fly, '더듬이', 0.0007);
    add(sph(0.0014, 8, 6).translate(s * 0.0204, 0.0516, 0.0624), BLACK, fly, '더듬이', 0.0006);
  }
  // 앞가슴 속: 등판 뒤쪽 밑과 머리 뒤를 채워 등판이 머리·몸에 붙어 보이게
  add(sph(1, 18, 12).scale(0.015, 0.008, 0.011).translate(0, 0.036, 0.016), BLACK, fly, '앞가슴 속');
  // 가슴 밑: 머리와 배 사이 아랫부분을 채워 다리가 붙을 자리 (다리 뿌리가 몸 밖에 뜨지 않게)
  add(sph(1, 18, 12).scale(0.013, 0.009, 0.02).translate(0, 0.02, 0.006), BLACK, fly, '가슴');
  // 다리 여섯: 가슴 밑에서 나와 무릎에서 꺾여 발끝이 아래로
  for (const s of [-1, 1]) [0.02, 0.009, -0.003].forEach((z, i) => {
    const g = new THREE.Group();
    g.position.set(s * 0.008, 0.018, z);
    g.rotation.set(0, -(1 - i) * 0.55 * s, s * 1.15); // 가늘고 길게 옆으로 뻗음: 앞다리는 앞으로, 뒷다리는 뒤로
    fly.add(g);
    add(new THREE.CapsuleGeometry(0.001, 0.011, 3, 6).translate(0, -0.0062, 0), BLACK, g, '다리', 0.0006);
    const shin = add(new THREE.CapsuleGeometry(0.0008, 0.012, 3, 6).translate(0, -0.0065, 0), BLACK, g, '다리', 0.0006);
    shin.position.y = -0.0125; shin.rotation.z = -s * 1.45; // 무릎에서 꺾여 아래로
    // 발: 정강이 끝에서 꺾여 땅 위에 납작하게 눕는 가는 마디 (앞·바깥쪽을 향함)
    const foot = new THREE.Group();
    foot.position.y = -0.013;
    shin.add(foot);
    g.updateMatrix(); shin.updateMatrix();
    const parentQ = g.quaternion.clone().multiply(shin.quaternion); // 몸 기준으로 본 정강이 방향
    // 다리가 뻗은 쪽을 그대로 이어 봄: 앞다리 발은 앞으로, 가운뎃다리는 옆으로, 뒷다리는 뒤로 (거의 수평)
    const dir = new THREE.Vector3(s, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -(1 - i) * 0.85 * s);
    dir.y = -0.12; dir.normalize();
    foot.quaternion.copy(parentQ.invert().multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir)));
    add(new THREE.CapsuleGeometry(0.0006, 0.006, 3, 5).translate(0, -0.0035, 0), BLACK, foot, '발', 0.0004);
  });
  C.makeFace(HEAD, { eye: 0.024, gap: 0.0092, y: 0.026, sclera: 0.68, mouthY: 0.0155, mouthW: 0.008, blush: [0.0145, 0.019, 0.008] });

  hooks.lie = 0.022;
  hooks.topY = TOP;
  hooks.sweatAt = [0.022 * BODY, HOVER + 0.04 * BODY, 0.02 * BODY];
  const glowGeo = new THREE.SphereGeometry(0.004, 6, 5);
  // 찌릿 전격 (전격술사 번개 줄기 zap.js 처럼): 꺾인 번개 가닥 = 흰노랑 심 + 주황 빛 테두리, 0.045초마다 모양을 새로 뽑아 지글지글하다 사라짐
  const ARC_CORE = new THREE.MeshBasicMaterial({ color: '#fffbd6', transparent: true, depthWrite: false, toneMapped: false }); // 흰노랑 심
  const ARC_HALO = new THREE.MeshBasicMaterial({ color: '#ffc21a', transparent: true, opacity: 0.75, depthWrite: false }); // 노란 빛 테두리
  const ARC_GLOW = new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.25, depthWrite: false }); // 바깥 번진 빛
  if (!createBandi.arcTex) { // 끝마다 맺히는 빛 방울 (zap.js 의 맞은 자리 빛 덩이처럼)
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.35, 'rgba(255,214,60,0.6)'); gr.addColorStop(1, 'rgba(255,190,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    createBandi.arcTex = new THREE.CanvasTexture(cv);
  }
  const arcs = [];
  const _v = new THREE.Vector3(), _w = new THREE.Vector3();
  function arcShape(a) {
    const n = 4 + Math.floor(Math.random() * 2), len = a.from.distanceTo(a.to), jag = len * 0.38;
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
  // c 에서 사방으로 n 가닥 (len 길이 · flat 클수록 옆으로 눕힘 · w 굵기)
  function zap(c, n, len, { life = 0.3, w = 1, flat = 0.5, delay = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * PI * 2 + Math.random() * 0.8;
      _w.set(Math.cos(ang), (Math.random() * 2 - 1) * (1 - flat), Math.sin(ang)).normalize();
      const core = new THREE.Mesh(new THREE.BufferGeometry(), ARC_CORE.clone());
      const halo = new THREE.Mesh(new THREE.BufferGeometry(), ARC_HALO.clone());
      const glow = new THREE.Mesh(new THREE.BufferGeometry(), ARC_GLOW.clone());
      const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: createBandi.arcTex, transparent: true, depthWrite: false }));
      [glow, halo, core, dot].forEach((m, k) => { m.userData.noOutline = true; m.userData.glow = true; m.userData.noBatch = true; m.castShadow = false; m.frustumCulled = false; m.renderOrder = 3 + k; fly.add(m); });
      const from = c.clone().addScaledVector(_w, 0.006);
      arcs.push({ core, halo, glow, dot, from, to: c.clone().addScaledVector(_w, len * (0.6 + Math.random() * 0.6)), w, t: -delay - Math.random() * 0.06, life, next: 0 });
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
      const f = 1 - a.t / a.life;
      a.core.material.opacity = Math.max(0, f) * 0.99;
      a.halo.material.opacity = Math.max(0, f) * 0.75;
      a.glow.material.opacity = Math.max(0, f) * 0.25;
      a.dot.material.opacity = Math.max(0, f);
      if (a.t >= a.life) {
        for (const m of [a.core, a.halo, a.glow, a.dot]) { fly.remove(m); if (!m.isSprite) m.geometry.dispose(); m.material.dispose(); } // 그림 판(Sprite)의 모양은 모두가 함께 쓰므로 버리지 않음
        arcs.splice(i, 1);
      }
    }
  }
  const BODY_C = new THREE.Vector3(0, 0.03, -0.005); // 몸 가운데 (fly 안)
  const LAMP_C = new THREE.Vector3(0, 0.0, -0.046); // 꽁무니 등불 자리 (fly 안)
  hooks.hitFx = () => zap(BODY_C, 3, 0.03, { life: 0.22 });
  hooks.dieFx = () => { for (let i = 0; i < 8; i++) C.drift(glowGeo, LAMP, C.at(abd, 0, 0, -0.044), { life: 1.6 + Math.random(), size: 1.2, v: new THREE.Vector3((Math.random() - 0.5) * 0.1, 0.06 + Math.random() * 0.05, (Math.random() - 0.5) * 0.1) }); };
  let flutter = 0, idleZap = 1.5;
  // 꽁무니 빛이 둘레(땅·나무·캐릭터)를 실제로 밝힌다: 매 화면 등불 자리를 GLOWS 에 적음 (materials.js · decor.js 가 셰이더 등 칸에 넣음)
  const glow = { p: new THREE.Vector3(), r: 0.5, tint: [0.75, 1, 0.35], k: 0, at: 0 };
  const lampAt = new THREE.Vector3(0, -0.002, -0.046);
  const inScene = () => { let o = C.api.root; for (; o.parent; o = o.parent) if (!o.visible) return false; return o.isScene && o.visible; };

  // 나들이 (게임이 setAir 로 정함): airLift 땅에서 더 뜬 높이(몬스터 크기 기준) · move 앞으로 나는 정도 · brake 내려앉는 정도 · shake 흔들림 · down 아래로
  let airLift = 0, move = 0, brake = 0, shake = 0, down = 0;
  C.api.setAir = (h, mv = 0, br = 0, sh = 0, dn = 0) => { airLift = h; move = mv; brake = br; shake = sh; down = dn; };
  hooks.pose = (P, { state, u, t, dt, once }) => {
    P.hover = 1; P.lamp = 0.6 + 0.25 * Math.sin(t * 2.5); P.flap = 1; P.tail = 0;
    // 평소에도 가끔 등불에서 잔 전기가 지직 (대기·날기·나들이·앉아 쉬기)
    if (state === 'idle' || state === 'walk' || state === 'air' || state === 'perch') {
      if ((idleZap -= dt) <= 0) { zap(LAMP_C, 1 + (Math.random() < 0.4), 0.022, { life: 0.16, w: 0.6, flat: 0.3 }); idleZap = 1.8 + Math.random() * 2.5; }
    }
    if (state === 'idle') {
      // 둥실둥실 떠서 꽁무니를 살랑, 등불이 숨 쉬듯 밝아졌다 어두워짐
      P.y = Math.sin(t * 2.2) * 0.006;
      P.tail = Math.sin(t * 1.6) * 0.15;
      P.rz = Math.sin(t * 1.3) * 0.06;
      return false;
    }
    if (state === 'air') {
      // 숲 위를 둥실둥실: 앞으로 날면 몸을 숙이고 붕붕 빠르게, 내려앉을 땐 몸을 세우고 천천히 · 등불은 날며 깜박깜박
      const glide = move * (1 - brake);
      P.y = Math.sin(t * 3) * 0.008;
      P.rx = 0.3 * glide - 0.2 * brake + 0.4 * down;
      P.rz = Math.sin(t * 1.7) * 0.1 + shake * 0.3 * Math.sin(t * 25);
      P.flap = 1.4 + 0.4 * glide;
      P.tail = Math.sin(t * 4) * 0.12;
      P.lamp = 0.7 + 0.45 * Math.max(0, Math.sin(t * 3.4)) ** 2; // 날며 반짝반짝
      return true;
    }
    if (state === 'perch') {
      // 나뭇가지 위에 내려앉아 쉼: 겉날개를 접고(속날개 숨김) 몸을 낮춰, 꽁무니 등불만 천천히 깜박
      P.hover = 0.25;
      P.flap = 0;
      P.tail = Math.sin(t * 0.9) * 0.08;
      P.lamp = 0.5 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.4)) ** 3;
      return true;
    }
    if (state === 'walk') {
      // 앞으로 살짝 숙여 날아감
      P.y = Math.sin(u * 5) * 0.006;
      P.rx = 0.15;
      P.flap = 1.3;
      P.tail = Math.sin(u * 4) * 0.12;
      return true;
    }
    if (state === 'glow') {
      // 등불을 반짝반짝 세 번 켜며 빙그르르 한 바퀴 → 뿌듯
      P.ry = PI * 2 * smooth(seg(u, 0.2, 1.8));
      P.y = Math.sin(seg(u, 0.2, 1.8) * PI) * 0.02;
      for (const [a, b] of [[0.3, 0.7], [0.9, 1.3], [1.5, 1.9]]) if (u > a && u < b) P.lamp = 0.6 + 2.2 * Math.sin(seg(u, a, b) * PI);
      P.eyes = u > 0.3 && u < 2.0 ? 'happy' : 'open';
      P.mouth = 'cat';
      if (once('g1', 0.5) || once('g2', 1.1) || once('g3', 1.7)) { C.drift(glowGeo, LAMP, C.at(abd, 0, 0, -0.044), { life: 1.8, size: 1.1 }); zap(LAMP_C, 4, 0.04, { life: 0.3, w: 0.9 }); } // 반짝일 때마다 등불에서 찌릿
      return true;
    }
    if (state === 'attack') {
      // 뒤로 물러서며 등불을 모음 → 찌릿! 앞으로 들이받기(0.47초에 닿음) → 불꽃 튀고 제자리로
      const back = smooth(seg(u, 0, 0.3));
      const dash = seg(u, 0.3, 0.47);
      const ret = smooth(seg(u, 0.6, 1.1));
      P.z = lerp(-0.02 * back + 0.09 * dash * dash, 0, ret);
      P.rx = u < 0.47 ? -0.2 * back + 0.5 * dash : lerp(0.5, 0, smooth(seg(u, 0.47, 0.8)));
      P.lamp = 0.6 + 2.5 * back * (1 - ret);
      P.flap = 1.8;
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.red = 0;
      if (once('zap', 0.47)) { zap(BODY_C, 6, 0.05, { life: 0.35, w: 1.2 }); zap(new THREE.Vector3(0, 0.03, 0.05), 3, 0.035, { life: 0.3 }); } // 들이받는 순간 머리 앞에서 찌릿
      return true;
    }
    if (state === 'skill') {
      // 찌릿 번개 고리: 위로 솟아 날개를 붕붕, 등불에 전기를 모으며 찌직찌직 → 0.8초에 번쩍! 둘레로 번개가 고리처럼 → 불이 꺼져 축 처진 채 헉헉 → 다시 반짝
      const HIT = 0.8, REST = HIT + 1.5;
      const charge = smooth(seg(u, 0, HIT));
      if (u < HIT) {
        P.y = 0.016 * smooth(seg(u, 0, 0.35));
        P.flap = 1.4 + 1.2 * charge;
        P.lamp = 0.6 + 2.6 * charge * charge;
        P.x = Math.sin(u * 70) * 0.0018 * charge;
        P.rz = Math.sin(u * 55) * 0.05 * charge;
        P.tail = 0.25 * charge; // 꽁무니를 바짝 듦
        P.eyes = 'squint'; P.mouth = 'grit';
        if (once('c1', 0.3) || once('c2', 0.5) || once('c3', 0.65)) zap(LAMP_C, 2, 0.025, { life: 0.18, w: 0.8 }); // 모으는 동안 등불에서 잔 전기
      } else {
        const k = u - HIT;
        const jolt = Math.exp(-10 * k);
        P.sy *= 1 + 0.12 * jolt; P.sxz *= 1 - 0.06 * jolt;
        P.lamp = 4.5 * Math.exp(-14 * k) + (u < REST ? 0.05 : 0.05 + 0.6 * smooth(seg(u, REST, REST + 0.25))); // 번쩍 → 꺼짐 → 다시 켬
        const tired = smooth(seg(k, 0.1, 0.35)) * (1 - smooth(seg(u, REST - 0.1, REST + 0.2)));
        P.y = 0.016 * (1 - smooth(seg(k, 0, 0.25))) - 0.012 * tired + Math.sin(u * 3) * 0.003 * tired;
        P.flap = lerp(2.0, 0.7, tired);
        P.rx = 0.2 * tired;
        P.tail = -0.25 * tired;
        if (tired > 0.3) { P.eyes = 'closed'; P.mouth = 'wavy'; P.sweat = true; }
        if (u > REST + 0.1) { P.eyes = 'open'; P.mouth = 'cat'; }
      }
      if (once('zap', HIT)) { zap(BODY_C, 10, 0.09, { life: 0.45, w: 1.5, flat: 0.85 }); zap(BODY_C, 6, 0.06, { life: 0.35, w: 1.1, delay: 0.12 }); for (let i = 0; i < 6; i++) C.drift(glowGeo, LAMP, C.at(abd, 0, 0, -0.044), { life: 0.9, size: 1.3, v: new THREE.Vector3(Math.cos(i) * 0.12, 0.02, Math.sin(i) * 0.12) }); }
      return true;
    }
    if (state === 'notice' && once('nz', 0.12)) zap(BODY_C, 3, 0.032, { life: 0.25, w: 0.9 }); // 깜짝! 몸에서 찌릿
    if (state === 'angry' && (once('az1', 0.1) || once('az2', 0.45) || once('az3', 0.8))) zap(BODY_C, 3, 0.038, { life: 0.22 }); // 화나서 파직파직
    if (state === 'die') { if (once('dz1', 0.05)) zap(BODY_C, 5, 0.045, { life: 0.4, w: 1.1 }); if (once('dz2', 0.55)) zap(LAMP_C, 2, 0.025, { life: 0.25, w: 0.6 }); } // 쓰러지며 찌직, 마지막으로 등불에서 피식
    if (state === 'hit') P.lamp = 1.6 * Math.exp(-6 * u) + 0.3;
    if (state === 'die') { P.lamp = 0.6 * (1 - seg(u, 0.2, 1.0)); P.flap = 1 - seg(u, 0, 0.4); }
    return false;
  };

  hooks.apply = (P, { dt }) => {
    arcTick(dt);
    // 떠 있는 높이: 쓰러지면 땅으로 툭
    fly.position.y = HOVER * P.hover * (1 - P.limp); // 앉아 쉴 땐 낮게
    core.position.y = airLift; // 나들이 높이
    abd.rotation.set(0.12 + 0.2 * P.limp, P.tail, 0);
    LAMP.emissiveIntensity = Math.max(0.05, P.lamp * 0.55);
    if (inScene()) {
      glow.p.copy(lampAt); abd.localToWorld(glow.p);
      glow.k = Math.min(1.6, 0.9 * P.lamp) * (1 - 0.8 * P.limp);
      glow.r = 0.45 + 0.15 * Math.min(2, P.lamp);
      glow.at = performance.now();
      GLOWS.add(glow);
    }
    HALO.opacity = Math.min(0.35, 0.03 + 0.08 * P.lamp); // 빛무리도 등불 밝기 따라
    halo.scale.setScalar(0.7 + 0.2 * Math.min(2, P.lamp));
    flutter += dt * 38 * P.flap;
    const lift = 0.22 * Math.min(1, P.flap) * (1 - P.limp); // 날 땐 겉날개를 살짝 듦
    const beat = Math.sin(flutter - 0.6) * 0.09 * Math.min(1, P.flap) * (1 - P.limp); // 겉날개도 속날개를 따라 함께 퍼덕 (살짝 늦게)
    for (const { g, s } of shells) g.rotation.set(lift * 0.35 + beat * 0.7, -s * lift * 0.06, s * (lift * 0.4 + beat * 0.45)); // 뒤끝을 들어 올리는 쪽(x)으로 주로 움직여 머리 쪽은 덜 흔들림 // 옆으로 거의 안 벌려 끝 이음선이 붙어 있게 // 날 땐 겉날개를 위·옆으로 벌리고, 그 밑에서 속날개가 나와 붕붕
    for (const { g, s } of wings) {
      g.rotation.z = s * (0.2 + 0.22 * Math.sin(flutter)) * Math.min(1, P.flap); // 겉날개 밑에서 옆으로 뻗어 붕붕 (몸 위로 넘어오지 않게)
      g.visible = P.flap > 0.05;
    }
  };

  return C.api;
}
