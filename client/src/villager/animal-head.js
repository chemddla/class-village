// 동물 머리 NPC: 주민 몸은 그대로 두고 머리만 동물 머리로 바꿔 끼운다 (지금은 고양이)
// 주민 머리 관절(rig.head) 안의 사람 얼굴·눈·코·귀를 떼어 내고, 같은 자리에 고양이 머리를 붙인다. 정면은 +Z
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
// 두개골: 주민 캐릭터 머리 모양(headShape)에서 출발해 고양이처럼 둥글게 다듬는다
// · 사람 머리의 각진 사각 느낌을 동그란 타원구 쪽으로 섞고 · 가로로 조금 넓게 · 눈 아래 볼은 옆으로 살짝 통통하게
// 구의 각 방향(n)을 이 모양으로 옮긴 자리가 겉면이다 (털 무늬 그림의 각도와 겉면 자리가 정확히 같다)
import { headShape } from './villager.js';
const gauss = (x, w) => Math.exp(-((x / w) ** 2));
const dir = (a, th) => new THREE.Vector3(Math.sin(th) * Math.sin(a), Math.cos(th), Math.sin(th) * Math.cos(a));
const ROUND_R = [0.205, 0.182, 0.19]; // 섞을 타원구 반지름 (가로, 세로, 앞뒤)
const ROUND = 0.6; // 타원구 쪽으로 섞는 정도 (0 = 캐릭터 머리 그대로, 1 = 완전한 타원구)
const _h = new THREE.Vector3();
// 고양이마다 다른 얼굴형 (coat.head · 없으면 모두 같은 본 모양): w 너비 · top/low 위아래 높이 · d 앞뒤 · cheek 볼 · jaw 턱 너비(음수면 갸름) · snout 주둥이 내밀기
let HEAD_SHAPE = null;
export function withHeadShape(shape, fn) { const was = HEAD_SHAPE; HEAD_SHAPE = shape ?? null; try { return fn(); } finally { HEAD_SHAPE = was; } }
function catHead(n, out = new THREE.Vector3()) {
  headShape(n, _h);
  const e = 1 / Math.hypot(n.x / ROUND_R[0], n.y / ROUND_R[1], n.z / ROUND_R[2]);
  out.copy(n).multiplyScalar(e).lerp(_h, 1 - ROUND);
  out.x *= 1 + 0.07 * gauss(n.y + 0.3, 0.32) * Math.min(1, Math.abs(n.x) * 1.6); // 볼: 옆으로 살짝 통통
  if (HEAD_SHAPE) {
    const { w = 1, top = 1, low = 1, d = 1, cheek = 0, jaw = 0, snout = 0 } = HEAD_SHAPE;
    out.x *= w * (1 + cheek * gauss(n.y + 0.4, 0.55) * Math.min(1, Math.abs(n.x) * 1.6) + jaw * smooth(0.15, -0.85, n.y));
    out.y *= n.y > 0 ? top : low;
    out.z = out.z * d + (n.z > 0 ? snout * gauss(n.x, 0.34) * gauss(n.y + 0.46, 0.26) : 0);
  }
  return out;
}
const skullPoint = (a, th, k = 1) => catHead(dir(a, th)).multiplyScalar(k);
function skullNormal(a, th) {
  const e = 0.002;
  const da = skullPoint(a + e, th).sub(skullPoint(a - e, th));
  const dt = skullPoint(a, th + e).sub(skullPoint(a, th - e));
  return dt.cross(da).normalize();
}
export { skullPoint, skullNormal }; // 용병 모자·두건(merc-wear.js)도 같은 머리 겉면을 쓴다
// 구 지오메트리(반지름 1)의 정점을 방향 그대로 머리 겉면으로 (k: 겉면에서 띄우는 배율)
function toHead(g, k = 1) {
  const p = g.attributes.position;
  const n = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    catHead(n.fromBufferAttribute(p, i).normalize(), v).multiplyScalar(k); // 모양 함수는 n 을 끝까지 읽으므로 결과는 다른 벡터에
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const hyp = (x, y) => Math.sqrt(x * x + y * y); // 그림 칸마다 재는 거리: Math.hypot 은 몇 배 느리다
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
// 캔버스에 직접 칠하는 색: three 색은 선형 값이라 sRGB 로 되돌려 써야 화면에 고른 색 그대로 나온다
const hex = (c) => new THREE.Color(c).convertLinearToSRGB();
// 털끝 점(아비시니안): 칸마다 고정된 0~1 값
const tick = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };

// cream: 얼굴 가운데·귀 안쪽처럼 털이 옅어지는 색, white: 주둥이·턱, inner: 속귀 살색
export const CAT_COATS = {
  cheese: { label: '치즈 고양이', fur: '#ec8a3c', stripe: '#a5481c', cream: '#f8c690', white: '#fff4e8', iris: ['#fff3a6', '#f0b92c'], irisRim: ['#c07d1c', '#7a4a10'], irisShade: '70,40,10', inner: '#f4a7b0', whisker: '#fff6ec' },
  gray: { label: '회색 줄무늬', fur: '#a6abb6', stripe: '#6d7381', cream: '#d6d8de', white: '#f7f6f2', iris: ['#d6f5c8', '#3c9a62'], inner: '#f2b0bb', whisker: '#fbfbf8', face: 'smile' },
  // 샴: 크림색 몸에 얼굴(가면)·귀·앞발·다리·꼬리 끝이 진한 갈색 (points), 파란 눈에 속눈썹
  siamese: { label: '샴 고양이', fur: '#f3e8d6', stripe: '#4e3a30', cream: '#dcc6a6', white: '#fbf6ee', iris: ['#e4f4ff', '#4d93dc'], irisRim: ['#2d5f9c', '#183a68'], irisShade: '20,35,65', inner: '#e3a9ae', whisker: '#fbf8f2', points: true, nose: '#a87a78', face: 'pretty' },
  // 러시안블루: 줄무늬·흰 털 없이 온몸이 은빛 도는 청회색 (solid), 초록 눈, 회색 코
  russian: { label: '러시안블루', fur: '#8594ae', stripe: '#6a7792', cream: '#a5b2c8', white: '#a5b2c8', iris: ['#e4f8b0', '#3f9f52'], inner: '#d6a9b2', whisker: '#f2f4f7', solid: true, nose: '#6f7787', mouth: '#2f3540', face: 'cool' },
  black: { label: '턱시도', fur: '#3d3a40', stripe: '#3d3a40', cream: '#4a464d', white: '#fbf8f2', iris: ['#d8f7c0', '#4aa35a'], inner: '#e89cab', whisker: '#f4efe6', face: 'sleepy' },
  // 종마다 다른 생김새 (머리·몸 본 모양은 같고 그 위에 더한다)
// ear: 귀 밑변 w·높이 h·끝 둥글기 tip·자리(a, th)·바깥으로 눕는 정도 out, lynx: 귀 끝 털 · cheekTufts: 볼 옆 털 뭉치
// tail: 굵기 배율 r · 털 부숭부숭 fluff · 끝만 진하게 tip · mitted: 흰 앞발·가슴·주둥이 · ticked: 털끝마다 진한 점 · bullseye: 옆구리 소용돌이 무늬
// 랙돌: 샴보다 옅은 크림 몸에 연갈색 포인트, 큰 파란 눈, 흰 장갑·가슴, 목·볼에 긴 털
  ragdoll: { label: '랙돌', fur: '#f6eee2', stripe: '#8a6a58', cream: '#e6d6c0', white: '#fdf9f3', iris: ['#eaf6ff', '#5aa2e6'], irisRim: ['#2d5f9c', '#183a68'], irisShade: '20,35,65', inner: '#e8b0b4', whisker: '#fdfaf5', points: true, mitted: true, nose: '#c08e8c', face: 'pretty', ear: { w: 0.15, h: 0.13, tip: 0.026 }, cheekTufts: true, tail: { r: 1.8, fluff: 0.38 } },
  // 브리티시숏헤어: 무늬 없는 회청색 (solid), 구릿빛 눈, 윗눈꺼풀이 살짝 내려온 졸린 눈 (lidUp)
  british: { label: '브리티시숏헤어', fur: '#959aa5', stripe: '#767c88', cream: '#b4b8c1', white: '#b4b8c1', iris: ['#ffe7a8', '#e2902c'], irisRim: ['#b0661c', '#6e3c10'], irisShade: '70,40,10', inner: '#d9aab2', whisker: '#f4f5f7', solid: true, nose: '#7c808c', mouth: '#33363d', face: 'round', lidUp: 0.3, ear: { w: 0.125, h: 0.095, tip: 0.03, a: 1.12, th: 0.31, out: 0.85 }, tail: { r: 1.35 } },
  // 아메리칸숏헤어: 은빛 바탕에 굵은 검은 줄무늬
  american: { label: '아메리칸숏헤어', fur: '#c9cdd3', stripe: '#3b3e46', cream: '#e4e6ea', white: '#fbfaf7', iris: ['#e6f7b8', '#7fae3c'], inner: '#f2b0bb', whisker: '#fbfbf8', face: 'smile', bullseye: true },
  // 아비시니안: 줄무늬 없는 붉은 갈색 (solid), 금빛 도는 눈, 벽돌색 코
  abyssinian: { label: '아비시니안', fur: '#c27a46', stripe: '#8c4c28', cream: '#e3ad7e', white: '#ecc39c', iris: ['#f6f2a6', '#bca434'], irisRim: ['#8c6a1c', '#5a400e'], irisShade: '60,40,10', inner: '#eea2a4', whisker: '#fbf2e6', solid: true, ticked: true, nose: '#b8564e', mouth: '#4a2a1e', face: 'cool', ear: { w: 0.165, h: 0.19, tip: 0.012, a: 0.96, th: 0.25, out: 0.45 }, tail: { r: 0.85, tip: true } },
  // 노르웨이숲: 진갈색 줄무늬에 흰 주둥이·가슴
  norwegian: { label: '노르웨이숲', fur: '#8c6c50', stripe: '#3f2b1f', cream: '#c8a988', white: '#fbf6ee', iris: ['#e4f4c0', '#5a9a4a'], inner: '#eaa6ae', whisker: '#fbf8f2', ear: { w: 0.15, h: 0.16, tip: 0.012, lynx: true }, cheekTufts: true, tail: { r: 2, fluff: 0.4 } },
  // 페르시안(장묘종): 무늬 없는 새하얀 긴 털 (solid), 구릿빛 동그란 눈, 작고 둥근 귀가 낮게 벌어지고, 볼털·꼬리가 가장 풍성하다
  persian: { label: '페르시안', fur: '#f5f1ea', stripe: '#cdc4b8', cream: '#fffdf8', white: '#fffdf8', iris: ['#ffe9a8', '#e8962c'], irisRim: ['#b0661c', '#6e3c10'], irisShade: '70,40,10', inner: '#f0aab4', whisker: '#ffffff', solid: true, nose: '#f0a0a8', mouth: '#6a4a44', face: 'round', ear: { w: 0.125, h: 0.1, tip: 0.03, a: 1.1, th: 0.3, out: 0.72 }, cheekTufts: true, tail: { r: 1.8, fluff: 0.4 } },
  // 메인쿤: 짙은 고동색 바탕에 검은 줄무늬, 금빛 눈에 늠름한 눈매, 귀 끝 붓털이 달린 큰 귀, 갈기 같은 볼털과 굵은 꼬리 (덩치는 shared/cats.js size)
  mainecoon: { label: '메인쿤', fur: '#7a5a42', stripe: '#2e1f17', cream: '#d6c0a2', white: '#f6efe4', iris: ['#fff0a0', '#d9a520'], irisRim: ['#a06c14', '#5e3c0c'], irisShade: '70,40,10', inner: '#e3a0a6', whisker: '#fbf6ee', face: 'cool', ear: { w: 0.165, h: 0.19, tip: 0.012, a: 0.98, th: 0.25, out: 0.5, lynx: true }, cheekTufts: true, tail: { r: 1.9, fluff: 0.4 } },
  // wrinkle: 이마 주름 · noWhisker: 수염 없음 · earFluff: 귓속 솜털 색 · ear.fold: 귀 윗부분을 앞으로 꺾는 각 · spots: 몸 점박이 (size 점 크기 배율, ring 가운데가 옅은 로제트)
  // short: 몸 비율 (shortenBody 에 덮어쓸 값 · 먼치킨은 다리 짧게, 사바나는 다리 길게)
  // 스핑크스: 털 없는 살구빛 맨살 (solid), 이마 주름, 아주 큰 귀, 수염 없음, 가는 꼬리, 청록 눈
  sphynx: { label: '스핑크스', fur: '#e3bba8', stripe: '#b98878', cream: '#f0d3c4', white: '#f0d3c4', iris: ['#e6fbd0', '#5fb7a0'], inner: '#eea0a8', whisker: '#f0d3c4', solid: true, wrinkle: true, noWhisker: true, nose: '#d98c90', mouth: '#7a4a44', ear: { w: 0.2, h: 0.2, tip: 0.02, a: 0.95, th: 0.26, out: 0.6 }, tail: { r: 0.6 } },
  // 벵갈: 금빛 주황 바탕에 진갈색 로제트 점박이 (머리·다리·꼬리는 줄무늬), 초록 눈
  bengal: { label: '벵갈', fur: '#d99a44', stripe: '#3d2414', cream: '#f0c98c', white: '#fbf1e0', iris: ['#e8f7b0', '#58a84a'], inner: '#eea2a4', whisker: '#fbf6ec', spots: { size: 1.25, ring: true } },
  // 스코티시 폴드: 옅은 크림 줄무늬, 앞으로 접힌 작은 귀, 동글동글한 호박색 눈
  scottish: { label: '스코티시 폴드', fur: '#ecd4ae', stripe: '#cba473', cream: '#f8e8cc', white: '#fffaf0', iris: ['#fff0b0', '#e0a030'], irisRim: ['#b0661c', '#6e3c10'], irisShade: '70,40,10', inner: '#f0aab4', whisker: '#fffaf2', face: 'round', ear: { w: 0.14, h: 0.1, tip: 0.03, a: 1.0, th: 0.28, out: 0.55, fold: 2.1 }, tail: { r: 1.3 } },
  // 검은 고양이: 흰 털 하나 없이 온몸이 까만색 (solid), 샛노란 눈
  blackcat: { label: '검은 고양이', fur: '#2c2a30', stripe: '#1b191e', cream: '#3b383f', white: '#3b383f', iris: ['#fff7a0', '#f2c21c'], irisRim: ['#b07c10', '#6a4608'], irisShade: '50,35,5', inner: '#8a5a68', whisker: '#f4efe6', solid: true, earFluff: 'rgba(170,125,140,.5)', nose: '#4a4048', mouth: '#77717c', tail: { r: 0.9 } },
  // 먼치킨: 연한 모카 줄무늬, 다리·팔이 아주 짧다
  munchkin: { label: '먼치킨', fur: '#c2a688', stripe: '#806650', cream: '#e2cfb6', white: '#fbf6ee', iris: ['#fbf0b0', '#b98a3c'], irisRim: ['#8c6a1c', '#5a400e'], irisShade: '60,40,10', inner: '#f2aab2', whisker: '#fbf8f2', short: { leg: 0.22, arm: 0.62 } },
  // 사바나 캣: 모래빛 바탕에 작고 까만 점, 높이 선 아주 큰 귀, 긴 다리, 황록색 눈
  savannah: { label: '사바나 캣', fur: '#d8b47c', stripe: '#241a14', cream: '#ecd6ae', white: '#fbf3e2', iris: ['#f4f4a8', '#9cb03c'], inner: '#e8a4a4', whisker: '#fbf6ec', face: 'cool', spots: { size: 0.8 }, ear: { w: 0.17, h: 0.21, tip: 0.02, a: 0.85, th: 0.22, out: 0.35 }, tail: { r: 0.9 }, short: { leg: 0.82, torso: 0.84, arm: 0.8 } },
  // 코리안숏헤어: 갈색 고등어 줄무늬에 흰 주둥이·가슴·앞발, 연둣빛 노란 눈 (동네에서 흔히 보는 고양이)
  korean: { label: '코리안숏헤어', fur: '#a8865e', stripe: '#4a3322', cream: '#d6bc96', white: '#fbf6ee', iris: ['#f4f4b0', '#a8b43c'], inner: '#f0a8b0', whisker: '#fbf8f2', face: 'smile', mitted: true },
};

