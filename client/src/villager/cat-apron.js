// 고양이 NPC 앞치마: 카페 직원이 입는 캔버스 작업 앞치마
// · 가슴판과 치마가 이음매 없는 한 장의 천이고, 몸통·골반 뼈대에 함께 묶여 몸처럼 휜다
// · 가슴판 위 두 모서리의 금속 고리에 가죽 어깨끈이 걸려 어깨를 넘어 등에서 X자로 엇갈린 뒤 허리 옆으로 내려온다
// · 허리끈도 어깨끈과 같은 가죽끈: 옆에서 등 뒤로 돌아가 금속 버클로 채운다
// · 대비색 바느질선, 아랫단 큰 주머니(칸 셋, 리벳), 가슴 펜 주머니, 가죽 라벨
// 몸 겉면을 직접 재서(광선) 그 위에 천을 덮으므로 몸 모양이 바뀌어도 따라 붙는다.
// 앞판은 몸통과 같은 뼈대로 휘고, 어깨끈은 몸통 관절(rig.spine), 허리끈은 골반(rig.pelvis)에 붙어 함께 움직인다
import * as THREE from 'three';
import { withRestPose, applyShort } from './animal-head.js';

// 앞치마 종류: 천 무늬(pattern)·천·바느질·가죽(어깨끈·허리끈·라벨)·금속 색
// pattern: canvas 민무늬 캔버스 · stripe 세로 줄무늬(티킹) · denim 사선 능직 데님 · herringbone 헤링본 · gingham 깅엄 체크
export const APRONS = {
  brown: { label: '브라운 캔버스', pattern: 'canvas', base: '#5d3d2b', stitch: '#e2a660', leather: '#b3713f', metal: '#cfa95e' },
  navy: { label: '네이비 줄무늬', pattern: 'stripe', base: '#27375a', line: '#f3eee4', stitch: '#e2b36b', leather: '#b98552', metal: '#c3c7cc' },
  denim: { label: '인디고 데님', pattern: 'denim', base: '#2c4674', stitch: '#e7b56a', leather: '#9c5a32', metal: '#cfa95e' },
  mustard: { label: '머스터드 헤링본', pattern: 'herringbone', base: '#d6a23a', stitch: '#5a3a22', leather: '#5e3a24', metal: '#b88f45' },
  gingham: { label: '빨간 깅엄', pattern: 'gingham', base: '#fbf5ec', line: '#cf3b43', stitch: '#7d2128', leather: '#6b4129', metal: '#c3c7cc' },
  sky: { label: '하늘색 줄무늬', pattern: 'stripe', base: '#8fb9e0', line: '#fbf7ef', stitch: '#5a3b2c', leather: '#7a5240', metal: '#c3c7cc' },
  copper: { label: '구릿빛 캔버스', pattern: 'canvas', base: '#b4612c', stitch: '#f4d9b0', leather: '#4f3326', metal: '#c3c7cc' },
  burgundy: { label: '버건디 헤링본', pattern: 'herringbone', base: '#7c2636', stitch: '#ead2ae', leather: '#2f2a2c', metal: '#c3c7cc' },
  teal: { label: '청록 데님', pattern: 'denim', base: '#1f6a6a', stitch: '#f0c46a', leather: '#6b3f24', metal: '#cfa95e' },
  forest: { label: '초록 깅엄', pattern: 'gingham', base: '#f7f2e6', line: '#2f6b45', stitch: '#1f4a30', leather: '#6b4129', metal: '#cfa95e' },
  rose: { label: '장밋빛 캔버스', pattern: 'canvas', base: '#c9788a', stitch: '#fbeedd', leather: '#7a4a3a', metal: '#cfa95e' },
  charcoal: { label: '차콜 줄무늬', pattern: 'stripe', base: '#3a3d44', line: '#d9b36a', stitch: '#e2b36b', leather: '#8a5a34', metal: '#c3c7cc' },
  plum: { label: '자주색 헤링본', pattern: 'herringbone', base: '#6a3d6e', stitch: '#f0d9a8', leather: '#3a2a2e', metal: '#cfa95e' },
  olive: { label: '올리브 캔버스', pattern: 'canvas', base: '#5f6b34', stitch: '#f0d28a', leather: '#6b4129', metal: '#cfa95e' },
  mint: { label: '민트 깅엄', pattern: 'gingham', base: '#f7f5ec', line: '#5fb59a', stitch: '#2f7a64', leather: '#8a5a3a', metal: '#c3c7cc' },
  pumpkin: { label: '호박색 줄무늬', pattern: 'stripe', base: '#e58a2e', line: '#fbf1dc', stitch: '#5a3320', leather: '#3a2a22', metal: '#cfa95e' },
  lemon: { label: '레몬 깅엄', pattern: 'gingham', base: '#fbf6e2', line: '#e2b83a', stitch: '#9a7a1c', leather: '#8a5a3a', metal: '#cfa95e' },
  coral: { label: '산호 깅엄', pattern: 'gingham', base: '#fff1ea', line: '#f08a6a', stitch: '#b4503a', leather: '#8a5a3a', metal: '#cfa95e' },
  khaki: { label: '카키 데님', pattern: 'denim', base: '#8a7a4e', stitch: '#3a2c1c', leather: '#5e3a24', metal: '#b88f45' },
};
// 고양이마다 어울리는 앞치마
// · 치즈: 따뜻한 주황 털에 같은 계열 브라운 캔버스
// · 회색 줄무늬(고등어): 생선가게·바닷가 느낌 네이비 줄무늬, 은색 고리
// · 샴: 크림 몸·진갈색 가면에 파란 눈과 맞춘 인디고 데님
// · 러시안블루: 청회색 털과 반대색이라 또렷한 머스터드 헤링본
// · 턱시도: 검정·흰 털 위에서 확 살아나는 빨간 깅엄 (비스트로 느낌)
// · 랙돌: 크림 털·갈색 포인트에 파란 눈과 맞춘 하늘색 줄무늬, 끈은 포인트 같은 갈색 가죽
// · 브리티시숏헤어: 청회색 털에 구릿빛 눈과 같은 구릿빛 캔버스
// · 아메리칸숏헤어: 은빛·검정 줄무늬 위에 진한 버건디 헤링본, 검은 가죽끈
// · 아비시니안: 붉은 갈색 털과 반대색인 청록 데님, 금빛 눈과 맞춘 금색 바느질
// · 노르웨이숲: 갈색 줄무늬·흰 털에 초록 눈과 맞춘 초록 깅엄 (숲 느낌)
// · 페르시안: 새하얀 털 위에서 고운 장밋빛 캔버스, 금색 고리
// · 메인쿤: 짙은 갈색 줄무늬에 듬직한 차콜 바탕·금빛 눈과 맞춘 겨자색 줄
// · 스핑크스: 살구빛 맨살에 따뜻하고 포근한 자주색 헤링본
// · 벵갈: 금빛 점박이에 밀림 느낌 올리브 캔버스
// · 스코티시 폴드: 크림 털에 산뜻한 민트 깅엄
// · 검은 고양이: 까만 털 위에서 가장 또렷한 호박색 줄무늬
// · 먼치킨: 모카 털에 밝은 레몬 깅엄
// · 사바나 캣: 모래빛 점박이에 사파리 느낌 카키 데님
// · 코리안숏헤어: 갈색 고등어 줄무늬에 소식지처럼 산뜻한 산호색 깅엄
export const CAT_APRON = { cheese: 'brown', gray: 'navy', siamese: 'denim', russian: 'mustard', black: 'gingham', ragdoll: 'sky', british: 'copper', american: 'burgundy', abyssinian: 'teal', norwegian: 'forest', persian: 'rose', mainecoon: 'charcoal', sphynx: 'plum', bengal: 'olive', scottish: 'mint', blackcat: 'pumpkin', munchkin: 'lemon', savannah: 'khaki', korean: 'coral' };

