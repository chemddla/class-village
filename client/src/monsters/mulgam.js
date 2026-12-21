// 물감통 대장: 깊은 숲 이끼 골짜기 끝 웅덩이에 사는 필드보스 (Lv30, 물). 끄레용의 친구인 커다란 하늘색 물감통
// 통 위로 알록달록 물감이 흘러넘치고, 오른손에 커다란 붓을 든다. 뚜껑은 모자처럼 비스듬히 얹혀 있다
// 동작: 잠(뚜껑을 눌러쓰고 꾸벅) · 깨어남 · 붓 휘두르기 · 물감 뿌리기(앞쪽 부채꼴) · 물감 던지기(웅덩이) · 와르르 쏟기(졸개) · 화남
// 싸움(언제 무엇을 하는지·바닥 예고·맞았는지)은 forestboss.js. 여기는 몸과 동작 자세만. 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';
import { canvasTexture } from '../villager/textures.js';

// hit: 공격이 닿는 때 (초) — forestboss.js 가 같은 값을 쓴다
export const MULGAM_MOTIONS = {
  sleep: { label: '잠 (꾸벅꾸벅)', loop: true },
  wake: { label: '깨어남', dur: 2.2 },
  walk: { label: '걷기 (뒤뚱)', loop: true },
  back: { label: '뒷걸음 (노려보며)', loop: true },
  swing: { label: '붓 휘두르기', dur: 1.3, hit: 0.55 },
  spray: { label: '물감 뿌리기', dur: 1.8, hit: 1.1 },
  splat: { label: '물감 던지기', dur: 2.0, hit: 1.0 },
  spill: { label: '와르르 쏟기', dur: 2.8, hit: 1.3 },
  phase: { label: '부글부글 화남', dur: 1.8 },
  // 무지개 붓질: hits 때마다 붓이 몸 앞을 가로지르며 한 줄씩 (forestboss.js 가 같은 hits 로 줄을 긋는다) · 화나면 strokeRage
  stroke: { label: '무지개 붓질', dur: 2.5, hits: [1.0, 1.4, 1.8] },
  strokeRage: { label: '무지개 붓질 (화남)', dur: 2.5, hits: [0.9, 1.2, 1.5, 1.8, 2.1] },
};
export const PAINTS = ['#ff5a5f', '#ffd23f', '#3dbb6a', '#4f8de8', '#b06ee0', '#ff8fc0'];

const TOP = 0.15;
const TUB_R = 0.062, TUB_Y0 = 0.014, TUB_H = 0.096; // 통 반지름 · 바닥 높이 · 높이

// 통 속 물감 (위에서 본 소용돌이)
// 통 둘레 딱지 (하얀 띠에 무지개 붓자국)
const labelTex = () => canvasTexture('mulgamLabel', 512, 96, (c, w, h) => {
  c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h);
  PAINTS.forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.ellipse(30 + i * 90, h / 2, 26, 18, 0.3, 0, PI * 2); c.fill(); });
});

