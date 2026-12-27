// 사포 가오리: 모래바람 사막 붉은 바위 골짜기(Lv45~)의 가오리. 등이 까끌까끌한 사포라 번호(120)가 찍혀 있고, 꼬리 끝은 번개 모양
// 물 대신 모래 위를 낮게 떠서 날갯짓한다. 특기: 모래에 쏙 묻혀 눈만 내밀고 두리번 · 공격: 앞으로 스치며 콩 (0.47초에 닿음)
// 스킬: 모래에 숨었다가(찌릿찌릿) 쏜살같이 스쳐 지나감 (1.2초에 출발 → 0.4초 달림 → 1초 헥헥, monskill.js 가 몸을 옮김)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, lerp, outBack, taperTube } from './forestkit.js';

export const SAPO_MOTIONS = {
  walk: { label: '스르륵 (낮게 날갯짓)', loop: true },
  peek: { label: '모래에 숨어 두리번', dur: 3.0 },
  attack: { label: '공격 (스쳐 콩)', dur: 1.4 },
  skill: { label: '스킬 (찌릿 스치기)', dur: 3.0 }, // 1.2초에 출발 · 0.4초 달림 · 1초 헥헥
};
const TOP = 0.075, HOVER = 0.024, HIDE = -0.0215; // 떠 있는 높이 · 모래에 숨은 높이 (눈만 나옴)