const lerp = THREE.MathUtils.lerp;
const CLEAR = 0.004; // 몸 겉면에서 띄우는 틈
const THICK = 0.004; // 천 두께
const PPM = 2600; // 텍스처: 1m 당 픽셀

// 가슴판: 윗단은 어깨 가까이까지 넓게, 옆선은 거의 곧은 사선으로 내려오다 허리에서 치마 폭에 닿는다 (buildFront)
const BIB = { y1: 0.322, top: 0.064 };
// 치마: 허리에서 무릎 아래까지 거의 곧게 (작업 앞치마라 많이 퍼지지 않는다)
const SKIRT = { y0: 0.214, y1: 0.07, arc: THREE.MathUtils.degToRad(70), R: 0.1, flare: 0.07 };
const WAIST_Y = 0.206;
const BELT_A = THREE.MathUtils.degToRad(70) - 0.06; // 허리끈이 시작하는 각도 (앞판 옆끝 바로 안쪽)
const ZC = -0.008; // 몸 가운데 축 (앞뒤)

// ── 천 그림 ────────────────────────────────────────────────
function makeCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  return [cv, cv.getContext('2d')];
}
function toTexture(cv, repeat = false) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// 캔버스 천: 바탕색 위에 가는 씨실·날실 결을 밝고 어둡게 흩뿌린다
function weave(g, W, H, seed = 7) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < H; y += 2) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    g.fillRect(0, y, W, 1);
  }
  for (let x = 0; x < W; x += 2) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    g.fillRect(x, 0, 1, H);
  }
  for (let k = 0; k < W * H * 0.004; k++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)';
    g.fillRect(rnd() * W, rnd() * H, 2, 1);
  }
}
// 바느질 점선 (지금 그린 길을 따라)
function stitch(g, color, w = 2.4, dash = [7, 5]) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = w;
  g.setLineDash(dash);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke();
  g.restore();
}
// 리벳: 금속 단추 (가운데 하이라이트)
function rivet(g, x, y, r, metal) {
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.arc(x + r * 0.2, y + r * 0.25, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = metal;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2); g.fill();
}
// 생선 모양 (가죽 라벨에 찍는 도장)
function fish(g, cx, cy, s, color) {
  g.save();
  g.translate(cx, cy);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-s * 0.5, 0);
  g.bezierCurveTo(-s * 0.3, -s * 0.32, s * 0.18, -s * 0.3, s * 0.32, 0);
  g.bezierCurveTo(s * 0.18, s * 0.3, -s * 0.3, s * 0.32, -s * 0.5, 0);
  g.fill();
  g.beginPath();
  g.moveTo(s * 0.26, 0);
  g.lineTo(s * 0.52, -s * 0.22);
  g.quadraticCurveTo(s * 0.44, 0, s * 0.52, s * 0.22);
  g.closePath();
  g.fill();
  g.restore();
}
// 한 조각 천 텍스처: 세계 x(또는 둘레 길이)·y 범위를 그대로 그림 좌표로 쓴다
function fabric(style, x0, x1, y0, y1, extra, seed) {
  const [cv, g] = makeCanvas((x1 - x0) * PPM, (y1 - y0) * PPM);
  const W = cv.width, H = cv.height;
  const px = (x) => (x - x0) * PPM;
  const py = (y) => (y1 - y) * PPM;
  g.fillStyle = style.base;
  g.fillRect(0, 0, W, H);
  // 무늬는 세계 x=0(몸 가운데)에 맞춰 그려 좌우가 같다
  const each = (step, from, to, f) => { for (let v = Math.floor(from / step) * step; v <= to + step; v += step) f(v); };
  if (style.pattern === 'stripe') {
    // 티킹 줄무늬: 굵은 줄 하나 양옆에 가는 줄 둘
    g.fillStyle = style.line;
    each(0.014, x0, x1, (x) => {
      g.globalAlpha = 0.9; g.fillRect(px(x) - 0.0013 * PPM, 0, 0.0026 * PPM, H);
      g.globalAlpha = 0.6;
      for (const d of [-0.0038, 0.0038]) g.fillRect(px(x + d) - 0.0004 * PPM, 0, 0.0008 * PPM, H);
    });
    g.globalAlpha = 1;
  } else if (style.pattern === 'denim') {
    // 사선 능직: 밝은 씨실이 비스듬히 줄지어 보이고, 군데군데 세로로 옅게 바랜 결
    g.lineWidth = 1.6;
    for (let k = -H; k < W; k += 4) {
      g.strokeStyle = k % 8 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.14)';
      g.beginPath(); g.moveTo(k, H); g.lineTo(k + H * 0.6, 0); g.stroke();
    }
    let r = 3;
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 40; k++) {
      g.fillStyle = `rgba(255,255,255,${0.02 + rnd() * 0.035})`;
      g.fillRect(rnd() * W, 0, 2 + rnd() * 10, H);
    }
  } else if (style.pattern === 'herringbone') {
    // 헤링본: 세로 띠마다 사선 방향을 번갈아
    const band = 0.006 * PPM;
    g.lineWidth = 1.8;
    each(0.006, x0, x1, (x) => {
      const bx = px(x), flip = Math.round(x / 0.006) % 2 ? 1 : -1;
      g.save();
      g.beginPath(); g.rect(bx, 0, band, H); g.clip();
      for (let y = -band; y < H + band; y += 5) {
        g.strokeStyle = (y / 5) % 2 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.12)';
        g.beginPath(); g.moveTo(bx, y); g.lineTo(bx + band, y + flip * band * 0.8); g.stroke();
      }
      g.restore();
    });
  } else if (style.pattern === 'gingham') {
    // 깅엄 체크: 가로·세로 반 칸씩 겹쳐 칠하면 겹친 칸은 진하게, 한 번 칠한 칸은 중간색
    const C = 0.01, h = C / 2;
    g.fillStyle = style.line;
    g.globalAlpha = 0.5;
    each(C, x0, x1, (x) => g.fillRect(px(x - h / 2), 0, h * PPM, H));
    each(C, y0, y1, (y) => g.fillRect(0, py(y + h / 2), W, h * PPM));
    g.globalAlpha = 1;
  }
  weave(g, W, H, seed);
  extra(g, px, py);
  return toTexture(cv);
}
// 가죽 끈 텍스처: 가장자리가 조금 어둡고 양쪽에 바느질 두 줄 (길이 방향으로 되풀이)
function leatherTexture(style) {
  const [cv, g] = makeCanvas(64, 128);
  g.fillStyle = style.leather;
  g.fillRect(0, 0, 64, 128);
  const gr = g.createLinearGradient(0, 0, 64, 0);
  gr.addColorStop(0, 'rgba(0,0,0,0.3)'); gr.addColorStop(0.15, 'rgba(0,0,0,0)');
  gr.addColorStop(0.85, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.3)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 128);
  for (const x of [11, 53]) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128);
    stitch(g, 'rgba(255,236,205,0.8)', 3, [9, 7]);
  }
  return toTexture(cv, true);
}