// ── 얼굴 배치 (a: 정면에서 +x 쪽으로 돈 각, th: 정수리에서 내려온 각 · π 배수) ──
// 참고 그림처럼: 눈은 얼굴 가운데 높이에 넉넉히 떨어져 아몬드 꼴, 코·입은 작고 눈 아래로 조금 떨어져, 주둥이·턱은 옅은 크림색으로 번지듯
const FACE = {
  eyeA: 0.46, eyeTh: 0.55, eyeW: 0.28, eyeH: 0.245, // 눈 간격(eyeA)·높이(eyeTh)·크기
  padA: 0.085, padTh: 0.675, chinTh: 0.725, // 코 바로 밑 통통한 하얀 솜방망이 둘 + 작은 턱
  noseTh: 0.638,
};

// 머리 털 무늬: 수채화처럼 부드럽게 한 장에 칠한다 (가로 = 둘레 2π, 세로 = 정수리 0 ~ 턱 밑 π)
// 둘레 좌표는 three 의 구(SphereGeometry) 규칙: u=0.25 가 정면(+Z)
// 털 종류마다 한 번만 칠해 여러 고양이가 함께 쓴다 (shared: disposeTree 가 지우지 않는다)
const TEX_CACHE = new Map();
function cachedTex(key, make) {
  let t = TEX_CACHE.get(key);
  if (!t) {
    t = make();
    t.userData.shared = true;
    TEX_CACHE.set(key, t);
  }
  return t;
}
function furTexture(coat) {
  return cachedTex(coat, () => paintFurTexture(coat));
}
// 줄인 그림: 마을처럼 멀리서만 보는 곳은 큰 그림을 칠한 뒤 줄여 써 그래픽 메모리를 아낀다 (f=0.5 면 1/4)
// 줄인 그림만 털 종류마다 한 번 만들어 두고, 큰 그림은 줄이자마자 버린다
function smallTex(key, paint, f) {
  return cachedTex(`${key}:small${f}`, () => {
    const big = paint();
    const src = big.image;
    const cv = document.createElement('canvas');
    cv.width = Math.round(src.width * f);
    cv.height = Math.round(src.height * f);
    const g = cv.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, cv.width, cv.height);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = big.colorSpace;
    tex.anisotropy = big.anisotropy;
    big.dispose();
    return tex;
  });
}
// k: 그림 크기 배율. 마을 고양이는 0.5 로 처음부터 작게 칠한다: 크게 칠한 뒤 줄이니 칸이 4배라 고양이 19마리에 로딩이 몇 초씩 길어졌다 (2026-12-23)
function paintFurTexture(coat, k = 1) { const it = furRows(coat, k); for (;;) { const r = it.next(); if (r.done) return r.value; } }
const liteFurKey = (coat) => `${coat.label}:fur:lite`;
// 고양이 털 그림을 조각내어 미리 칠해 둔다 (노는 중에 만드는 용병: 한꺼번에 칠하면 이 PC 에서도 0.3~1.3초 멈췄다). 몸은 그 털 색 고양이의 맨몸(rig)이 있어야 한다
export function* catFurSteps(rig, coatName) {
  const coat = CAT_COATS[coatName] ?? CAT_COATS.cheese, key = liteFurKey(coat);
  if (!TEX_CACHE.has(key)) { const tex = yield* furRows(coat, 0.5); cachedTex(key, () => tex); }
  const PAINT = bodyPaint(coat), parts = [];
  rig.root.updateMatrixWorld(true);
  const base = rig.shoulderR.getWorldPosition(new THREE.Vector3()).y;
  rig.root.traverse((m) => { if (m.isMesh && !m.userData.isOutline && m.userData.toon === undefined && PAINT[m.name]) parts.push(m); });
  for (const m of parts) { if (TEX_CACHE.has(`${coat.label}:body:${m.name}`)) continue; yield; bodyTexture(coat, PAINT, m, base); }
}
function* furRows(coat, k) {
  const W = 2048 * k;
  const H = 1024 * k;
  const dot = 4 * k; // 털끝 점 한 칸의 크기 (그림 크기가 달라도 점 크기는 같게)
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const img = g.createImageData(W, H);
  const fur = hex(coat.fur);
  const stripe = hex(coat.stripe);
  const cream = hex(coat.cream);
  const white = hex(coat.white);
  const blush = hex('#f4a3ae');
  // 둥근 붓터치: p0 → p2 로 휘는 2차 곡선(p1 이 휘는 쪽). 가운데가 굵고 양 끝이 가늘다 · 좌표는 [a, th(π 배수)]
  // 붓 범위(세 점을 감싼 네모 + 굵기) 밖은 바로 0: 그림 전체 200만 칸마다 곡선을 24번씩 재느라 머리 하나 만드는 데 5초가 걸렸다
  const brush = (a, th, p0, p1, p2, w) => {
    const m = w + 0.016;
    if (a < Math.min(p0[0], p1[0], p2[0]) - m || a > Math.max(p0[0], p1[0], p2[0]) + m) return 0;
    if (th < Math.min(p0[1], p1[1], p2[1]) * PI - m || th > Math.max(p0[1], p1[1], p2[1]) * PI + m) return 0;
    let best = 1;
    let bt = 0;
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const u = 1 - t;
      const ca = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0];
      const ct = (u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]) * PI;
      const d = hyp(a - ca, th - ct);
      if (d < best) { best = d; bt = t; }
    }
    return smooth(0.014, 0, best - w * (0.45 + 0.55 * Math.sin(PI * (0.08 + 0.84 * bt))));
  };
  // 늘 같은 자리에 긋는 붓: 곡선의 점 25개를 미리 재 둔다 (칸마다 다시 셈하니 고양이 19마리 털 그림이 로딩에서 1초를 썼다, 2026-12-26). 값은 brush 와 똑같다
  const stroke = (p0, p1, p2, w) => {
    const m = w + 0.016;
    const a0 = Math.min(p0[0], p1[0], p2[0]) - m, a1 = Math.max(p0[0], p1[0], p2[0]) + m;
    const t0 = Math.min(p0[1], p1[1], p2[1]) * PI - m, t1 = Math.max(p0[1], p1[1], p2[1]) * PI + m;
    const ca = new Float64Array(25), ct = new Float64Array(25), wide = new Float64Array(25);
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, u = 1 - t;
      ca[i] = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0];
      ct[i] = (u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]) * PI;
      wide[i] = w * (0.45 + 0.55 * Math.sin(PI * (0.08 + 0.84 * t)));
    }
    return (a, th) => {
      if (a < a0 || a > a1 || th < t0 || th > t1) return 0;
      let best = 1, bi = 0;
      for (let i = 0; i <= 24; i++) {
        const d = hyp(a - ca[i], th - ct[i]);
        if (d < best) { best = d; bi = i; }
      }
      return smooth(0.014, 0, best - wide[bi]);
    };
  };
  const TICKED = [stroke([0, 0.12], [0.01, 0.25], [0, 0.4], 0.03), stroke([0.12, 0.16], [0.14, 0.28], [0.2, 0.4], 0.026), stroke([0.6, 0.56], [0.8, 0.55], [1.0, 0.53], 0.022)];
  const WRINKLES = [...[0.3, 0.36, 0.42].map((t) => stroke([0, t], [0.15, t - 0.01], [0.3, t + 0.01], 0.008)), // 눈썹 너비까지만: 길면 옆에서 뺨의 긁힌 자국처럼 보인다
    stroke([0.07, 0.44], [0.06, 0.48], [0.08, 0.52], 0.007)];
  const FOREHEAD = stroke([0, 0.1], [0.01, 0.25], [0, 0.42], 0.05);
  const BROWS = [-1, 1].map((k) => [stroke([k * 0.2, 0.1], [k * 0.19, 0.24], [k * 0.13, 0.38], 0.042), stroke([k * 0.42, 0.16], [k * 0.4, 0.27], [k * 0.33, 0.37], 0.034)]);
  const CHEEKS = [stroke([0.48, 0.57], [0.75, 0.55], [1.1, 0.5], 0.04), stroke([0.62, 0.65], [0.95, 0.62], [1.35, 0.58], 0.04), stroke([0.78, 0.72], [1.05, 0.7], [1.4, 0.67], 0.035)];
  const alt = hex(coat.alt ?? coat.stripe), mk = { s: 0, alt: 0, w: 0, top: 0 }; // coat.marks: 줄무늬 대신 저마다의 무늬 (s 줄무늬 색 · alt 둘째 털색 · w 흰 털 · top 흰 주둥이 위에 긋는 줄)
  // 한 줄 칠하기는 보통 함수로 따로 둔다: 조각내어 만드는 함수(function*) 안에서 칸마다 돌리면 브라우저가 빠른 코드로 못 바꿔 몇 배 느리다
  const data = img.data;
  // 색 섞기는 색 객체(THREE.Color) 없이 숫자 셋으로 한다 (수식은 Color.lerp 와 같아 그림은 그대로): 칸마다 객체를 거치면 그림 한 장이 세 배 느리다
  const furR = fur.r, furG = fur.g, furB = fur.b, stripeR = stripe.r, stripeG = stripe.g, stripeB = stripe.b, creamR = cream.r, creamG = cream.g, creamB = cream.b;
  const whiteR = white.r, whiteG = white.g, whiteB = white.b, blushR = blush.r, blushG = blush.g, blushB = blush.b, altR = alt.r, altG = alt.g, altB = alt.b;
  // 털 설정값도 칸마다 다시 찾지 않게 미리 꺼내 둔다
  const solid = !!coat.solid, ticked = !!coat.ticked, wrinkle = !!coat.wrinkle, points = !!coat.points, mitted = !!coat.mitted, softFace = !!coat.softFace, cheekTufts = !!coat.cheekTufts;
  const marksOn = !!coat.marks, blushOn = coat.face === 'smile' || !!coat.blush;
  const paintRow = (y) => {
    const th = ((y + 0.5) / H) * PI;
    for (let x = 0; x < W; x++) {
      let a = ((x + 0.5) / W) * 2 * PI - PI / 2;
      if (a > PI) a -= 2 * PI;
      const aa = Math.abs(a);
      let r = furR, g = furG, b = furB;
      // 얼굴 가운데(눈 사이~볼)는 옅은 크림색으로 번진다
      { const k_ = 0.4 * smooth(1, 0.2, hyp(a / 0.6, (th - PI * 0.66) / (PI * 0.12))); r += (creamR - r) * k_; g += (creamG - g) * k_; b += (creamB - b) * k_; }
      let s = 0;
      if (solid) {
        // 온몸 한 빛깔: 주둥이·턱 둘레만 살짝 밝게 번지고, 정수리 쪽은 아주 조금 짙게
        const mz = Math.min(
          hyp(aa / 0.3, (th - PI * 0.675) / (PI * 0.06)),
          hyp(aa / 0.6, (th - PI * 0.86) / (PI * 0.17)),
        );
        { const k_ = 0.6 * smooth(1.4, 0.5, mz); r += (creamR - r) * k_; g += (creamG - g) * k_; b += (creamB - b) * k_; }
        { const k_ = 0.25 * smooth(PI * 0.45, PI * 0.1, th); r += (stripeR - r) * k_; g += (stripeG - g) * k_; b += (stripeB - b) * k_; }
        if (ticked) {
          { const k_ = 0.4 * tick(Math.floor(x / dot), Math.floor(y / dot)) * smooth(PI * 0.7, PI * 0.5, th); r += (stripeR - r) * k_; g += (stripeG - g) * k_; b += (stripeB - b) * k_; } // 털끝 점: 주둥이·턱은 깨끗하게
          // 이마 M 자 무늬 · 눈꼬리에서 뻗는 아이라인
          let m = Math.max(TICKED[0](a, th), TICKED[1](aa, th));
          m = Math.max(m, TICKED[2](aa, th));
          { const k_ = 0.85 * m; r += (stripeR - r) * k_; g += (stripeG - g) * k_; b += (stripeB - b) * k_; }
        }
        if (wrinkle) { // 스핑크스: 이마 가로 주름 셋 · 미간 세로 주름
          let w = 0;
          for (const f of WRINKLES) w = Math.max(w, f(aa, th));
          { const k_ = 0.42 * w; r += (stripeR - r) * k_; g += (stripeG - g) * k_; b += (stripeB - b) * k_; }
        }
        const i = (y * W + x) * 4;
        data[i] = r * 255;
        data[i + 1] = g * 255;
        data[i + 2] = b * 255;
        data[i + 3] = 255;
        continue;
      }
      if (points) {
        // 샴 가면: 코를 가운데로 눈·주둥이를 덮는 진한 갈색 타원. 이마·뒤통수로 갈수록 크림색으로 부드럽게 옅어진다
        const mk = hyp(a / 0.78, (th - PI * 0.64) / (PI * (th < PI * 0.64 ? 0.2 : 0.26)));
        { const k_ = 0.5 * smooth(1.2, 2.2, aa) * smooth(PI * 0.15, PI * 0.5, th); r += (creamR - r) * k_; g += (creamG - g) * k_; b += (creamB - b) * k_; } // 뒤통수는 살짝 짙은 크림
        { const k_ = 0.95 * smooth(1.2, 0.45, mk); r += (stripeR - r) * k_; g += (stripeG - g) * k_; b += (stripeB - b) * k_; }
        if (mitted) { // 랙돌: 코 밑 주둥이·턱은 하얗게
          const m = Math.min(hyp(aa / 0.22, (th - PI * 0.69) / (PI * 0.05)), hyp(aa / 0.5, (th - PI * 0.87) / (PI * 0.15)));
          { const k_ = smooth(1.3, 0.6, m); r += (whiteR - r) * k_; g += (whiteG - g) * k_; b += (whiteB - b) * k_; }
        }
        const i = (y * W + x) * 4;
        data[i] = r * 255;
        data[i + 1] = g * 255;
        data[i + 2] = b * 255;
        data[i + 3] = 255;
        continue;
      }
      if (marksOn) {
        mk.s = mk.alt = mk.w = mk.top = 0;
        coat.marks(mk, (p0, p1, p2, w) => brush(a, th, p0, p1, p2, w), (p0, p1, p2, w) => brush(aa, th, p0, p1, p2, w), a, th / PI);
        { const k_ = Math.min(1, mk.alt); r += (altR - r) * k_; g += (altG - g) * k_; b += (altB - b) * k_; } { const k_ = Math.min(1, mk.s); r += (stripeR - r) * k_; g += (stripeG - g) * k_; b += (stripeB - b) * k_; } { const k_ = Math.min(1, mk.w); r += (whiteR - r) * k_; g += (whiteG - g) * k_; b += (whiteB - b) * k_; }
      } else {
      // 이마: 가운데 굵은 호랑이 줄 (정수리에서 미간으로 내려오며 가늘어짐) + 양옆으로 퍼지는 굵은 줄 (치즈 태비)
      if (aa < 0.7 && th < PI * 0.52) {
        s = Math.max(s, FOREHEAD(a, th));
        for (const [f, g2] of BROWS) {
          s = Math.max(s, 0.95 * f(a, th));
          s = Math.max(s, 0.85 * g2(a, th));
        }
        if (softFace) s *= smooth(PI * 0.44, PI * 0.31, th); // 줄 끝이 뭉툭하지 않고 옅어지게
      }
      // 눈꼬리에서 옆으로 굵게 뻗는 줄 + 볼 옆 굵은 가로줄 둘
      s = Math.max(s, CHEEKS[0](aa, th));
      s = Math.max(s, CHEEKS[1](aa, th));
      s = Math.max(s, 0.9 * CHEEKS[2](aa, th));
      // 뒤통수: 가로 띠, 옆으로 가며 가늘어진다
      if (aa > 1.7 && th > PI * 0.08 && th < PI * 0.8) {
        const w = smooth(1.7, 2.3, aa);
        const f = ((th / (PI * 0.09)) % 1 + 1) % 1;
        s = Math.max(s, 0.85 * smooth(0.05, 0, Math.abs(f - 0.5) - 0.15 * w));
      }
      if (cheekTufts) s *= 1 - smooth(0.7, 0.95, aa) * smooth(2.45, 2.1, aa) * smooth(PI * 0.36, PI * 0.48, th); // 긴 털 볼에는 줄무늬 없이
      { const k_ = s; r += (stripeR - r) * k_; g += (stripeG - g) * k_; b += (stripeB - b) * k_; }
      }
      // 주둥이·턱: 코 옆에서 턱 밑까지 하얗게 번진다 (경계 없이 부드럽게)
      const m = Math.min(
        hyp(aa / (softFace ? 0.4 : 0.26), (th - PI * 0.675) / (PI * (softFace ? 0.066 : 0.05))), // softFace: 주둥이 덩어리보다 넓게 번져 흰 경계가 가면처럼 끊기지 않게
        hyp(aa / 0.6, (th - PI * 0.86) / (PI * 0.17)),
      );
      { const k_ = smooth(1.35, 0.6, m); r += (whiteR - r) * k_; g += (whiteG - g) * k_; b += (whiteB - b) * k_; }
      if (mk.top) { const k_ = Math.min(1, mk.top); r += (stripeR - r) * k_; g += (stripeG - g) * k_; b += (stripeB - b) * k_; }
      // 웃는 얼굴: 눈 아래 볼에 옅은 분홍 홍조
      if (blushOn) { const k_ = 0.45 * smooth(1, 0.2, hyp((aa - 0.5) / 0.16, (th - PI * 0.655) / (PI * 0.035))); r += (blushR - r) * k_; g += (blushG - g) * k_; b += (blushB - b) * k_; }
      const i = (y * W + x) * 4;
      data[i] = r * 255;
      data[i + 1] = g * 255;
      data[i + 2] = b * 255;
      data[i + 3] = 255;
    }
  };
  for (let y = 0; y < H; y++) { paintRow(y); if (y % 4 === 3) yield; }
  g.putImageData(img, 0, 0);
  const X = (a) => ((a + PI / 2) / (2 * PI)) * W;
  const Y = (th) => (th / PI) * H;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 눈: 투명한 바탕에 순하고 초롱초롱한 아기 고양이 눈.
