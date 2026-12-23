// 레이드 보스 (shared/raid.js RAID_BOSSES · server/raid.js): 서버가 자리·방향·패턴을 정하고 이 화면은 따라 그린다
// 다른 몬스터처럼 hereMonsters 에 들어가 모든 공격·스킬이 그대로 맞힌다 (tryHit → reportHit → monHit). 체력은 서버 것만 믿는다
// 패턴: 서버가 'raidAct' 로 알려 주면 바닥 예고가 차오르고, 다 차는 순간 내 자리가 모양 안이면 내가 맞는다 (onAttack)
// 빙결·기절·묶기는 받지 않는다 (서버가 움직이는 보스라 한 화면만 멈추면 어긋난다). 화상 피해는 받는다
// 보스 몸·자세: 티라노 (아이들 그림에서 고른 디자인). 다른 보스가 생기면 몸·자세만 따로 만들고 틀(self)은 그대로 쓴다
import * as THREE from 'three';
import { toon, addOutline } from '../materials.js';
import { warning } from './groundmark.js';
import { FX } from '../fx.js';
import { defCut } from '../../../shared/world.js';
import { RAID_ID, RAID_BOSS_NOW, RAID_BOSSES, RAID_PATTERNS, raidHits, raidSpots, raidRage } from '../../../shared/raid.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (t) => THREE.MathUtils.smoothstep(t, 0, 1);