export function createSapo({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '사포 가오리', motions: SAPO_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 });
  const { core, add, mat, hooks } = C;
  const EDGE = mat('#8f5636', 0.9), CREAM = mat('#ffe6c8', 0.8), SAND = mat('#ecd29a', 1), BOLT = mat('#ffd93d', 0.4);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 사포 무늬: 적갈색 종이에 자잘한 모래 알갱이, 가운데에 번호
  const GRIT = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const g = cv.getContext('2d');
    g.fillStyle = '#b9714a'; g.fillRect(0, 0, 512, 512);
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 5200; i++) { g.fillStyle = ['rgba(96,52,30,0.55)', 'rgba(255,214,170,0.55)', 'rgba(140,82,52,0.6)'][i % 3]; const q = 1 + r() * 2.2; g.fillRect(r() * 512, r() * 512, q, q); }
    g.fillStyle = 'rgba(255,240,214,0.92)'; g.font = '900 60px "Maplestory","Apple SD Gothic Neo","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('120', 256, 218);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
  })();
  const W = 0.16; // 무늬 한 장이 덮는 너비 (m): 위에서 내려다본 자리 그대로 입혀 몸과 날개의 결이 이어짐
  const topUv = (g, dx = 0) => { const p = g.attributes.position, uv = []; for (let i = 0; i < p.count; i++) uv.push((p.getX(i) + dx) / W + 0.5, 0.5 - p.getZ(i) / W); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; };

  const ray = new THREE.Group();
  core.add(ray);
  const BODY = { parent: ray, c: [0, 0, 0], r: [0.0335, 0.0165, 0.043] };
  add(topUv(sph(1, 32, 20).scale(...BODY.r)), GRIT, ray, '몸');
  add(sph(1, 24, 14).scale(0.0295, 0.0125, 0.0395).translate(0, -0.0058, 0.0022), CREAM, ray, '배', 0);
  // 눈: 등 위로 볼록 솟은 눈두덩 (모래에 숨어도 이것만 나옴)
  const lids = new THREE.Group(); // 숨을 때 눈두덩만 잠망경처럼 쏙 올라온다 (안 올리면 눈동자까지 모래에 묻힘)
  ray.add(lids);
  const eyes = [-1, 1].map((s) => {
    const E = { parent: lids, c: [s * 0.0172, 0.0168, 0.0205], r: [0.0118, 0.0118, 0.0112] };
    add(topUv(sph(1, 20, 14).scale(...E.r).translate(...E.c)), GRIT, lids, '눈두덩');
    return E;
  });
  C.makeFace(BODY, { eye: 0.0205, gap: 0.0172, y: 0.0185, eyeShapes: eyes, mouthY: 0.0005, mouthW: 0.0225, blush: [0.0215, 0.003, 0.0115] });

  // 날개: 안쪽·바깥쪽 두 토막으로 물결치듯 꺾임. 앞은 둥글고 뒤로 갈수록 뾰족한 마름모
  const front = (x) => 0.034 * (1 - (x / 0.074) ** 1.7) - 0.006 * (x / 0.074), back = (x) => -0.036 * (1 - (x / 0.074) ** 1.35) - 0.006 * (x / 0.074);
  const wingPart = (s, x0, x1) => {
    const N = 9, M = 18, pos = [], idx = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
      const x = lerp(x0, x1, i / N), a = (j / M) * PI * 2, f = front(Math.min(x, 0.0738)), b = back(Math.min(x, 0.0738)), th = lerp(0.0085, 0.0014, (x / 0.074) ** 0.8);
      pos.push(s * (x - x0), Math.sin(a) * th, (f + b) / 2 + Math.cos(a) * (f - b) / 2);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = i * (M + 1) + j, r = [q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1]; if (s > 0) r.reverse(); idx.push(...r); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return topUv(g, s * x0);
  };
  const wings = [-1, 1].map((s) => {
    const a = new THREE.Group(), b = new THREE.Group();
    a.position.x = s * 0.02;
    ray.add(a);
    add(wingPart(s, 0.02, 0.05), GRIT, a, '날개');
    b.position.x = s * 0.0285;
    a.add(b);
    add(wingPart(s, 0.0485, 0.074), GRIT, b, '날개 끝');
    return { a, b, s };
  });
  // 꼬리: 가늘고 길게, 끝에 번개
  const tail = new THREE.Group();
  tail.position.set(0, 0.002, -0.038);
  ray.add(tail);
  const TP = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true }), cE = new THREE.Color('#8f5636');
  add(taperTube([[0, 0, 0.006], [0, 0.002, -0.02], [0, 0.008, -0.042], [0, 0.018, -0.058]], (t) => lerp(0.0062, 0.0021, t), (c) => c.copy(cE), { cap: true }), TP, tail, '꼬리');
  const bolt = new THREE.Group();
  bolt.position.set(0, 0.018, -0.058);
  tail.add(bolt);
  {
    const sh = new THREE.Shape([[0, -0.002], [0.008, 0.013], [0.0025, 0.0125], [0.0075, 0.028], [-0.0075, 0.0105], [-0.0015, 0.011], [-0.005, 0.0005]].map(([x, y]) => new THREE.Vector2(x * 1.15, y * 1.15)));
    add(new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2 }).translate(0, 0, -0.002).rotateX(-0.9), BOLT, bolt, '번개', 0.0016);
  }

  hooks.lie = 0;
  hooks.topY = 0.09;
  hooks.bangX = 0;
  hooks.angerX = -0.05;
  hooks.sweatAt = [0.036, 0.05, 0.016];
  hooks.dust = 'red';
  hooks.breath = 2.2;
  const bit = new THREE.CylinderGeometry(0.0075, 0.0068, 0.0016, 5), grit = new THREE.IcosahedronGeometry(0.0048, 0), spark = new THREE.OctahedronGeometry(0.0046, 0);
  hooks.hitFx = () => { C.chips(bit, [EDGE], core, 0.03, 3); C.chips(grit, [SAND, EDGE], core, 0.03, 4); }; // 사포 쪼가리와 모래알
  hooks.dieFx = () => { C.chips(bit, [EDGE], core, 0.03, 5); C.chips(grit, [SAND, EDGE, BOLT], core, 0.03, 6); };
  const sparks = (n) => { for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2; C.drift(spark, BOLT, C.at(core, Math.cos(a) * 0.05, 0.012, Math.sin(a) * 0.04), { life: 0.35, size: 0.7 + Math.random() * 0.7, v: new THREE.Vector3(Math.cos(a) * 0.12, 0.14 + Math.random() * 0.1, Math.sin(a) * 0.12) }); } };
  const spray = (n) => { for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; C.fall(grit, SAND, C.at(core, Math.cos(a) * 0.05, 0.004, Math.sin(a) * 0.04), new THREE.Vector3(Math.cos(a) * 0.16, 0.22 + Math.random() * 0.2, Math.sin(a) * 0.16), { outline: false, life: 0.8 }); } };

  // P 에 더하는 것: lift 떠 있는 높이 (0 숨음 ~ 1 떠 있음) · flap 날갯짓 각 · curl 날개 끝 각 · tw·tx 꼬리 · hz 몸 기울기
  let ph = 0;
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { lift: 1, flap: 0.12 * Math.sin(t * 2.4), curl: 0.2 * Math.sin(t * 2.4 - 0.9), tw: 0.2 * Math.sin(t * 1.7), tx: 0, bob: 0 });
    P.sy = 1 + 0.02 * Math.sin(t * 2.2);
    P.bob = 0.003 * Math.sin(t * 2.4 + 0.6);
    if (state === 'idle') return false;
    if (state === 'walk') { ph += dt * 7; P.flap = 0.34 * Math.sin(ph); P.curl = 0.42 * Math.sin(ph - 1); P.bob = -0.004 * Math.sin(ph); P.rx = 0.06; P.tw = 0.25 * Math.sin(ph * 0.5); return true; }
    if (state === 'peek') { // 날개로 모래를 덮으며 쏙 → 눈만 두리번 → 폴짝
      const h = smooth(seg(u, 0.15, 0.6)) * (1 - outBack(seg(u, 2.3, 2.6)));
      P.lift = 1 - h; P.flap = 0.5 * Math.sin(u * 26) * Math.sin(PI * seg(u, 0.1, 0.65)) - 0.1 * h; P.ry = 0.4 * Math.sin(PI * 2 * seg(u, 0.9, 2.1)) * h;
      if (once('in', 0.45)) spray(8); if (once('out', 2.32)) spray(8);
      if (u > 2.35) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') { // 뒤로 물러 웅크림 → 날개를 접고 휙 (0.47초) → 돌아옴
      const w = smooth(seg(u, 0, 0.26)) * (1 - seg(u, 0.28, 0.4)), h = smooth(seg(u, 0.28, 0.47)) * (1 - smooth(seg(u, 0.62, 1.1)));
      P.z = -0.02 * w + 0.06 * h; P.rx = -0.2 * w + 0.18 * h; P.flap = 0.5 * w - 0.35 * h; P.curl = 0.4 * w - 0.4 * h; P.tx = 0.7 * w; P.bob = 0.012 * w;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('hit', 0.45)) { sparks(5); C.dust(core, 0.004, 4, { size: 0.4, spread: 0.05 }); }
      return true;
    }
    if (state === 'skill') { // 쏙 숨음 → 모래 속에서 찌릿찌릿 (눈만) → 1.2초에 튀어나와 스침 → 납작 엎드려 헥헥
      const HIT = 1.2, RUN = 0.4, PANT = HIT + RUN;
      const h = smooth(seg(u, 0.05, 0.4)) * (1 - seg(u, HIT - 0.06, HIT + 0.04)), run = smooth(seg(u, HIT - 0.04, HIT + 0.05)) * (1 - smooth(seg(u, PANT - 0.05, PANT + 0.12)));
      const pant = smooth(seg(u, PANT, PANT + 0.2)) * (1 - smooth(seg(u, PANT + 1.0, PANT + 1.25)));
      P.lift = (1 - h) * (1 - 0.3 * pant); // 헥헥거릴 때는 바닥에 납작 엎드림 (묻히지 않게)
      P.flap = 0.5 * Math.sin(u * 30) * Math.sin(PI * seg(u, 0.05, 0.4)) - 0.3 * run - 0.04 * pant; P.curl = -0.45 * run - 0.08 * pant;
      P.x = Math.sin(u * 62) * 0.002 * h; P.rx = 0.12 * run; P.tx = 0.5 * h; P.sy *= 1 + 0.12 * Math.sin(u * 24) * pant;
      if (once('in', 0.3)) spray(8); if (once('out', HIT)) spray(10);
      for (const [i, at] of [0.45, 0.62, 0.78, 0.92, 1.05].entries()) if (once(`z${i}`, at)) sparks(3 + i);
      if (once('r1', HIT + 0.1)) sparks(5); if (once('r2', HIT + 0.25)) sparks(5);
      P.eyes = pant > 0.3 ? 'closed' : 'angry'; P.mouth = pant > 0.3 ? 'o' : 'grit'; P.sweat = pant > 0.3;
      return true;
    }
    if (state === 'notice') { P.tx = 0.5; P.flap = 0.4 * Math.sin(PI * seg(u, 0.1, 0.6)); }
    if (state === 'angry') { P.flap = 0.35 * Math.sin(u * 28); P.tx = 0.5; if (once('z', 0.3)) sparks(5); }
    return false;
  };
  hooks.apply = (P, { state }) => {
    const lay = P.limp;
    core.position.y = state === 'die' ? 0.05 * Math.sin(P.rz * 2) : 0; // 뒤집히는 동안 날개 끝이 땅을 안 긁게
    if (state === 'die') core.rotation.z = P.rz * 2; // 납작해서 옆으로 서면 이상함: 발라당 뒤집힘
    ray.position.y = lerp(lerp(HIDE, HOVER, P.lift) + (P.bob ?? 0) * Math.min(1, P.lift), -0.03, lay);
    lids.position.y = 0.0105 * Math.max(0, 1 - Math.max(0, P.lift) * 2) * (1 - lay);
    hooks.sweatAt[1] = ray.position.y + 0.034; // 땀은 엎드린 몸을 따라 내려감
    for (const { a, b, s } of wings) { a.rotation.z = s * (P.flap * (1 - lay) - 0.15 * lay); b.rotation.z = s * (P.curl * (1 - lay) - 0.25 * lay); }
    tail.rotation.set(P.tx - 0.2 * lay, P.tw, 0);
  };
  return C.api;
}