// 세로로 넉넉한 둥근 눈에 눈꼬리·눈머리를 살짝 내리고, 크고 동그란 검은 동공, 동공 왼쪽 위에 크고 선명한 흰 반짝이 하나.
// 눈꼬리는 그림의 오른쪽(u=1). 캐릭터 오른쪽 눈(-x)은 눈 모양만 좌우를 뒤집고, 반짝이는 두 눈 모두 왼쪽 위
// 눈 그림을 이만큼 줄여 그리고, 눈 조각은 그만큼 넓혀서 눈 크기는 그대로 둔다
const EYE_FIT = 0.78;
function eyeTexture(coat, mirror) {
  return cachedTex(`${coat.label}:eye:${mirror ? 1 : 0}`, () => paintEyeTexture(coat, mirror));
}
function paintEyeTexture(coat, mirror) {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const C = S / 2;
  if (coat.face === 'smile') return smileEyeTexture(cv, g, S, mirror);
  g.save();
  if (mirror) { g.translate(S, 0); g.scale(-1, 1); }
  g.translate(C, C);
  const Y = coat.eye ?? {}; // 저마다의 눈: tilt 눈꼬리 기울기 · sy 위아래 폭 · pupil 동공 너비 · spark 작은 반짝이 하나 더
  g.rotate(Y.tilt ?? (coat.face === 'cool' ? -0.3 : coat.face === 'round' ? -0.05 : -0.2)); // 눈꼬리(바깥)를 살짝 위로 (당당한 눈은 조금 더)
  g.scale(EYE_FIT, EYE_FIT); // 바깥 하얀 테두리가 들어갈 자리를 남긴다
  if (coat.face === 'cool') g.scale(1.04, 0.88); // 당당한 눈은 위아래로 조금 가늘고 길게
  if (coat.face === 'round') g.scale(0.96, 1.06); // 브리티시: 동글동글한 눈
  if (Y.sy) g.scale(1, Y.sy);
  // 눈 (참고 사진): 동그란 레몬 꼴. 눈머리(안쪽, 그림 왼쪽)는 코 쪽 아래로 살짝 뾰족하고,
  // 윗선은 높게 둥글며 눈꼬리(바깥, 그림 오른쪽)로 완만히 내려오고, 아랫선은 크게 둥글다
  const shape = (k) => {
    g.beginPath();
    g.moveTo(-S * 0.48 * k, S * 0.12 * k);
    g.bezierCurveTo(-S * 0.42 * k, -S * 0.42 * k, S * 0.3 * k, -S * 0.56 * k, S * 0.47 * k, -S * 0.04 * k);
    g.bezierCurveTo(S * 0.56 * k, S * 0.42 * k, -S * 0.12 * k, S * 0.62 * k, -S * 0.48 * k, S * 0.12 * k);
    g.closePath();
  };
  // 눈 모양을 따라 감싸는 하얀 털 테두리 (바깥으로 갈수록 털빛에 부드럽게 녹아든다). 샴은 진한 가면이라 테두리 없이
  if (!coat.points && !coat.solid) {
  g.save();
  g.filter = `blur(${S * 0.012}px)`;
  g.fillStyle = 'rgba(255,244,232,0.55)';
  shape(1.22);
  g.fill();
  g.filter = 'none';
  g.fillStyle = coat.eye?.halo ?? coat.white;
  shape(1.15);
  g.fill();
  g.restore();
  }
  g.fillStyle = coat.irisRim ? '#3a2412' : '#1f2a1f'; // 얇고 진한 눈 테두리
  shape(1);
  g.fill();
  g.save();
  shape(0.93);
  g.clip();
  // 홍채: 눈 전체를 채우는 연둣빛 초록. 아래 가운데가 밝고 가장자리로 진해지며, 맨 가장자리에 진한 테
  const gr = g.createRadialGradient(0, S * 0.2, S * 0.03, 0, S * 0.04, S * 0.5);
  gr.addColorStop(0, coat.iris[0]);
  gr.addColorStop(0.62, coat.iris[1]);
  const [rim1, rim2] = coat.irisRim ?? ['#2f6b3e', '#1e3f26']; // 홍채 가장자리 진한 테
  gr.addColorStop(0.86, rim1);
  gr.addColorStop(1, rim2);
  g.fillStyle = gr;
  g.fillRect(-S, -S, 2 * S, 2 * S);
  // 위 눈꺼풀 그늘
  const sh = g.createLinearGradient(0, -S * 0.45, 0, -S * 0.12);
  const shade = coat.irisShade ?? '15,30,20'; // 위 눈꺼풀 그늘 색 (r,g,b)
  sh.addColorStop(0, `rgba(${shade},.45)`);
  sh.addColorStop(1, `rgba(${shade},0)`);
  g.fillStyle = sh;
  g.fillRect(-S, -S, 2 * S, 2 * S);
  // 동공: 세로로 긴 큰 타원. 위는 윗눈꺼풀에 닿고 아래는 아랫선 가까이까지 내려와 홍채는 양옆·아래에 테처럼 남는다.
  // 가장자리는 짙은 청록으로 살짝 번진다
  g.save();
  g.translate(-S * 0.01, S * 0.0);
  g.scale(Y.pupil ?? (coat.face === 'cool' ? 0.76 : 1), 1.45); // 당당한 눈은 동공을 조금 가늘게
  const pg = g.createRadialGradient(0, 0, S * 0.2, 0, 0, S * 0.28);
  pg.addColorStop(0, '#0b0f0c');
  pg.addColorStop(0.75, coat.irisRim ? '#140f08' : '#101a14');
  pg.addColorStop(1, coat.irisRim ? 'rgba(60,40,10,0)' : 'rgba(16,40,28,0)');
  g.fillStyle = pg;
  g.beginPath();
  g.arc(0, 0, S * 0.28, 0, 2 * PI);
  g.fill();
  g.restore();
  g.restore();
  g.restore();
  const cx = mirror ? S - C : C;
  if (coat.face === 'pretty') prettyLashes(g, S, mirror, coat);
  if (coat.lidUp) sleepyLid(g, S, mirror, coat); // 살짝 졸린 눈은 반짝이를 남긴다 (아래)
  if (coat.face === 'sleepy') sleepyLid(g, S, mirror, coat);
  else {
    // 반짝이: 동공 왼쪽 위에 또렷한 흰 점 + 동공 아래쪽 옅은 반사 (두 눈 모두 같은 쪽)
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(cx - S * 0.12, C - S * (coat.face === 'cool' || coat.lidUp ? 0.13 : 0.2), S * (coat.face === 'cool' ? 0.06 : 0.07), 0, 2 * PI); // 가는 눈은 반짝이가 눈 밖으로 나가지 않게 조금 아래로
    g.fill();
    if (Y.spark) { g.beginPath(); g.arc(cx + S * 0.13, C - S * 0.03, S * 0.034, 0, 2 * PI); g.fill(); }
  }
  g.fillStyle = 'rgba(255,255,255,.5)';
  g.beginPath();
  g.ellipse(cx + S * 0.06, C + S * 0.14, S * 0.07, S * 0.028, -0.3, 0, 2 * PI);
  g.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 예쁜 눈: 윗눈매에 바짝 붙은 옅은 장밋빛 섀도, 가늘게 시작해 눈꼬리로 굵어지는 짙은 갈색 아이라인(살짝 번진 그림자까지),
// 눈꼬리 쪽에 아이라인을 따라 눕힌 짧은 속눈썹 다섯 가닥 (밖으로 솟지 않게).
// 눈 모양(shape)과 같은 좌표·같은 기울기에서 그린다
function prettyLashes(g, S, mirror, coat) {
  g.save();
  if (mirror) { g.translate(S, 0); g.scale(-1, 1); }
  g.translate(S / 2, S / 2);
  g.rotate(coat.eye?.tilt ?? -0.2);
  g.scale(EYE_FIT, EYE_FIT);
  if (coat.eye?.sy) g.scale(1, coat.eye.sy);
  const ink = '#1e120c';
  // 윗눈매 곡선 (shape 의 첫 곡선)
  const P0 = [-S * 0.48, S * 0.12], P1 = [-S * 0.42, -S * 0.42], P2 = [S * 0.3, -S * 0.56], P3 = [S * 0.47, -S * 0.04];
  const at = (t) => {
    const u = 1 - t;
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [0, 1].map((j) => k[0] * P0[j] + k[1] * P1[j] + k[2] * P2[j] + k[3] * P3[j]);
  };
  const upper = (k, dy = 0) => {
    g.moveTo(P0[0] * k, P0[1] * k + dy);
    g.bezierCurveTo(P1[0] * k, P1[1] * k + dy, P2[0] * k, P2[1] * k + dy, P3[0] * k, P3[1] * k + dy);
  };
  // 섀도: 눈 뒤에 (destination-over) 윗눈매를 따라 번지게. 눈머리→눈꼬리 잇는 선 위쪽만, 눈꼬리 쪽이 조금 더 진하다
  g.save();
  g.globalCompositeOperation = 'destination-over';
  g.beginPath();
  g.moveTo(-S * 0.7, P0[1] - S * 0.02);
  g.lineTo(S * 0.7, P3[1] - S * 0.1);
  g.lineTo(S * 0.7, -S * 0.8);
  g.lineTo(-S * 0.7, -S * 0.8);
  g.closePath();
  g.clip();
  // 윗눈매에 바짝 붙은 좁은 띠로 (넓은 덩어리로 칠하면 분홍 얼룩처럼 뜬다). 눈머리는 거의 없고 눈꼬리로 갈수록 조금 진하게
  g.filter = `blur(${S * 0.03}px)`;
  const sg = g.createLinearGradient(-S * 0.4, 0, S * 0.5, 0);
  sg.addColorStop(0, 'rgba(150,95,100,0)');
  sg.addColorStop(0.45, 'rgba(150,95,100,0.22)');
  sg.addColorStop(1, 'rgba(140,85,92,0.38)');
  g.strokeStyle = sg;
  g.lineCap = 'round';
  g.lineWidth = S * 0.13;
  g.beginPath();
  upper(1.0, -S * 0.03);
  g.stroke();
  g.restore();
  g.fillStyle = ink;
  g.strokeStyle = ink;
  g.lineCap = 'round';
  // 아이라인: 먼저 넓고 옅게 번진 그림자, 그 위에 또렷한 선 (눈머리 가늘게 → 눈꼬리 굵게)
  const liner = (scale) => {
    for (let i = 0; i < 40; i++) {
      const t0 = 0.1 + (i / 40) * 0.9, t1 = 0.1 + ((i + 1) / 40) * 0.9;
      g.lineWidth = S * (0.008 + 0.03 * t0 * t0) * scale;
      g.beginPath();
      g.moveTo(...at(t0));
      g.lineTo(...at(t1));
      g.stroke();
    }
    // 눈꼬리 끝을 살짝 빼낸 짧은 날개
    g.lineWidth = S * 0.03 * scale;
    g.beginPath();
    g.moveTo(...P3);
    g.quadraticCurveTo(S * 0.52, -S * 0.07, S * 0.56, -S * 0.12);
    g.stroke();
  };
  g.save();
  g.globalAlpha = 0.3;
  g.filter = `blur(${S * 0.012}px)`;
  liner(1.8);
  g.restore();
  liner(1);
  // 속눈썹: 눈매 밖으로 솟지 않게, 아이라인에 거의 누워 눈꼬리 쪽으로 짧게 그은 붓끝 (선 위에 그린 그림처럼)
  for (const [t, len, tilt] of [[0.66, 0.042, 1.2], [0.74, 0.05, 1.3], [0.82, 0.057, 1.45], [0.9, 0.062, 1.6], [0.97, 0.058, 1.85]]) {
    const [x, y] = at(t);
    const [x2, y2] = at(t + 0.01);
    const tx0 = x2 - x, ty0 = y2 - y;
    const tl = Math.hypot(tx0, ty0);
    const nx = ty0 / tl, ny = -tx0 / tl; // 바깥(위) 법선
    const tx = tx0 / tl, ty = ty0 / tl; // 눈꼬리 쪽 방향
    const L = S * len;
    const ex = x + (nx + tx * tilt) * L, ey = y + (ny + ty * tilt) * L; // 끝점: 바깥 쪽으로 눕는다
    const cx = x + nx * L * 0.75, cy = y + ny * L * 0.75; // 처음엔 곧게 위로, 끝에서 휜다
    const w = S * 0.018; // 뿌리 굵기 (진하게)
    g.beginPath();
    g.moveTo(x - tx * w, y - ty * w);
    g.quadraticCurveTo(cx - tx * w * 0.4, cy - ty * w * 0.4, ex, ey);
    g.quadraticCurveTo(cx + tx * w * 0.6, cy + ty * w * 0.6, x + tx * w, y + ty * w);
    g.closePath();
    g.fill();
  }
  g.restore();
}

// 졸린 눈: 윗눈꺼풀이 눈 절반 넘게 내려와 덮는다. 덮인 윗부분은 지워(투명) 털이 그대로 보이고,
// 눈꺼풀 끝은 눈꼬리 쪽으로 살짝 처진다. 따로 선은 긋지 않고 눈매로만 (선이 있으면 어색했다). 아래쪽 하얀 테두리는 그대로 남는다
function sleepyLid(g, S, mirror, coat) {
  g.save();
  if (mirror) { g.translate(S, 0); g.scale(-1, 1); }
  g.translate(S / 2, S / 2);
  g.scale(EYE_FIT, EYE_FIT);
  g.translate(0, -S * (coat.lidUp ?? 0)); // lidUp: 눈꺼풀을 그만큼 올려 덜 덮는다 (살짝 졸린 눈)
  const lid = () => {
    g.moveTo(-S * 0.62, S * 0.26);
    g.bezierCurveTo(-S * 0.32, -S * 0.12, S * 0.32, -S * 0.1, S * 0.62, S * 0.32);
  };
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  lid();
  g.lineTo(S * 0.7, -S * 0.7);
  g.lineTo(-S * 0.7, -S * 0.7);
  g.closePath();
  g.fill();
  // 눈꺼풀 밑 그늘: 남은 눈 윗부분을 어둡게 (무거운 눈꺼풀)
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(0, -S * 0.02, 0, S * 0.2);
  sh.addColorStop(0, 'rgba(0,0,0,.45)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh;
  g.fillRect(-S, -S, 2 * S, 2 * S);
  g.globalCompositeOperation = 'source-over';
  g.restore();
}

// 웃는 눈: 눈을 감고 활짝 웃어 위로 둥글게 휜 굵은 선 (∩). 양 끝은 둥글게, 가운데가 조금 더 굵다.
// 눈꼬리(바깥, 그림 오른쪽)가 살짝 더 내려와 순하게 웃는 얼굴
function smileEyeTexture(cv, g, S, mirror) {
  g.save();
  if (mirror) { g.translate(S, 0); g.scale(-1, 1); }
  g.translate(S / 2, S / 2);
  g.scale(EYE_FIT, EYE_FIT);
  // 위 곡선(바깥)과 아래 곡선(안쪽)을 이어 칠한 초승달 띠: 가운데가 굵고 양 끝으로 가늘어진다
  const ink = '#2b2730';
  g.fillStyle = ink;
  const L = [-S * 0.36, S * 0.1], R = [S * 0.38, S * 0.14];
  g.beginPath();
  g.moveTo(...L);
  g.bezierCurveTo(-S * 0.28, -S * 0.27, S * 0.26, -S * 0.29, ...R);
  g.bezierCurveTo(S * 0.21, -S * 0.12, -S * 0.21, -S * 0.1, ...L);
  g.closePath();
  g.fill();
  // 같은 띠를 가는 둥근 선으로 한 번 더 둘러 양 끝을 동그랗게
  g.strokeStyle = ink;
  g.lineWidth = S * 0.03;
  g.lineJoin = 'round';
  g.stroke();
  g.restore();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 속귀: 가운데 아래가 진한 분홍, 가장자리로 크림색. 밑에서 위로 퍼지는 하얀 솜털 가닥
function innerEarTexture(coat) {
  return cachedTex(`${coat.label}:innerEar`, () => paintInnerEar(coat));
}
function paintInnerEar(coat) {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S * 0.85, S * 0.05, S / 2, S * 0.6, S * 0.6);
  gr.addColorStop(0, coat.inner);
  gr.addColorStop(0.55, coat.inner);
  gr.addColorStop(1, coat.cream);
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = coat.earFluff ?? 'rgba(255,250,244,.75)';
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const x0 = S * (0.15 + 0.7 * t);
    g.lineWidth = 2 + (i % 3);
    g.beginPath();
    g.moveTo(x0, S * (0.95 - 0.05 * Math.sin(t * PI)));
    g.quadraticCurveTo(x0 + (t - 0.5) * S * 0.1, S * 0.6, S * 0.5 + (t - 0.5) * S * 0.35, S * (0.32 + 0.25 * Math.abs(t - 0.5)));
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 평면 도형 지오메트리의 UV 를 도형 크기에 맞춰 0~1 로 (그림 한 장이 앞면 전체에 꼭 맞게)
function fitUV(g) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - min.x) / (max.x - min.x), (p.getY(i) - min.y) / (max.y - min.y));
  return g;
}