// ── 몸 재기 ───────────────────────────────────────────────
const ray = new THREE.Ray();
// 잴 때 쓰는 몸 복사본: 뼈대로 휘는 몸(SkinnedMesh)은 광선을 쏠 때마다 모든 정점의 뼈 계산을 다시 해서,
// 앞치마 하나 입히는 데 2천 번쯤 쏘느라 3초 넘게 멈췄다. 지금 자세 그대로 굳힌 보통 도형으로 한 번만 만들어 쓴다
const PROXY = new Map();
function frozen(m) {
  let f = PROXY.get(m);
  if (!f) {
    const src = m.geometry;
    const n = src.attributes.position.count;
    const pos = new Float32Array(n * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      m.getVertexPosition(i, v);
      v.applyMatrix4(m.matrixWorld);
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
    }
    f = { rows: heightRows(pos, src.index), cull: (m.material?.side ?? THREE.FrontSide) === THREE.FrontSide };
    PROXY.set(m, f);
  }
  return f;
}
// 삼각형을 높이 칸(ROW m)마다 나눠 담는다: 잴 때 쏘는 광선은 모두 수평이라, 그 높이를 지나는 삼각형만 보면 된다
// (광선마다 몸 전체 삼각형을 다 훑으니 고양이 19마리 앞치마에 로딩이 몇 초 걸렸다, 2026-12-23)
const ROW = 0.01;
function heightRows(pos, index) {
  const rows = new Map(); // 높이 칸 → [삼각형 세 점 좌표 9개씩]
  const count = index ? index.count : pos.length / 3;
  for (let i = 0; i + 2 < count; i += 3) {
    const t = [];
    for (let k = 0; k < 3; k++) { const v = (index ? index.getX(i + k) : i + k) * 3; t.push(pos[v], pos[v + 1], pos[v + 2]); }
    const hi = Math.floor(Math.max(t[1], t[4], t[7]) / ROW);
    for (let r = Math.floor(Math.min(t[1], t[4], t[7]) / ROW); r <= hi; r++) {
      let l = rows.get(r);
      if (!l) rows.set(r, (l = []));
      l.push(...t);
    }
  }
  return rows;
}
const triA = new THREE.Vector3(), triB = new THREE.Vector3(), triC = new THREE.Vector3(), hitAt = new THREE.Vector3();
// 수평 광선(dir.y = 0)이 처음 닿는 거리 (1m 안, 안 닿으면 null)
function hitDepth(targets, origin, dir) {
  ray.set(origin, dir);
  let best = Infinity;
  for (const m of targets) {
    const { rows, cull } = frozen(m);
    const l = rows.get(Math.floor(origin.y / ROW));
    if (l) for (let i = 0; i < l.length; i += 9) {
      if (ray.intersectTriangle(triA.fromArray(l, i), triB.fromArray(l, i + 3), triC.fromArray(l, i + 6), cull, hitAt)) best = Math.min(best, origin.distanceTo(hitAt));
    }
  }
  return best <= 1 ? best : null;
}
// 몸 가운데 축에서 각도 th 방향으로 겉면까지의 반지름 (0 = 정면, PI = 등)
function radiusAt(targets, y, th) {
  const out = new THREE.Vector3(Math.sin(th), 0, Math.cos(th));
  const d = hitDepth(targets, new THREE.Vector3(0, y, ZC).addScaledVector(out, 0.4), out.clone().negate());
  return d == null ? null : 0.4 - d;
}

