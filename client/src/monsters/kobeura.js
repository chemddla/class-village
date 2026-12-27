// 돋보기 코브라: 모래바람 사막 잠든 유적(Lv47~)의 코브라. 펼친 목덜미가 금테 두른 돋보기다
// 똬리를 튼 채 스르르 미끄러져 다닌다. 특기: 돋보기로 이것저것 들여다보며 혀를 날름 · 공격: 목을 젖혔다 콕 (0.47초에 닿음)
// 스킬: 돋보기로 햇빛을 모아 땅의 빛점으로 쏜다 (0.9초부터 2.4초 동안, 빛점·빛기둥은 monskill.js)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, lerp, taperTube, scaleGeo } from './forestkit.js';

export const KOBEURA_MOTIONS = {
  walk: { label: '걷기 (스르르)', loop: true },
  peer: { label: '돋보기로 들여다보기', dur: 3.0 },
  attack: { label: '공격 (콕)', dur: 1.4 },
  skill: { label: '스킬 (햇빛 모으기)', dur: 3.9 }, // 0.9초부터 3.3초까지 빛을 모음
};
const TOP = 0.135, NECK = [0, 0.03, -0.006];

export function createKobeura({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '돋보기 코브라', motions: KOBEURA_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0016 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, vertexColors: true });
  const SKIN = mat('#3f9d8c', 0.6), BELLY = mat('#fbe7b8', 0.8), GOLD = mat('#f0b93a', 0.3), TONGUE = mat('#e2485a', 0.6), WOOD = mat('#8a5535', 0.7);
  const cS = new THREE.Color('#3f9d8c'), cD = new THREE.Color('#2b7468'), cG = new THREE.Color('#f0b93a');
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };

  // 똬리: 꼬리 끝(바깥)에서 두 바퀴 돌아 가운데로 올라옴, 금빛 줄무늬
  const coil = new THREE.Group();
  core.add(coil);
  const pts = [];
  for (let i = 0; i <= 30; i++) {
    const k = i / 30, a = 0.5 + k * PI * 4.1, R = k < 0.55 ? lerp(0.041, 0.035, k / 0.55) : lerp(0.035, 0.004, smooth(seg(k, 0.55, 1)));
    pts.push([Math.sin(a) * R, 0.0098 + 0.0185 * smooth(seg(k, 0.44, 0.68)) + 0.006 * seg(k, 0.85, 1), Math.cos(a) * R - 0.004]);
  }
  add(taperTube(pts, (t) => 0.0022 + 0.0088 * smooth(Math.min(1, t / 0.3)), (c, t) => { const w = (t * 24) % 1; c.copy(w > 0.72 ? cG : cS).lerp(cD, w > 0.62 && w <= 0.72 ? 1 : 0); }, { n: 170, seg: 16, cap: true }), PAINT, coil, '똬리');
  const tail = new THREE.Group(); // 꼬리 끝 살랑
  tail.position.set(...pts[0]);
  core.add(tail);
  add(new THREE.ConeGeometry(0.0034, 0.02, 10).rotateX(PI / 2).rotateY(-1.1).translate(-0.008, 0.001, 0.004), GOLD, tail, '꼬리 끝', 0.0014);

  // 목: 아래 마디 → 위 마디(돋보기·머리)
  const neck = new THREE.Group();
  neck.position.set(...NECK);
  core.add(neck);
  const nk = [[0, -0.008, 0.002], [0, 0.012, -0.007], [0, 0.03, -0.008], [0, 0.044, -0.002]];
  { // 등과 배를 한 관에 색으로 나눔 (배를 따로 겹치면 목 옆에 얼룩이 짐)
    const g = taperTube(nk, (t) => lerp(0.0128, 0.0098, t), (c) => c.copy(cS), { n: 48, seg: 36, cap: true });
    const nrm = g.attributes.normal, pos = g.attributes.position, col = g.attributes.color, c = new THREE.Color(), b = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      b.set((((y + 0.01) / 0.0078) % 1 + 1) % 1 > 0.76 ? '#d9b878' : '#fbe7b8');
      c.copy(cS).lerp(cD, 0.35 * (1 - Math.min(1, Math.max(0, (y + 0.008) / 0.05)))).lerp(b, ss(nrm.getZ(i), 0.5, 0.62));
      col.setXYZ(i, c.r, c.g, c.b);
    }
    add(g, PAINT, neck, '목', 0.0014);
    add(sph(0.0126, 20, 14).translate(...nk[0]), SKIN, neck, '목 밑', 0); // 쓰러져 뒤집힐 때 뚫린 밑이 보이지 않게
  }
  const top = new THREE.Group();
  top.position.set(0, 0.042, -0.002);
  neck.add(top);

  // 돋보기 목덜미: 금테 · 유리 · 손잡이 이음매
  const R = 0.036, lens = new THREE.Group();
  const hinge = new THREE.Group(); // 돋보기는 목에 물린 아래 끝을 축으로 커지고 기울어짐
  hinge.position.set(0, 0.027 - R, -0.006);
  top.add(hinge);
  lens.position.y = R;
  hinge.add(lens);
  add(new THREE.TorusGeometry(R, 0.0052, 12, 48), GOLD, lens, '금테');
  add(new THREE.TorusGeometry(R + 0.0048, 0.0032, 8, 48).translate(0, 0, -0.0025), SKIN, lens, '목덜미 살', 0.0016);
  const GLASS = new THREE.MeshStandardMaterial({ color: '#bfeaff', roughness: 0.1, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  const glass = add(new THREE.CircleGeometry(R, 40), GLASS, lens, '유리', 0);
  glass.castShadow = false;
  const shine = add(new THREE.RingGeometry(R * 0.68, R * 0.82, 16, 1, 0.5, 0.95).translate(0, 0, 0.0012), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }), lens, '반짝', 0);
  shine.castShadow = false;
  add(new THREE.TorusGeometry(0.0098, 0.0046, 12, 28).rotateX(PI / 2).scale(1, 1.25, 1).translate(0, 0.027 - R - 0.001, -0.005), WOOD, top, '손잡이 이음매', 0.0014); // 목을 넉넉히 감싸는 고리

  // 머리: 돋보기 앞 아래쪽에 (유리가 머리 뒤로 후광처럼 보이게)
  const head = new THREE.Group();
  head.position.set(0, 0.012, 0.014);
  top.add(head);
  add(taperTube([[0, -0.012, -0.013], [0, -0.004, -0.007], [0, 0.002, 0]], () => 0.0095, (c) => c.copy(cS), { n: 10, seg: 20 }), PAINT, head, '턱밑', 0.0014);
  const HEAD = { parent: head, c: [0, 0.004, 0.006], r: [0.0255, 0.0195, 0.0245] };
  add(paint(sph(1, 34, 24).scale(...HEAD.r), (c, x, y, z) => c.copy(cS).lerp(new THREE.Color('#fbe7b8'), ss(-y, 0.0025, 0.008)).lerp(cG, 0.9 * Math.exp(-((x / 0.0045) ** 2)) * ss(y, 0.009, 0.0125))).translate(...HEAD.c), PAINT, head, '머리');
  C.makeFace(HEAD, { eye: 0.0225, gap: 0.0142, y: 0.0085, mouthY: -0.0045, mouthW: 0.014, blush: [0.0195, 0.0005, 0.0105] });
  const tongue = new THREE.Group();
  tongue.position.set(0, -0.004, 0.028);
  head.add(tongue);
  add(new THREE.BoxGeometry(0.0032, 0.0012, 0.013).translate(0, 0, 0.006), TONGUE, tongue, '혀', 0);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.0024, 0.0012, 0.0075).rotateY(s * 0.55).translate(s * 0.0022, 0, 0.0148), TONGUE, tongue, '혀끝', 0);
  const glowAt = new THREE.Object3D();
  lens.add(glowAt);

  hooks.lie = 0.046;
  hooks.back = 0.026;
  hooks.topY = 0.15;
  hooks.bangX = 0;
  hooks.angerX = -0.055;
  hooks.sweatAt = [0.034, 0.1, 0.03];
  hooks.dust = 'sand';
  hooks.breath = 2.2;
  const scale = scaleGeo(0.0058);
  hooks.hitFx = () => C.chips(scale, [SKIN, GOLD], core, 0.06, 5);
  hooks.dieFx = () => C.chips(scale, [SKIN, GOLD, BELLY], core, 0.06, 8);
  const SPARK = mat('#ffd94a', 0.4);

  // P 에 더하는 것: nx·nz 목 숙임·기울임 · tx·ty·tz 머리 마디 · lick 혀 · hood 돋보기 크기 · lt 돋보기 기울임 · glow 빛 · slide 똬리 흔들림
  let ph = 0;
  hooks.pose = (P, { state, u, t, dt, once }) => {
    const sway = Math.sin(t * 1.7);
    Object.assign(P, { nx: 0.04 * Math.sin(t * 1.3), nz: 0.09 * sway, tx: 0, ty: 0, tz: -0.09 * sway, lick: 0, hood: 1, lt: 0, glow: 0, slide: 0, tw: 0.35 * Math.sin(t * 5) });
    const flick = (a) => { const k = seg(t % 3.6, a, a + 0.45); return Math.sin(PI * k) * (0.75 + 0.25 * Math.sin(k * 26)); };
    if (state === 'idle') { P.lick = flick(1.0); P.ty = 0.4 * Math.sin(PI * 2 * seg(t % 5.6, 2.6, 5.0)); return false; }
    if (state === 'walk') { ph += dt * 1.9; const w = Math.sin(ph * PI * 2); P.slide = w; P.x = w * 0.004; P.ry = w * 0.13; P.nx = 0.14; P.tx = -0.12; P.nz = -w * 0.16; P.tz = w * 0.14; P.lick = flick(0.4); return true; }
    if (state === 'peer') { // 앞으로 쑥 내밀고 이쪽저쪽 들여다봄 → 뒤로 물러나 끄덕
      const k = smooth(seg(u, 0.1, 0.5)) * (1 - smooth(seg(u, 2.2, 2.6)));
      P.nx = 0.62 * k; P.tx = -0.3 * k; P.ty = 0.6 * Math.sin(PI * 2 * seg(u, 0.6, 2.2)) * k; P.tz = 0.3 * Math.sin(PI * 2 * seg(u, 0.6, 2.2)) * k;
      P.lt = 0.25 * k; P.hood = 1 + 0.08 * k; P.eyeS = 1 + 0.3 * k; P.lick = Math.sin(PI * seg(u, 1.3, 1.6));
      if (u > 2.5) { P.eyes = 'happy'; P.tx = 0.2 * Math.abs(Math.sin((u - 2.5) * 12)); }
      return true;
    }
    if (state === 'attack') { // 목을 젖혔다 → 콕 (0.47초)
      const w = smooth(seg(u, 0, 0.28)) * (1 - seg(u, 0.3, 0.44)), h = smooth(seg(u, 0.32, 0.47)) * (1 - smooth(seg(u, 0.65, 1.1)));
      P.nx = -0.5 * w + 1.0 * h; P.tx = 0.35 * w - 0.75 * h; P.z = 0.022 * h; P.hood = 1 + 0.12 * w; P.eyes = 'angry'; P.mouth = u > 0.36 && u < 0.8 ? 'gape' : 'frown';
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      if (once('hit', 0.47)) C.dust(core, 0.004, 4, { size: 0.36, spread: 0.05 });
      return true;
    }
    if (state === 'skill') { // 몸을 세우고 돋보기를 활짝 → 앞으로 기울여 빛을 모음(0.9~3.3초) → 휴
      const HIT = 0.9, END = 3.3, up = smooth(seg(u, 0.05, 0.4)) * (1 - smooth(seg(u, END, 3.7))), on = smooth(seg(u, HIT - 0.25, HIT)) * (1 - smooth(seg(u, END, END + 0.2)));
      P.nx = -0.26 * up + 0.2 * on; P.tx = 0.2 * up; P.nz = 0.03 * Math.sin(u * 30) * on; P.tz = 0; P.lt = 0.34 * on; P.hood = 1 + 0.2 * up + 0.03 * Math.sin(u * 22) * on; P.glow = 0.5 * up * seg(u, 0.3, HIT) + 0.5 * on;
      P.eyes = u < END ? 'angry' : 'closed'; P.mouth = u < END ? 'grit' : 'o';
      if (on > 0.5) for (let i = 0; i < 8; i++) if (once(`g${i}`, HIT + i * 0.3)) C.drift(sph(0.003, 6, 5), SPARK, C.at(glowAt, (i % 3 - 1) * 0.02, 0.01, 0.004), { life: 0.6, v: new THREE.Vector3(0, 0.07, 0) });
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.hood = 1.12; P.nx = state === 'angry' ? 0.18 : -0.12; P.lick = state === 'angry' ? Math.abs(Math.sin(u * 14)) : 0; }
    return false;
  };
  const cGl = new THREE.Color('#bfeaff'), cHot = new THREE.Color('#fff08a');
  hooks.apply = (P) => {
    coil.rotation.y = P.slide * 0.22;
    coil.scale.set(1 + 0.05 * P.slide, 1, 1 - 0.05 * P.slide);
    tail.rotation.y = P.tw;
    neck.rotation.set(P.nx + 0.5 * P.limp, 0, P.nz);
    top.rotation.set(P.tx, P.ty * 0.6, P.tz);
    head.rotation.y = P.ty * 0.5;
    hinge.scale.setScalar(P.hood);
    hinge.rotation.x = P.lt;
    GLASS.color.copy(cGl).lerp(cHot, P.glow);
    GLASS.opacity = 0.5 + 0.42 * P.glow;
    tongue.visible = P.lick > 0.3; // 조금만 나왔을 때는 갈라진 끝이 입에 걸린 막대처럼 보여서 감춤
    tongue.scale.set(0.6 + 0.4 * Math.min(1, P.lick), 1, Math.max(0.05, P.lick));
  };
  return C.api;
}