// 둥근 세모 (귀·코): 밑변 w, 높이 h, 모서리 둥글기 r0. 밑변 가운데가 원점
// tip: 위 꼭짓점만 따로 둥글기 (작을수록 뾰족)
function roundTri(w, h, r0, tip = r0, notch = 0) { // notch: 오른쪽 변에 파인 자국의 깊이
  const p = [new THREE.Vector2(-w / 2, 0), new THREE.Vector2(0, h), new THREE.Vector2(w / 2, 0)];
  const sh = new THREE.Shape();
  for (let i = 0; i < 3; i++) {
    const cur = p[i];
    const prev = p[(i + 2) % 3];
    const next = p[(i + 1) % 3];
    const r = i === 1 ? tip : r0;
    const a = cur.clone().add(prev.clone().sub(cur).setLength(r));
    const b = cur.clone().add(next.clone().sub(cur).setLength(r));
    if (i === 0) sh.moveTo(a.x, a.y);
    else sh.lineTo(a.x, a.y);
    sh.quadraticCurveTo(cur.x, cur.y, b.x, b.y);
    if (i === 1 && notch) { const e = (t, k) => sh.lineTo(THREE.MathUtils.lerp(cur.x, next.x, t) - k, THREE.MathUtils.lerp(cur.y, next.y, t) - k * 0.3); e(0.34, 0); e(0.5, notch); e(0.58, 0); }
  }
  sh.closePath();
  return sh;
}

function add(parent, geo, mat, name) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// 털 뭉치: [자리, 방향, 길이, 굵기] 마다 뾰족한 원뿔. 한 조각으로 합쳐 그린다
function tufts(parent, list, color, name) {
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const geos = list.map(([p, d, len, r, bend]) => {
    // 물방울 꼴 털 다발: 뿌리는 둥글고 끝으로 갈수록 뾰족 (원뿔은 종이 톱니처럼 딱딱해 보였다)
    const g = new THREE.SphereGeometry(1, 8, 8);
    const ps = g.attributes.position;
    for (let i = 0; i < ps.count; i++) {
      const y = ps.getY(i);
      const k = r * (y > 0 ? (1 - y) ** 0.6 : 1); // 위(끝) 쪽으로 갈수록 가늘게
      ps.setXYZ(i, ps.getX(i) * k, (y > 0 ? y * len : y * r) + r, ps.getZ(i) * k);
    }
    g.computeVertexNormals();
    const dn = d.clone().normalize();
    g.applyQuaternion(q.setFromUnitVectors(up, dn));
    if (bend) { // 끝으로 갈수록 bend 쪽으로 휜다 (털 다발이 아래로 처지며 휘어지게)
      const v = new THREE.Vector3();
      for (let i = 0; i < ps.count; i++) {
        v.fromBufferAttribute(ps, i);
        const t = Math.max(0, v.dot(dn) / (len + r));
        ps.setXYZ(i, v.x + bend.x * t * t, v.y + bend.y * t * t, v.z + bend.z * t * t);
      }
      g.computeVertexNormals();
    }
    return g.translate(p.x, p.y, p.z);
  });
  const m = add(parent, mergeGeometries(geos), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }), name);
  m.castShadow = false;
  m.userData.outlineWidth = 0.004; // 가는 선: 굵으면 털 다발마다 선이 겹쳐 딱딱해 보인다
  return m;
}