export function createMulgam({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '물감통 대장', motions: MULGAM_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const TUB = mat('#7cc3f0', 0.45);
  const RIM = mat('#f4fbff', 0.4);
  const WOOD = mat('#c8925a', 0.8);
  const SILVER = new THREE.MeshStandardMaterial({ color: '#d5dbe3', roughness: 0.3, metalness: 0.4 });
  const SKIN = mat('#7cc3f0', 0.5);
  const paintMats = PAINTS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.25 }));
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 통: 아래가 조금 좁은 원통 · 하얀 테 · 무지개 딱지 띠 · 통 속 물감
  const tub = new THREE.Group();
  core.add(tub);
  add(new THREE.CylinderGeometry(TUB_R, TUB_R * 0.9, TUB_H, 32, 1, true).translate(0, TUB_Y0 + TUB_H / 2, 0), TUB, tub, '통'); // 위가 뚫린 통 (뚜껑을 열면 속이 보임)
  add(new THREE.CircleGeometry(TUB_R * 0.9, 32).rotateX(PI / 2).translate(0, TUB_Y0, 0), TUB, tub, '통 바닥', 0);
  // 통 속: 안쪽 벽(물감 자국) + 테보다 조금 낮게 찰랑이는 물감
  const POOL_Y = TUB_Y0 + TUB_H - 0.016;
  const rAt = (y) => TUB_R * (0.9 + 0.1 * (y - TUB_Y0) / TUB_H);
  const inner = add(new THREE.CylinderGeometry(rAt(TUB_Y0 + TUB_H) * 0.985, rAt(POOL_Y - 0.004) * 0.985, TUB_H - (POOL_Y - 0.004 - TUB_Y0), 32, 1, true)
    .translate(0, (TUB_Y0 + TUB_H + POOL_Y - 0.004) / 2, 0), new THREE.MeshStandardMaterial({ color: '#e9f2f9', roughness: 0.5, side: THREE.BackSide }), tub, '통 안쪽', 0);
  add(new THREE.TorusGeometry(TUB_R, 0.006, 10, 36).rotateX(PI / 2).translate(0, TUB_Y0 + TUB_H, 0), RIM, tub, '테');
  add(new THREE.TorusGeometry(TUB_R * 0.92, 0.004, 8, 36).rotateX(PI / 2).translate(0, TUB_Y0 + 0.004, 0), RIM, tub, '밑테');
  const band = add(new THREE.CylinderGeometry(TUB_R * 1.004, TUB_R * 0.99, 0.016, 32, 1, true).translate(0, TUB_Y0 + 0.014, 0),
    new THREE.MeshStandardMaterial({ map: labelTex(), roughness: 0.5 }), tub, '딱지');
  band.rotation.y = PI; // 무늬가 등 쪽에서 이어지게
  // 통 속 물감 (그림 대신 입체로): 소용돌이 골이 솟은 물감 면 + 덜 섞인 물감 방울
  const pool = new THREE.Group();
  pool.position.y = POOL_Y;
  tub.add(pool);
  const PR = rAt(POOL_Y + 0.003) * 0.99;
  // 물감 면: 평평한 판 대신, 휘저은 자국을 따라 물감이 굵게 솟은 소용돌이 골이 있는 울퉁불퉁한 면
  //  (가운데는 살짝 봉긋, 벽 쪽은 타고 올라감 · 솟은 마루마다 다른 색이 섞여 듦)
  const poolGeo = (() => {
    const NR = 48, NA = 192, pos = [], col = [], idx = [];
    // 바탕색 없이 여섯 색 물감이 소용돌이 띠로 번갈아 섞임 · 띠가 접히는 자리마다 물감이 두툼하게 솟고, 하얀 물감 결이 가늘게 지나감
    const cols = PAINTS.map((c) => new THREE.Color(c)), cream = new THREE.Color('#fff8ec'), tmp = new THREE.Color();
    const sm = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i <= NR; i++) {
      const u = i / NR, r = u * PR;
      for (let j = 0; j <= NA; j++) {
        const a = (j / NA) * PI * 2;
        const wob = 0.35 * Math.sin(a * 2 + u * 5) + 0.2 * Math.sin(a * 5 - u * 3); // 띠가 고르지 않게 흔들림
        const b = ((a * 3 - u * 8 + wob) / (PI * 2)) * 2; // 한 바퀴에 여섯 띠
        const bi = Math.floor(b), f = b - bi;
        const c0 = cols[((bi % 6) + 6) % 6], c1 = cols[(((bi + 1) % 6) + 6) % 6];
        const fold = Math.exp(-(((f - 0.85) / 0.12) ** 2)) + Math.exp(-(((f + 0.15) / 0.12) ** 2)); // 띠 경계의 솟은 마루
        const streak = Math.pow(0.5 + 0.5 * Math.cos(a * 2 + u * 11 + 0.6), 14);
        const fade = Math.sin(PI * 0.5 * Math.min(1, u * 1.5));
        const h = 0.004 * (1 - u * u) + fade * (0.006 * fold + 0.0035 * streak) + 0.003 * Math.pow(Math.max(0, (u - 0.86) / 0.14), 2);
        pos.push(Math.cos(a) * r, h, Math.sin(a) * r);
        tmp.copy(c0).lerp(c1, sm(f, 0.72, 0.98)).lerp(cream, fade * sm(streak, 0.25, 0.55) * 0.9);
        col.push(tmp.r, tmp.g, tmp.b);
      }
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j, b = a + NA + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  })();
  add(poolGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18 }), pool, '물감', 0);
  const glossy = paintMats.map((m) => { const g = m.clone(); g.roughness = 0.12; return g; });
  // 덜 섞인 물감 방울
  [[0.024, -0.022, 2, 0.0065], [-0.03, 0.016, 4, 0.0055], [0.006, 0.033, 5, 0.0045]].forEach(([x, z, ci, r]) => {
    const b = add(sph(1, 14, 10).scale(r * 1.2, r * 0.4, r), glossy[ci], pool, '물감 방울', 0);
    b.position.set(x, 0.0022, z);
  });
  // 테 너머로 흘러내린 물감: 테 가장자리를 덮은 물감 막에서, 길이가 제각각인 줄기 몇 개가 커튼처럼 흘러내려 끝에 방울이 맺힘
  // (통 벽에 납작하게 붙어 흐름 · 앞쪽은 얼굴을 가리지 않게 비움)
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const WALL_IN = (0.1 * TUB_R) / TUB_H; // 아래로 갈수록 통이 좁아지는 기울기
  const RIM_Y = TUB_Y0 + TUB_H;
  // 굵기를 마디마다 바꾼 관 (w: 옆 너비 · th: 벽에서 솟은 두께)
  const shapedTube = (curve, seg, profile) => {
    const RAD = 10, geo = new THREE.TubeGeometry(curve, seg, 1, RAD, false);
    const pp = geo.attributes.position, q = new THREE.Vector3(), side = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, c = curve.getPointAt(t), tan = curve.getTangentAt(t);
      const pr = profile(t, c), out = pr.out;
      // 끝을 둥글게 오므려 닫음 (잘린 단면이 보이지 않게)
      const cap = t > 0.86 ? Math.max(0.001, Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2))) : 1;
      const w = pr.w * cap, th = pr.th * cap;
      out.addScaledVector(tan, -out.dot(tan)).normalize(); // 관 단면에 맞게 (관 방향 성분 빼기)
      for (let j = 0; j <= RAD; j++) {
        const v = i * (RAD + 1) + j;
        q.fromBufferAttribute(pp, v).sub(c);
        side.copy(out).cross(tan).normalize(); // 벽을 따라 옆으로
        const a = q.dot(side), b = q.dot(out), rest = q.clone().sub(side.clone().multiplyScalar(a)).sub(out.clone().multiplyScalar(b));
        pp.setXYZ(v, c.x + side.x * a * w + out.x * b * th + rest.x * th, c.y + side.y * a * w + out.y * b * th + rest.y * th, c.z + side.z * a * w + out.z * b * th + rest.z * th);
      }
    }
    geo.computeVertexNormals();
    return geo;
  };
  // 줄기 하나 (테 바로 아래에서 시작 → 벽을 따라 아래로, local: z 바깥 · y 위)
  // 줄기 모양 갈래: drop 끝에 방울 · bead 중간에도 방울이 맺힌 구슬줄 · thin 가늘고 긴 실줄기 · tongue 짧고 넓적한 혀 모양
  //   lean 비스듬히 옆으로 흐름 · stub 막 흘러내리기 시작한 짧은 방울
  const streamGeo = (len, w0, seed, kind = 'drop') => {
    const pts = [V(0, -0.001, 0.0064), V(0, -0.0055, 0.0046)];
    const n = 7, side = kind === 'lean' ? 0.009 * Math.sign(Math.sin(seed * 3.1) || 1) : 0;
    const wig = kind === 'thin' ? 0.0011 : kind === 'tongue' ? 0.0002 : 0.0006;
    for (let k = 1; k <= n; k++) {
      const f = k / n, d = 0.0055 + (len - 0.0055) * f;
      pts.push(V(Math.sin(seed + k * 1.3) * wig * f + side * f * f, -d, 0.0029 - WALL_IN * d));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = (t, at, wd) => Math.exp(-(((t - at) / wd) ** 2));
    return shapedTube(curve, 44, (t) => {
      let w, th;
      if (kind === 'tongue') { // 위가 넓고 끝이 둥글고 넓적
        w = lerp(w0 * 1.45, w0 * 1.0, Math.pow(t, 0.7)) + w0 * 0.3 * g(t, 0.85, 0.12);
        th = 0.0019 + 0.0016 * g(t, 0.85, 0.12);
      } else if (kind === 'thin') { // 가늘게 길게 · 끝은 작은 방울
        w = lerp(w0 * 1.5, w0 * 0.38, Math.pow(t, 0.35)) + w0 * 0.42 * g(t, 0.94, 0.05);
        th = 0.0014 + 0.0014 * g(t, 0.94, 0.05);
      } else if (kind === 'bead') { // 중간에 한 번, 끝에 한 번 맺힘
        const b = 0.6 * g(t, 0.55, 0.06) + g(t, 0.92, 0.07);
        w = lerp(w0 * 1.6, w0 * 0.5, Math.pow(t, 0.5)) + w0 * 0.75 * b;
        th = 0.0016 + 0.0022 * b;
      } else if (kind === 'stub') { // 짧고 통통하게 고인 방울
        const b = g(t, 0.78, 0.2);
        w = lerp(w0 * 1.6, w0 * 0.9, t) + w0 * 0.6 * b;
        th = 0.0018 + 0.0026 * b;
      } else { // drop · lean
        const b = g(t, 0.92, 0.075);
        w = lerp(w0 * 1.6, w0 * 0.62, Math.pow(t, 0.5)) + w0 * 0.75 * b;
        th = 0.0018 + 0.0022 * b;
      }
      return { w, th, out: t < 0.1 ? V(0, 0.6, 1).normalize() : V(0, 0, 1) };
    });
  };
  const DROP = new THREE.SphereGeometry(1, 12, 10);
  // 테를 덮은 물감 막: 테를 따라 둥글게, 양 끝은 테 속으로 가늘어져 사라짐
  const sheetGeo = (a, span) => {
    const pts = [];
    for (let k = 0; k <= 12; k++) { const b = a - span / 2 + span * (k / 12); pts.push(V(Math.sin(b) * (TUB_R + 0.0008), RIM_Y + 0.0004, Math.cos(b) * (TUB_R + 0.0008))); }
    const curve = new THREE.CatmullRomCurve3(pts);
    return shapedTube(curve, 40, (t, c) => {
      const r = 0.0058 + 0.0016 * Math.pow(Math.sin(PI * t), 0.6);
      return { w: r, th: r, out: V(c.x, 0, c.z).normalize() };
    });
  };
  // [가운데 각도(앞 0), 막 너비(라디안), 줄기들 [각도 차이, 길이, 너비]]
  const CLUSTERS = [
    [PI * 0.45, 0.42, [[-0.1, 0.032, 0.0058, 'lean'], [0.08, 0.009, 0.0052, 'stub']]],
    [PI * 0.8, 0.55, [[-0.17, 0.016, 0.0074, 'tongue'], [0.02, 0.05, 0.0062, 'drop', true], [0.17, 0.034, 0.0034, 'thin']]],
    [PI * 1.13, 0.3, [[0, 0.03, 0.0056, 'bead']]],
    [PI * 1.42, 0.5, [[-0.13, 0.008, 0.0056, 'stub'], [0.0, 0.04, 0.0036, 'thin', true], [0.13, 0.019, 0.007, 'tongue']]],
    [PI * 1.67, 0.24, [[0, 0.013, 0.0046, 'drop']]],
  ];
  const drips = [];
  CLUSTERS.forEach(([a, span, streams], i) => {
    const pm = paintMats[[0, 2, 3, 4, 1][i]];
    add(sheetGeo(a, span), pm, tub, '테 물감', 0.0008);
    streams.forEach(([da, len, w0, kind, fall], k) => {
      const g = new THREE.Group();
      const b = a + da;
      g.position.set(Math.sin(b) * TUB_R, RIM_Y, Math.cos(b) * TUB_R);
      g.rotation.y = b;
      tub.add(g);
      add(streamGeo(len * 1.3, w0, i * 2.1 + k, kind), pm, g, '흘러내린 물감', 0.0008);
      if (fall) { // 줄기 끝에서 막 떨어져 나온 물방울 (눈물 모양)
        const d = len * 1.3 + 0.009;
        const o = add(DROP, pm, g, '떨어지는 물방울', 0.0006);
        o.scale.set(0.0026, 0.0036, 0.0022);
        o.position.set(0, -d, 0.0034 - WALL_IN * d);
      }
      drips.push({ g, len });
    });
  });
  // 뚜껑: 모자처럼 비스듬히 (쏟을 때 뒤로 젖혀짐)
  const lid = new THREE.Group();
  lid.position.set(0, TUB_Y0 + TUB_H + 0.004, -0.02);
  tub.add(lid);
  add(new THREE.CylinderGeometry(TUB_R * 1.06, TUB_R * 1.06, 0.012, 32).translate(0, 0.006, 0.02), RIM, lid, '뚜껑');
  add(new THREE.CylinderGeometry(0.012, 0.014, 0.012, 16).translate(0, 0.018, 0.02), paintMats[0], lid, '꼭지');
  // 뚜껑 안쪽: 물감이 튀어 묻은 얼룩 (열었을 때 보임)
  [[0.02, 0.012, 0.016, 1], [-0.024, -0.008, 0.012, 3], [0.004, -0.03, 0.01, 2], [-0.012, 0.03, 0.009, 4], [0.034, -0.018, 0.007, 5]].forEach(([x, z, r, ci]) => {
    const d = add(new THREE.CircleGeometry(r, 18).rotateX(PI / 2), paintMats[ci], lid, '뚜껑 안 물감', 0);
    d.scale.set(1, 1, 0.75 + ((ci * 0.37) % 0.4));
    d.position.set(x, -0.0004, 0.02 + z);
    for (let k = 0; k < 3; k++) { // 둘레로 튄 작은 방울 (동그란 점박이처럼 보이지 않게)
      const a = ci * 1.9 + k * 2.2, rr = r * (1.25 + 0.25 * k);
      const dd = add(new THREE.CircleGeometry(r * (0.32 - 0.07 * k), 12).rotateX(PI / 2), paintMats[ci], lid, '뚜껑 안 물감', 0);
      dd.position.set(x + Math.cos(a) * rr, -0.0004, 0.02 + z + Math.sin(a) * rr);
    }
  });
  // 발 둘 (뒤뚱)
  const feet = [-1, 1].map((s) => {
    const f = add(sph(1, 14, 10).scale(0.02, 0.011, 0.025), SKIN, core, '발');
    f.position.set(s * 0.032, 0.009, 0.006);
    return f;
  });
  // 팔: 통 벽에서 매끈하게 돋아난 팔(밑동이 굵고 손목 쪽이 가늚)과 동그란 손. 오른손(+x)에 큰 붓
  const ARM_Y = TUB_Y0 + 0.056;
  const wallR = TUB_R * (0.9 + 0.1 * (0.056 / TUB_H)); // 어깨 높이의 통 반지름 (통이 아래로 좁아짐)
  // 팔 굵기: 통 벽에 닿는 밑동은 넓게 퍼져 벽에 스며들고, 손 쪽으로 매끈하게 가늘어짐 (따로 붙인 어깨 없이 한 덩어리)
  // 팔 축은 통 벽 안쪽 깊이(ARM_IN)에 둠: 팔이 돌아가도 밑동이 벽 밖으로 삐져나오지 않음
  const ARM_IN = 0.008;
  const ARM_PTS = [new THREE.Vector2(0.0001, 0)];
  for (let k = 0; k <= 26; k++) { const x = (0.0395 * k) / 26; ARM_PTS.push(new THREE.Vector2(0.0066 + 0.0026 * Math.exp(-Math.max(0, x - ARM_IN) / 0.006), x)); }
  ARM_PTS.push(new THREE.Vector2(0.0001, 0.0395));
  const armGeo = new THREE.LatheGeometry(ARM_PTS, 14).rotateZ(-PI / 2); // +x 쪽으로 뻗는 팔 (어깨 굵고 끝은 손에 묻힘)
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * (wallR - ARM_IN), ARM_Y, 0);
    tub.add(g);
    const arm = add(armGeo, SKIN, g, '팔');
    if (s < 0) arm.scale.x = -1;
    const hand = add(sph(0.011, 14, 10), SKIN, g, '손');
    hand.position.set(s * (0.032 + ARM_IN), 0, 0);
    g.userData = { arm, hand, s };
    return g;
  });
  const brush = new THREE.Group();
  brush.position.set(0.032 + ARM_IN, 0, 0);
  arms[1].add(brush);
  add(new THREE.CylinderGeometry(0.0045, 0.0055, 0.11, 10).translate(0, 0.02, 0), WOOD, brush, '붓대');
  add(new THREE.CylinderGeometry(0.0065, 0.0055, 0.016, 12).translate(0, 0.081, 0), SILVER, brush, '붓 쇠');
  const tipM = new THREE.MeshStandardMaterial({ color: PAINTS[0], roughness: 0.5 });
  // 붓털: 쇠 밑에서 통통하게 부풀었다가 끝으로 뾰족하게 모이는 크림색 털, 끝쪽에만 물감이 묻음 (경계는 물결처럼 들쭉날쭉)
  const HAIR_Y0 = 0.087, HAIR_Y1 = 0.127;
  const hairR = (y) => { const f = Math.min(1, Math.max(0, (y - HAIR_Y0) / (HAIR_Y1 - HAIR_Y0))); return 0.0094 * (1 - 0.3 * f) * Math.pow(Math.sin(PI * (0.15 + 0.85 * f)), 0.6); }; // 통통한 물방울 꼴, 끝은 둥글게 모임
  const hairPts = (y0, k) => { const pts = []; for (let i = 0; i <= 16; i++) { const y = y0 + ((HAIR_Y1 - y0) * i) / 16; pts.push(new THREE.Vector2(Math.max(0.0002, hairR(y) * k), y)); } pts[pts.length - 1].x = 0.0001; return pts; };
  add(new THREE.LatheGeometry(hairPts(HAIR_Y0, 1), 16), mat('#f1e3c2', 0.8), brush, '붓털');
  const PAINT_Y0 = 0.112;
  const paintGeo = new THREE.LatheGeometry(hairPts(PAINT_Y0 - 0.004, 1.05), 24);
  { // 물감 경계를 물결처럼: 아래쪽 꼭짓점일수록 각도에 따라 위아래로 들쭉날쭉
    const pp = paintGeo.attributes.position;
    for (let v = 0; v < pp.count; v++) {
      const x = pp.getX(v), y = pp.getY(v), z = pp.getZ(v), a = Math.atan2(z, x);
      const low = Math.max(0, 1 - (y - (PAINT_Y0 - 0.004)) / 0.012);
      const ny = y + low * (0.0035 * Math.sin(3 * a + 0.7) + 0.002 * Math.sin(5 * a + 2.1) + 0.0012);
      const r = Math.max(0.0001, hairR(Math.min(HAIR_Y1, ny)) * 1.05);
      const k = r / Math.max(1e-6, Math.hypot(x, z));
      pp.setXYZ(v, x * k, ny, z * k);
    }
    paintGeo.computeVertexNormals();
  }
  add(paintGeo, tipM, brush, '붓털 물감');

  // 얼굴: 통 앞쪽 (둥근 통 겉면 = 세로로 아주 긴 타원)
  const FACE = { parent: tub, c: [0, 0.06, 0], r: [TUB_R + 0.0005, 0.4, TUB_R + 0.0005] };
  C.makeFace(FACE, { eye: 0.026, gap: 0.019, y: 0.074, mouthY: 0.046, mouthW: 0.026, mouth: 'wide', blush: [0.031, 0.058, 0.012], sclera: 0.9 });

  hooks.lie = 0.06;
  hooks.topY = TOP;
  hooks.sweatAt = [0.05, 0.12, 0.04];
  hooks.bangX = 0.05;
  hooks.angerX = -0.06;
  // ── 튀는 물감: 동그란 공 대신, 날아갈 땐 꼬리가 늘어진 물방울 · 땅에 닿으면 들쭉날쭉 퍼진 물감 자국과 잔방울 ──
  const fxs = [];
  const FK = () => (fxParent ? C.root.scale.x : 1); // 게임 속 크기 배율
  const GROUND = () => (fxParent ? C.root.position.y : 0);
  const UP = new THREE.Vector3(0, 1, 0);
  // 물방울: 앞(+y)은 둥글고 뒤로 갈수록 가늘게 빠진 꼬리 (반지름 1)
  const DROP_GEO = (() => {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const y = -2.4 + (3.4 * i) / 14; pts.push(new THREE.Vector2(y >= 0 ? Math.sqrt(Math.max(0, 1 - y * y)) : Math.pow(1 + y / 2.4, 1.4), y)); }
    pts[pts.length - 1].x = 0;
    return new THREE.LatheGeometry(pts, 12);
  })();
  // 땅 물감 자국: 가장자리가 물결치며 몇 갈래로 삐져나간 납작하고 도톰한 덩이 (반지름 1, 모양 넷)
  const SPLAT_GEOS = [0.4, 1.7, 3.1, 4.6].map((sd) => {
    const sh = new THREE.Shape();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * PI * 2;
      const spike = Math.pow(Math.max(0, Math.sin(a * 4 + sd * 2.3)), 12) * 0.45 + Math.pow(Math.max(0, Math.sin(a * 3 - sd)), 16) * 0.35;
      const r = 1 + 0.16 * Math.sin(a * 3 + sd) + 0.1 * Math.sin(a * 5 + sd * 1.7) + 0.06 * Math.sin(a * 9 + sd * 3) + spike;
      i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    return new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.12, bevelSegments: 3, curveSegments: 64 }).rotateX(-PI / 2);
  });
  const DOT_GEO = sph(1, 10, 6);
  function spawnPaint(geo, ci, pos, life, upd) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: PAINTS[ci], roughness: 0.18, transparent: true }));
    m.userData.noOutline = true; m.castShadow = false;
    m.position.copy(pos);
    C.fx.add(m);
    const f = { m, life, upd, age: 0 };
    fxs.push(f);
    upd(m, 0, 0, f); // 처음 그려지기 전에 크기·방향을 맞춤 (안 그러면 한 장면 동안 아주 크게 보임)
    return m;
  }
  function tickFx(dt) {
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i];
      f.age += dt;
      if (f.dead || f.age >= f.life) { C.fx.remove(f.m); f.m.material.dispose(); fxs.splice(i, 1); continue; }
      f.upd(f.m, f.age / f.life, dt, f);
    }
  }
  // 땅 자국: 톡 퍼졌다가 머문 뒤 옅어짐 · 둘레에 잔방울 몇 개
  function splatAt(pos, ci, size) {
    const c = pos.clone(); c.y = GROUND() + 0.0005 * FK();
    const sz = size * FK(), rot = Math.random() * PI * 2, sx = 0.8 + Math.random() * 0.45;
    spawnPaint(SPLAT_GEOS[Math.floor(Math.random() * 4)], ci, c, 1.8, (m, r) => {
      const e = Math.min(1, r / 0.07); const grow = 1 - (1 - e) ** 3;
      m.rotation.y = rot;
      m.scale.set(sz * sx * (0.35 + 0.65 * grow), sz * (1.6 - 0.6 * grow), sz * (0.35 + 0.65 * grow));
      m.material.opacity = r < 0.7 ? 1 : 1 - (r - 0.7) / 0.3;
    });
    const nd = 2 + Math.floor(Math.random() * 3);
    for (let k = 0; k < nd; k++) {
      const a = Math.random() * PI * 2, d = sz * (1.6 + Math.random() * 1.2), ds = sz * (0.15 + Math.random() * 0.18);
      const p = c.clone().add(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d));
      spawnPaint(DOT_GEO, ci, p, 1.8, (m, r) => {
        const e = Math.min(1, Math.max(0, (r - 0.03) / 0.06));
        m.scale.set(ds * e, ds * 0.35 * e, ds * e);
        m.material.opacity = r < 0.7 ? 1 : 1 - (r - 0.7) / 0.3;
      });
    }
  }
  // 날아가는 물방울: 속도 쪽으로 늘어나며 꼬리를 끌고, 땅에 닿으면 자국을 남김
  function flingPaint(pos, v, ci, size = 0.0042) {
    const vel = v.clone().multiplyScalar(FK()), wob = Math.random() * 6, q = new THREE.Quaternion(), dir = new THREE.Vector3();
    spawnPaint(DROP_GEO, ci, pos, 2.5, (m, r, dt, f) => {
      vel.y -= 1.6 * FK() * dt;
      m.position.addScaledVector(vel, dt);
      const sp = vel.length() / FK();
      dir.copy(vel).normalize(); q.setFromUnitVectors(UP, dir); m.quaternion.copy(q);
      const w = 1 + 0.12 * Math.sin(f.age * 40 + wob); // 날아가며 몽글몽글 흔들림
      const st = 1 + Math.min(0.8, sp * 1.1); // 빠를수록 길쭉 (너무 가늘어지지 않게)
      m.scale.set(size * FK() * w / Math.sqrt(st), size * FK() * st * 0.75, size * FK() * w / Math.sqrt(st));
      if (m.position.y <= GROUND() + 0.001 * FK() && vel.y < 0) { splatAt(m.position, ci, size * (2 + Math.random() * 0.8)); f.dead = true; }
    });
  }
  // 몸 둘레 사방으로 물감이 튐
  const burst = (y, n, speed) => {
    const c = C.at(tub, 0, y, 0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2, sp = speed * (0.6 + Math.random() * 0.5);
      flingPaint(c, new THREE.Vector3(Math.cos(a) * sp, 0.4 + Math.random() * 0.35, Math.sin(a) * sp), i % 6, 0.0036 + Math.random() * 0.002);
    }
  };
  hooks.hitFx = () => burst(0.1, 6, 0.1);
  hooks.dieFx = () => burst(0.08, 12, 0.4);
  const bubble = sph(0.006, 10, 8);
  const ZZ = new THREE.TorusGeometry(0.006, 0.0018, 6, 12);
  const ZM = mat('#eef6ff', 0.6);
  // 물감 몇 방울을 붓 끝·통 앞에서 앞쪽으로 튀김 (날아가 땅에 자국을 남김)
  const splash = (obj, x, y, z, n, sp = 0.3) => {
    const c = C.at(obj, x, y, z), f = C.forward();
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * 1.4;
      const v = new THREE.Vector3(f.x * Math.cos(a) - f.z * Math.sin(a), 0, f.z * Math.cos(a) + f.x * Math.sin(a)).multiplyScalar(sp * (0.6 + Math.random() * 0.6));
      v.y = 0.25 + Math.random() * 0.3;
      flingPaint(c, v, (i + Math.floor(Math.random() * 6)) % 6, 0.0034 + Math.random() * 0.0024);
    }
  };
  let tipI = 0;

  hooks.pose = (P, { state, u, t, dt, once }) => {
    tickFx(dt || 0);
    P.arm = [0.25, 0.25]; P.armY = [0, 0]; P.armZ = [0, 0]; P.reach = [0, 0]; P.dip = 0; P.bx = 0.15; P.bz = 0; P.lid = 0; P.foot = 0; P.slosh = 0;
    if (state === 'idle') {
      // 통이 살랑, 붓으로 바닥을 톡톡
      P.rz = Math.sin(t * 1.6) * 0.03;
      P.bx = 0.15 + Math.max(0, Math.sin(t * 2.2)) * 0.25;
      P.slosh = Math.sin(t * 2) * 0.1;
      return false;
    }
    if (state === 'sleep') {
      // 뚜껑을 눌러쓰고 꾸벅꾸벅 · z 가 뽀글
      const nod = Math.sin(t * 1.3);
      P.eyes = 'closed'; P.mouth = 'o'; P.blink = 0;
      P.rx = 0.08 + nod * 0.04;
      P.sy = 1 - 0.03 * (nod + 1);
      P.lid = -0.35;
      P.armZ = [-0.35, -0.35]; P.bx = 0.25; P.bz = 0.7; // 팔을 축 늘어뜨리고 붓은 어깨에 기대 둠
      if (once(`z${Math.floor(t / 2.2)}`, 0)) C.drift(ZZ, ZM, C.at(tub, 0.03, 0.14, 0.02), { life: 2, size: 1.4, v: new THREE.Vector3(0.02, 0.05, 0) });
      return true;
    }
    if (state === 'wake') {
      // 화들짝 → 뚜껑이 튀어 올랐다 내려앉음 → 붓을 번쩍 들고 부르르
      const jolt = seg(u, 0.15, 0.4);
      P.y = Math.sin(jolt * PI) * 0.04;
      P.lid = 0.9 * Math.sin(seg(u, 0.15, 0.8) * PI);
      P.eyes = u < 0.15 ? 'closed' : u < 1.0 ? 'wide' : 'angry';
      P.mouth = u < 1.0 ? 'o' : 'grit';
      const raise = smooth(seg(u, 0.9, 1.3));
      const flinch = Math.sin(seg(u, 0.15, 0.6) * PI); // 화들짝: 두 팔이 번쩍
      P.armZ = [0.7 * flinch + 0.5 * raise, 0.7 * flinch + 1.3 * raise]; // 붓 든 팔을 높이 치켜듦
      P.bx = lerp(1.0, 0.3, raise);
      if (u > 1.3) { const w = wobble(u - 1.3, 4, 28); P.rz = 0.06 * w; P.sxz = 1 + 0.05 * w; P.slosh = w; }
      if (once('pop', 1.3)) splash(tub, 0, 0.11, 0, 6, 0.15);
      return true;
    }
    if (state === 'walk' || state === 'back') {
      // 뒤뚱뒤뚱: 발을 번갈아 내디디며 통이 좌우로 기우뚱 · 뒷걸음은 발 박자를 거꾸로 돌리고 살짝 뒤로 젖혀 붓을 앞으로 겨눔
      const bk = state === 'back';
      const s = Math.sin(u * (bk ? -6 : 7));
      if (bk) { P.rx = -0.07; P.armZ[1] = 0.35; P.armY[1] = -0.2; }
      P.rz = s * 0.09;
      P.y = Math.abs(s) * 0.006;
      P.foot = s;
      P.armY = [0.45 * s, 0.35 * s]; P.armZ = [-0.1, -0.1]; // 발과 엇갈려 앞뒤로 흔듦
      P.bx = 0.3;
      P.slosh = s * 0.3;
      return true;
    }
    if (state === 'swing') {
      // 붓을 뒤로 크게 젖혔다가(0~0.4) 앞을 가로질러 쫙(0.45~0.6, 0.55초에 닿음) → 붓끝 물감이 튐
      const back = smooth(seg(u, 0, 0.4)), go = smooth(seg(u, 0.42, 0.62)), rest = smooth(seg(u, 0.9, 1.3));
      P.ry = (0.5 * back - 1.1 * go) * (1 - rest);
      P.armZ[1] = (1.3 * back - 1.5 * go) * (1 - rest); // 붓 든 팔을 머리 위로 치켜들었다가
      P.armY[1] = (0.6 * back - 1.5 * go) * (1 - rest); // 앞을 가로질러 내리침
      P.armZ[0] = 0.3 * back * (1 - rest);
      P.bx = lerp(lerp(0.15, -0.4, back), 1.3, go) * (1 - rest) + 0.15 * rest;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('flick', 0.55)) { splash(brush, 0, 0.1, 0, 7, 0.4); tipM.color.set(PAINTS[(tipI = (tipI + 1) % 6)]); }
      return true;
    }
    if (state === 'spray') {
      // 통을 두 손으로 잡고 뒤로 젖혀 출렁출렁(0~1.0) → 앞으로 확 기울여 물감을 촤악(1.1초) → 일어섬
      const lean = smooth(seg(u, 0.1, 0.5)) * (1 - smooth(seg(u, 0.95, 1.1)));
      const pour = smooth(seg(u, 0.95, 1.15)) * (1 - smooth(seg(u, 1.4, 1.8)));
      P.rx = -0.25 * lean + 0.55 * pour;
      P.slosh = lean * Math.sin(u * 22);
      const hug = Math.min(1, lean + pour);
      P.armY = [0.9 * hug, -0.9 * hug]; P.armZ = [0.25 * hug + 0.5 * pour, 0.25 * hug + 0.5 * pour]; // 두 팔로 통을 끌어안고, 쏟을 때 번쩍
      P.bx = 0.8;
      P.eyes = u < 1.0 ? 'squint' : 'angry';
      P.mouth = u < 1.0 ? 'grit' : 'wide';
      P.lid = 0.6 * pour;
      if (once('pour', 1.1)) splash(tub, 0, 0.12, 0.05, 14, 0.55);
      return true;
    }
    if (state === 'splat') {
      // 뚜껑을 열고(0~0.25) 팔을 쭉 늘여 붓을 통 속에 푹 담가 휘휘(0.25~0.6) → 붓을 빼서 머리 위로 젖혔다가(0.6~0.85)
      // 앞으로 휙 던지듯 털기(1.0초) · 뚜껑 닫힘 → 제자리
      const open = smooth(seg(u, 0, 0.25)) * (1 - smooth(seg(u, 0.85, 1.15)));
      const into = smooth(seg(u, 0.08, 0.3)) * (1 - smooth(seg(u, 0.58, 0.72)));
      const wind = smooth(seg(u, 0.62, 0.85)) * (1 - smooth(seg(u, 0.92, 1.02)));
      const fling = smooth(seg(u, 0.92, 1.02)) * (1 - smooth(seg(u, 1.35, 1.8)));
      const stir = into * Math.sin(u * 26) * smooth(seg(u, 0.3, 0.36));
      P.lid = 1.3 * open;
      P.dip = into > 0.02 ? 1 : 0;
      P.reach[1] = 1.0 * into + 0.25 * wind; // 팔을 쭉 늘여 손을 테 위로 · 붓은 세워서 위에서 푹 꽂음
      P.armZ[1] = 1.8 * into + 1.7 * wind + 0.6 * fling;
      P.armY[1] = 0.4 * into + 0.06 * stir + 0.5 * wind - 0.9 * fling;
      P.bz = 1.05 * into + 0.06 * stir;
      P.bx = 0.15 * (1 - into) - 0.9 * wind + 1.3 * fling;
      P.armZ[0] = 0.4 * open;
      P.slosh = into * Math.sin(u * 20) * 0.8;
      P.rz = -0.06 * into; // 붓 쪽으로 살짝 기울여 들여다봄
      P.rx = -0.1 * wind + 0.12 * fling;
      P.eyes = u < 0.9 ? 'happy' : 'angry'; P.mouth = 'wide';
      if (once('dipC', 0.4)) tipM.color.set(PAINTS[(tipI = (tipI + 1) % 6)]); // 통 속 물감이 붓에 묻음
      if (once('throw', 1.0)) splash(brush, 0, 0.11, 0, 7, 0.35);
      return true;
    }
    if (state === 'spill') {
      // 앞으로 벌러덩 기울어(0.3~0.9) 뚜껑이 열리고 부르르(0.9~1.9, 졸개가 와르르) → 끙차 일어섬
      const tip = smooth(seg(u, 0.3, 0.9)) * (1 - smooth(seg(u, 2.0, 2.6)));
      P.rx = 1.15 * tip;
      P.y = 0.05 * tip;
      P.lid = 1.6 * tip;
      if (u > 0.9 && u < 2.0) { P.rz = Math.sin(u * 30) * 0.05; P.slosh = Math.sin(u * 25); }
      P.armZ = [1.1 * tip, 1.1 * tip]; P.armY = [-0.4 * tip, 0.4 * tip]; // 넘어지며 두 팔을 허우적
      if (u > 0.9 && u < 2.0) { P.armZ[0] += 0.3 * Math.sin(u * 14); P.armZ[1] += 0.3 * Math.sin(u * 14 + 2); }
      P.eyes = u < 0.9 ? 'wide' : u < 2.0 ? 'squint' : 'open';
      P.mouth = u < 2.0 ? 'o' : 'smile';
      if (once('glug', 0.95) || once('glug2', 1.4)) splash(tub, 0, 0.12, 0.04, 10, 0.5);
      return true;
    }
    if (state === 'stroke' || state === 'strokeRage') {
      // 뚜껑을 열고 붓을 통에 푹 적셔(0~0.4) → 붓을 머리 위로 치켜들고(0.4~0.75) → 몸 앞을 좌우로 쫙쫙 가로지름 (hits 마다 한가운데를 지나며 한 줄)
      // 줄마다 붓끝 색이 바뀌어 무지개 · 마지막 획 뒤 붓을 털고 제자리
      const H = MULGAM_MOTIONS[state].hits, gap = H[1] - H[0], h0 = H[0], hN = H[H.length - 1];
      const dip = smooth(seg(u, 0.02, 0.18)) * (1 - smooth(seg(u, 0.3, 0.42)));
      const lift = smooth(seg(u, 0.38, h0 - gap / 2)) * (1 - smooth(seg(u, h0 - gap / 2, h0 - gap / 2 + 0.1)));
      const go = smooth(seg(u, h0 - gap / 2 - 0.05, h0 - gap / 2 + 0.08)) * (1 - smooth(seg(u, hN + gap / 2, hN + gap / 2 + 0.3)));
      const sw = Math.sin((PI * (u - h0)) / gap); // 0 일 때 붓이 한가운데 (hits) · ±1 이 양 끝
      P.lid = 1.2 * dip;
      P.dip = dip > 0.05 ? 1 : 0;
      P.reach[1] = 0.9 * dip;
      P.bz = 1.0 * dip;
      // 쓸 때는 팔을 앞으로 내리고 붓끝을 땅으로 (얼굴 앞을 가로지르지 않게) · 붓끝이 땅을 쓸며 좌우로
      P.armZ[1] = 1.8 * dip + 1.6 * lift - 0.2 * go;
      P.armY[1] = 0.4 * dip + 0.5 * lift + go * (-0.62 + 0.72 * sw); // 바깥쪽 끝에서 팔이 뒤로 젖혀져 붓이 들리지 않게 좁게
      P.bx = 0.15 * (1 - dip) - 0.8 * lift + go * (1.3 + 0.12 * Math.abs(sw));
      P.ry = go * 0.7 * sw; // 붓이 오른손에 있어 몸통째 크게 비틀어야 왼쪽 줄까지 닿음
      P.rz = go * -0.05 * sw;
      P.rx = 0.1 * go; // 땅을 칠하려고 살짝 앞으로 숙임
      P.armZ[0] = 0.35 * go + 0.3 * lift; // 빈손은 균형 잡듯 살짝 벌림
      P.armY[0] = -0.4 * go * sw;
      P.foot = go * Math.sin((PI * (u - h0)) / gap + PI / 2) * 0.6; // 붓 따라 발을 번갈아 디딤
      P.slosh = go * sw * 0.5;
      P.eyes = u < 0.4 ? 'happy' : 'angry'; P.mouth = u < 0.4 ? 'wide' : 'grit';
      if (once('dipC', 0.25)) tipM.color.set(PAINTS[(tipI = (tipI + 1) % 6)]);
      H.forEach((h, i) => { if (once(`st${i}`, h)) { splash(brush, 0, 0.11, 0, 6, 0.45); tipM.color.set(PAINTS[(tipI = (tipI + 1) % 6)]); } });
      if (u > hN + gap / 2 + 0.3) { const w = wobble(u - hN - gap / 2 - 0.3, 4, 26); P.rz += 0.04 * w; P.slosh += w * 0.4; }
      return true;
    }
    if (state === 'phase') {
      // 부글부글 끓어오르며 펄쩍펄쩍 · 거품이 뽀글
      const j = Math.abs(Math.sin(u * 9)) * (1 - seg(u, 1.4, 1.8));
      P.y = j * 0.02;
      P.sy = 1 + 0.06 * Math.sin(u * 18);
      P.slosh = Math.sin(u * 26);
      P.lid = 0.5 * j;
      P.anger = 1;
      P.red = 0.6;
      P.eyes = 'angry'; P.mouth = 'grit';
      P.armZ = [1.3 * j, 1.3 * j]; // 펄쩍일 때마다 두 팔을 번쩍
      P.bx = 0.2;
      if (once('b1', 0.3) || once('b2', 0.7) || once('b3', 1.1)) C.drift(bubble, paintMats[Math.floor(Math.random() * 6)], C.at(tub, (Math.random() - 0.5) * 0.06, 0.12, (Math.random() - 0.5) * 0.06), { life: 1, size: 1.5, v: new THREE.Vector3(0, 0.06, 0) });
      return true;
    }
    if (state === 'hit') { const k = 1 - smooth(seg(u, 0.1, 0.5)); P.armZ = [0.9 * k, 0.9 * k]; P.bx = 0.15 - 0.6 * k; P.slosh = Math.sin(u * 30) * (1 - u); }
    if (state === 'notice' || state === 'angry') { P.armZ = [0.3, 1.1]; P.bx = 0.4; } // 붓을 치켜들고 노려봄
    return false;
  };

  // 붓이 통을 뚫지 않게: 붓 자루·털을 따라 점을 찍어 통 안쪽으로 들어가면, 붓을 가장 덜 꺾는 쪽으로 비켜 세움
  const armR = arms[1], BP = new THREE.Vector3(), BM = new THREE.Matrix4();
  const BRUSH_YS = []; for (let y = -0.035; y <= 0.128; y += 0.0075) BRUSH_YS.push(y);
  const brushPen = () => {
    armR.updateMatrix(); brush.updateMatrix();
    BM.multiplyMatrices(armR.matrix, brush.matrix);
    let worst = 0;
    for (const y of BRUSH_YS) {
      BP.set(0, y, 0).applyMatrix4(BM);
      if (BP.y < TUB_Y0 - 0.004 || BP.y > TUB_Y0 + TUB_H + 0.02) continue;
      const d = rAt(Math.min(BP.y, TUB_Y0 + TUB_H)) * (BP.y > TUB_Y0 + TUB_H ? 1.06 : 1) + 0.0065 - Math.hypot(BP.x, BP.z);
      if (d > worst) worst = d;
    }
    return worst;
  };
  const DODGE = []; for (let a = 0.1; a <= 1.61; a += 0.1) DODGE.push([0, a], [0, -a], [a, 0], [-a, 0]);
  let dodge = [0, 0];
  const fixBrush = (bx, bz) => {
    // 뚫지 않는 비킴 각도들 가운데 지금 각도에서 가장 가까운 것을 고름 (붓이 이쪽저쪽 튀지 않게) · 없으면 가장 덜 뚫는 것
    let best = null, bestCost = Infinity, fallback = [0, 0], fbPen = Infinity;
    const tryOff = (dx, dz) => {
      brush.rotation.set(bx + dx, 0, bz + dz);
      const pen = brushPen();
      if (pen <= 0.0005) { const c = Math.hypot(dx - dodge[0], dz - dodge[1]) + 0.3 * Math.hypot(dx, dz); if (c < bestCost) { bestCost = c; best = [dx, dz]; } }
      else if (pen < fbPen) { fbPen = pen; fallback = [dx, dz]; }
    };
    tryOff(0, 0);
    if (!best || best[0] || best[1]) { tryOff(dodge[0], dodge[1]); for (const [dx, dz] of DODGE) tryOff(dx, dz); }
    const tgt = best || fallback;
    // 한 장면에 너무 크게 꺾이지 않게 (빠르게 비키되 순간이동은 없음)
    for (let k = 0; k < 2; k++) { const d = tgt[k] - dodge[k]; dodge[k] += Math.sign(d) * Math.min(Math.abs(d), 0.22); }
    brush.rotation.set(bx + dodge[0], 0, bz + dodge[1]);
    // 그래도 뚫고 있으면(동작이 아주 빠를 때) 이번 장면만큼은 바로 비킴
    if (best && brushPen() > 0.0015) { dodge[0] = tgt[0]; dodge[1] = tgt[1]; brush.rotation.set(bx + dodge[0], 0, bz + dodge[1]); }
  };

  hooks.apply = (P) => {
    // reach: 말랑한 팔이 쭉 늘어남 (손·붓은 늘어난 팔 끝으로)
    arms.forEach((g, i) => { const { arm, hand, s } = g.userData, k = 1 + P.reach[i]; arm.scale.x = s * k; hand.position.x = s * (0.032 + ARM_IN) * k; });
    brush.position.x = (0.032 + ARM_IN) * (1 + P.reach[1]);
    // arm: 팔 축 비틀기(붓 기울기) · armY: 앞뒤로 휘두르기 · armZ: 들어 올리기(+ 위)
    arms.forEach((g, i) => g.rotation.set(P.arm[i], P.armY[i] + (i ? -1 : 1) * 0.3, (i ? -1 : 1) * (0.55 - P.armZ[i]))); // 팔을 살짝 앞·아래로 (옆에서 봐도 팔 모양이 보이게)
    if (P.dip > 0) brush.rotation.set(P.bx, 0, P.bz + 0.15); // 통에 붓을 담그는 중엔 일부러 통 속으로 넣음
    else fixBrush(P.bx, P.bz + 0.15); // 팔을 내린 만큼 붓은 도로 세움 · 통을 뚫으면 비켜 세움
    lid.rotation.x = -P.lid;
    pool.position.y = POOL_Y + 0.003 * P.slosh;
    pool.rotation.z = 0.08 * P.slosh;
    drips.forEach(({ g }, i) => { g.scale.y = 1 + 0.12 * Math.sin(P.slosh * 2 + i); }); // 출렁이면 물감 줄기가 살짝 늘었다 줄었다
    feet.forEach((f, i) => { f.position.y = 0.009 + Math.max(0, (i ? 1 : -1) * P.foot) * 0.01; });
  };

  return C.api;
}