// 닫힌 얇은 천 한 장: 바깥면·안쪽면 격자를 만들고 네 둘레를 막는다 (외곽선 껍질이 열린 면에서 터지지 않게).
// out(i, j): 바깥면 점, inn(i, j): 안쪽면 점, uv(i, j): 텍스처 좌표, nrm(i, j): 바깥쪽 방향
function closedSheet(rows, cols, out, inn, uv, nrm) {
  const P = [], U = [], idx = [];
  const N = rows * cols;
  for (const f of [out, inn]) for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { P.push(f(i, j)); U.push(uv(i, j)); }
  const o = (i, j) => i * cols + j;
  const n = (i, j) => N + i * cols + j;
  const ab = new THREE.Vector3(), ac = new THREE.Vector3();
  // 원하는 방향(want)으로 앞면이 오게 감는다
  const tri = (a, b, c, want) => {
    ab.subVectors(P[b], P[a]); ac.subVectors(P[c], P[a]);
    if (ab.cross(ac).dot(want) < 0) idx.push(a, c, b); else idx.push(a, b, c);
  };
  const quad = (a, b, c, d, want) => { tri(a, b, c, want); tri(b, d, c, want); };
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) {
    const w = nrm(i, j);
    quad(o(i, j), o(i, j + 1), o(i + 1, j), o(i + 1, j + 1), w);
    quad(n(i, j), n(i, j + 1), n(i + 1, j), n(i + 1, j + 1), w.clone().negate());
  }
  // 둘레: 바깥 방향은 격자 안쪽 이웃에서 가장자리로 가는 쪽
  const edge = (a0, a1, from, to) => quad(o(...a0), o(...a1), n(...a0), n(...a1), new THREE.Vector3().subVectors(P[o(...to)], P[o(...from)]));
  for (let j = 0; j < cols - 1; j++) {
    edge([0, j], [0, j + 1], [1, j], [0, j]);
    edge([rows - 1, j], [rows - 1, j + 1], [rows - 2, j], [rows - 1, j]);
  }
  for (let i = 0; i < rows - 1; i++) {
    edge([i, 0], [i + 1, 0], [i, 1], [i, 0]);
    edge([i, cols - 1], [i + 1, cols - 1], [i, cols - 2], [i, cols - 1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => [p.x, p.y, p.z]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U.flat(), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// 납작한 띠(가죽 끈): 길을 따라 폭 w, 두께 t. pts·nrms: 길 위 점과 바깥 방향
function strap(pts, nrms, w, t) {
  const side = pts.map((p, i) => {
    const tan = new THREE.Vector3().subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize();
    return new THREE.Vector3().crossVectors(tan, nrms[i]).normalize();
  });
  let len = 0;
  const L = pts.map((p, i) => (len += i ? p.distanceTo(pts[i - 1]) : 0));
  return closedSheet(pts.length, 2,
    (i, j) => pts[i].clone().addScaledVector(side[i], (j - 0.5) * w).addScaledVector(nrms[i], t),
    (i, j) => pts[i].clone().addScaledVector(side[i], (j - 0.5) * w),
    (i, j) => [j, L[i] / 0.03],
    (i) => nrms[i]);
}

// 세계 좌표로 만든 지오메트리를 관절 기준 좌표로 옮겨 붙인다
function attach(parent, geo, mat, name, line = 0.0055) {
  parent.updateMatrixWorld(true);
  geo.applyMatrix4(parent.matrixWorld.clone().invert());
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  m.userData.outlineWidth = line;
  m.userData.apron = true;
  parent.add(m);
  return m;
}
const metalMat = (style) => new THREE.MeshStandardMaterial({ color: style.metal, metalness: 0.75, roughness: 0.32 });

// 세계 좌표로 만든 앞판을 몸통 뼈대에 그대로 입힌다: 정점마다 가장 가까운 몸통·엉덩이 정점의 뼈 가중치를 빌려 와,
// 가슴은 몸통을 따라, 허리 아래는 골반을 따라, 그 사이는 몸처럼 부드럽게 휜다 (위아래가 따로 놀아 끊기지 않게).
// 치마 아랫부분은 두 다리(엉덩이 관절)도 함께 따라간다: 걸을 때 앞으로 나온 다리가 치마를 뚫고 나오지 않게,
// 그 다리 앞의 천이 같이 들린다. 아래로 갈수록 다리를 더 따르고, 가운데는 두 다리를 반씩 따른다
const LEG_FOLLOW = 0.6; // 밑단에서 다리를 따르는 몫
function skinToBody(geo, rig, torso, hips, mat, name) {
  const src = [];
  const v = new THREE.Vector3();
  for (const m of [torso, hips]) {
    const n = m.geometry.attributes.position.count;
    for (let i = 0; i < n; i++) {
      m.getVertexPosition(i, v);
      v.applyMatrix4(m.matrixWorld);
      src.push([v.x, v.y, v.z, m.geometry.attributes.skinIndex, m.geometry.attributes.skinWeight, i]);
    }
  }
  // 몸통 뼈대 + 두 엉덩이 관절. 엉덩이 관절의 묶는 자세는 지금 골반과 같게 잡아, 다리를 안 움직이면 골반과 똑같이 따라간다
  const sk0 = torso.skeleton;
  const pelvisBone = sk0.bones.indexOf(rig.pelvis) >= 0 ? sk0.bones.indexOf(rig.pelvis) : 0;
  const pelvisNow = new THREE.Matrix4().multiplyMatrices(sk0.bones[pelvisBone].matrixWorld, sk0.boneInverses[pelvisBone]);
  const legInv = (hip) => hip.matrixWorld.clone().invert().multiply(pelvisNow);
  const sk = new THREE.Skeleton([...sk0.bones, rig.hipR, rig.hipL], [...sk0.boneInverses.map((b) => b.clone()), legInv(rig.hipR), legInv(rig.hipL)]);
  const IR = sk0.bones.length, IL = IR + 1;
  const xR = Math.sign(rig.hipR.getWorldPosition(new THREE.Vector3()).x) || -1; // 오른 다리가 있는 쪽 (x 부호)
  const hipY = rig.hipR.getWorldPosition(new THREE.Vector3()).y;
  const p = geo.attributes.position;
  const n = p.count;
  const sIdx = new Uint16Array(n * 4), sW = new Float32Array(n * 4);
  const invWorld = torso.matrixWorld.clone().invert();
  const S = new THREE.Matrix4(), B = new THREE.Matrix4(), full = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i);
    let best = null, bd = Infinity;
    for (const s of src) {
      const d = (s[0] - v.x) ** 2 + (s[1] - v.y) ** 2 + (s[2] - v.z) ** 2;
      if (d < bd) { bd = d; best = s; }
    }
    // 몸 가중치는 큰 것 둘만 남기고, 나머지 두 자리에 두 다리를 넣는다
    const own = [0, 1, 2, 3].map((k) => [best[3].getComponent(best[5], k), best[4].getComponent(best[5], k)]).sort((a, b) => b[1] - a[1]).slice(0, 2);
    const sum = own[0][1] + own[1][1] || 1;
    const leg = LEG_FOLLOW * THREE.MathUtils.smoothstep(hipY - v.y, 0.0, 0.09); // 엉덩이 관절 높이부터 아래로 갈수록
    const toR = THREE.MathUtils.smoothstep(v.x * xR, -0.1, 0.1); // 오른 다리 쪽일수록 (천 폭 전체에 걸쳐 천천히 바뀌어 가운데가 찢어진 듯 벌어지지 않게)
    const W = [[own[0][0], (own[0][1] / sum) * (1 - leg)], [own[1][0], (own[1][1] / sum) * (1 - leg)], [IR, leg * toR], [IL, leg * (1 - toR)]];
    S.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    W.forEach(([bi, w], k) => {
      sIdx[i * 4 + k] = bi; sW[i * 4 + k] = w;
      if (!w) return;
      B.multiplyMatrices(sk.bones[bi].matrixWorld, sk.boneInverses[bi]);
      for (let e = 0; e < 16; e++) S.elements[e] += w * B.elements[e];
    });
    // 지금 자세의 휨을 되돌린 자리(묶을 때 자세)에 둔다: 그리면 다시 휘어 지금 자리로 온다
    full.copy(torso.bindMatrixInverse).multiply(S).multiply(torso.bindMatrix).invert();
    v.applyMatrix4(invWorld).applyMatrix4(full);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sW, 4));
  geo.computeVertexNormals();
  const m = new THREE.SkinnedMesh(geo, mat);
  m.name = name;
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.userData.outlineWidth = 0.0055;
  m.userData.apron = true;
  m.position.copy(torso.position); m.quaternion.copy(torso.quaternion); m.scale.copy(torso.scale);
  torso.parent.add(m);
  m.bind(sk, torso.bindMatrix);
  return m;
}