// rig: createVillager().rig. coat: CAT_COATS 의 이름
// sink: 머리를 그만큼 내려 목을 머리 속에 묻는다 (0.045 쯤이면 턱이 어깨에 바로 얹혀 목이 안 보인다)
// lite: 마을용 가벼운 머리 (멀리서 보므로 얼굴 그림·눈 그림을 줄이고 머리 구를 성기게 한다. 시안 cat.html 은 원래대로)
export function buildCatHead(rig, coatName = 'cheese', opts) {
  return withHeadShape((CAT_COATS[coatName] ?? CAT_COATS.cheese).head, () => bakeCatHead(rig, coatName, opts));
}
function bakeCatHead(rig, coatName, { sink = 0, lite = false } = {}) {
  const coat = CAT_COATS[coatName] ?? CAT_COATS.cheese;
  const F = coat.layout ? { ...FACE, ...coat.layout } : FACE;
  const head = rig.head;
  // 사람 얼굴 · 눈 · 코 · 귀 떼어 내기 (머리카락은 hair: 'none' 으로 처음부터 만들지 않는다)
  for (const c of [...head.children]) {
    if (['얼굴', '눈', '코', '귀', '고양이머리'].includes(c.name)) { // 고양이머리: 다시 부르면 예전 고양이 머리가 겹쳐 남지 않게
      head.remove(c);
      c.traverse((x) => { if (x.isMesh) { x.geometry.dispose(); x.userData.outline?.removeFromParent(); } });
    }
  }
  const cat = new THREE.Group();
  cat.name = '고양이머리';
  cat.position.y = -sink;
  head.add(cat);
  const furMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: lite ? cachedTex(liteFurKey(coat), () => paintFurTexture(coat, 0.5)) : furTexture(coat), roughness: 0.85 });

  // 두개골
  add(cat, toHead(lite ? new THREE.SphereGeometry(1, coat.fine ? 56 : 36, coat.fine ? 36 : 24) : new THREE.SphereGeometry(1, 72, 48)), furMat, '얼굴'); // 96×64 에서 줄임: 크게 봐도 겉모양 차이가 없다

  // 귀: 끝이 둥근 세모를 평평한 정수리 양 끝에 넓게, 위쪽 대각선으로 쫑긋 세운다. 안쪽은 분홍 솜털
  const base = { w: 0.14, h: 0.13, tip: 0.015, a: 1.02, th: 0.27, out: 0.62, ...coat.ear }; // lynx 숫자: 그만큼 짧은 붓털만 (모자를 쓰면 귓속털이 모자를 뚫는다) · k 머리에 묻는 깊이 · L·R: 한쪽 귀만 다르게 · back 귀 뒷면 색 · spot 귀 뒤 무늬 · notch 찢긴 자국
  const EAR_EX = { depth: 0.02, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 3, curveSegments: 8 };
  const innerMat = new THREE.MeshStandardMaterial({ map: innerEarTexture(coat), roughness: 0.9 });
  const earMat = new THREE.MeshStandardMaterial({ color: base.back ?? (coat.points ? coat.stripe : coat.fur), roughness: 0.85 });
  const earGeos = (E) => {
    let earGeo;
    if (E.fold) {
      // 접힌 귀 (스코티시 폴드): 밑동(사다리꼴)은 서 있고, 윗부분(세모 덮개)만 앞으로 꺾여 이마 쪽으로 내려온다 (fold: 꺾는 각)
      // 귀 판을 통째로 눕히면 귀가 머리 옆으로 막대처럼 튀어나와 보였다
      const k = 0.42, wk = E.w * (1 - k) + 0.012;
      const stem = new THREE.Shape();
      stem.moveTo(-E.w / 2, 0); stem.lineTo(E.w / 2, 0); stem.lineTo(wk / 2, E.h * k); stem.lineTo(-wk / 2, E.h * k); stem.closePath();
      const flap = new THREE.ExtrudeGeometry(roundTri(wk, E.h * (1 - k) + 0.012, 0.02, E.tip), EAR_EX).translate(0, 0, -0.01).rotateX(E.fold).translate(0, E.h * k, 0.004);
      earGeo = mergeGeometries([new THREE.ExtrudeGeometry(stem, EAR_EX).translate(0, 0, -0.01), flap]);
    } else earGeo = new THREE.ExtrudeGeometry(roundTri(E.w, E.h, 0.026, E.tip, E.notch), EAR_EX).translate(0, 0, -0.01);
    const innerGeo = fitUV(new THREE.ExtrudeGeometry(roundTri(E.w * 0.68, E.h * 0.71, 0.018, E.tip * 0.73), { depth: 0.003, bevelEnabled: false, curveSegments: 8 }));
    innerGeo.translate(0, 0.01, 0.0185);
    return [E, earGeo, innerGeo];
  };
  const both = earGeos(base);
  for (const s of [-1, 1]) {
    const own = s > 0 ? base.L : base.R;
    const [E, earGeo, innerGeo] = own ? earGeos({ ...base, ...own }) : both;
    const ear = new THREE.Group();
    ear.position.copy(skullPoint(s * E.a, PI * E.th, E.k ?? 0.9));
    ear.rotation.set(-0.12, s * 0.4, -s * E.out, 'YXZ'); // 머리 위 양끝에 넓게, 바깥 대각선으로 쫑긋
    cat.add(ear);
    add(ear, earGeo, earMat, '귀');
    if (!E.fold) { // 접힌 귀는 덮개에 가려 속귀가 보이지 않는다
      const inner = add(ear, innerGeo, innerMat, '속귀');
      inner.userData.noOutline = true;
      inner.castShadow = false;
    }
    if (E.spot) { // 귀 뒤 무늬 (호랑이의 흰 점 · 서벌의 흰 띠)
      const m = add(ear, new THREE.SphereGeometry(1, 14, 8).scale(E.w * E.spot[0], E.h * E.spot[1], 0.004).translate(0, E.h * 0.42, -0.017), new THREE.MeshStandardMaterial({ color: coat.white, roughness: 0.9 }), '귀무늬');
      m.userData.noOutline = true;
    }
    if (E.lynx) { // 노르웨이숲: 귀 끝 붓털 + 귓속에서 삐져나온 흰 털
      tufts(ear, [[new THREE.Vector3(0, E.h - 0.004, 0.005), new THREE.Vector3(0, 1, 0), 0.055 * (E.lynx === true ? 1 : E.lynx), 0.009]], coat.stripe, '귀털');
      if (E.lynx === true) tufts(ear, [-1, 1].map((k) => [new THREE.Vector3(k * 0.018, 0.02, 0.018), new THREE.Vector3(k * 0.35, 1, 0.6), 0.04, 0.008]), coat.cream, '귀털');
    }
  }
  // 긴 털 (랙돌·노르웨이숲): 볼 옆 털 뭉치로 얼굴 윤곽을 부숭부숭하게
  if (coat.cheekTufts) {
    // 얼굴 옆 긴 털: 머리와 같은 털 그림을 입힌 껍질을 볼 옆·턱선에서만 바깥으로 부풀린다.
    // 물결 꼴로 들쭉날쭉 부풀어 외곽선이 털 뭉치처럼 보이고, 머리와 이음매·속 선이 생기지 않는다 (낱개 털 다발은 지푸라기처럼 보였다)
    // 볼 양옆 조각만 만든다 (온 구를 만들면 안 보이는 머리 속까지 삼각형 5천 개): 머리 털 그림을 그대로 입도록 UV 는 온 구 기준으로 고친다
    const k = lite ? 1 : 2;
    const patch = (a0) => {
      const p0 = PI / 2 + a0, pl = 1.5, t0 = PI * 0.4, tl = PI * 0.6; // three 구의 방위각 phi = π/2 + 둘레각 a
      const q = new THREE.SphereGeometry(1, 20 * k, 24 * k, p0, pl, t0, tl);
      const uv = q.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (p0 + uv.getX(i) * pl) / (2 * PI), 1 - (t0 + (1 - uv.getY(i)) * tl) / PI);
      return q;
    };
    const g = mergeGeometries([patch(0.8), patch(-2.3)]);
    const smoothN = toHead(g.clone()); // 빛은 매끈한 머리 면처럼 받게 (아래)
    const ps = g.attributes.position;
    const n = new THREE.Vector3();
    const v = new THREE.Vector3();
    const nl = new Float32Array(ps.count);
    const cols = new Float32Array(ps.count * 3);
    for (let i = 0; i < ps.count; i++) {
      n.fromBufferAttribute(ps, i).normalize();
      catHead(n, v);
      const th = Math.acos(THREE.MathUtils.clamp(n.y, -1, 1));
      const aa = Math.abs(Math.atan2(n.x, n.z));
      const left = n.x < 0;
      const m = smooth(0.8, 1.15, aa) * smooth(2.3, 1.7, aa) * smooth(PI * 0.42, PI * 0.56, th) * smooth(PI * 0.9, PI * 0.68, th); // 턱 아래로 갈수록 짧게 접어 들인다 (턱 밑 뭉치가 목·앞치마 끈에 엉켜 지저분했다)
      const down = smooth(PI * 0.42, PI * 0.82, th); // 아래로 갈수록 길게
      // 털 뭉치: 옆 윤곽을 따라 예닐곱 개. 세모 물결이라 끝이 뾰족하고 사이는 오목하게, 뭉치마다 길이를 달리한다
      // 똑같은 반복 무늬로 보이지 않게: 간격을 살짝 들쭉날쭉(sin), 뭉치 기울기는 위는 눕고 아래는 서게, 왼쪽·오른쪽은 어긋나게
      const ph = (th * 26 + 1.1 * Math.sin(th * 6 + (left ? 1.7 : 0)) - aa * (8 - 4 * down) + (left ? 1.4 : 0)) / (2 * PI);
      const tri = 1 - Math.abs(2 * (ph - Math.floor(ph)) - 1);
      const d = 0.065 * (coat.cheekTufts === true ? 1 : coat.cheekTufts) * m * (0.3 + 0.7 * down) * (0.2 + 0.8 * tri ** 1.8 * (0.62 + 0.38 * tick(Math.floor(ph), left ? 11 : 7)));
      v.multiplyScalar(0.996).addScaledVector(v.clone().normalize(), d).add(new THREE.Vector3(0, -0.35 * d * down, -0.3 * d * (1 - down) - 0.08 * d)); // 너무 처지면 뭉치가 아래 뭉치를 덮으며 접혀 볼에 선이 생긴다
      // 털끝은 빛을 받아 살짝 밝게 (뿌리 1 → 끝 1.2배)
      const tip = smooth(0.01, 0.05, d);
      cols[i * 3] = cols[i * 3 + 1] = cols[i * 3 + 2] = 1 + 0.2 * tip;
      ps.setXYZ(i, v.x, v.y, v.z);
      nl[i] = smooth(0.012, 0.003, d); // 머리에 붙은 곳은 외곽선 없이 (머리 겉면을 뚫고 나오는 자리에 선이 그어진다)
    }
    g.setAttribute('noLine', new THREE.Float32BufferAttribute(nl, 1));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    // 빛은 매끈한 머리 면처럼 받게: 부풀린 모양으로 법선을 구하면 털 뭉치 골·마루가 볼을 가로지르는 결로 보인다 (윤곽만 들쭉날쭉하면 된다)
    g.setAttribute('normal', smoothN.attributes.normal);
    smoothN.dispose();
    const tipMat = furMat.clone();
    tipMat.vertexColors = true;
    add(cat, g, tipMat, '볼털');
  }



  // 눈: 두개골 겉면을 그대로 따라 붙는 구 조각 (사람 눈처럼 깜빡이도록 눈 높이를 기준점으로 묶는다)
  const eyes = new THREE.Group();
  eyes.name = '눈';
  const eyeTh = PI * F.eyeTh;
  const eyeY = skullPoint(0, eyeTh).y;
  eyes.position.y = eyeY;
  cat.add(eyes);
  for (const s of [-1, 1]) {
    const a = s * F.eyeA;
    // 눈은 그림(눈동자 색·반짝임)이 스스로 빛나게 한다: 마을에는 쇼룸 같은 주변 반사광(environment)이 없어,
    // 반들반들한 재질만으로는 눈이 어둡고 탁하게 가라앉아 '죽은 눈'처럼 소름 끼쳐 보였다
    const eyeTex = lite ? smallTex(`${coat.label}:eye:${s < 0 ? 1 : 0}`, () => paintEyeTexture(coat, s < 0), 0.5) : eyeTexture(coat, s < 0);
    const eyeMat = new THREE.MeshStandardMaterial({ map: eyeTex, emissiveMap: eyeTex, emissive: 0xffffff, emissiveIntensity: 0.55, transparent: true, roughness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 });
    // SphereGeometry 의 방위각 phi 는 정면(+Z)이 π/2, 오른쪽(+x)으로 갈수록 커진다
    const g = toHead(new THREE.SphereGeometry(1, 16, 16, PI / 2 + a - F.eyeW / EYE_FIT, F.eyeW * 2 / EYE_FIT, eyeTh - F.eyeH / EYE_FIT, F.eyeH * 2 / EYE_FIT), 1.012).translate(0, -eyeY, 0);
    const m = add(eyes, g, eyeMat, '눈');
    m.castShadow = false;
    m.receiveShadow = false; // 큰 머리·귀 그림자가 눈에 드리워 눈만 거뭇해지지 않게
  }
  rig.eyes = eyes;

  // 주둥이: 코 바로 밑 양옆 통통한 솜방망이 둘 + 작은 턱. 얼굴 겉면에 반쯤 묻혀 앞으로 볼록 튀어나온다
  const muzzleMat = new THREE.MeshStandardMaterial({ color: coat.mitted ? coat.white : coat.points ? coat.stripe : coat.solid ? coat.cream : coat.white, roughness: 0.85 });
  const muzzle = [];
  const M = coat.muzzle ?? 1; // 주둥이 크기
  const bump = (a, th, rx, ry, rz, sink) => {
    const m = add(cat, new THREE.SphereGeometry(1, lite ? 16 : 24, lite ? 10 : 14).scale(rx, ry, rz), muzzleMat, '주둥이');
    const nrm = skullNormal(a, th);
    m.position.copy(skullPoint(a, th)).addScaledVector(nrm, -sink);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm);
    m.userData.noOutline = true; // 외곽선을 두르면 두 주머니 아랫선이 ω 웃는 입처럼 보인다
    m.castShadow = false;
    muzzle.push(m);
    return m;
  };
  for (const s of [-1, 1]) bump(s * F.padA, PI * F.padTh, 0.048 * M, 0.036 * M, 0.03 * M, 0.008);
  bump(0, PI * F.chinTh, 0.028 * M, 0.017 * M, 0.016 * M, 0.008);

  // 겉면 찾기: 앞에서 머리 쪽으로 쏴서 두개골·주둥이 중 맨 앞 면 (입·코를 그 위에 붙인다)
  cat.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const front = [cat.getObjectByName('얼굴'), ...muzzle];
  const surfaceAt = (a, th, lift) => {
    const p = skullPoint(a, th);
    const n = skullNormal(a, th);
    const o = cat.localToWorld(p.clone().addScaledVector(n, 0.1));
    const d = cat.localToWorld(p.clone()).sub(o).normalize();
    ray.set(o, d);
    const hit = ray.intersectObjects(front, false)[0];
    return hit ? cat.worldToLocal(hit.point.clone()).addScaledVector(n, lift) : p;
  };

  // 코: 작은 분홍 세모가 두 수염 주머니 위 가운데에 얹힌다
  const noseGeo = new THREE.ExtrudeGeometry(roundTri(0.026, 0.019, 0.008), { depth: 0.005, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 3, curveSegments: 8 });
  noseGeo.rotateZ(PI).translate(0, 0.0095, 0);
  if (coat.noseSize) noseGeo.scale(coat.noseSize, coat.noseSize, 1);
  const nose = add(cat, noseGeo, new THREE.MeshStandardMaterial({ color: coat.nose ?? '#f29aa4', roughness: 0.4 }), '코');
  const nTh = PI * F.noseTh;
  nose.position.copy(surfaceAt(0, nTh, 0.004));
  nose.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), skullNormal(0, nTh).add(new THREE.Vector3(0, 0.35, 0)).normalize());
  nose.userData.outlineWidth = 0.003;
  nose.castShadow = false;

  // 입: 코 밑에서 짧게 내려와 ㅅ 자로 앙다문 선 (주둥이 겉면을 따라 붙는 가는 관)
  const mouthMat = new THREE.MeshBasicMaterial({ color: coat.mouth ?? (coat.points ? '#24160f' : '#4a3026') });
  // 입선은 모아 두었다가 한 조각으로 합친다 (가는 선마다 따로 그리면 그리기 횟수만 늘어난다)
  const mouthGeos = [];
  const line = (pts) => mouthGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.0022, 5, false));
  const top = PI * (F.noseTh + 0.018);
  const mid = PI * (F.noseTh + 0.03); // 인중은 짧게
  line([surfaceAt(0, top, 0.001), surfaceAt(0, (top + mid) / 2, 0.001), surfaceAt(0, mid, 0.001)]);
  // 웃는 입: 양쪽 입선이 아래로 둥글게 내려갔다가 끝이 위로 올라가는 ω
  const lips = coat.lips ?? coat.face; // 입 모양 (smirk: 한쪽만 올라간 입)
  if (lips === 'smile') {
    for (const s of [-1, 1]) {
      line([
        surfaceAt(0, mid, 0.001),
        surfaceAt(s * 0.016, mid + PI * 0.012, 0.001),
        surfaceAt(s * 0.036, mid + PI * 0.016, 0.001),
        surfaceAt(s * 0.054, mid + PI * 0.01, 0.001),
        surfaceAt(s * 0.064, mid + PI * 0.001, 0.001),
      ]);
    }
  }
  // 당당한 입: 기본 ㅅ 입을 짧게, 끝이 덜 처지게 (다문 입)
  else if (lips === 'smirk') {
    line([surfaceAt(0, mid, 0.001), surfaceAt(-0.024, mid + PI * 0.008, 0.001), surfaceAt(-0.05, mid + PI * 0.012, 0.001)]);
    line([surfaceAt(0, mid, 0.001), surfaceAt(0.024, mid + PI * 0.012, 0.001), surfaceAt(0.056, mid + PI * 0.008, 0.001), surfaceAt(0.084, mid - PI * 0.008, 0.001)]);
  }
  else if (lips === 'cool') {
    for (const s of [-1, 1]) {
      line([
        surfaceAt(0, mid, 0.001),
        surfaceAt(s * 0.022, mid + PI * 0.006, 0.001),
        surfaceAt(s * 0.042, mid + PI * 0.011, 0.001),
        surfaceAt(s * 0.056, mid + PI * 0.017, 0.001),
      ]);
    }
  }
  // 졸린 입: 짧고 힘이 빠진 ω (끝이 아주 살짝만 올라간다)
  else if (lips === 'sleepy') {
    for (const s of [-1, 1]) {
      line([
        surfaceAt(0, mid, 0.001),
        surfaceAt(s * 0.014, mid + PI * 0.008, 0.001),
        surfaceAt(s * 0.03, mid + PI * 0.009, 0.001),
        surfaceAt(s * 0.042, mid + PI * 0.005, 0.001),
      ]);
    }
  }
  // 양쪽 입선: 길게 옆으로 벌어지며 끝으로 갈수록 처진다
  else for (const s of [-1, 1]) {
    line([
      surfaceAt(0, mid, 0.001),
      surfaceAt(s * 0.024, mid + PI * 0.006, 0.001),
      surfaceAt(s * 0.049, mid + PI * 0.013, 0.001),
      surfaceAt(s * 0.069, mid + PI * 0.024, 0.001),
    ]);
  }

  {
    const m = add(cat, mergeGeometries(mouthGeos), mouthMat, '입');
    m.userData.noOutline = true;
    m.castShadow = false;
    m.receiveShadow = false;
  }

  // 하품 입: 평소엔 숨겨 두고, 하품할 때(updateCatBody · 동작이 rig.yawn 에 벌림 정도를 적는다) 짙은 타원 입이 세로로 벌어지고 분홍 혀가 보인다.
  // 주둥이 겉면에 반쯤 묻힌 납작한 알 모양이라 둥근 겉면을 따라 타원으로 보인다. 관절로 따로 두어(rig 에 올림) 몸 합치기에 섞이지 않는다
  {
    const yTh = mid + PI * 0.03;
    const yawn = new THREE.Group();
    yawn.name = '하품 입';
    yawn.position.copy(surfaceAt(0, yTh, -0.002));
    yawn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), skullNormal(0, yTh));
    cat.add(yawn);
    const hole = add(yawn, new THREE.SphereGeometry(1, 20, 10).scale(0.032, 0.04, 0.009), new THREE.MeshBasicMaterial({ color: '#5a2430' }), '하품 입');
    const tongue = add(yawn, new THREE.SphereGeometry(1, 16, 8).scale(0.02, 0.013, 0.006).translate(0, -0.022, 0.005), new THREE.MeshBasicMaterial({ color: '#e98a98' }), '혀');
    for (const m of [hole, tongue]) { m.userData.noOutline = true; m.castShadow = false; m.receiveShadow = false; }
    yawn.visible = false;
    rig.yawnMouth = yawn;
    rig.yawn = new THREE.Object3D(); // 동작이 rotation.x 에 벌림 정도(0~1)를 적는 자리 (보이지 않음)
    rig.yawn.name = '하품';
    cat.add(rig.yawn);
    rig.doze = new THREE.Object3D(); // 졸 때 눈 감은 정도(0~1)를 동작이 rotation.x 에 적는 자리 (보이지 않음)
    rig.doze.name = '졸기';
    cat.add(rig.doze);
  }

  // 수염: 수염 주머니 옆에서 하얗고 가늘게 세 가닥씩 (외곽선 없이)
  // 곧은 막대가 아니라 끝이 살짝 아래로 휘는 부드러운 곡선. 끝도 뾰족하지 않고 조금만 가늘어진다
  const whiskerMat = new THREE.MeshBasicMaterial({ color: coat.whisker, transparent: true, opacity: 0.85 });
  const len = 0.1 * (coat.whiskerLen ?? 1);
  const SEG = 12;
  const whiskerGeos = [];
  for (const s of coat.noWhisker ? [] : [-1, 1]) {
    for (const [lift, th] of [[0.14, 0.648], [0, 0.66], [-0.13, 0.672]]) {
      const base = surfaceAt(s * 0.15, PI * th, -0.002);
      const d = new THREE.Vector3(s, lift, 0.3).normalize();
      const droop = new THREE.Vector3(0, -1, 0);
      const pts = [];
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        pts.push(base.clone().addScaledVector(d, len * t).addScaledVector(droop, 0.018 * t * t));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, SEG, 0.0014, 6, false);
      // 뿌리 쪽은 굵고 끝으로 갈수록 가늘게 (끝은 뿌리의 절반 정도로 둥글게 남는다)
      const pos = geo.attributes.position;
      const c = new THREE.Vector3();
      const v = new THREE.Vector3();
      for (let i = 0; i <= SEG; i++) {
        curve.getPointAt(i / SEG, c);
        const k = 1.15 - 0.6 * (i / SEG);
        for (let j = 0; j <= 6; j++) {
          const idx = i * 7 + j;
          v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(k).add(c);
          pos.setXYZ(idx, v.x, v.y, v.z);
        }
      }
      whiskerGeos.push(geo);
    }
  }
  // 여섯 가닥을 한 조각으로
  if (whiskerGeos.length) {
    const wm = add(cat, mergeGeometries(whiskerGeos), whiskerMat, '수염');
    wm.userData.noOutline = true;
    wm.castShadow = false;
    wm.receiveShadow = false;
  }
  // 머리 윤곽선: 몸 선보다 살짝만 굵게 (기본 1.2cm 는 몸 선과 굵기 차이가 커서 머리만 따로 덧그린 듯 보인다)
  cat.traverse((m) => {
    if (m.isMesh && m.userData.outlineWidth === undefined) m.userData.outlineWidth = m.name === '얼굴' ? 0.009 : 0.007;
  });
  return cat;
}