// 티라노 몸: 아이들이 그린 초록 아기 티라노 (그림 + 그 그림으로 만든 피규어 네 방향 사진을 보고). 키 약 12m, 꼬리까지 약 16m
// 강낭콩 머리(높고 둥근 뒤통수 + 앞으로 넓적한 주둥이) · 콧구멍 · 둥근 아래턱과 볼로 말려 올라가는 입선 · 앞 송곳니 둘 · 반짝이는 검은 눈과 눈썹 · 분홍 볼 ·
// 얼굴 옆·몸·꼬리의 짙은 초록 점무늬 · 머리 뒤에서 꼬리까지 두툼하고 끝이 둥근 등판 · 밝은 배 · 세 손가락 작은 팔 · 벌리고 선 굵은 다리와 발가락 셋 · 굵고 짧다가 끝이 위로 휜 꼬리
// 관절(Group)만 돌리고 덩어리는 그 아래에 붙인다. 앞은 +z
function tyrannoBody() {
  // 피규어 사진(앞·비스듬히·옆·뒤)을 그대로 옮긴 설계. 키 약 12m (머리 꼭대기 11.6m) · 머리가 몸통만큼 크고 목 없이 가슴 위에 바로 얹힌다
  // 크기 기준: 머리 폭 5.8 · 머리 높이 약 5.2 (턱 밑 6.4m → 꼭대기 11.6m) · 몸통 폭 5.5 · 꼬리 약 7m
  const SKIN = 0x6cbd3a;
  const skin = toon(SKIN), dark = toon(0x3d8a35), ink = toon(0x161616), white = toon(0xffffff), tooth = toon(0xfdf6dc), blush = toon(0xf4a0aa), lineMat = toon(0x2c5524);
  const LINE = 0.08; // 멀리서도 몸 윤곽이 읽히게
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const UP = V(0, 1, 0), FWD = V(0, 0, 1);
  const ball = (r, mat, sx = 1, sy = 1, sz = 1, line = LINE) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20).scale(sx, sy, sz), mat);
    return line ? addOutline(m, line) : m;
  };
  const put = (parent, mesh, x, y, z) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  // ── 덩어리 합치기: 가운데 O 에서 사방으로 쏜 빛이 각 덩어리 겉에 닿는 거리를 부드럽게 더 큰 쪽으로 합친다 (이음매 없는 한 몸)
  // 덩어리 = [가운데, 반지름, 각진 정도 (2: 둥근 공 · 클수록 상자)]. 각진 덩어리는 O 를 품어야 한다 (둥근 공은 안 품어도 된다)
  const rayPart = (O, d, c, r, p) => {
    if (p === 2) {
      const o = O.clone().sub(c);
      const qa = (d.x / r.x) ** 2 + (d.y / r.y) ** 2 + (d.z / r.z) ** 2;
      const qb = 2 * (o.x * d.x / r.x ** 2 + o.y * d.y / r.y ** 2 + o.z * d.z / r.z ** 2);
      const qc = (o.x / r.x) ** 2 + (o.y / r.y) ** 2 + (o.z / r.z) ** 2 - 1;
      const D = qb * qb - 4 * qa * qc;
      return D > 0 ? Math.max(0, (-qb + Math.sqrt(D)) / (2 * qa)) : 0;
    }
    const inside = (t) => Math.abs((O.x + d.x * t - c.x) / r.x) ** p + Math.abs((O.y + d.y * t - c.y) / r.y) ** p + Math.abs((O.z + d.z * t - c.z) / r.z) ** p < 1;
    let lo = 0, hi = 12;
    for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (inside(m)) lo = m; else hi = m; }
    return lo;
  };
  // cut: 다 만든 겉면 점을 깎는 함수 (덩어리를 더하는 것만으로는 못 만드는 홈·평평한 면)
  const blobPt = (parts, O, d, P = 8, cut) => { const n = d.clone().normalize(); let sum = 0; for (const [c, r, p] of parts) sum += rayPart(O, n, c, r, p) ** P; const q = n.multiplyScalar(sum ** (1 / P)).add(O); return cut ? cut(q) : q; }; // P: 낮을수록 이음매가 둥글게 부푼다
  const blobGeo = (parts, O, ws = 56, hs = 40, P = 8, cut) => {
    const g = new THREE.SphereGeometry(1, ws, hs), p = g.attributes.position, v = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); p.setXYZ(i, ...blobPt(parts, O, v, P, cut).toArray()); }
    g.computeVertexNormals();
    return g;
  };
  // 겉면 위의 자리 { at: 점, n: 바깥 방향 }: (x, y, z) 쪽으로 쏜 빛이 닿는 곳
  const surf = (parts, O, P = 8, cut) => (x, y, z) => {
    const n = V(x - O.x, y - O.y, z - O.z).normalize();
    const t1 = V(0, 0, 0).crossVectors(n, Math.abs(n.y) < 0.9 ? UP : FWD).normalize(), t2 = V(0, 0, 0).crossVectors(n, t1);
    const p0 = blobPt(parts, O, n, P, cut), p1 = blobPt(parts, O, n.clone().addScaledVector(t1, 0.01), P, cut), p2 = blobPt(parts, O, n.clone().addScaledVector(t2, 0.01), P, cut);
    const nn = V(0, 0, 0).crossVectors(p1.sub(p0), p2.sub(p0)).normalize();
    return { at: p0, n: nn.dot(n) < 0 ? nn.negate() : nn };
  };
  // 겉에 납작하게 붙는 무늬 (점·볼·콧구멍)
  const patch = (parent, { at, n }, size, mat, flat = 0.22, sx = 1, sy = 1) => {
    const m = put(parent, ball(size, mat, sx, sy, flat, 0), at.x, at.y, at.z);
    m.quaternion.setFromUnitVectors(FWD, n);
    return m;
  };

  const root = new THREE.Group();
  const hips = joint(root, 0, 3.0, -0.3);
  // 티라노 자세: 몸통을 엉덩이에서 앞으로 숙이고(LEAN), 목은 다시 들어 머리를 세우고, 꼬리는 뒤로 곧게 → 옆에서 보면 S자
  const LEAN = 0.15; // 피규어처럼 살짝만
  const torsoJ = joint(hips, 0, 0, 0); // 동작이 돌리는 관절
  const torso = joint(torsoJ, 0, 0, 0); // 숙인 몸통 (몸·목·팔·꼬리가 여기 붙는다)
  torso.rotation.x = LEAN;

  // ── 몸통: 덩어리를 붙이지 않고, 아래에서 위로 단면(가로 타원)을 이어 한 장으로 만든다 → 등선이 뒤통수 밑에서 엉덩이까지 울퉁불퉁 없이 매끈하다
  // 단면마다 [높이 y, 가운데 z, 옆 반지름, 앞 반지름, 뒤 반지름] · 피규어처럼 아래 배가 크고 위로 좁아지는 서양배 → 굵은 목이 머리 밑으로 들어간다
  const SEC = [
    [-2.35, 0, 0.2, 0.2, 0.2], [-1.9, 0, 2.1, 1.9, 2.0], [-0.9, 0, 2.7, 2.4, 2.6], [0.4, 0, 2.85, 2.5, 2.8], [1.4, 0, 2.7, 2.4, 3.0], [2.15, 0.05, 2.5, 2.25, 3.0],
    [2.8, 0.1, 2.35, 2.15, 2.4], [4.0, 0.1, 2.35, 2.0, 2.0], [5.2, 0, 2.3, 1.8, 1.9], [6.2, 0, 1.7, 1.2, 1.4], [6.7, 0, 0.25, 0.2, 0.2],
  ];
  const SLIM = 0.8; // 몸통 굵기 (살 빼기)
  const secA = new THREE.CatmullRomCurve3(SEC.map(([y, zc, rx]) => V(y, zc * SLIM, rx * SLIM)), false, 'centripetal');
  const secB = new THREE.CatmullRomCurve3(SEC.map(([y, , , rf, rb]) => V(rf * SLIM, rb * SLIM, 0)), false, 'centripetal');
  const bodyPt = (t, phi) => {
    const a = secA.getPoint(t), b = secB.getPoint(t), c = Math.cos(phi), r = b.y + (b.x - b.y) * (1 + c) / 2; // 앞뒤 반지름을 둘레를 따라 부드럽게 섞는다
    return V(a.z * Math.sin(phi), a.x, a.y + r * c);
  };
  {
    const N = 90, M = 56, pos = [], idx = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j < M; j++) { const p = bodyPt(i / N, (j / M) * Math.PI * 2); pos.push(p.x, p.y, p.z); }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    torso.add(addOutline(new THREE.Mesh(g, skin), LINE));
  }
  // 몸 겉면의 한 점 (무늬 붙이기용): 높이로 단면을 찾고, 가운데에서 본 방향으로 둘레 위치를 정한다
  const secT = Array.from({ length: 201 }, (_, i) => secA.getPoint(i / 200).x);
  const tAtY = (y) => { let i = 0; while (i < 199 && secT[i + 1] < y) i++; return THREE.MathUtils.clamp((i + (y - secT[i]) / Math.max(1e-6, secT[i + 1] - secT[i])) / 200, 0, 1); };
  const onBody = (x, y, z) => {
    const t = tAtY(y), phi = Math.atan2(x, z - secA.getPoint(t).y);
    const p = bodyPt(t, phi), dt = bodyPt(Math.min(1, t + 0.002), phi).sub(bodyPt(Math.max(0, t - 0.002), phi)), dp = bodyPt(t, phi + 0.01).sub(bodyPt(t, phi - 0.01));
    const n = V(0, 0, 0).crossVectors(dp, dt).normalize();
    if (n.dot(V(p.x, 0, p.z - secA.getPoint(t).y)) < 0) n.negate();
    return { at: p, n };
  };

  // ── 머리: 둥근 뒤통수에서 콧등까지 한 곡선으로 이어지는 통통한 아기 공룡 머리 · 목 없이 가슴에 얹힘
  // 덩어리를 부드럽게 합쳐(HP 낮을수록 이음매가 둥글다) 이마와 콧등 사이에 각진 턱이 생기지 않게 한다
  const neckBase = joint(torso, 0, 3.4, 0.6);
  neckBase.rotation.x = -LEAN * 0.85; // 숙인 만큼 목을 다시 들어 머리는 거의 수평
  const neck = joint(neckBase, 0, 0, 0); // 턱 밑 높이 (땅에서 6.4m)
  const HEAD = [
    [V(0, 2.85, 0.0), V(2.56, 2.05, 2.0), 2], // 뒤통수: 둥근 정수리
    [V(0, 2.2, 1.85), V(2.34, 1.3, 2.15), 4], // 주둥이(위턱): 앞면·밑면이 각지게 서고 콧등이 평평한 상자 · 입선까지 내려온다
    [V(0, 1.85, -0.5), V(2.1, 1.25, 1.55), 2], // 목덜미: 밑은 몸통의 굵은 목 안으로 들어가 이음매에 턱이 지지 않는다
  ];
  const HO = V(0, 2.6, 0.8), HP = 5;
  // 눈자리 깎기: 머리 옆면에서 눈이 달릴 자리를 평평하게 깎아 낸다 · 깎지 않은 위쪽이 자연스럽게 눈두덩이가 되고 아래·뒤로는 옆 얼굴로 부드럽게 이어진다
  const SOCK = { y: 3.55, z: 0.7, ry: 1.2, rz: 1.5, x: 2.05, tilt: 0.4 }; // tilt: 깎은 면이 위로 갈수록 안쪽으로 눕는 정도 (눈이 살짝 위를 본다)
  const socket = (q) => {
    const d2 = ((q.y - SOCK.y) / SOCK.ry) ** 2 + ((q.z - SOCK.z) / SOCK.rz) ** 2, ax = Math.abs(q.x), fx = SOCK.x - SOCK.tilt * (q.y - SOCK.y);
    if (d2 >= 1 || ax <= fx) return q;
    const w = 1 - THREE.MathUtils.smoothstep(Math.sqrt(d2), 0.7, 1); // 눈이 놓이는 가운데는 완전히 평평, 바깥 둘레만 부드럽게 이어진다
    q.x = Math.sign(q.x) * (ax - w * (ax - fx));
    return q;
  };
  const headCut = socket;
  neck.add(addOutline(new THREE.Mesh(blobGeo(HEAD, HO, 128, 96, HP, headCut), skin), LINE));
  const at = surf(HEAD, HO, HP, headCut);
  // 아래턱: 위턱과 거의 같은 폭으로 둥글게 이어지는 통통한 턱 (위턱 밑으로 살짝만 들어간다). 깨물 때 뒤쪽 경첩으로 내려간다
  const JAW_AT = V(0, 1.35, 0.2); // 경첩 자리
  const jaw = joint(neck, JAW_AT.x, JAW_AT.y, JAW_AT.z);
  const JAW = [[V(0, -0.31, 1.4), V(1.67, 0.45, 2.05), 4.5], [V(0, -0.6, 0.0), V(1.89, 0.6, 1.9), 2]], JO = V(0, -0.45, 0.8); // 턱뼈: 앞은 얇은 각진 판, 뒤는 둥근 덩어리 (머리 뒤로 삐져나오지 않게 짧게) · 밑선이 앞에서 목까지 부드럽게 내려간다
  // 입을 벌렸을 때 모양: 뒤 덩어리 밑면을 앞판 밑선 높이로 끌어올려, 벌려도 턱 밑이 아래로 꺾이지 않는다 (닫았을 때 모양은 그대로)
  const JAW_OPEN = [JAW[0], [V(0, -0.38, 0.3), V(1.85, 0.45, 1.6), 2], [V(0, -0.8, 0.3), V(1.7, 0.85, 1.5), 2]]; // 셋째: 벌리면 턱 밑과 목 사이를 채우는 목살 · 둘 다 뒤로 짧게 해서 벌릴 때 뒤끝이 뒤통수 밖으로 솟지 않게
  const jawMesh = addOutline(new THREE.Mesh(blobGeo(JAW, JO, 80, 56, HP), skin), LINE);
  jaw.add(jawMesh);
  {
    // 벌린 정도에 따라 닫힌 모양 → 벌린 모양으로 꼭짓점을 섞는다 (몸통과 외곽선 껍질 둘 다)
    // 외곽선 껍질은 겹친 꼭짓점을 합친 따로 된 모양이라, 껍질 꼭짓점마다 같은 자리의 몸 꼭짓점을 찾아 따라가게 한다
    const gA = jawMesh.geometry, gB = blobGeo(JAW_OPEN, JO, 80, 56, HP);
    const mix = ['position', 'normal'].map((k) => [gA.attributes[k], gA.attributes[k].array.slice(), gB.attributes[k].array]);
    // 외곽선 등 딸린 메시마다: 꼭짓점별로 같은 자리의 몸 꼭짓점을 찾아 둔다
    const key = (x, y, z) => `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`, idx = new Map(), pA = gA.attributes.position;
    for (let i = 0; i < pA.count; i++) idx.set(key(pA.getX(i), pA.getY(i), pA.getZ(i)), i);
    // 외곽선·이음선 메시는 나중에 붙기도 해서, 처음 그릴 때 모은다
    let subs = null;
    const collect = () => { const set = new Set(); jawMesh.traverse((o) => { if (o.isMesh && o.geometry !== gA) set.add(o.geometry); }); return [...set].map((g) => {
      const h = g.attributes.position, src = [];
      for (let k = 0; k < h.count; k++) {
        let i = idx.get(key(h.getX(k), h.getY(k), h.getZ(k)));
        if (i === undefined) { // 반올림 경계에 걸린 꼭짓점: 가장 가까운 몸 꼭짓점
          let best = Infinity;
          for (let j = 0; j < pA.count; j++) {
            const d = (pA.getX(j) - h.getX(k)) ** 2 + (pA.getY(j) - h.getY(k)) ** 2 + (pA.getZ(j) - h.getZ(k)) ** 2;
            if (d < best) { best = d; i = j; }
          }
        }
        src.push(i);
      }
      return [g, src];
    }); };
    let last = 0;
    jawMesh.onBeforeRender = () => {
      const t = THREE.MathUtils.smoothstep(jaw.rotation.x, 0.12, 0.5);
      if (!subs && t > 0) subs = collect();
      if (Math.abs(t - last) < 0.002) return;
      last = t;
      for (const [attr, A, B] of mix) {
        const d = attr.array;
        for (let i = 0; i < d.length; i++) d[i] = A[i] + (B[i] - A[i]) * t;
        attr.needsUpdate = true;
      }
      for (const [g, src] of subs || []) {
        const h = g.attributes.position;
        for (let k = 0; k < src.length; k++) h.setXYZ(k, pA.getX(src[k]), pA.getY(src[k]), pA.getZ(src[k]));
        h.needsUpdate = true;
        g.computeVertexNormals();
      }
    };
  }
  const mouth = put(neck, ball(1, toon(0x5a2030), 2.2, 0.75, 1.6, 0), 0, 1.6, 2.0); // 위턱 안쪽: 입을 벌릴 때만 보인다
  const face = (m, tag = true) => { m.userData.face = tag; return m; };

  // 얼굴 겉면에 딱 붙는 무늬: 동그란 판의 점마다 머리 겉면에 내려앉힌다 (곡면을 따라 휘어 가장자리가 뜨거나 묻히지 않는다)
  // dome: 가운데를 살짝 볼록하게 (눈) · 겹쳐 그릴 때 깜빡이지 않게 재질을 앞으로 당긴다
  // 기울기에 비례해 당기는 값(factor)은 비스듬히 볼 때 머리 너머로 비쳐 보이게 해서 쓰지 않는다 · 겉면에서 띄운 높이로 가려짐을 막는다
  const decalMat = (mat, k = 1) => { const m = mat.clone(); m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey; m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -4 * k; m.side = THREE.DoubleSide; return m; }; // 양면: 굽은 겉면에서 삼각형이 뒤집혀도 구멍이 나지 않게
  const decal = (c, rx, ry, mat, { lift = 0.02, dome = 0, rot = 0 } = {}) => {
    const g = new THREE.RingGeometry(0.0001, 1, 40, 8), p = g.attributes.position;
    const n = c.n, t1 = V(0, 0, 0).crossVectors(UP, n).normalize(), t2 = V(0, 0, 0).crossVectors(n, t1);
    const cs = Math.cos(rot), sn = Math.sin(rot);
    for (let i = 0; i < p.count; i++) {
      const u0 = p.getX(i), v0 = p.getY(i), rr = u0 * u0 + v0 * v0;
      const u = (u0 * cs - v0 * sn) * rx, v = (u0 * sn + v0 * cs) * ry;
      const q = at(...c.at.clone().addScaledVector(t1, u).addScaledVector(t2, v).toArray());
      q.at.addScaledVector(q.n, lift + dome * (1 - rr));
      p.setXYZ(i, q.at.x, q.at.y, q.at.z);
    }
    g.computeVertexNormals();
    return face(neck.add(new THREE.Mesh(g, mat)).children.at(-1));
  };
  // 겉면을 따라가는 선 (입선·눈썹): 점을 촘촘히 겉면에 붙이고 조금만 띄운다
  // 이은 곡선을 촘촘히 다시 나눠 점마다 겉면에 다시 붙인다 (점 사이가 머리 속으로 파고들어 끊겨 보이지 않게)
  // 양 끝은 가늘게 줄여 뭉툭하거나 두껍게 꺾여 보이지 않게 한다
  const lineOn = (pts, r, h = 0.03) => {
    const cur = new THREE.CatmullRomCurve3(pts), n = Math.max(24, pts.length * 10);
    const dense = new THREE.CatmullRomCurve3(cur.getSpacedPoints(n).map((p) => { const q = at(p.x, p.y, p.z); return q.at.addScaledVector(q.n, h); }));
    const segs = n * 2, R = 8, g = new THREE.TubeGeometry(dense, segs, r, R), p = g.attributes.position, c = V(0, 0, 0), v = V(0, 0, 0);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, f = 0.25 + 0.75 * Math.min(THREE.MathUtils.smoothstep(t, 0, 0.18), THREE.MathUtils.smoothstep(1 - t, 0, 0.18));
      dense.getPointAt(t, c);
      for (let j = 0; j <= R; j++) { const k = i * (R + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(f).add(c); p.setXYZ(k, v.x, v.y, v.z); }
    }
    g.computeVertexNormals();
    return face(neck.add(new THREE.Mesh(g, lineMat)).children.at(-1));
  };
  const lift = (s, h) => s.at.clone().addScaledVector(s.n, h);
  // 표면에 그린 붓선: 겉면을 따라 납작한 띠로 깐다 (튀어나오지 않는다) · 양 끝은 가늘게
  const strokeMat = decalMat(lineMat, 1.5);
  const strokeOn = (pts, w, h = 0.012) => {
    const cur = new THREE.CatmullRomCurve3(pts), n = Math.max(24, pts.length * 10), P = cur.getSpacedPoints(n), pos = [], idx = [];
    const S = P.map((p) => at(p.x, p.y, p.z));
    for (let i = 0; i <= n; i++) {
      const t = i / n, tg = (i < n ? S[i + 1].at.clone().sub(S[i].at) : S[i].at.clone().sub(S[i - 1].at)).normalize();
      const side = V(0, 0, 0).crossVectors(tg, S[i].n).normalize(), f = w * Math.max(0.2, Math.sin(Math.PI * t) ** 0.6);
      const c = S[i].at.clone().addScaledVector(S[i].n, h);
      pos.push(...c.clone().addScaledVector(side, f).toArray(), ...c.clone().addScaledVector(side, -f).toArray());
      if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, strokeMat); m.material.side = THREE.DoubleSide;
    return face(neck.add(m).children.at(-1));
  };
  const eyeMat = decalMat(ink), shineMat = decalMat(white, 2), blushMat = decalMat(blush), spotMat = decalMat(dark);
  // 몸 점무늬: 등과 옆구리에 겉면을 따라 납작하게 그린다 (붙인 판이 아니다)
  const bodySpot = (c, rx, ry) => {
    const g = new THREE.RingGeometry(0.0001, 1, 40, 6), p = g.attributes.position;
    const t1 = V(0, 0, 0).crossVectors(UP, c.n).normalize(), t2 = V(0, 0, 0).crossVectors(c.n, t1);
    for (let i = 0; i < p.count; i++) {
      const q = onBody(...c.at.clone().addScaledVector(t1, p.getX(i) * rx).addScaledVector(t2, p.getY(i) * ry).toArray());
      q.at.addScaledVector(q.n, 0.02);
      p.setXYZ(i, q.at.x, q.at.y, q.at.z);
    }
    g.computeVertexNormals();
    torso.add(new THREE.Mesh(g, spotMat));
  };
  for (const k of [-1, 1]) for (const [x, y, z, r] of [[1.9, 2.8, -1.4, 0.48], [2.4, 1.6, -1.2, 0.5], [1.4, 1.9, -2.2, 0.45], [2.0, 0.5, -1.7, 0.5], [2.6, 2.4, -0.3, 0.38]]) {
    bodySpot(onBody(k * x, y, z), r * 1.25, r * 0.9);
  }

  // 입선은 따로 그리지 않는다: 위턱·아래턱 경계 자체가 입 모양이 된다 (송곳니 높이만 잰다)
  // 위턱 겉면이 아래턱 안으로 들어가는 높이 = 두 턱이 만나는 경계 (아래턱은 기본 벌림 각도 0.08 로 놓고 잰다) · 송곳니가 여기 매달린다
  const JAW_REST = 0.08, jc = Math.cos(-JAW_REST), js = Math.sin(-JAW_REST);
  const inJaw = (p) => {
    const ly = p.y - JAW_AT.y, lz = p.z - JAW_AT.z, q = V(p.x - JAW_AT.x, ly * jc - lz * js, ly * js + lz * jc), d = q.sub(JO);
    return d.length() < blobPt(JAW, JO, d, HP).sub(JO).length();
  };
  const seamAt = (x, z) => {
    let hi = 1.9, lo = 0.3;
    if (inJaw(at(x, hi, z).at) || !inJaw(at(x, lo, z).at)) return null;
    for (let i = 0; i < 22; i++) { const m = (hi + lo) / 2; if (inJaw(at(x, m, z).at)) lo = m; else hi = m; }
    return at(x, hi + 0.05, z);
  };
  const MOUTH_Y = (seamAt(0, 4.25) || at(0, 1.05, 4.25)).at.y;

  for (const k of [-1, 1]) {
    // 눈: 뒤통수 앞 옆면, 옆을 본다 · 크고 둥근 까만 눈 (가운데가 살짝 볼록) + 오른쪽 위 반짝이 하나
    const e = at(k * 2.8, 3.55, 0.7);
    const n2 = e.n.clone() /* 깎은 옆면의 실제 방향 그대로: 눈이 기울거나 찌그러지지 않고 똑바로 선 동그라미가 된다 */, t1 = V(0, 0, 0).crossVectors(UP, n2).normalize(), t2 = V(0, 0, 0).crossVectors(n2, t1);
    const ec = { at: e.at, n: n2 };
    face(decal(ec, 0.42, 0.42, eyeMat, { lift: 0.06 }), 'eye'); // 표면에 그린 듯 납작하게 (볼록 솟지 않는다)
    // 반짝이: 눈 안쪽 가운데 아래, 양쪽 모두 뒤통수 쪽 (t1 은 바깥에서 볼 때 오른쪽이라 왼눈·오른눈이 반대 · k 로 좌우 대칭)
    const sAt = e.at.clone().addScaledVector(t1, k * 0.17).addScaledVector(t2, -0.2);
    face(decal({ at: at(...sAt.toArray()).at, n: n2 }, 0.1, 0.1, shineMat, { lift: 0.075 }), 'eye');
    // 눈썹: 눈 위의 짧고 가는 곡선 · 겉면에 납작하게 그린다
    strokeOn([-0.3, -0.15, 0, 0.15, 0.3].map((u) => at(...e.at.clone().addScaledVector(t1, k * (u + 0.22)).addScaledVector(t2, 0.62 - 0.5 * u * u - 0.75 * u).toArray()).at), 0.055); // 눈 위, 뒤통수 쪽으로 치우친 완만한 아치 · 뒷끝을 내리고 앞끝을 올려 순한 눈썹 (화나 보이지 않게)
    // 콧구멍: 콧등 앞 위쪽, 양옆으로 벌어져
    decal(at(k * 0.95, 3.6, 3.65), 0.18, 0.13, eyeMat, { lift: 0.015 });
    // 송곳니 둘: 주둥이 앞쪽 위턱 아랫선에 매달림 (앞에서 보면 앞니 양옆) · 위턱과 아래턱이 만나는 자리를 재서 붙인다
    const fs = seamAt(k * 1.15, 4.0) || at(k * 1.15, MOUTH_Y, 4.0);
    { const t = lift(fs, 0.02); face(put(neck, addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.32, 12).rotateX(Math.PI).translate(0, -0.12, 0), tooth), 0.035), t.x, t.y, t.z)); }
    // 분홍 볼: 눈 바로 아래 · 얼굴 곡면에 밀착
    decal(at(k * 2.6, 2.15, 0.2), 0.5, 0.36, blushMat, { lift: 0.018 });
    // 머리 옆 점무늬: 볼 뒤로 셋, 뒤통수 곡선을 따라 고르게 · 긴 쪽이 곡선 방향으로 눕는다
    for (const [ph, r] of [[0.75, 0.34], [1.2, 0.38], [1.65, 0.33]]) {
      const dir = (a) => HO.clone().add(V(k * 0.95, Math.cos(a), -Math.sin(a)));
      const c = at(...dir(ph).toArray()), tng = at(...dir(ph + 0.05).toArray()).at.sub(c.at).normalize();
      const u1 = V(0, 0, 0).crossVectors(UP, c.n).normalize(), u2 = V(0, 0, 0).crossVectors(c.n, u1);
      decal(c, r * 1.25, r * 0.85, spotMat, { lift: 0.015, rot: Math.atan2(tng.dot(u2), tng.dot(u1)) });
    }
  }

  // 발톱·손톱: 끝이 뾰족한 짧은 뿔 (상아색)
  const claw = (parent, x, y, z, r, len, tilt = 1.2) => {
    const m = put(parent, addOutline(new THREE.Mesh(new THREE.ConeGeometry(r, len, 10).translate(0, len / 2, 0), tooth), LINE * 0.6), x, y, z);
    m.rotation.x = tilt;
    return m;
  };
  // ── 작은 팔: 가슴 앞에서 접어 든 아주 짧은 팔 · 가는 위팔 → 앞으로 뻗은 아래팔 → 발톱 달린 손가락 둘
  const arms = [-1, 1].map((k) => {
    const sh = joint(torso, k * 1.85 * SLIM, 2.1, 1.8 * SLIM);
    put(sh, ball(0.34, skin, 1, 1.7, 1), 0, -0.45, 0.05); // 위팔
    const el = joint(sh, 0, -0.95, 0.1);
    put(el, ball(0.3, skin, 1, 1, 1.8), 0, 0, 0.35); // 아래팔
    for (const f of [-1, 1]) {
      const fg = put(el, ball(0.13, skin, 1, 1, 2.2, 0.03), f * 0.13, -0.02, 0.85);
      fg.rotation.y = f * 0.15;
      claw(el, f * 0.14, -0.04, 1.1, 0.07, 0.22, 1.9);
    }
    return { sh, el, k };
  });
  // ── 다리: 몸 옆으로 불룩한 굵은 허벅지 → 뒤로 꺾인 정강이 → 들린 발목 → 넓은 발과 발톱 셋 (새처럼 서는 티라노 다리)
  const legs = [-1, 1].map((k) => {
    const hip = joint(hips, k * 1.6, 0.1, 0.0);
    const thigh = put(hip, ball(1, skin, 1.1, 1.7, 1.45), k * 0.2, -0.55, 0.2); // 허벅지: 크고 둥근 북채 모양
    thigh.rotation.x = -0.2;
    const knee = joint(hip, k * 0.3, -1.35, 0.75);
    const shin = put(knee, ball(1, skin, 0.72, 1.05, 0.75), 0, -0.5, -0.25); // 정강이: 아래로 가며 뒤로
    shin.rotation.x = 0.4;
    const ankle = joint(knee, 0, -1.0, -0.45);
    const meta = put(ankle, ball(1, skin, 0.5, 0.6, 0.5), 0, -0.25, 0.12); // 들린 발목
    meta.rotation.x = -0.35;
    const foot = put(ankle, ball(1, skin, 0.95, 0.32, 1.15), 0, -0.68, 0.5); // 발바닥
    foot.rotation.y = k * 0.15;
    for (const f of [-1, 0, 1]) {
      const toe = put(foot, ball(0.33, skin, 1, 0.85, 1.6, 0.05), f * 0.6, 0, 1.1 - Math.abs(f) * 0.22);
      toe.rotation.y = f * 0.3;
      claw(foot, f * 0.68, 0.05, 1.62 - Math.abs(f) * 0.25, 0.12, 0.35, 1.75);
    }
    return { hip, knee, k };
  });
  // ── 꼬리: 피규어처럼 짧고 통통한 뿌리에서 가늘어지며 뒤로 뻗다가 끝이 살짝 들린다 · 몸과 같은 초록 · 그린 점무늬 (가시 없음)
  const TL = 6.2, tailR = (u) => 1.5 * (1 - u) ** 1.2 + 0.08, tailY = (u) => -0.9 * Math.max(0, u) + 1.7 * Math.max(0, u) ** 3; // u: 0 뿌리 → 1 끝 (뿌리 막음 점은 u<0 이라 0)
  const prof = [new THREE.Vector2(0.01, 0.5)];
  for (let i = 0; i <= 40; i++) { const u = i / 40; prof.push(new THREE.Vector2(tailR(u), -u * TL)); }
  const tailGeo = new THREE.LatheGeometry(prof.reverse(), 24).rotateX(Math.PI / 2).scale(0.85, 1.05, 1); // 옆으로 살짝 납작하고 위아래로 높은 꼬리
  {
    const p = tailGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + tailY(-p.getZ(i) / TL));
  }
  tailGeo.computeVertexNormals();
  const tailBase = joint(torso, 0, 0.3, -2.2 * SLIM);
  tailBase.rotation.x = -0.35; // 숙인 몸에서 꼬리가 하늘로 들리지 않고 뒤로 곧게 뻗게
  const tail = joint(tailBase, 0, 0, 0); // 엉덩이 뒤에서 등선을 이어 뻗는다 (뿌리는 몸 안에 묻힘)
  tail.add(addOutline(new THREE.Mesh(tailGeo, skin), LINE));
  // 꼬리 점무늬: 꼬리 겉면(둥근 단면)을 따라 납작하게 그린다
  const tailSpot = (u0, a0, size) => {
    const g = new THREE.RingGeometry(0.0001, 1, 32, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = u0 + p.getX(i) * size * 1.3 / TL, r = tailR(u) + 0.02, a = a0 + p.getY(i) * size * 0.9 / tailR(u0);
      p.setXYZ(i, 0.85 * r * Math.sin(a), tailY(u) + 1.05 * r * Math.cos(a), -u * TL);
    }
    g.computeVertexNormals();
    tail.add(new THREE.Mesh(g, spotMat));
  };
  for (const k of [-1, 1]) for (const u of [0.15, 0.33, 0.52, 0.7]) tailSpot(u, k * 1.0, 0.45 * (1 - u * 0.8));
  return { root, hips, torso: torsoJ, neck, jaw, mouth, arms, legs, tail };
}