// ── 앞판: 가슴판과 치마를 한 장의 천으로 ───────────────────────
// 줄(i)은 윗단에서 밑단까지, 칸(j)은 몸 둘레 각도. 허리 위는 가슴판 폭, 허리 아래는 치마 각도(SKIRT.arc)만큼 감싼다
function buildFront(rig, style, torso, hips, legs) {
  const rows = 40, cols = 25;
  const ys = Array.from({ length: rows }, (_, i) => lerp(BIB.y1, SKIRT.y1, i / (rows - 1)));
  const TH = [], R = [];
  const xw = (radiusAt([torso, hips], SKIRT.y0, SKIRT.arc) ?? 0.09) * Math.sin(SKIRT.arc); // 허리에서 치마 옆선 가로 위치
  for (let i = 0; i < rows; i++) {
    const y = ys[i];
    // 이 줄의 반폭 각도: 허리 아래는 치마 각도, 위는 가슴판 폭을 그 높이 몸 반지름으로 나눠 구한다
    let arc = SKIRT.arc;
    if (y > SKIRT.y0) {
      const u = THREE.MathUtils.clamp((BIB.y1 - y) / (BIB.y1 - SKIRT.y0), 0, 1);
      const hw = BIB.top + (xw - BIB.top) * u ** 1.4;
      arc = Math.asin(Math.min(0.97, hw / 0.09));
      for (let it = 0; it < 2; it++) arc = Math.asin(Math.min(0.97, hw / (radiusAt([torso, hips], y, arc) ?? 0.09)));
      arc = Math.min(arc, SKIRT.arc);
    }
    const th = [], rr = [];
    for (let j = 0; j < cols; j++) {
      const t = lerp(-arc, arc, j / (cols - 1));
      const rb = radiusAt([torso, hips], y, t);
      const rl = y < 0.17 ? radiusAt(legs, y, t) : null;
      let r = Math.max(rb == null ? 0 : rb + CLEAR, rl == null ? 0 : rl + 0.012);
      // 허리 아래: 위 줄보다 안으로 들어가지 않고 아주 조금씩 퍼지며 떨어진다
      if (i > 0 && y < SKIRT.y0) r = Math.max(r, R[i - 1][j] + SKIRT.flare * (ys[i - 1] - y));
      th.push(t); rr.push(r || (i ? R[i - 1][j] : 0.08));
    }
    TH.push(th); R.push(rr);
  }
  // 빳빳한 캔버스는 몸의 작은 굴곡을 다 따르지 않는다: 가로로 고르고, 세로로도 한 번 고른다
  for (let pass = 0; pass < 3; pass++) for (const row of R) {
    const z = row.slice();
    for (let j = 1; j < cols - 1; j++) row[j] = Math.max(z[j], (z[j - 1] + 2 * z[j] + z[j + 1]) / 4);
  }
  for (let pass = 0; pass < 2; pass++) {
    const z = R.map((r) => r.slice());
    for (let i = 1; i < rows - 1; i++) for (let j = 0; j < cols; j++) R[i][j] = Math.max(z[i][j], (z[i - 1][j] + 2 * z[i][j] + z[i + 1][j]) / 4);
  }
  const at = (i, j, extra) => {
    const t = TH[i][j], r = R[i][j] + extra;
    return new THREE.Vector3(Math.sin(t) * r, ys[i], ZC + Math.cos(t) * r);
  };
  // 텍스처 가로 좌표 = 몸 둘레를 따라 잰 길이 (천을 편 길이와 같아 무늬가 옆에서 눌리지 않는다)
  const sOf = (i, j) => TH[i][j] * R[i][j];
  const X0 = -0.125, X1 = 0.125, Y0 = 0.06, Y1 = 0.33;
  const geo = closedSheet(rows, cols,
    (i, j) => at(i, j, THICK),
    (i, j) => at(i, j, 0),
    (i, j) => [(sOf(i, j) - X0) / (X1 - X0), (ys[i] - Y0) / (Y1 - Y0)],
    (i, j) => new THREE.Vector3(Math.sin(TH[i][j]), 0, Math.cos(TH[i][j])));
  const map = fabric(style, X0, X1, Y0, Y1, (g, px, py) => {
    // 둘레 바느질 두 줄: 왼쪽 밑단 → 왼쪽 옆선 → 윗단 → 오른쪽 옆선 → 오른쪽 밑단 → 밑단
    const edge = (inset) => {
      g.beginPath();
      const hem = ys[rows - 1] + inset;
      g.moveTo(px(sOf(rows - 1, 0) + inset), py(hem));
      for (let i = rows - 1; i >= 0; i--) g.lineTo(px(sOf(i, 0) + inset), py(Math.min(ys[i], BIB.y1 - inset)));
      for (let i = 0; i < rows; i++) g.lineTo(px(sOf(i, cols - 1) - inset), py(Math.min(ys[i], BIB.y1 - inset)));
      g.lineTo(px(sOf(rows - 1, cols - 1) - inset), py(hem));
      g.closePath();
    };
    edge(0.0035); stitch(g, style.stitch);
    edge(0.0065); stitch(g, style.stitch);
    // 펜 주머니 (보는 쪽 왼편): 덧댄 천 + 둘레 바느질 + 칸 나눔
    {
      const [a0, a1, b0, b1] = [-0.04, -0.008, 0.238, 0.29];
      g.fillStyle = 'rgba(0,0,0,0.14)';
      g.fillRect(px(a0) + 2, py(b1) + 3, (a1 - a0) * PPM, (b1 - b0) * PPM);
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(px(a0), py(b1), (a1 - a0) * PPM, (b1 - b0) * PPM);
      g.beginPath(); g.rect(px(a0 + 0.0025), py(b1 - 0.0025), (a1 - a0 - 0.005) * PPM, (b1 - b0 - 0.005) * PPM); stitch(g, style.stitch);
      g.beginPath(); g.moveTo(px(a0), py(b1 - 0.006)); g.lineTo(px(a1), py(b1 - 0.006)); stitch(g, style.stitch);
      g.beginPath(); g.moveTo(px(-0.024), py(b1 - 0.006)); g.lineTo(px(-0.024), py(b0)); stitch(g, style.stitch);
      rivet(g, px(a0 + 0.003), py(b1 - 0.003), 4, style.metal);
      rivet(g, px(a1 - 0.003), py(b1 - 0.003), 4, style.metal);
    }
    // 가죽 라벨 (보는 쪽 오른편): 생선 도장
    {
      const [c0, c1, d0, d1] = [0.012, 0.042, 0.268, 0.284];
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath(); g.roundRect(px(c0) + 2, py(d1) + 3, (c1 - c0) * PPM, (d1 - d0) * PPM, 4); g.fill();
      g.fillStyle = style.leather;
      g.beginPath(); g.roundRect(px(c0), py(d1), (c1 - c0) * PPM, (d1 - d0) * PPM, 4); g.fill();
      g.beginPath(); g.roundRect(px(c0 + 0.002), py(d1 - 0.002), (c1 - c0 - 0.004) * PPM, (d1 - d0 - 0.004) * PPM, 3);
      stitch(g, 'rgba(255,236,205,0.85)', 2, [5, 4]);
      fish(g, px((c0 + c1) / 2), py((d0 + d1) / 2), 0.018 * PPM, 'rgba(60,30,15,0.55)');
    }
    // 아랫단 큰 주머니: 덧댄 천 + 윗단 두 줄 바느질 + 칸 셋 + 모서리 리벳
    {
      const [a0, a1, b0, b1] = [-0.078, 0.078, 0.1, 0.158];
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(px(a0), py(b1) + 3, (a1 - a0) * PPM, 3);
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(px(a0), py(b1), (a1 - a0) * PPM, (b1 - b0) * PPM);
      g.beginPath(); g.moveTo(px(a0), py(b1 - 0.003)); g.lineTo(px(a1), py(b1 - 0.003)); stitch(g, style.stitch);
      g.beginPath(); g.moveTo(px(a0), py(b1 - 0.006)); g.lineTo(px(a1), py(b1 - 0.006)); stitch(g, style.stitch);
      g.beginPath(); g.moveTo(px(a0 + 0.003), py(b1)); g.lineTo(px(a0 + 0.003), py(b0 + 0.003)); g.lineTo(px(a1 - 0.003), py(b0 + 0.003)); g.lineTo(px(a1 - 0.003), py(b1));
      stitch(g, style.stitch);
      for (const x of [-0.026, 0.026]) { g.beginPath(); g.moveTo(px(x), py(b1 - 0.006)); g.lineTo(px(x), py(b0 + 0.003)); stitch(g, style.stitch); }
      for (const x of [a0 + 0.004, -0.026, 0.026, a1 - 0.004]) rivet(g, px(x), py(b1 - 0.004), 4.5, style.metal);
    }
  }, 11);
  // 어깨끈이 걸릴 윗단 양끝 (바깥면 점)
  const corners = [1, cols - 2].map((j) => at(0, j, THICK).add(new THREE.Vector3(0, -0.008, 0)));
  skinToBody(geo, rig, torso, hips, new THREE.MeshStandardMaterial({ map, roughness: 0.95 }), '앞치마');
  return corners;
}