// ───────────── 고양이 몸: 몸 비율(뼈대·크기)은 주민 맨몸 그대로, 털 무늬·하얀 배·하얀 발·꼬리만 더한다 ─────────────
// 주민 몸 부품은 모두 회전체라 무늬 좌표가 같다: u 0.5 = 정면, 0 = 뒤, 0.75 = 오른쪽(+x) · v 0 = 아래 ~ 1 = 위
// paint(u, v) → [줄무늬 0~1, 흰 털 0~1, 크림 0~1(흰 털 둘레에 번지는 옅은 색)]
function coatTexture(coat, paint, S = 256) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const img = g.createImageData(S, S);
  const fur = hex(coat.fur);
  const stripe = hex(coat.stripe);
  const white = hex(coat.white);
  const cream = hex(coat.cream);
  // 색 섞기는 숫자 셋으로 (furRows 와 같은 까닭, 수식은 Color.lerp 그대로)
  const data = img.data, ticked = !!coat.ticked;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const p = paint((x + 0.5) / S, 1 - (y + 0.5) / S), s = p[0], w = p[1], cr = p[2] === undefined ? 0 : p[2];
      let r = fur.r, gr = fur.g, b = fur.b;
      r += (cream.r - r) * cr; gr += (cream.g - gr) * cr; b += (cream.b - b) * cr;
      r += (stripe.r - r) * s; gr += (stripe.g - gr) * s; b += (stripe.b - b) * s;
      r += (white.r - r) * w; gr += (white.g - gr) * w; b += (white.b - b) * w;
      if (ticked) { const k = 0.4 * tick(x, y); r += (stripe.r - r) * k; gr += (stripe.g - gr) * k; b += (stripe.b - b) * k; }
      const i = (y * S + x) * 4;
      data[i] = r * 255;
      data[i + 1] = gr * 255;
      data[i + 2] = b * 255;
      data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}
// 정면에서 얼마나 떨어졌나 (0 = 정면 가운데, 0.5 = 등 가운데)
const fromFront = (u) => Math.abs(u - 0.5);
// 가로 줄무늬: 머리 줄무늬처럼 붓으로 그은 띠. 등 가운데가 가장 굵고 옆으로 갈수록 가늘어지다 배 앞에서 사라진다.
// 높이 v 의 centers 자리마다 두께 w, 옆으로 갈수록 살짝 아래로 처진다
const bands = (u, v, centers, w, k = 0.85) => {
  const f = fromFront(u);
  const side = smooth(0.13, 0.42, f);
  let s = 0;
  for (const c of centers) {
    const cy = c - 0.04 * (1 - side);
    s = Math.max(s, smooth(0.014, 0, Math.abs(v - cy) - w * (0.25 + 0.75 * side)));
  }
  return k * s * smooth(0.05, 0.16, f); // 앞으로 돌아오며 가늘어져 몸 앞 옆구리에서도 살짝 보이다 하얀 배 앞에서 끝난다
};

// 몸통·엉덩이·어깨·팔 줄무늬는 조각마다 따로 칠하면 이음매에서 줄 높이가 어긋나 끊겨 보인다.
// 그래서 실제 높이(y, 어깨 관절 기준 m)에 가로 띠를 정해 두고, 어느 조각이든 그 높이에 같은 줄을 칠해 몸통에서 어깨·팔로 이어지게 한다.
// paint(u, v, y): y 는 그 무늬 줄(v)이 놓인 실제 높이 (어깨 관절 = 0, 아래로 음수)
const BODY_BANDS = Array.from({ length: 4 }, (_, k) => -0.005 - k * 0.07);
const yBands = (y, w = 0.0085) => {
  let s = 0;
  for (const c of BODY_BANDS) s = Math.max(s, smooth(0.004, 0, Math.abs(y - c) - w));
  return s;
};
// 몸통·엉덩이: 등에서 가장 굵고 옆으로 돌며 가늘어지다 하얀 배 앞에서 사라진다
const backBands = (u, y) => {
  const f = fromFront(u);
  const side = smooth(0.13, 0.42, f);
  let s = 0;
  for (const c of BODY_BANDS) s = Math.max(s, smooth(0.004, 0, Math.abs(y - c + 0.008 * (1 - side)) - 0.0085 * (0.3 + 0.7 * side)));
  return 0.85 * s * smooth(0.05, 0.16, f);
};
// 샴(points): 줄무늬·하얀 배 없이 크림색 몸. 등은 살짝 짙은 크림, 팔·다리는 끝으로 갈수록 진한 갈색
const POINT_PAINT = {
  상의: (u) => [0, 0, 0.55 * smooth(0.15, 0.45, fromFront(u))],
  바지허리: (u) => [0, 0, 0.55 * smooth(0.15, 0.45, fromFront(u))],
  어깨: (u) => [0, 0, 0.35 * smooth(0.15, 0.45, fromFront(u))],
  팔: (u, v) => [0.92 * smooth(0.85, 0.35, v), 0, 0.3],
  다리: (u, v) => [0.92 * smooth(0.95, 0.5, v), 0, 0.3 * smooth(0.6, 0.9, v)],
};
// 러시안블루(solid): 줄무늬·하얀 배·하얀 발 없이 한 빛깔. 배 쪽만 아주 살짝 밝게
const SOLID_PAINT = {
  상의: (u) => [0, 0, 0.3 * smooth(0.25, 0.05, fromFront(u))],
  바지허리: (u, v) => [0, 0, 0.3 * smooth(0.25, 0.05, fromFront(u)) * smooth(0.35, 0.75, v)],
  어깨: () => [0, 0, 0],
  팔: () => [0, 0, 0],
  다리: () => [0, 0, 0],
};
// 아비시니안: 한 빛깔에 등줄기만 진하게
const TICKED_PAINT = { ...SOLID_PAINT, 상의: (u) => [0.6 * smooth(0.42, 0.5, fromFront(u)), 0, 0.3 * smooth(0.25, 0.05, fromFront(u))] };
const COAT_PAINT = {
  // 몸통: 가슴에서 배까지 하얀 털, 등에는 가로 줄무늬
  // 하얀 털 둘레는 머리 얼굴처럼 크림색으로 번져 털빛과 부드럽게 섞인다 (크림은 흰 배 양옆에만)
  상의: (u, v, y) => {
    const d = hyp(fromFront(u) / 0.11, Math.max(0, v - 0.45) / 0.55); // 아래쪽은 엉덩이의 하얀 배와 같은 너비로 끊김 없이
    return [backBands(u, y), smooth(1.08, 0.85, d), 0.5 * smooth(1.6, 1.0, fromFront(u) / 0.11)];
  },
  // 엉덩이: 하얀 배가 아래로 이어진다
  바지허리: (u, v, y) => {
    const d = hyp(fromFront(u) / 0.11, (v - 1) / 0.75);
    // 크림은 아래(다리와 맞닿는 쪽)로 갈수록 빠져 다리 털색과 경계 없이 이어진다
    return [backBands(u, y), smooth(1.08, 0.85, d), 0.5 * smooth(1.6, 1.0, fromFront(u) / 0.11) * smooth(0.35, 0.75, v)];
  },
  // 어깨·팔: 몸통과 같은 높이의 띠가 팔을 한 바퀴 돈다. 손목 쪽은 하얀 앞발로 번져 이어진다
  어깨: (u, v, y) => [0.85 * yBands(y), 0, 0],
  팔: (u, v, y) => [0.85 * yBands(y) * smooth(0.3, 0.5, v), smooth(0.5, 0.3, v), 0],
  // 다리: 줄무늬 두 줄. 발목(v≈0.38) 아래 발은 하얀 앞발처럼 통째로 하얗게 (경계는 짧게만 번진다)
  다리: (u, v) => [bands(u, v, [0.52, 0.76], 0.035), smooth(0.4, 0.35, v), 0],
};
// 랙돌(mitted): 포인트 무늬에 흰 가슴·배, 흰 장갑·양말
const MITTED_PAINT = {
  ...POINT_PAINT,
  상의: (u, v, y) => [0, COAT_PAINT.상의(u, v, y)[1], 0.55 * smooth(0.15, 0.45, fromFront(u))],
  바지허리: (u, v, y) => [0, COAT_PAINT.바지허리(u, v, y)[1], 0.55 * smooth(0.15, 0.45, fromFront(u))],
  팔: (u, v) => [0.92 * smooth(0.85, 0.35, v) * smooth(0.28, 0.4, v), smooth(0.36, 0.28, v), 0.3],
  다리: (u, v) => [0.92 * smooth(0.95, 0.5, v) * smooth(0.4, 0.46, v), smooth(0.44, 0.38, v), 0.3 * smooth(0.6, 0.9, v)],
};
// 아메리칸숏헤어(bullseye): 등줄기 세 줄 + 옆구리에 굵은 소용돌이(과녁) 무늬
const bull = (u, y) => {
  const f = fromFront(u);
  const sd = hyp((f - 0.29) / 0.12, (y + 0.12) / 0.085);
  let s = Math.max(smooth(0.42, 0.3, sd), smooth(0.13, 0.06, Math.abs(sd - 0.85)));
  for (const k of [0, 0.045]) s = Math.max(s, smooth(0.014, 0.007, Math.abs(0.5 - f - k)));
  return 0.9 * s * smooth(0.12, 0.2, f);
};
const BULL_PAINT = {
  ...COAT_PAINT,
  상의: (u, v, y) => { const [, w, c] = COAT_PAINT.상의(u, v, y); return [bull(u, y), w, c]; },
  바지허리: (u, v, y) => { const [, w, c] = COAT_PAINT.바지허리(u, v, y); return [bull(u, y), w, c]; },
};
// 벵갈·사바나(spots): 등·옆구리 점박이. 몸 둘레(u)와 실제 높이(y)로 칸을 나눠 칸마다 조금씩 어긋난 점 하나
// size: 점 크기 배율 · ring: 로제트 (가운데가 옅고 테두리가 진한 점)
// 칸마다 정해진 값(어긋남 x·y, 크기)은 한 번만 셈해 둔다 (cells: 칸 → [x, y, 크기])
const spotAt = (u, y, sp, cells) => {
  const nu = Math.round(11 / sp.size), ch = 0.5 / nu; // 둘레 칸 수 (이어 붙는 자리가 맞게 정수) · 칸 높이 (m)
  const cu = u * nu, cy = y / ch;
  let s = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const ix = Math.floor(cu) + i, iy = Math.floor(cy) + j;
    const wx = ((ix % nu) + nu) % nu;
    const key = iy * 256 + wx;
    let cell = cells.get(key);
    if (!cell) cells.set(key, (cell = [0.5 * (tick(wx, iy) - 0.5), 0.5 * (tick(iy + 31, wx) - 0.5), 0.3 + 0.12 * tick(wx + 7, iy + 3)]));
    const ox = ix + 0.5 + cell[0], oy = iy + 0.5 + cell[1];
    const d = hyp((cu - ox) * 0.8, cy - oy) / cell[2];
    const dot = smooth(1, 0.75, d);
    s = Math.max(s, sp.ring ? dot * (0.4 + 0.6 * smooth(0.35, 0.62, d)) : dot);
  }
  return 0.92 * s * smooth(0.08, 0.17, fromFront(u)); // 하얀 배 앞에서 사라진다
};
const SPOT_PAINT = (sp, cells = new Map()) => ({
  ...COAT_PAINT,
  상의: (u, v, y) => { const [, w, c] = COAT_PAINT.상의(u, v, y); return [spotAt(u, y, sp, cells), w, c]; },
  바지허리: (u, v, y) => { const [, w, c] = COAT_PAINT.바지허리(u, v, y); return [spotAt(u, y, sp, cells), w, c]; },
});
// 무늬 줄 v → 실제 높이: 조각 정점들의 (v, 높이) 를 모아 v 칸마다 평균을 내고 빈 칸은 이웃으로 메운다 (어깨 관절 기준)
function heightOfV(m, base) {
  const N = 64;
  const sum = new Float32Array(N + 1);
  const cnt = new Float32Array(N + 1);
  const p = m.geometry.attributes.position;
  const uv = m.geometry.attributes.uv;
  const w = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(uv.getY(i) * N);
    sum[k] += w.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).y - base;
    cnt[k]++;
  }
  const ys = [];
  for (let k = 0; k <= N; k++) if (cnt[k]) ys.push([k / N, sum[k] / cnt[k]]);
  return (v) => {
    let j = ys.findIndex(([vv]) => vv >= v);
    if (j < 0) return ys[ys.length - 1][1];
    if (j === 0) return ys[0][1];
    const [v0, y0] = ys[j - 1], [v1, y1] = ys[j];
    return y0 + ((y1 - y0) * (v - v0)) / (v1 - v0);
  };
}
const BODY_LINE_PARTS = new Set(['상의', '바지허리', '어깨', '팔', '손', '다리', '꼬리']); // 윤곽선 굵기를 맞출 몸 부품
const WHITE_PARTS = new Set(['손', '손목', '맨발']); // 하얀 앞발·뒷발

// 꼬리: 엉덩이 아래쪽에서 나와 뒤로 뻗었다가 한쪽 옆으로 비껴 위로 둥글게 말려 올라간다.
// 끝은 허리~어깨 높이에 머물러 뒤에서 볼 때 머리를 가리지 않는다. 끝으로 갈수록 가늘고, 줄무늬는 꼬리를 도는 띠
function buildTail(pelvis, coat) {
  const tail = new THREE.Group();
  tail.name = '꼬리';
  tail.position.set(0, -0.03, -0.035); // 뿌리 끝은 엉덩이 속 깊이 묻어 등 윤곽선과 만나는 자리에 턱이 생기지 않게
  tail.rotation.order = 'YXZ'; // 앉았을 때 들어 올린 꼬리를 옆으로 돌려도 높이가 그대로 (updateCatBody)
  pelvis.add(tail);
  const curve = new THREE.CatmullRomCurve3(coat.tail?.pts?.map((p) => new THREE.Vector3(...p)) ?? [
    // 엉덩이에서 먼저 아래로 내려간 뒤 뒤로 빠져 위로 말린다 (바로 뒤로 뻗으면 뒤에서 볼 때 뿌리가 원판처럼 보인다).
    // 내려가는 부분은 한쪽 다리 뒤로 비켜, 앞에서 다리 사이로 보이지 않게
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.006, -0.024, -0.032), new THREE.Vector3(0.02, -0.044, -0.072), new THREE.Vector3(0.032, -0.05, -0.122),
    new THREE.Vector3(0.045, -0.03, -0.168), new THREE.Vector3(0.058, 0.01, -0.185), new THREE.Vector3(0.078, 0.058, -0.168), new THREE.Vector3(0.088, 0.08, -0.138),
  ]);
  const N = 40;
  const R = 16;
  const T = { r: 1, ...coat.tail };
  const g = new THREE.TubeGeometry(curve, N, 1, R, false);
  // 반지름 1 관을 길이에 따라 가늘게: 뿌리 0.027 → 끝 0.018, 끝은 둥글게 오므린다
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  const pt = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const t = uv.getX(i);
    curve.getPointAt(t, pt);
    let r = (0.027 - 0.009 * t) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.88) / 0.12) ** 2)) * T.r * (T.rad?.(t) ?? 1); // rad: 길이에 따른 굵기 (다람쥐·수달 꼬리)
    if (T.fluff) r *= 1 + T.fluff * smooth(0.02, 0.2, t) * Math.abs(Math.sin((i % (R + 1)) * PI * 4 / R + Math.floor(i / (R + 1)) * 0.9)); // 털 부숭부숭: 둘레·길이마다 들쭉날쭉
    pos.setXYZ(i, pt.x + (pos.getX(i) - pt.x) * r, pt.y + (pos.getY(i) - pt.y) * r, pt.z + (pos.getZ(i) - pt.z) * r);
  }
  g.computeVertexNormals();
  // 관의 u(길이) 를 세로로 쓰도록 맞춘 무늬: 띠 다섯 줄, 끝은 줄무늬 색
  const map = cachedTex(`${coat.label}:tail`, () => coatTexture(coat, T.paint ? T.paint : T.tip ? (u) => [0.9 * smooth(0.78, 0.9, u), 0] : coat.points ? (u) => [0.95 * smooth(0.05, 0.35, u), 0, 0.5] : coat.solid ? () => [0, 0, 0] : (u, v) => {
    let s = smooth(0.85, 0.9, u);
    for (const c of [0.25, 0.4, 0.55, 0.7]) s = Math.max(s, smooth(0.02, 0, Math.abs(u - c) - 0.035));
    return [s, 0];
  }));
  const m = add(tail, g, new THREE.MeshStandardMaterial({ map, roughness: 0.85 }), '꼬리');
  m.userData.outlineWidth = 0.007; // 몸 윤곽선과 같은 굵기
  m.castShadow = false; // 꼬리 그림자가 엉덩이·다리에 어두운 사선 띠와 각진 밝은 면을 만든다
  // 엉덩이 속으로 들어가는 뿌리 쪽은 외곽선 없이 (엉덩이에 고리처럼 그어지지 않게)
  const nl = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) nl[i] = smooth(0.12, 0.05, uv.getX(i)); // 아주 뿌리만: 넓게 지우면 등 윤곽선과 만나는 자리가 끊긴다
  g.setAttribute('noLine', new THREE.Float32BufferAttribute(nl, 1));
  return tail;
}