export function createRaidBoss(scene, { boss = RAID_BOSS_NOW, onAttack, onPush } = {}) {
  const BS = RAID_BOSSES[boss] ?? RAID_BOSSES[RAID_BOSS_NOW];
  // lv 0: 레벨 차이 빗나감(main.js rollHit)을 받지 않는다 (반 전원이 함께 싸우는 보스라 레벨이 낮아도 맞힘)
  const stats = { name: BS.name, lv: 0, hp: 1, atk: BS.atk, def: BS.def, eva: BS.eva, crit: BS.crit, el: BS.el };
  const body = tyrannoBody();
  const root = body.root;
  root.userData.batches = []; // 부품을 묶지 않음
  const S = BS.size ?? 1; // 화면 몸 배율 (관절·자세는 원래 크기로 잡고 통째로 줄인다) · 이펙트 크기·높이도 이만큼
  root.scale.setScalar(S);
  scene.add(root);
  const RP = RAID_PATTERNS.roar, RK = RAID_PATTERNS.rocks;
  const warns = { disc: warning('disc'), fan: warning('fan', { half: RAID_PATTERNS.sweep.half }), lane: warning('lane'), ring: warning('ring', { inner: RP.r0 / RP.r }),
    spots: Array.from({ length: RK.n + 1 }, () => warning('disc')) };
  const allWarns = () => Object.values(warns).flat();
  for (const w of allWarns()) for (const m of w.meshes) scene.add(m);
  const hideWarns = () => { for (const w of allWarns()) w.hide(); };

  // ── 기술 이펙트: 거대한 몸에 맞춘 큰 흙먼지·돌·충격파 (FX 입자는 사람 크기라 보스 곁에서는 티끌처럼 작아서 따로 둔다)
  // 보스와 같은 부모(scene)에 붙여 같은 좌표를 쓴다 · 다 쓴 조각은 숨겨 두고 다시 쓴다
  const fxParts = [];
  const fxGeo = { puff: new THREE.IcosahedronGeometry(1, 1), rock: new THREE.DodecahedronGeometry(1, 0), star: new THREE.OctahedronGeometry(1, 0).scale(0.45, 1, 0.45),
    ring: new THREE.RingGeometry(0.82, 1, 64).rotateX(-Math.PI / 2), arc: new THREE.RingGeometry(0.7, 1, 32, 1, -0.9, 1.8) };
  const fxMat = {
    dust: () => new THREE.MeshBasicMaterial({ color: 0xf1e6cf, transparent: true, depthWrite: false }),
    rock: () => toon(0xa89878), grass: () => toon(0x6fae3e),
    ring: () => new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    arc: () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    star: () => new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, depthWrite: false }),
  };
  // kind: dust(부풀며 옅어짐) · rock/grass(튀어 올랐다 떨어짐) · ring/arc(퍼지며 옅어짐) · star(반짝 돌며 사라짐)
  const spawn = (kind, x, y, z, { vx = 0, vy = 0, vz = 0, size = 1, grow = 1, life = 0.8, g = 0, rotY = 0, tilt = 0 } = {}) => {
    let p = fxParts.find((q) => !q.on && q.kind === kind);
    if (!p) {
      const geo = kind === 'dust' ? fxGeo.puff : kind === 'rock' || kind === 'grass' ? fxGeo.rock : kind === 'star' ? fxGeo.star : kind === 'ring' ? fxGeo.ring : fxGeo.arc;
      p = { kind, m: new THREE.Mesh(geo, fxMat[kind]()) };
      p.m.renderOrder = 2;
      scene.add(p.m);
      fxParts.push(p);
    }
    Object.assign(p, { on: true, t: 0, life, vx, vy, vz, g, size, grow, spin: (Math.random() - 0.5) * 8 });
    p.m.visible = true;
    p.m.position.set(x, y, z);
    p.m.rotation.set(tilt, rotY, 0);
    p.m.scale.setScalar(size);
    if (p.m.material.transparent) p.m.material.opacity = kind === 'dust' ? 0.7 : 1;
    return p;
  };
  const fxStep = (dt) => {
    for (const p of fxParts) {
      if (!p.on) continue;
      p.t += dt;
      const u = p.t / p.life;
      if (u >= 1) { p.on = false; p.m.visible = false; continue; }
      p.vy -= p.g * dt;
      const drag = p.kind === 'dust' ? Math.exp(-3 * dt) : 1;
      p.vx *= drag; p.vz *= drag; p.vy *= drag;
      p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
      if ((p.kind === 'rock' || p.kind === 'grass') && p.m.position.y < p.size * 0.5) { p.m.position.y = p.size * 0.5; p.vy *= -0.3; p.vx *= 0.5; p.vz *= 0.5; }
      if (p.kind === 'rock' || p.kind === 'grass') { p.m.rotation.x += p.spin * dt; p.m.rotation.z += p.spin * 0.7 * dt; p.m.scale.setScalar(p.size * (u > 0.75 ? (1 - u) / 0.25 : 1)); }
      else if (p.kind === 'star') { p.m.rotation.y += 10 * dt; p.m.scale.setScalar(p.size * Math.sin(Math.min(1, u * 1.3) * Math.PI)); p.m.material.opacity = 1 - u * u; }
      else { // dust · ring · arc: 퍼지며 옅어진다
        const e = 1 - (1 - u) ** 3;
        p.m.scale.setScalar(p.size * (1 + (p.grow - 1) * e));
        p.m.material.opacity = (p.kind === 'dust' ? 0.7 : 0.9) * (1 - u) ** 1.5;
      }
    }
  };
  const R = (a, b) => a + Math.random() * (b - a);
  // 땅을 쾅: 충격파 고리 + 바깥으로 구르는 흙먼지 + 튀는 돌·풀
  const quake = (x, z, r, { rocks = 12, puffs = 16 } = {}) => {
    spawn('ring', x, 0.15, z, { size: 1, grow: r * 1.15, life: 0.5 });
    spawn('ring', x, 0.12, z, { size: 1, grow: r * 0.7, life: 0.7 });
    for (let i = 0; i < puffs; i++) {
      const a = (i / puffs) * Math.PI * 2 + R(-0.15, 0.15), sp = R(r * 0.9, r * 1.6);
      spawn('dust', x + Math.sin(a) * r * 0.25, R(0.6, 1.2) * S, z + Math.cos(a) * r * 0.25, { vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, vy: R(0.5, 2) * S, size: R(0.9, 1.4) * S, grow: R(2.2, 3.2), life: R(0.8, 1.2) });
    }
    for (let i = 0; i < rocks; i++) {
      const a = R(0, Math.PI * 2), sp = R(2, 7) * S;
      spawn(i % 3 ? 'rock' : 'grass', x + Math.sin(a) * R(0, r * 0.4), 0.5 * S, z + Math.cos(a) * R(0, r * 0.4), { vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, vy: R(7, 13) * S, g: 28 * S, size: R(0.25, 0.55) * S, life: R(0.9, 1.3) });
    }
  };
  const fwd = (d) => [px + Math.sin(rot) * d, pz + Math.cos(rot) * d];
  let fxT = 0, steamT = 0, landed = false; // 돌진 발먼지 간격 · 쓰러질 때 쿵을 한 번만

  let px = 0, pz = 0, rot = 0, tx = 0, tz = 0, trot = 0, placed = false;
  let hp = 1, dead = false, deadT = 0, walk = 0, clock = 0;
  let act = null; // { k, x, z, rot, t, hit: 이미 닿았나 }
  let burnUntil = 0, stunUntil = 0;

  // 자세: t 는 패턴이 시작된 뒤 초. 관절만 돌린다
  const HIP_Y = 3.0;
  // 땅에 묻히지 않게: 부위마다 꼭짓점을 몇 개씩 골라 두고, 자세를 잡은 뒤 가장 낮은 점이 땅(0) 밑이면 그만큼 엉덩이째 들어 올린다
  // (웅크리기·발구르기·쓰러지기처럼 엉덩이를 내리는 동작이 발·머리를 땅에 박지 않는다. 걷다 뜨는 것은 그대로 둔다)
  const groundPts = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || o.material?.side === THREE.BackSide) return; // 외곽선 껍질은 빼고
    const pos = o.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 24));
    const pts = [];
    for (let i = 0; i < pos.count; i += step) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i));
    groundPts.push([o, pts]);
  });
  const gInv = new THREE.Matrix4(), gM = new THREE.Matrix4(), gV = new THREE.Vector3();
  // 자세 섞기: 바뀌는 순간 모든 관절을 찍어 두고, BLEND 초 동안 찍은 자세 → 새 동작 자세로 부드럽게 옮겨 간다 (한 프레임에 튀지 않게)
  const BLEND = 0.3;
  const blendJ = [body.hips, body.torso, body.neck, body.jaw, body.tail, ...body.arms.flatMap((a) => [a.sh, a.el]), ...body.legs.flatMap((l) => [l.hip, l.knee])];
  const snapQ = blendJ.map(() => new THREE.Quaternion()), snapHip = new THREE.Vector3();
  let poseKey = null, blendT = BLEND;
  const snapPose = () => { blendJ.forEach((j, i) => snapQ[i].copy(j.quaternion)); snapHip.copy(body.hips.position); blendT = 0; };
  const blendPose = (dt) => {
    if (blendT >= BLEND) return;
    blendT += dt;
    const w = ease(Math.min(1, blendT / BLEND));
    blendJ.forEach((j, i) => j.quaternion.slerpQuaternions(snapQ[i], j.quaternion.clone(), w));
    body.hips.position.lerpVectors(snapHip, body.hips.position.clone(), w);
  };
  function keepAboveGround() {
    root.updateMatrixWorld(true);
    gInv.copy(root.matrixWorld).invert();
    let lo = Infinity;
    for (const [o, pts] of groundPts) {
      if (!o.visible || !o.parent?.visible) continue;
      gM.multiplyMatrices(gInv, o.matrixWorld);
      for (const p of pts) { const y = gV.copy(p).applyMatrix4(gM).y; if (y < lo) lo = y; }
    }
    if (lo < 0) body.hips.position.y -= lo;
  }
  let walkAmp = 0;
  const after = (t, a, d) => ease(Math.min(1, Math.max(0, (t - a) / d)));
  function pose(dt, moving) {
    clock += dt;
    walk += dt * 3 * walkAmp;
    walkAmp += ((moving ? 1 : 0) - walkAmp) * Math.min(1, dt * 5); // 걷기 ↔ 서기를 서서히
    const b = body;
    const sw = Math.sin(walk) * walkAmp, breathe = Math.sin(clock * 1.6);
    // 기본: 뒤뚱뒤뚱 걷기 · 숨쉬기 · 꼬리 살랑
    b.legs.forEach((l) => { l.hip.rotation.x = sw * 0.5 * l.k; l.knee.rotation.x = Math.max(0, -sw * l.k) * 0.5; });
    b.hips.position.y = HIP_Y + Math.abs(sw) * 0.3 + breathe * 0.06;
    b.torso.rotation.set(0.04, 0, sw * 0.07);
    b.neck.rotation.set(-0.12 + breathe * 0.03 + Math.abs(sw) * 0.05, 0, -sw * 0.05);
    b.jaw.rotation.x = 0.06 + Math.max(0, breathe) * 0.05;
    b.mouth.visible = !!act || dead; // 위턱 안쪽은 입을 벌리는 동작 때만 (닫힌 입 밑으로 삐져나오지 않게)
    b.arms.forEach((a) => { a.sh.rotation.set(-0.3 + sw * 0.25 * a.k + breathe * 0.04, 0, a.k * 0.3); a.el.rotation.set(-0.6 - Math.max(0, breathe) * 0.08, 0, 0); });
    b.hips.rotation.set(0, 0, 0);
    b.tail.rotation.set(0.04, Math.sin(clock * 1.4) * 0.12 + sw * 0.1, 0);
    if (dead) { // 옆으로 쿵 쓰러짐 · 입 벌림
      // 비틀(0~0.5초: 뒤로 휘청, 다리 풀림) → 엉덩이째 옆으로 쿵(다리도 같이 넘어간다) → 꼬리·발이 축 처짐
      const wob = Math.min(1, deadT / 0.5), k = ease(Math.min(1, Math.max(0, (deadT - 0.35) / 0.9))), bump = Math.sin(Math.min(1, Math.max(0, (deadT - 1.25) / 0.35)) * Math.PI) * 0.25;
      b.hips.rotation.z = 1.45 * k;
      b.hips.position.y = HIP_Y - 0.9 * k + bump;
      b.torso.rotation.x = -0.2 * Math.sin(wob * Math.PI) * (1 - k);
      b.neck.rotation.set(-0.3 * wob + 0.35 * k, 0, 0.3 * k);
      b.jaw.rotation.x = 0.1 + 0.3 * k;
      b.arms.forEach((a) => { a.sh.rotation.set(-0.9 * k, 0, a.k * (0.3 + 0.4 * k)); a.el.rotation.set(-0.2, 0, 0); });
      b.legs.forEach((l) => { l.hip.rotation.x = -0.35 * k * (l.k > 0 ? 1 : 0.4); l.knee.rotation.x = 0.4 * k; });
      b.tail.rotation.set(0.25 * k, 0, 0);
      return;
    }
    if (self.stunned) { // 기절: 고개를 떨구고 휘청휘청
      b.neck.rotation.x = 0.4; b.neck.rotation.z = Math.sin(clock * 5) * 0.15;
      b.torso.rotation.x = 0.15; b.torso.rotation.z = Math.sin(clock * 5 - 0.6) * 0.06;
      b.jaw.rotation.x = 0.3; b.mouth.visible = true;
    }
    if (!act) return;
    const P = RAID_PATTERNS[act.k], t = act.t;
    const rec = after(t, P.warn + 0.5, Math.max(0.2, P.end - P.warn - 0.5)); // 원래 자세로 돌아옴
    if (act.k === 'slam') { // 쿵쿵 발구르기: 몸을 뒤로 젖히며 한 발을 높이 → 예고가 다 차면 쾅
      const up = ease(Math.min(1, t / (P.warn - 0.15))), down = after(t, P.warn - 0.15, 0.15);
      const k = up * (1 - down);
      const l = b.legs[1];
      l.hip.rotation.x = -1.1 * k; l.knee.rotation.x = 0.9 * k;
      b.hips.position.y += 0.6 * k - 0.4 * down * (1 - rec);
      b.torso.rotation.x = -0.25 * k + 0.12 * down * (1 - rec);
      b.neck.rotation.x = -0.3 * k + 0.25 * down * (1 - rec);
      b.jaw.rotation.x = 0.15 + 0.35 * down * (1 - rec); // 쾅 하며 입을 벌림
      b.arms.forEach((a) => { a.sh.rotation.x = -0.3 - 0.9 * k + 0.5 * down * (1 - rec); a.sh.rotation.z = a.k * (0.3 + 0.5 * k); });
      b.tail.rotation.x = 0.04 - 0.25 * k + 0.2 * down * (1 - rec); // 발을 들 때 꼬리로 균형 · 쾅 하면 꼬리도 바닥 쪽으로
      b.legs[0].knee.rotation.x = 0.25 * k; // 디딘 다리를 살짝 굽혀 버틴다
    } else if (act.k === 'sweep') { // 와앙 깨물기: 머리를 젖히며 입을 쩍 → 앞으로 휘두르며 와앙
      const wind = ease(Math.min(1, t / P.warn)), bite = after(t, P.warn, 0.18);
      b.neck.rotation.x = (-0.45 * wind + 0.75 * bite) * (1 - rec);
      b.neck.rotation.y = (0.35 * wind - 0.7 * bite) * (1 - rec);
      b.torso.rotation.y = (0.25 * wind - 0.45 * bite) * (1 - rec); // 몸통도 같이 비틀어 머리만 꺾이지 않게
      b.arms.forEach((a) => { a.sh.rotation.x = -0.3 - 0.5 * wind * (1 - bite) * (1 - rec); });
      b.jaw.rotation.x = (0.75 * wind * (1 - bite) + 0.05) * (1 - rec) + 0.06 * rec;
      b.torso.rotation.x = (-0.1 * wind + 0.25 * bite) * (1 - rec);
      b.tail.rotation.y -= (0.3 * wind - 0.6 * bite) * (1 - rec);
    } else if (act.k === 'charge') { // 돌진: 머리를 낮추고 웅크렸다가 → 꼬리를 쭉 펴고 내달림
      const crouch = ease(Math.min(1, t / P.warn)), rw = after(t, P.warn, 0.12) * (1 - after(t, P.warn + P.run, 0.35)); // 달리기를 서서히 켜고 끈다 (멈출 때 다리가 튀지 않게)
      const k = crouch * (t < P.warn + P.run ? 1 : Math.max(0, 1 - (t - P.warn - P.run) / 0.6));
      b.torso.rotation.x = 0.5 * k;
      b.neck.rotation.x = 0.05 * k; // 머리는 앞을 노려본다
      b.arms.forEach((a) => { a.sh.rotation.x = -0.3 + 0.4 * k + Math.sin(walk + a.k) * 0.3 * rw; });
      b.jaw.rotation.x = 0.06 + 0.3 * k;
      b.hips.position.y -= 0.6 * k * (1 - 0.7 * rw);
      b.tail.rotation.x = 0.04 - 0.2 * k; // 꼬리를 쭉 뻗음
      if (rw > 0) { walk += dt * 14 * rw; const L = THREE.MathUtils.lerp; b.legs.forEach((l) => { l.hip.rotation.x = L(l.hip.rotation.x, Math.sin(walk) * 0.9 * l.k, rw); l.knee.rotation.x = L(l.knee.rotation.x, Math.max(0, -Math.sin(walk) * l.k) * 0.8, rw); }); }
    } else if (act.k === 'tailspin') { // 꼬리 휘휘 돌기: 몸을 반대로 비틀어 감았다가 → 엉덩이째 한 바퀴 빙글 (꼬리가 둘레를 쓸고 지나감)
      const wind = ease(Math.min(1, t / P.warn)), spin = after(t, P.warn - 0.1, 0.45);
      b.hips.rotation.y = -0.6 * wind * (1 - spin) + spin * Math.PI * 2;
      b.torso.rotation.y = 0.35 * wind * (1 - spin);
      b.hips.position.y -= 0.35 * wind * (1 - rec);
      b.tail.rotation.set(0.04 - 0.3 * wind * (1 - rec), 0.5 * wind * (1 - spin) - 0.6 * Math.sin(spin * Math.PI), 0); // 돌 때 꼬리가 뒤로 휘어 끌려온다
      b.legs.forEach((l) => { l.knee.rotation.x = 0.4 * wind * (1 - rec); });
      b.arms.forEach((a) => { a.sh.rotation.z = a.k * (0.3 + 0.6 * Math.sin(spin * Math.PI)); });
    } else if (act.k === 'roar') { // 크아앙 포효: 숨을 들이쉬며 몸을 낮췄다가 → 고개를 하늘로 쳐들고 입을 쩍, 팔을 벌리고 부르르
      const draw = ease(Math.min(1, t / P.warn)), out = after(t, P.warn - 0.1, 0.2) * (1 - rec);
      const shake = Math.sin(clock * 55) * 0.04 * out;
      b.torso.rotation.x = 0.2 * draw * (1 - out) - 0.35 * out;
      b.neck.rotation.x = 0.25 * draw * (1 - out) - 0.7 * out + shake;
      b.neck.rotation.y = shake;
      b.jaw.rotation.x = 0.1 + 0.15 * draw * (1 - out) + 0.85 * out;
      b.hips.position.y -= 0.3 * draw * (1 - out);
      b.arms.forEach((a) => { a.sh.rotation.set(-0.3 - 0.7 * out, 0, a.k * (0.3 + 0.8 * out)); a.el.rotation.x = -0.6 + 0.4 * out; });
      b.tail.rotation.x = 0.04 + 0.2 * out;
    } else if (act.k === 'rocks') { // 바위 비: 두 팔을 들고 몸을 크게 젖혔다가 → 두 발로 쿵 뛰어 땅을 울린다 (하늘에서 바위가 떨어진다)
      const up = ease(Math.min(1, t / (P.warn * 0.6))), jump = Math.sin(Math.min(1, Math.max(0, (t - P.warn * 0.6) / (P.warn * 0.4))) * Math.PI), land = after(t, P.warn - 0.05, 0.12) * (1 - rec);
      b.torso.rotation.x = -0.3 * up * (1 - land) + 0.2 * land;
      b.neck.rotation.x = -0.35 * up * (1 - land) + 0.2 * land;
      b.jaw.rotation.x = 0.1 + 0.4 * up * (1 - land) + 0.2 * land;
      b.arms.forEach((a) => { a.sh.rotation.set(-0.3 - 1.4 * up * (1 - land), 0, a.k * (0.3 + 0.4 * up)); });
      b.hips.position.y += 1.6 * jump - 0.5 * land;
      b.legs.forEach((l) => { l.hip.rotation.x = -0.5 * jump; l.knee.rotation.x = 0.8 * jump + 0.4 * land; });
      b.tail.rotation.x = 0.04 - 0.3 * up * (1 - land);
    }
  }
  // 패턴 예고·닿기 (닿았는지는 내 캐릭터만 본다)
  function actStep(dt, me) {
    if (!act) return;
    const P = RAID_PATTERNS[act.k];
    act.t += dt;
    const k = Math.min(1, act.t / P.warn);
    hideWarns();
    if (act.t < P.warn) {
      if (P.shape === 'disc') warns.disc.show(act.x, act.z, 0, P.r, P.r, k);
      else if (P.shape === 'ring') warns.ring.show(act.x, act.z, 0, P.r, P.r, k);
      else if (P.shape === 'spots') raidSpots(act).forEach(([x, z], i) => warns.spots[i].show(x, z, 0, P.r, P.r, k));
      else if (P.shape === 'fan') warns.fan.show(act.x, act.z, act.rot, P.r, P.r, k);
      else warns.lane.show(act.x, act.z, act.rot, P.half, P.len, k);
    } else if (!act.hit) {
      act.hit = true;
      const fx = act.k === 'slam' ? act.x : act.x + Math.sin(act.rot) * 4, fz = act.k === 'slam' ? act.z : act.z + Math.cos(act.rot) * 4;
      FX.burst('stone', 26, fx, 0.4, fz, { floor: 0, spread: Math.PI, power: 2.2, ring: true });
      if (act.k === 'slam') {
        quake(act.x, act.z, P.r, { rocks: 16, puffs: 20 }); // 노린 자리가 쾅
        const [bx, bz] = fwd(1.5 * S); quake(bx, bz, 4 * S, { rocks: 4, puffs: 8 }); // 구른 발밑도 들썩
      } else if (act.k === 'sweep') { // 와앙: 입 앞에서 하얀 이빨 자국 둘이 부채꼴로 퍼지고 노란 별이 튄다
        const [mx, mz] = fwd(7 * S);
        spawn('arc', mx, 6.6 * S, mz, { size: 2 * S, grow: 3.2, life: 0.35, rotY: rot - Math.PI / 2, tilt: -0.25 });
        spawn('arc', mx, 5.4 * S, mz, { size: 1.8 * S, grow: 3, life: 0.4, rotY: rot - Math.PI / 2, tilt: 0.25 });
        for (let i = 0; i < 7; i++) { const a = rot + R(-1, 1); spawn('star', mx, R(5.5, 6.8) * S, mz, { vx: Math.sin(a) * R(3, 7) * S, vz: Math.cos(a) * R(3, 7) * S, vy: R(1, 4) * S, size: R(0.35, 0.6) * S, life: R(0.4, 0.6) }); }
        for (let i = 0; i < 9; i++) { const a = rot + (i / 8 - 0.5) * P.half * 2, d = R(5 * S, P.r * 0.8); spawn('dust', px + Math.sin(a) * d, 0.8 * S, pz + Math.cos(a) * d, { vx: Math.sin(a) * 4 * S, vz: Math.cos(a) * 4 * S, vy: S, size: R(0.8, 1.2) * S, grow: 2.4, life: 0.8 }); }
      } else if (act.k === 'tailspin') { // 꼬리가 쓸고 간 둘레: 흙먼지가 빙 둘러 바깥으로
        spawn('ring', px, 0.15, pz, { size: 1, grow: P.r * 1.1, life: 0.45 });
        for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; spawn('dust', px + Math.sin(a) * P.r * 0.7, 0.8 * S, pz + Math.cos(a) * P.r * 0.7, { vx: Math.sin(a) * 6 * S + Math.cos(a) * 4 * S, vz: Math.cos(a) * 6 * S - Math.sin(a) * 4 * S, vy: S, size: R(0.9, 1.3) * S, grow: 2.4, life: R(0.6, 0.9) }); }
      } else if (act.k === 'roar') { // 소리 고리가 겹겹이 퍼진다 (안쪽 빈 곳은 그대로)
        const [hx, hz] = fwd(4 * S);
        for (let i = 0; i < 3; i++) spawn('ring', act.x, 0.2 + i * 0.05, act.z, { size: P.r0, grow: (P.r / P.r0) * (0.8 + i * 0.15), life: 0.5 + i * 0.2 });
        for (let i = 0; i < 3; i++) spawn('ring', hx, (6.5 + i * 0.6) * S, hz, { size: S, grow: 4 + i * 2, life: 0.4 + i * 0.15 });
        for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; spawn('dust', act.x + Math.sin(a) * P.r0, 0.6 * S, act.z + Math.cos(a) * P.r0, { vx: Math.sin(a) * R(12, 18), vz: Math.cos(a) * R(12, 18), vy: R(0.3, 1), size: R(0.8, 1.2) * S, grow: 2.2, life: R(0.8, 1.1) }); }
      } else if (act.k === 'rocks') { // 바위가 떨어진 자리마다 쾅 (발밑도 쿵)
        for (const [x, z] of raidSpots(act)) quake(x, z, P.r, { rocks: 6, puffs: 8 });
        quake(px, pz, 4 * S, { rocks: 4, puffs: 10 });
      } else if (act.k === 'charge') { // 박차고 나감: 뒤로 흙먼지가 튄다
        for (let i = 0; i < 10; i++) { const a = rot + Math.PI + R(-0.8, 0.8); spawn('dust', px + Math.sin(a) * 2 * S, 0.8 * S, pz + Math.cos(a) * 2 * S, { vx: Math.sin(a) * R(4, 9) * S, vz: Math.cos(a) * R(4, 9) * S, vy: R(0.5, 2) * S, size: R(1, 1.5) * S, grow: 2.8, life: R(0.7, 1) }); }
      }
      if (me && !dead && raidHits(act, me.x, me.z)) {
        onAttack?.(act.x, act.z, { atk: BS.atk * P.mul, crit: BS.crit }, RAID_ID);
        if (P.push) onPush?.(act.x, act.z, P.push, null);
      }
    }
    // 바위 비: 닿기 0.45초 전 하늘에서 큰 바위가 내리꽂힌다 (바위는 떨어진 자리에서 튀어 구른다)
    if (act.k === 'rocks' && !act.fell && act.t > P.warn - 0.45) {
      act.fell = true;
      for (const [x, z] of raidSpots(act)) spawn('rock', x, 14, z, { vy: -31, g: 0, size: P.r * 0.45, life: 1.1 });
    }
    // 돌진 중: 발이 닿을 때마다 뒤로 흙먼지 · 멈출 때 미끄러지며 먼지
    if (act.k === 'charge' && act.t > P.warn && act.t < P.warn + P.run + 0.3) {
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.09;
        const side = (Math.random() < 0.5 ? -1 : 1) * 1.6, back = act.t < P.warn + P.run ? 0 : 3;
        spawn('dust', px + Math.cos(rot) * side - Math.sin(rot) * (2 - back), 0.5, pz - Math.sin(rot) * side - Math.cos(rot) * (2 - back), { vx: -Math.sin(rot) * R(2, 5) * (back ? -0.6 : 1), vz: -Math.cos(rot) * R(2, 5) * (back ? -0.6 : 1), vy: R(0.8, 2), size: R(0.5, 0.9), grow: R(2, 2.6), life: R(0.5, 0.8) }); // 발 뒤꿈치 쪽에서 (멈출 땐 앞발 앞)
      }
    }
    if (act.t >= P.end) act = null;
  }

  const self = {
    root,
    body, // 시안 화면이 부위를 숨겨 보려고 (monsters.html?set=tyrannoHead)
    kind: 'raid',
    id: RAID_ID,
    stats,
    server: true, // 서버가 움직임 (main.js syncMonsters 가 맡기기·monSync 를 하지 않는다)
    cullR: BS.height, // 화면 밖인지 볼 때 공 반지름 (거대한 몸이 발만 밖이어도 사라지지 않게)
    dying: false,
    calm: false,
    get hp() { return dead ? 0 : hp; },
    get state() { return dead ? 'dead' : 'fight'; },
    get gone() { return false; },
    get def() { return BS.def; },
    colliders() { return dead || !placed ? [] : [{ x: px, z: pz, r: BS.body }]; },
    tryHit(ax, az, hits, byMe = false, power = 10) {
      if (dead || !placed) return null;
      const d = Math.hypot(ax - px, az - pz) || 1;
      const ex = px + ((ax - px) / d) * BS.body * 0.85, ez = pz + ((az - pz) / d) * BS.body * 0.85;
      const at = hits(px, pz) ? [px, pz] : hits(ex, ez) ? [ex, ez] : null;
      if (!at) return null;
      if (!power) return { x: at[0], z: at[1], y: 4 * S, dmg: 0 };
      return this.takeHit(at, power * defCut(BS.def));
    },
    applyHit(ax, az, dmg) {
      if (dead) return null;
      const d = Math.hypot(ax - px, az - pz) || 1;
      return this.takeHit([px + ((ax - px) / d) * BS.body * 0.85, pz + ((az - pz) / d) * BS.body * 0.85], dmg);
    },
    // 체력은 서버가 정한다: 여기서는 바로 깎아 보여 주기만 (0.2초 뒤 서버 값으로 맞춰짐). 쓰러뜨림도 서버가 알린다 (dead 는 늘 false)
    takeHit(at, dmg) {
      hp = Math.max(1, hp - dmg);
      return { x: at[0], z: at[1], y: 4 * S, dmg, kind: 'raid', lv: BS.lv, id: RAID_ID, dead: false };
    },
    burnHit(dmg) { return dead || !(dmg > 0) ? null : this.takeHit([px, pz], dmg); },
    burn(sec) { if (sec > 0 && !dead) burnUntil = Math.max(burnUntil, performance.now() + sec * 1000); },
    get burning() { return performance.now() < burnUntil && !dead; },
    get burnLeft() { return Math.max(0, (burnUntil - performance.now()) / 1000); },
    // 기절: 하던 기술이 끊긴다. 자리·다음 기술은 서버가 멈춘다 (server/raid.js stun)
    stun(sec) { if (sec > 0 && !dead) { stunUntil = Math.max(stunUntil, performance.now() + sec * 1000); act = null; hideWarns(); } },
    get stunned() { return performance.now() < stunUntil && !dead; },
    freeze() {},
    get frozen() { return false; },
    owned: false,
    setOwned() {},
    syncOut() { return null; },
    syncIn() {},
    // 서버 'raid': 자리·방향·체력
    setState(x, z, r, h, max) {
      tx = x; tz = z; trot = r;
      if (!placed) { px = x; pz = z; rot = r; placed = true; }
      hp = h;
      stats.hp = max;
      if (h > 0 && dead) { dead = false; deadT = 0; }
      else if (h <= 0 && !dead) this.kill(); // raidKill 을 놓쳤어도
    },
    // 서버 'raidAct': 패턴 시작 (ms: 이미 지난 시간, 늦게 들어온 화면)
    act(k, x, z, r, ms = 0) {
      if (!RAID_PATTERNS[k] || dead || self.stunned) return; // 기절한 동안 온 것은 서버가 기절을 알기 전에 보낸 기술 (곧 끊긴다)
      act = { k, x, z, rot: r, t: ms / 1000, hit: false };
      if (ms > RAID_PATTERNS[k].warn * 1000) act.hit = true; // 이미 닿은 뒤에 들어옴
      trot = r; // 몸은 부드럽게 돌아선다 (예고·닿기 판정은 act.rot 로 본다)
    },
    kill() { dead = true; deadT = 0; act = null; hideWarns(); hp = 0; },
    update(dt, me) {
      const ox = px, oz = pz;
      const f = Math.min(1, dt * 8);
      px += (tx - px) * f;
      pz += (tz - pz) * f;
      rot += wrap(trot - rot) * Math.min(1, dt * 6);
      if (dead) {
        deadT += dt;
        if (!landed && deadT > 1.25) { // 옆으로 쿵: 몸이 닿는 자리에 흙먼지 · 머리 위로 별
          landed = true;
          const sx = px + Math.cos(rot) * 3 * S, sz = pz - Math.sin(rot) * 3 * S;
          quake(sx, sz, 7 * S, { rocks: 8, puffs: 18 });
          for (let i = 0; i < 5; i++) spawn('star', sx + R(-2, 2) * S, R(3, 5) * S, sz + R(-2, 2) * S, { vy: R(2, 4) * S, size: R(0.4, 0.6) * S, life: R(0.6, 0.9) });
        }
      } else landed = false;
      const rage = raidRage(BS, hp, stats.hp); // 광폭화: 동작·예고를 서버와 같은 배속으로
      if (rage > 1 && !dead) { // 콧김: 머리 앞에서 하얀 김이 푹푹
        steamT -= dt;
        if (steamT <= 0) { steamT = 0.35; const [hx, hz] = fwd(5.2 * S); spawn('dust', hx, 6 * S, hz, { vx: Math.sin(rot) * 3 * S, vz: Math.cos(rot) * 3 * S, vy: 1.5 * S, size: 0.5 * S, grow: 2.5, life: 0.6 }); }
      }
      actStep(dt * rage, me);
      fxStep(dt);
      const was = poseKey;
      poseKey = dead ? 'dead' : self.stunned ? 'stun' : act;
      if (poseKey !== was) snapPose(); // 기술 시작·끝·쓰러짐: 직전 자세에서 새 자세로 섞어 넘어간다
      pose(dt * rage, !act && Math.hypot(px - ox, pz - oz) > dt * 0.8);
      blendPose(dt * rage);
      keepAboveGround(); // 섞은 뒤에 재야 섞는 동안에도 땅에 묻히지 않는다
      root.position.set(px, 0, pz);
      root.rotation.y = rot;
    },
    setShown(on) { root.visible = !!on; if (!on) hideWarns(); },
    dispose() {
      root.removeFromParent();
      for (const p of fxParts) { p.m.removeFromParent(); p.m.material.dispose(); }
      for (const w of allWarns()) for (const m of w.meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    },
  };
  return self;
}