// ── 가죽 어깨끈 (등에서 X자) ─────────────────────────────────
function buildStraps(rig, style, torso, hips, corners, leather) {
  const metal = metalMat(style);
  const W = 0.013, T = 0.003;
  for (const [k, s] of [[0, -1], [1, 1]]) {
    const c = corners[k];
    const pts = [], nrms = [];
    // 앞: 고리에서 곧장 위로 올라가 어깨를 넘는다 (어깨 위는 큰 머리에 가려진다)
    for (let y = c.y; y <= 0.37; y += 0.006) {
      const x = c.x * lerp(1, 1.08, (y - c.y) / (0.37 - c.y));
      const d = hitDepth([torso], new THREE.Vector3(x, y, 0.4), new THREE.Vector3(0, 0, -1));
      const z = d == null ? (pts.at(-1)?.z ?? c.z) - 0.01 : 0.4 - d;
      pts.push(new THREE.Vector3(x, y, Math.max(z, -0.03) + CLEAR + 0.002));
      nrms.push(new THREE.Vector3(0, 0, 1));
    }
    // 등: 어깨 뒤에서 몸을 비스듬히 감아 내려가, 반대쪽 옆구리의 허리끈 시작점(앞판 옆끝)에서 끝난다.
    // 몸 둘레 각도로 따라가므로 등에서 옆구리로 돌아가는 곳도 몸에 붙는다. 두 끈이 겹치는 곳은 한쪽을 살짝 위에
    const topR = radiusAt([torso], 0.37, Math.PI) ?? 0.07;
    const a0 = Math.PI - s * Math.asin(Math.min(0.95, Math.abs(c.x * 1.08) / topR));
    const a1 = s > 0 ? Math.PI * 2 - BELT_A : BELT_A; // 반대쪽 옆 (허리끈 시작 각도)
    const N = 30;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const th = lerp(a0, a1, t ** 1.8); // 등에서는 천천히, 옆구리로 갈수록 빨리 돌아 X자 교차가 등 한가운데에 온다
      const y = lerp(0.37, WAIST_Y, t);
      const r = (radiusAt([torso, hips], y, th) ?? 0.08) + CLEAR + 0.0035 + (s > 0 ? T + 0.001 : 0);
      const out = new THREE.Vector3(Math.sin(th), 0, Math.cos(th));
      pts.push(new THREE.Vector3(0, y, ZC).addScaledVector(out, r));
      nrms.push(out);
    }
    attach(rig.spine, strap(pts, nrms, W, T), leather, '앞치마어깨끈', 0.004);
    // 금속 고리: 가슴판 모서리 (끈이 고리를 지나 접혀 내려온 짧은 끝 포함)
    const ring = new THREE.TorusGeometry(0.0075, 0.0022, 8, 20);
    ring.translate(c.x, c.y, c.z + 0.002);
    attach(rig.spine, ring, metal, '앞치마고리', 0.003);
    const tab = strap([new THREE.Vector3(c.x, c.y + 0.004, c.z + 0.003), new THREE.Vector3(c.x, c.y - 0.016, c.z + 0.003)],
      [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)], W, T);
    attach(rig.spine, tab, leather, '앞치마고리끈', 0.004);
    // 옆구리: 어깨끈 끝과 허리끈 시작을 잇는 금속 고리
    const e = pts.at(-1), en = nrms.at(-1);
    const r2 = new THREE.TorusGeometry(0.0075, 0.0022, 8, 20);
    r2.lookAt(en);
    r2.translate(e.x + en.x * 0.003, e.y, e.z + en.z * 0.003);
    attach(rig.spine, r2, metal, '앞치마고리', 0.003);
  }
}