// 외곽선 지우기 값(noLine)을 정점마다 f(i, position) 로 덧씌운다
function softenLineAt(m, f) {
  const p = m.geometry.attributes.position;
  const old = m.geometry.attributes.noLine;
  const a = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) a[i] = Math.max(old ? old.getX(i) : 0, f(i, p));
  m.geometry.setAttribute('noLine', new THREE.Float32BufferAttribute(a, 1));
}
// 외곽선 지우기 값(noLine)을 높이 y 에 따라 덧씌운다 (이미 지운 곳은 그대로 지운 채로)
function softenLine(m, f) {
  const p = m.geometry.attributes.position;
  const old = m.geometry.attributes.noLine;
  const a = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) a[i] = Math.max(old ? old.getX(i) : 0, f(p.getY(i)));
  m.geometry.setAttribute('noLine', new THREE.Float32BufferAttribute(a, 1));
}

// 어깨 잇기: 둥근 어깨 마감(반지름 2.7cm, 아래로 갈수록 2.2cm)이 팔 윗부분(2.05cm)보다 굵어,
// 어깨가 공처럼 불룩하다가 팔에서 턱이 지며 마감 아랫단이 테두리처럼 보인다.
// 팔 윗부분을 마감 둘레에 맞춰 부풀리고 아래로 내려가며 원래 굵기로 완만히 돌아오게 해, 어깨에서 팔로 한 통처럼 이어지게 한다
function smoothShoulder(rig) {
  const capR = (y) => 0.027 - 0.0048 * Math.min(1, Math.max(0, -y / 0.05)); // 어깨 마감의 높이별 반지름 (팔 관절 기준)
  for (const s of ['R', 'L']) {
    rig[`shoulder${s}`].traverse((m) => {
      if (m.name !== '팔' || !m.isMesh || m.userData.shoulderBaked) return;
      m.userData.shoulderBaked = true;
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const r = Math.hypot(x, z);
        if (r < 1e-5 || y < -0.1) continue;
        // 팔 윗끝(-0.034)은 마감 속으로 살짝 들어가고, 마감 아랫단(-0.05)에서는 살짝 밖으로 나와 아랫단을 덮는다
        const yc = Math.max(y, -0.05);
        const target = capR(yc) + THREE.MathUtils.lerp(-0.0005, 0.0006, smooth(-0.034, -0.05, yc));
        const t = smooth(-0.1, -0.05, y);
        const rn = THREE.MathUtils.lerp(r, Math.max(r, target), t);
        p.setX(i, (x / r) * rn);
        p.setZ(i, (z / r) * rn);
      }
      m.geometry.computeVertexNormals();
    });
  }
}

// 허리 잇기: 엉덩이(바지허리) 윗단이 몸통 아랫단보다 굵어 허리에 턱과 이음매가 보인다.
// 엉덩이 윗부분을 위로 갈수록 몸통 둘레보다 살짝 안쪽으로 오므려, 윗단은 몸통 속에 숨고 바깥선은 몸통에서 엉덩이로 완만히 넓어지게 한다
function smoothWaist(rig) {
  const torso = rig.root.getObjectByName('상의');
  const hips = rig.root.getObjectByName('바지허리');
  if (!torso || !hips || hips.userData.waistBaked) return;
  hips.userData.waistBaked = true;
  rig.root.updateMatrixWorld(true);
  const BIN = 0.004;
  // 몸통 단면: 높이마다 가운데와 좌우·앞뒤 반지름
  const prof = new Map();
  const tp = torso.geometry.attributes.position;
  const w = new THREE.Vector3();
  for (let i = 0; i < tp.count; i++) {
    w.fromBufferAttribute(tp, i).applyMatrix4(torso.matrixWorld);
    const k = Math.round(w.y / BIN);
    const b = prof.get(k) ?? { x0: 1, x1: -1, z0: 1, z1: -1 };
    b.x0 = Math.min(b.x0, w.x); b.x1 = Math.max(b.x1, w.x); b.z0 = Math.min(b.z0, w.z); b.z1 = Math.max(b.z1, w.z);
    prof.set(k, b);
  }
  // 몸통 정점은 몇 높이에만 줄지어 있으니, 그 사이 높이는 위아래 줄을 이어 단면을 구한다
  const rows = [...prof.entries()].filter(([, b]) => b.x1 - b.x0 > 0.02).map(([k, b]) => ({ y: k * BIN, ...b })).sort((a, b) => a.y - b.y);
  const torsoAt = (y) => {
    const j = rows.findIndex((r) => r.y >= y);
    if (j <= 0) return null; // 몸통 맨 아래보다 낮으면 오므리지 않는다
    const a = rows[j - 1], c = rows[j];
    const f = (y - a.y) / (c.y - a.y || 1);
    const L = (k) => THREE.MathUtils.lerp(a[k], c[k], f);
    return { x0: L('x0'), x1: L('x1'), z0: L('z0'), z1: L('z1') };
  };
  const hp = hips.geometry.attributes.position;
  const inv = hips.matrixWorld.clone().invert();
  let top = -1;
  for (let i = 0; i < hp.count; i++) top = Math.max(top, w.fromBufferAttribute(hp, i).applyMatrix4(hips.matrixWorld).y);
  const SPAN = 0.045; // 윗단에서 이만큼 아래까지 오므린다
  for (let i = 0; i < hp.count; i++) {
    w.fromBufferAttribute(hp, i).applyMatrix4(hips.matrixWorld);
    const t = smooth(top - SPAN, top, w.y);
    const b = t > 0 && torsoAt(w.y);
    if (!b) continue;
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const rx = (b.x1 - b.x0) / 2, rz = (b.z1 - b.z0) / 2;
    const dx = w.x - cx, dz = w.z - cz;
    const r = Math.hypot(dx, dz);
    if (r < 1e-5) continue;
    // 이 방향의 몸통 반지름 (타원) 보다 2mm 안쪽
    const ang = Math.atan2(dz, dx);
    const rt = 1 / Math.hypot(Math.cos(ang) / rx, Math.sin(ang) / rz) - 0.004;
    const rn = THREE.MathUtils.lerp(r, Math.min(r, rt), t);
    w.set(cx + (dx / r) * rn, w.y, cz + (dz / r) * rn).applyMatrix4(inv);
    hp.setXYZ(i, w.x, w.y, w.z);
  }
  // 엉덩이 옆: 몸통(위)과 다리(아래)보다 3mm 쯤 불룩해 옆선이 물결처럼 꺾인다.
  // 몸통 옆선과 다리 바깥선을 잇는 높이별 선(lineX)보다 바깥으로 나온 부분만 부드럽게 눌러 넣는다
  const legX = legOuterX(rig);
  const tr = rows.length ? rows[rows.length - 1] : null;
  if (legX && tr) {
    const yTop = top, yBot = legX.y;
    const xTop = Math.max(...rows.filter((r) => r.y > top - 0.01).map((r) => r.x1));
    for (let i = 0; i < hp.count; i++) {
      w.fromBufferAttribute(hp, i).applyMatrix4(hips.matrixWorld);
      const f = Math.min(1, Math.max(0, (w.y - yBot) / (yTop - yBot)));
      const lineX = THREE.MathUtils.lerp(legX.x, xTop, f) - 0.001;
      const ax = Math.abs(w.x);
      if (ax <= lineX) continue;
      w.x = Math.sign(w.x) * (lineX + (ax - lineX) * 0.15);
      w.applyMatrix4(inv);
      hp.setXYZ(i, w.x, w.y, w.z);
    }
  }
  hips.geometry.computeVertexNormals();
  // 옆선 하나로: 몸통 아랫부분·엉덩이의 좌우 끝(옆선)을 높이마다 같은 선(sideX) 위로 맞춘다.
  // 몸통 옆선(허리 위)에서 다리 바깥선(다리 윗단)까지 곧게 잇는 선이라, 세 조각의 외곽선이 겹쳐 한 줄로 내려간다.
  // 엉덩이 속에 묻히는 몸통 아랫단은 그보다 살짝 안쪽 (겉면이 겹쳐 깜빡이지 않게)
  if (legX) {
    const yA = top + 0.02; // 이 위는 몸통 그대로
    const xA = torsoAt(yA) ? (torsoAt(yA).x1 - torsoAt(yA).x0) / 2 : null;
    if (xA) {
      const sideX = (y) => THREE.MathUtils.lerp(legX.x, xA, Math.min(1, Math.max(0, (y - legX.y) / (yA - legX.y))));
      fitSide(hips, sideX, legX.y - 0.02, yA, legX.y + 0.004, 0.0012);
      fitSide(torso, sideX, legX.y - 0.02, yA + 0.02, top, 0.0015);
    }
  }
}
// 메시의 좌우 끝을 높이마다 sideX(y) 에 맞춘다 (y0~y1 사이, 위아래 끝에서는 원래대로 서서히 돌아감).
// below 아래 높이에서는 inset 만큼 안쪽으로 (1cm 에 걸쳐 서서히)
function fitSide(m, sideX, y0, y1, below, inset = 0) {
  const p = m.geometry.attributes.position;
  const inv = m.matrixWorld.clone().invert();
  const w = new THREE.Vector3();
  const BIN = 0.002;
  const maxX = new Map();
  for (let i = 0; i < p.count; i++) {
    w.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
    const k = Math.round(w.y / BIN);
    maxX.set(k, Math.max(maxX.get(k) ?? 0, Math.abs(w.x)));
  }
  const edge = Math.min(0.015, (y1 - y0) / 3);
  for (let i = 0; i < p.count; i++) {
    w.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
    if (w.y < y0 || w.y > y1) continue;
    const mx = maxX.get(Math.round(w.y / BIN));
    if (!mx || mx < 0.03) continue;
    const t = smooth(y0, y0 + edge, w.y) * smooth(y1, y1 - edge, w.y);
    const target = sideX(w.y) - inset * smooth(below, below - 0.01, w.y);
    w.x *= THREE.MathUtils.lerp(1, target / mx, t);
    w.applyMatrix4(inv);
    p.setXYZ(i, w.x, w.y, w.z);
  }
  m.geometry.computeVertexNormals();
}
// 다리 맨 위쪽 바깥선 자리 (몸 기준 좌우 거리, 높이)
function legOuterX(rig) {
  let best = null;
  const w = new THREE.Vector3();
  rig.root.traverse((m) => {
    if (m.name !== '다리' || !m.isMesh) return;
    const p = m.geometry.attributes.position;
    let ymax = -1;
    for (let i = 0; i < p.count; i++) ymax = Math.max(ymax, w.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).y);
    let x = 0;
    for (let i = 0; i < p.count; i++) {
      w.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      if (w.y > ymax - 0.012) x = Math.max(x, Math.abs(w.x));
    }
    best = { x, y: ymax - 0.006 };
  });
  return best;
}

// rig: createVillager().rig (맨몸 outfit: 'base' 로 만든 것). 몸을 다시 만들 때마다 다시 부른다
// 몸 모양 다듬기는 모두 실제 위치(세계 좌표)를 재서 맞추므로, 늘 처음(쉬는) 자세에서 해야 한다.
// 털 색을 바꿔 몸을 다시 만들 때는 고양이가 돌아가 있거나 동작·줄이기가 걸린 상태라, 잠시 쉬는 자세로 되돌렸다가 끝나면 원래대로 둔다
const REST = new WeakMap();
export function withRestPose(rig, fn) {
  const saved = [];
  rig.root.traverse((o) => {
    if (o.isMesh) return;
    const now = [o.position.clone(), o.quaternion.clone(), o.scale.clone()];
    const rest = REST.get(o);
    if (!rest) { REST.set(o, now.map((x) => x.clone())); return; } // 처음 보는 관절은 지금이 쉬는 자세
    saved.push([o, now]);
    o.position.copy(rest[0]); o.quaternion.copy(rest[1]); o.scale.copy(rest[2]);
  });
  rig.root.updateMatrixWorld(true);
  try { fn(); } finally {
    for (const [o, [p, q, k]] of saved) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(k); }
    rig.root.updateMatrixWorld(true);
  }
}