// ── 허리끈: 어깨끈과 같은 가죽끈. 앞판 양옆에서 등 뒤로 돌아가 금속 버클로 채우고, 남은 끝이 조금 늘어진다 ──
function buildBelt(rig, style, torso, hips, leather) {
  const W = 0.013, T = 0.003;
  const A = BELT_A;
  const half = (from, to) => {
    const pts = [], nrms = [];
    const N = 16;
    for (let k = 0; k <= N; k++) {
      const th = lerp(from, to, k / N);
      const r = (radiusAt([torso, hips], WAIST_Y, th) ?? 0.09) + CLEAR + 0.0015;
      const out = new THREE.Vector3(Math.sin(th), 0, Math.cos(th));
      pts.push(new THREE.Vector3(0, WAIST_Y, ZC).addScaledVector(out, r));
      nrms.push(out);
    }
    return [pts, nrms];
  };
  const back = Math.PI;
  const gap = 0.12; // 버클 양쪽으로 비우는 각도
  for (const [from, to] of [[A, back - gap], [Math.PI * 2 - A, back + gap]]) {
    const [pts, nrms] = half(from, to);
    attach(rig.pelvis, strap(pts, nrms, W, T), leather, '앞치마허리끈', 0.004);
  }
  // 버클: 네모난 금속 고리 (등 한가운데)
  const rb = (radiusAt([torso, hips], WAIST_Y, back) ?? 0.08) + CLEAR + T + 0.002;
  const c = new THREE.Vector3(0, WAIST_Y, ZC - rb);
  const ring = new THREE.TorusGeometry(0.011, 0.0022, 6, 4);
  ring.rotateZ(Math.PI / 4);
  ring.scale(1, 1.15, 1);
  ring.translate(c.x, c.y, c.z);
  attach(rig.pelvis, ring, metalMat(style), '앞치마버클', 0.003);
  // 버클을 지난 끈: 버클 위로 짧게 지나 끝이 아래로 살짝 늘어진다
  const tail = [];
  const tn = [];
  for (let k = 0; k <= 8; k++) {
    const t = k / 8;
    const p = new THREE.Vector3(lerp(0.012, -0.022, t), WAIST_Y - 0.03 * Math.max(0, t - 0.45) ** 1.5 * 4, c.z - 0.003 - 0.002 * t);
    tail.push(p); tn.push(new THREE.Vector3(0, 0, -1));
  }
  attach(rig.pelvis, strap(tail, tn, W * 0.95, T), leather, '앞치마허리끈', 0.004);
}

export { closedSheet, radiusAt, attach, skinToBody, PROXY, ZC }; // 용병 옷(merc-wear.js)도 같은 재기·천 도구를 쓴다
// 앞치마 입히기 (styleName 이 없거나 null 이면 벗긴다). buildCatBody·shortenBody 다음에 부른다
export function buildApron(rig, styleName = 'brown') {
  removeApron(rig);
  const style = APRONS[styleName];
  if (!style) return;
  withRestPose(rig, () => {
    // 쉬는 자세로 되돌릴 때 골반이 다리를 줄이기 전 높이로 올라가므로, 줄인 뒤의 쉬는 높이로 다시 맞춘다
    if (rig.pelvis.userData.rest) rig.pelvis.position.y = rig.pelvis.userData.rest.y;
    applyShort(rig); // 짧게 줄인 몸에 맞춰 잰다 (줄이는 배율은 매 장면 다시 곱해지므로 붙인 천도 같이 줄었다 늘었다 한다)
    rig.root.updateMatrixWorld(true);
    const torso = rig.root.getObjectByName('상의');
    const hips = rig.root.getObjectByName('바지허리');
    const legs = [];
    rig.root.traverse((m) => { if (m.isMesh && !m.userData.isOutline && m.name === '다리') legs.push(m); });
    for (const m of [torso, hips, ...legs]) { m.boundingSphere = null; m.computeBoundingSphere?.(); }
    const leather = new THREE.MeshStandardMaterial({ map: leatherTexture(style), roughness: 0.7 });
    const corners = buildFront(rig, style, torso, hips, legs);
    buildStraps(rig, style, torso, hips, corners, leather);
    buildBelt(rig, style, torso, hips, leather);
  });
  PROXY.clear();
}

export function removeApron(rig) {
  const old = [];
  rig.root.traverse((m) => { if (m.userData.apron) old.push(m); });
  for (const m of old) {
    m.removeFromParent();
    m.geometry.dispose();
  }
}