export function buildCatBody(rig, coatName = 'cheese') {
  withRestPose(rig, () => bakeCatBody(rig, coatName));
}
const bodyPaint = (coat) => ({ ...(coat.mitted ? MITTED_PAINT : coat.points ? POINT_PAINT : coat.ticked ? TICKED_PAINT : coat.solid ? SOLID_PAINT : coat.spots ? SPOT_PAINT(coat.spots) : coat.bullseye ? BULL_PAINT : COAT_PAINT), ...coat.bodyPaint });
function bodyTexture(coat, PAINT, m, base) {
  return cachedTex(`${coat.label}:body:${m.name}`, () => {
    const yOf = heightOfV(m, base), paint = PAINT[m.name];
    let rowV = NaN, rowY = 0; // 그림은 가로줄마다 v 가 같으니 높이도 줄마다 한 번만 찾는다
    return coatTexture(coat, (u, v) => { if (v !== rowV) { rowV = v; rowY = yOf(v); } return paint(u, v, rowY); });
  });
}
function bakeCatBody(rig, coatName) {
  const coat = CAT_COATS[coatName] ?? CAT_COATS.cheese;
  const mats = {};
  const whiteMat = new THREE.MeshStandardMaterial({ color: coat.mitted ? coat.white : coat.points ? coat.stripe : coat.solid ? coat.fur : coat.white, roughness: 0.85 }); // 샴은 앞발도 진한 갈색, 러시안블루는 털빛 그대로
  const PAINT = bodyPaint(coat);
  rig.root.updateMatrixWorld(true);
  const base = rig.shoulderR.getWorldPosition(new THREE.Vector3()).y;
  rig.root.traverse((m) => {
    if (!m.isMesh || m.userData.isOutline || m.userData.toon !== undefined) return;
    if (PAINT[m.name]) m.material = mats[m.name] ??= new THREE.MeshStandardMaterial({ map: bodyTexture(coat, PAINT, m, base), roughness: 0.85 });
    else if (WHITE_PARTS.has(m.name)) m.material = whiteMat;
  });
  smoothWaist(rig);
  smoothShoulder(rig);
  // 몸통 옆 외곽선이 어깨 마감 속으로 들어가며 끝나는 자리에 뾰족한 가시가 돋는다.
  // 어깨 관절 둘레(마감 반지름 안쪽)의 몸통 외곽선만 지워, 몸통 선이 어깨 마감 선으로 자연스럽게 넘어가게 한다
  rig.root.updateMatrixWorld(true);
  const torso = rig.root.getObjectByName('상의');
  if (torso && !torso.userData.shoulderLineBaked) {
    torso.userData.shoulderLineBaked = true;
    const inv = torso.matrixWorld.clone().invert();
    const joints = ['R', 'L'].map((s) => rig[`shoulder${s}`].getWorldPosition(new THREE.Vector3()).applyMatrix4(inv));
    const v = new THREE.Vector3();
    softenLineAt(torso, (i, p) => {
      v.fromBufferAttribute(p, i);
      return smooth(0.042, 0.03, Math.min(...joints.map((j) => v.distanceTo(j))));
    });
  }
  // 윤곽선 굵기 통일: 기본은 부품 크기에 따라 굵기가 달라(손·어깨는 가늘고 몸통은 굵게) 이음매마다 선 굵기가 튄다.
  // 몸·팔다리·손발·꼬리를 모두 같은 굵기로 맞춘다
  rig.root.traverse((m) => {
    if (m.isMesh && !m.userData.isOutline && BODY_LINE_PARTS.has(m.name)) m.userData.outlineWidth = 0.007;
  });
  // 팔 외곽선: 원래는 어깨 쪽·손목 쪽 끝을 넓게 지워 두었는데, 고양이는 팔을 어깨 마감·손과 같은 굵기로 맞췄으니
  // 어깨 마감 선과 겹치는 윗끝만 지우고 손목까지 선을 남겨 어깨→팔→손 바깥선이 한 줄로 이어지게 한다
  for (const s of ['R', 'L']) {
    rig[`shoulder${s}`].traverse((m) => {
      if (m.name !== '팔' || !m.isMesh) return;
      const p = m.geometry.attributes.position;
      const a = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++) a[i] = smooth(-0.05, -0.042, p.getY(i)); // 윗끝만: 어깨 마감 선이 -0.05 까지 바깥선을 맡는다 (윗끝 고리가 팔 위에 U자로 보이지 않게)
      m.geometry.setAttribute('noLine', new THREE.Float32BufferAttribute(a, 1));
    });
    // 손 외곽선: 원래는 손목 쪽 1.4cm 를 지워 두어 팔 선과 손 선 사이가 가늘어지며 꺾인다. 손은 끝까지 선을 둔다
    // (팔 아랫끝도 선을 지우지 않는다: 둘 다 같은 굵기로 겹쳐 손목에서 한 줄로 이어진다)
    rig[`hand${s}`].traverse((m) => {
      if (m.name !== '손' || !m.isMesh) return;
      const p = m.geometry.attributes.position;
      const a = new Float32Array(p.count);
      a.fill(0); // 손목까지 선을 그대로 둔다 (지우면 팔 선과 손 선 사이가 가늘어져 꺾여 보인다)
      m.geometry.setAttribute('noLine', new THREE.Float32BufferAttribute(a, 1));
    });
  }
  // 이음새 윤곽선 정리: 몸통·엉덩이·다리는 따로 만든 조각이라 맞닿는 둘레마다 갈색 선이 가로로 그어져 마디처럼 보인다.
  // 엉덩이 속으로 들어가는 다리 윗단은 외곽선을 지워 한 덩어리로 이어지게 한다
  const fadeEdge = (m, lo, hi) => {
    m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox;
    const h = b.max.y - b.min.y;
    softenLine(m, (y) => {
      const t = (y - b.min.y) / h; // 0 = 아래 끝, 1 = 위 끝
      return Math.max(lo ? smooth(lo, 0, t) : 0, hi ? smooth(1 - hi, 1, t) : 0);
    });
  };
  rig.root.traverse((m) => {
    if (!m.isMesh || m.userData.isOutline || m.userData.edgeBaked) return;
    // (몸통 아랫단·엉덩이 윗단은 지우지 않는다: 지우면 등·옆구리 바깥 윤곽선까지 끊겨 계단이 생긴다)
    if (m.name === '다리') fadeEdge(m, 0, 0.07); // 엉덩이 속 맨 윗단만 (넓게 지우면 엉덩이→다리 옆선이 가늘어지며 꺾인다)
    else if (m.name === '다리뿌리') m.userData.noOutline = true;
    else return;
    m.userData.edgeBaked = true;
  });
  rig.tail = buildTail(rig.pelvis, coat);
}

// 매 장면: 꼬리를 천천히 살랑살랑
// seated: 의자에 걸터앉았으면 꼬리를 엉덩이 뒤에서 비스듬히 옆으로 빼 의자 판 위에 얹고 끝을 위로 말아 올린다.
// (아래로 늘어뜨리면 의자 판을 뚫고, 곧장 뒤로 뻗으면 마을회관 창구 의자 등받이를 뚫는다 · 꼬리를 조금 들어 판 위에 뜨게: x 0.19 아래로 내리면 판에 묻힌다)
// 꼬리 회전 차례는 YXZ (buildTail): 들어 올린 뒤(x) 옆으로 돌려(y) 높이가 그대로다. 앉고 일어날 때 서서히 바뀐다
export function updateCatBody(rig, t, seated = false) {
  applyShort(rig);
  // 하품: 동작(work-actions.js sitYawn)이 적은 벌림 정도만큼 입을 세로로 벌리고 눈을 질끈 감는다 (눈 깜빡임보다 나중에 덮어쓴다)
  const open = rig.yawn ? THREE.MathUtils.clamp(rig.yawn.rotation.x, 0, 1) : 0;
  if (rig.yawnMouth) {
    rig.yawnMouth.visible = open > 0.03;
    rig.yawnMouth.scale.set(0.5 + 0.5 * open, open, 1);
  }
  // 졸기: 동작(sitDoze)이 rig.doze 에 적은 정도만큼 눈을 감는다
  const shut = Math.max(open * 1.2, rig.doze ? THREE.MathUtils.clamp(rig.doze.rotation.x, 0, 1) : 0);
  if (shut > 0.03 && rig.eyes) rig.eyes.scale.y = Math.min(rig.eyes.scale.y, Math.max(0.08, 1 - shut));
  if (!rig.tail) return;
  const dt = Math.min(0.25, Math.max(0, t - (rig.tailT ?? t)));
  rig.tailT = t;
  rig.tailSit = THREE.MathUtils.lerp(rig.tailSit ?? 0, seated ? 1 : 0, Math.min(1, dt * 5));
  const k = rig.tailSit;
  rig.tail.rotation.z = THREE.MathUtils.lerp(0.22 * Math.sin(t * 1.7), 0.08 * Math.sin(t * 1.3), k);
  rig.tail.rotation.x = THREE.MathUtils.lerp(0.08 * Math.sin(t * 1.7 + 1.2), 0.23 + 0.03 * Math.sin(t * 1.1 + 1.2), k);
  rig.tail.rotation.y = k * (-0.75 + 0.07 * Math.sin(t * 0.9));
  // 다리: 걸터앉는 동작(actions.js sit)은 무릎을 1.1~1.6 굽혀 발을 흔든다. 고양이는 허벅지가 짧아 무릎이 의자 판 앞 끝에 오므로
  // 1.5 넘게 굽히면 종아리가 의자 판 밑으로 들어가 판을 뚫는다. 덜 굽혀(0.8~1.1) 종아리를 늘 앞으로 내민다 (동작이 매 장면 무릎 값을 새로 정하므로 쌓이지 않는다)
  for (const s of ['R', 'L']) {
    const knee = rig[`knee${s}`];
    if (knee) knee.rotation.x = THREE.MathUtils.lerp(knee.rotation.x, 0.95 + (knee.rotation.x - 1.35) * 0.6, k);
  }
}

// 몸통·팔·다리를 짧게: 몸을 새로 만들지 않고 관절 크기만 세로로 줄인다 (손·발·머리는 원래 모양 그대로 되돌림)
// torso·arm·leg: 원래 길이에 곱할 값. 손은 팔과 이어지게 손목에서 주먹 쪽으로 가늘게, 발은 다리 굵기에 맞게 원래 크기 그대로. 다리가 짧아진 만큼 골반을 내려 발이 땅에 닿게 한다
// 동작이 매 장면 몸통 크기(숨쉬기)·머리 크기(구르기)를 새로 정하므로, 줄이는 배율은 updateCatBody 가 동작 뒤에 매번 다시 곱한다
const FOOT_H = 0.72; // 발(발목 아래) 높이 배율: 다리를 줄인 만큼 발이 상대적으로 높아 보여 낮춘다
const FOOT_DEPTH = 0.05; // 발목에서 발바닥까지 높이 (주민 맨발)
export function shortenBody(rig, { torso = 0.8, arm = 0.75, leg = 0.7 } = {}) {
  rig.short = [[rig.spine, torso], [rig.head, 1 / torso]];
  for (const s of ['R', 'L']) {
    rig.short.push([rig[`shoulder${s}`], arm / torso], [rig[`hand${s}`], 0.8], [rig[`hip${s}`], leg], [rig[`foot${s}`], FOOT_H / leg]);
  }
  // 손: 손목 끝은 팔 굵기 그대로 두고, 주먹 쪽으로 갈수록 팔이 줄어든 만큼 가늘게 → 팔에서 손으로 끊김 없이 이어진다
  // (손 길이는 팔과 함께 이미 줄었다)
  for (const s of ['R', 'L']) {
    for (const m of rig[`hand${s}`].children) {
      if (m.name !== '손' || !m.isMesh || m.userData.shortBaked) continue;
      m.userData.shortBaked = true;
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const f = THREE.MathUtils.lerp(1, arm, smooth(0, -0.035, p.getY(i)));
        p.setX(i, p.getX(i) * f);
        p.setZ(i, p.getZ(i) * f);
      }
      m.geometry.computeVertexNormals();
    }
  }
  // 발: 뼈째 줄이면 발목에서 다리와 발 굵기가 어긋나 울퉁불퉁해진다. 그래서 다리 통에 이어 붙은 발 모양 자체를 다듬는다.
  // 발목 위는 그대로, 발목 아래로 내려갈수록 발끝·뒤꿈치를 다리 굵기로 모아 곰 발처럼 뭉툭한 통 모양으로 만든다
  for (const s of ['R', 'L']) {
    const foot = rig[`foot${s}`];
    const dy = foot.position.y + foot.parent.position.y; // 다리(엉덩이 관절) 기준 발목 높이
    for (const m of rig[`hip${s}`].children) {
      if (m.name !== '다리' || !m.isMesh || m.userData.footBaked) continue;
      m.userData.footBaked = true;
      const p = m.geometry.attributes.position;
      // 애기곰 발처럼 뭉툭하게: 발목 아래 발 전체를 다리 굵기의 통으로 모아, 발끝이 앞으로 길게 나온 신발 꼴을 없앤다.
      // 발 전체의 가로·앞·뒤 최대 폭을 재서 한 비율로 줄이므로, 발바닥 둘레의 둥근 모서리는 그대로 남는다
      let mx = 0, mf = 0, mb = 0, legR = 0;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) - dy;
        if (y > 0.07 && y < 0.09) legR = Math.max(legR, Math.abs(p.getX(i)));
        if (y > 0.02) continue;
        mx = Math.max(mx, Math.abs(p.getX(i)));
        mf = Math.max(mf, p.getZ(i));
        mb = Math.max(mb, -p.getZ(i));
      }
      // 먼저 발 전체를 다리 굵기의 곧은 통으로 (발끝은 맨 아래에서 따로 내민다)
      const R = legR;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) - dy;
        const f = smooth(0.07, 0.0, y);
        if (f <= 0) continue;
        const z = p.getZ(i);
        p.setX(i, p.getX(i) * THREE.MathUtils.lerp(1, R / mx, f));
        p.setZ(i, z * THREE.MathUtils.lerp(1, z > 0 ? R / mf : R / mb, f));
      }
      // 발목의 잘록한 곳을 채워 다리에서 발까지 곧은 통으로 (안 그러면 발이 나팔처럼 벌어져 보인다).
      // 높이 칸마다 가로·앞·뒤 폭을 재서 모자란 만큼만 부풀린다. 발바닥 둥근 모서리(맨 아래)는 건드리지 않는다
      const BIN = 0.0002; // 고리(같은 높이 정점들) 하나씩: 칸이 넓으면 여러 고리가 섞여 옆선이 톱니처럼 된다
      const rows = new Map();
      for (let i = 0; i < p.count; i++) {
        const k = Math.round((p.getY(i) - dy) / BIN);
        const r = rows.get(k) ?? { x: 0, f: 0, b: 0 };
        r.x = Math.max(r.x, Math.abs(p.getX(i))); r.f = Math.max(r.f, p.getZ(i)); r.b = Math.max(r.b, -p.getZ(i));
        rows.set(k, r);
      }
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) - dy;
        const w = smooth(-0.036, -0.026, y) * smooth(0.1, 0.07, y);
        if (w <= 0) continue;
        const r = rows.get(Math.round(y / BIN));
        const z = p.getZ(i);
        p.setX(i, p.getX(i) * THREE.MathUtils.lerp(1, Math.max(1, R / r.x), w));
        p.setZ(i, z * THREE.MathUtils.lerp(1, Math.max(1, R / (z > 0 ? r.f : r.b)), w));
      }
      // 발끝: 맨 아래에서만 앞으로 낮고 둥글게 내민다 (발바닥 쪽이 가장 많이, 위로 갈수록 다리 앞선으로 부드럽게 돌아감).
      // 앞쪽 정점일수록 많이 밀어 옆·뒤는 그대로
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) - dy;
        const z = p.getZ(i);
        if (z <= 0) continue;
        const k = smooth(0.0, -0.032, y) * Math.min(1, z / R) ** 1.5;
        p.setZ(i, z + 0.016 * k);
        p.setX(i, p.getX(i) * (1 + 0.05 * k)); // 발끝 쪽을 아주 살짝 넓게
      }
      m.geometry.computeVertexNormals();
    }
  }
  // 엉덩이 관절 → 발목 길이(허벅지 0.1 + 정강이 0.1)가 줄어든 만큼 + 발목 아래 발 높이(약 5cm)를 낮춘 만큼
  const drop = (0.1 + 0.1) * (1 - leg) + FOOT_DEPTH * (1 - FOOT_H);
  rig.pelvis.userData.rest.y -= drop;
  rig.pelvis.position.y -= drop;
  rig.pelvis.userData.shortDrop = (rig.pelvis.userData.shortDrop ?? 0) + drop; // 걸터앉을 때 이만큼 몸을 올려야 엉덩이가 자리 윗면에 닿는다 (cat-npcs.js)
}
// 동작이 이번 장면에 크기를 새로 정했으면 그 값을, 아니면 지난번 동작 값을 기준으로 배율을 곱한다 (곱한 값이 쌓이지 않게)
export function applyShort(rig) {
  for (const [o, k, side] of rig.short ?? []) {
    const u = o.userData;
    // side: 가로·앞뒤 배율 (숫자 하나면 둘 다 같게, [가로, 앞뒤] 면 따로)
    if (side) [o.scale.x, o.scale.z] = Array.isArray(side) ? side : [side, side];
    if (u.shortSet === undefined || o.scale.y !== u.shortSet) u.shortRaw = o.scale.y;
    o.scale.y = u.shortRaw * k;
    u.shortSet = o.scale.y;
  }
}

// 체격 바꾸기: 옷까지 다 입힌 뒤에 부르면 옷도 몸을 따라 함께 늘고 준다 (용병 merc-wear.js). 값은 모두 지금 몸에 곱할 배율
// wide 몸통·팔다리 굵기 · leg · arm · torso 길이 · head 머리 크기
export function reshapeBody(rig, { wide = 1, leg = 1, arm = 1, torso = 1, head = 1 }) {
  const mul = new Map([[rig.spine, torso], [rig.head, head / torso]]);
  for (const s of ['R', 'L']) mul.set(rig[`shoulder${s}`], arm / torso).set(rig[`hip${s}`], leg).set(rig[`foot${s}`], 1 / leg);
  let was = 1;
  for (const e of rig.short) { if (e[0] === rig.hipL) was = e[1]; e[1] *= mul.get(e[0]) ?? 1; if (e[0] === rig.head) e[2] = head / wide; }
  rig.short.push([rig.pelvis, 1, wide]);
  const up = 0.2 * was * (leg - 1); // 다리가 길어진 만큼 골반을 올린다 (shortenBody 의 drop 과 같은 셈)
  rig.pelvis.userData.rest.y += up;
  rig.pelvis.position.y += up;
  rig.pelvis.userData.shortDrop -= up;
  rig.head.getObjectByName('고양이머리').position.y += 0.13 * (1 - 1 / head); // 머리 가운데가 원점이라, 턱이 목에 얹히는 높이를 지킨다
}
