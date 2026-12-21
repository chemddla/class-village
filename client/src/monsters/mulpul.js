// 물풀이: 안개 늪 갈대 어귀(Lv22~)의 물풀 통(학용품)이자 물풀(수초). 반투명한 하늘빛 통, 노란 뚜껑과 주황 주둥이, 수초 줄기가 통을 빙글 감아 오름
// 걸을 때 통통 뒤뚱 튄다. 특기: 몸을 꾹 눌러 풀 방울을 퐁퐁 · 공격: 주둥이를 앞으로 기울여 끈적 풀을 찍 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const MULPUL_MOTIONS = {
  walk: { label: '걷기 (통통)', loop: true },
  squeeze: { label: '꾹 눌러 풀 방울', dur: 2.4 },
  attack: { label: '공격 (끈적 풀 찍)', dur: 1.4 },
  skill: { label: '스킬 (끈적 풀)', dur: 2.6 }, // 닿는 순간 1.1초 (monskill.js SKILL_HIT)
};

const TOP = 0.12;
const BOTTLE = { c: [0, 0.036, 0], r: [0.0285, 0.07, 0.0285] }; // 얼굴을 붙이는 통 겉 (위아래로 길쭉하게 잡아야 눈 높이에서도 통 겉보다 안 들어가 눈이 정면을 봄)

export function createMulpul({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '물풀이', motions: MULPUL_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const TUBE = mat('#ffffff', 0.25); // 통 빛깔은 꼭짓점마다 (속에 찬 물풀 · 빈 윗부분 · 아래 상표 띠)
  TUBE.vertexColors = true;
  const EMPTY = mat('#e4f3f8', 0.25); // 물풀이 안 찬 통 어깨
  // 물풀: 맑고 반들반들한 액체 (반투명이라 만화풍 변환·외곽선에서 빠지고 그대로 윤이 남)
  // 투명한 하늘빛 물풀 (뒤가 비쳐 보임). 빛 받는 쪽·그늘 쪽 차이가 크면 길쭉한 방울에 줄무늬처럼 어색한 층이 져서,
  // 스스로 은은히 빛나게 해 색을 고르게 두고 반짝임만 살짝 남김
  const GLUE = new THREE.MeshStandardMaterial({ color: '#b9e4fb', roughness: 0.35, metalness: 0, transparent: true, opacity: 0.58,
    emissive: '#9fd6f2', emissiveIntensity: 0.4, depthWrite: false });
  const CAP = mat('#f2c84a', 0.45);
  const TIP = mat('#f08a3a', 0.45);
  const WEED = mat('#5fae4a', 0.6);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  { // 통: 속에 하늘빛 물풀이 찰랑 차 있고(물풀 높이에 짙은 수면 선) 위는 비어 옅음 · 아래에는 크림빛 상표 띠와 줄 둘 · 밑은 짙은 굽
    const g = new THREE.CylinderGeometry(0.026, 0.028, 0.064, 32, 64).translate(0, 0.034, 0);
    const P = g.getAttribute('position'), col = [], c = new THREE.Color();
    const GL = new THREE.Color('#8fd3ee'), GLD = new THREE.Color('#4fa8d4'), EM = new THREE.Color('#e4f3f8'), LB = new THREE.Color('#fbf3d6'), LS = new THREE.Color('#5a9fd6'), LS2 = new THREE.Color('#f08a3a'), BASE = new THREE.Color('#7fb9d0');
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), a = Math.atan2(P.getX(i), P.getZ(i));
      const lv = 0.0595 + 0.0012 * Math.sin(a * 2 + 0.6); // 물풀 수면 (살짝 출렁)
      if (y < 0.0045) c.copy(BASE);
      else if (y > 0.007 && y < 0.025) { // 상표 띠: 위아래 파랑 줄 · 가운데 주황 가는 줄
        c.copy(LB);
        if (y < 0.0095 || y > 0.0225) c.copy(LS);
        else if (Math.abs(y - 0.016) < 0.0011) c.copy(LS2);
      } else if (y < lv) c.copy(y > lv - 0.0017 ? GLD : GL); // 수면 바로 밑은 짙은 선
      else c.copy(EM);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    add(g, TUBE, core, '통');
  }
  add(new THREE.SphereGeometry(0.026, 20, 10, 0, PI * 2, 0, PI / 2).scale(1, 0.6, 1).translate(0, 0.066, 0), EMPTY, core, '통 어깨');
  { // 물풀 속 공기 방울: 얼굴을 피해 옆·뒤에 몇 개 (통 겉에 살짝 묻혀 비쳐 보이는 듯)
    const BUB = new THREE.MeshBasicMaterial({ color: '#f4fcff' });
    for (const [a, y, r] of [[1.35, 0.045, 0.0022], [1.6, 0.034, 0.0014], [2.4, 0.052, 0.0018], [-1.5, 0.041, 0.002], [-2.2, 0.031, 0.0013], [3.0, 0.044, 0.0016], [-1.25, 0.055, 0.0012]]) {
      const rr = 0.028 - (0.002 * (y - 0.002)) / 0.064 + 0.0002; // 통 겉에 붙임
      const b = add(new THREE.SphereGeometry(r, 10, 8).scale(1, 1, 0.35), BUB, core, '공기 방울', 0);
      b.userData.noOutline = true;
      b.position.set(Math.sin(a) * rr, y, Math.cos(a) * rr);
      b.rotation.y = a;
    }
  }
  C.makeFace({ parent: core, ...BOTTLE }, { eye: 0.024, gap: 0.0125, y: 0.05, mouthY: 0.038, mouthW: 0.015, blush: [0.0175, 0.042, 0.011] });
  const head = new THREE.Group(); // 뚜껑 + 주둥이 (공격 때 앞으로 기울임)
  head.position.set(0, 0.08, 0);
  core.add(head);
  // 뚜껑 밑은 통 어깨 속까지 내려 묻음 (어깨는 위로 갈수록 좁아져서, 밑이 떠 있으면 뚜껑 테두리 윤곽선이 어깨와 어긋나 보임)
  { // 뚜껑: 세로 홈이 판 노란 돌림 뚜껑 (홈은 꼭짓점 색) · 밑동에 짙은 테 · 위 어깨는 둥글게
    const g = new THREE.CylinderGeometry(0.016, 0.0185, 0.021, 36, 6).translate(0, 0.0035, 0);
    const P = g.getAttribute('position'), col = [], c = new THREE.Color(), Y = new THREE.Color('#f2c84a'), YD = new THREE.Color('#d9a82e');
    for (let i = 0; i < P.count; i++) {
      const a = Math.atan2(P.getX(i), P.getZ(i)), y = P.getY(i);
      c.copy(Y);
      if (y > -0.0055 && y < 0.011 && Math.cos(a * 18) > 0.55) c.lerp(YD, 0.7); // 세로 홈
      if (y < -0.004) c.copy(YD);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const CAPV = mat('#ffffff', 0.45);
    CAPV.vertexColors = true;
    add(g, CAPV, head, '뚜껑');
    add(new THREE.SphereGeometry(0.016, 20, 8, 0, PI * 2, 0, PI / 2).scale(1, 0.3, 1).translate(0, 0.014, 0), CAP, head, '뚜껑 어깨', 0.001);
  }
  // 주둥이: 끝이 둥근 주황 바르개 (뾰족한 고깔 대신 끝을 뭉툭하게 · 끝에 물풀이 맺혀 반짝)
  add(new THREE.CylinderGeometry(0.0036, 0.0072, 0.018, 16).translate(0, 0.024, 0), TIP, head, '주둥이');
  add(new THREE.SphereGeometry(0.0037, 14, 10).scale(1, 0.8, 1).translate(0, 0.033, 0), TIP, head, '주둥이 끝', 0.0008);
  { const d = add(new THREE.SphereGeometry(0.0021, 10, 8).scale(1, 0.75, 1).translate(0.0012, 0.0358, 0.0012), GLUE, head, '맺힌 물풀', 0); d.userData.noOutline = true; }
  // 수초: 바닥에서 뿌리내린 덩굴 셋이 통을 서로 엇갈리며 감아 오르고(얼굴은 비워 둠), 끝은 어깨 위로 빠져나와 너풀거린다
  const WEED2 = mat('#3f8f3a', 0.6);
  const leafGeo = sph(1, 10, 6).scale(0.0026, 0.0075, 0.0011).translate(0, 0.006, 0); // 길쭉한 수초 잎 (밑동이 줄기에 붙음)
  const R = 0.0292; // 통 겉 바로 바깥
  const onTube = (phi, y, out = 0) => { // phi 0 이 얼굴 쪽(+z) · 어깨 위로 갈수록 통이 좁아지는 것을 따라감
    const r = (y > 0.066 ? Math.sqrt(Math.max(0, 1 - ((y - 0.066) / 0.0165) ** 2)) * 0.026 + 0.0035 : y > 0.064 ? R - 0.001 : R + (0.002 * (0.034 - y)) / 0.064) + out;
    return new THREE.Vector3(Math.sin(phi) * r, y, Math.cos(phi) * r);
  };
  // 줄기 셋의 지나는 자리 [각, 높이] (각 0 = 얼굴 쪽). 하나는 왼쪽으로, 하나는 오른쪽으로, 하나는 뒤에서 갈팡질팡 감아 올라
  // 서로 불규칙하게 엇갈린다. 얼굴(앞 ±0.9, 높이 0.03~0.062) 앞은 그 높이에서 안 지나가게 잡음
  const STRANDS = [
    { thick: 0.0019, way: [[-2.4, 0.003], [-1.2, 0.013], [0.3, 0.022], [1.5, 0.034], [2.6, 0.048], [3.7, 0.058], [4.5, 0.068], [5.0, 0.075]] },
    { thick: 0.0016, way: [[2.2, 0.003], [1.0, 0.01], [-0.4, 0.024], [-1.4, 0.033], [-2.5, 0.043], [-3.4, 0.06], [-4.4, 0.068], [-4.9, 0.075]] },
    { thick: 0.0015, way: [[3.1, 0.003], [3.9, 0.016], [4.6, 0.028], [4.0, 0.041], [2.9, 0.05], [2.3, 0.063], [2.9, 0.071], [3.3, 0.076]] },
  ];
  const ROOT = 3.0; // 세 줄기가 함께 갈라져 나오는 포기 자리 (뒤쪽 밑)
  { // 포기 밑동: 줄기들이 모이는 매듭
    const knot = add(sph(0.0036, 12, 8), WEED2, core, '수초 포기', 0.0008);
    knot.position.copy(onTube(ROOT, 0.004, 0.0028));
    knot.scale.set(1.3, 0.9, 1);
  }
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const leaves = []; // 끝에서 너풀거리는 잎 묶음
  STRANDS.forEach(({ thick, way }, k) => {
    const hasTip = true;
    // 세 줄기 밑동은 뒤쪽 한 포기(ROOT)에서 함께 갈라져 나옴 → 따로 잘린 끝이 없음
    const r0 = ROOT + Math.round((way[0][0] - ROOT) / (PI * 2)) * PI * 2; // 이 줄기 각도 쪽으로 맞춘 포기 자리
    const path2 = new THREE.CatmullRomCurve3([[r0, 0.004], ...way].map(([ph, y]) => new THREE.Vector3(ph, y, 0)));
    const pts = [];
    for (let n = 0; n <= 48; n++) { // 지나는 자리를 매끈히 잇고 · 통 겉에서 살짝 들뜨락 붙으락
      const f = n / 48, q = path2.getPoint(f);
      // 통 외곽선(겉에서 0.002 두께) 밖으로 줄기가 다 나와야 둘레 가장자리에서 외곽선에 먹혀 끊겨 보이지 않음
      pts.push(onTube(q.x, q.y, thick + 0.0005 + 0.0004 * Math.sin(f * 23 + k * 3) ** 2));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 80, thick, 6);
    { // 끝으로 갈수록 가늘게
      const P = tube.getAttribute('position'), c = new THREE.Vector3(), v = new THREE.Vector3();
      for (let ii = 0; ii <= 80; ii++) {
        curve.getPointAt(ii / 80, c);
        const taper = 1 - 0.55 * (ii / 80);
        for (let jj = 0; jj <= 6; jj++) { const q = ii * 7 + jj; v.fromBufferAttribute(P, q).sub(c).multiplyScalar(taper).add(c); P.setXYZ(q, v.x, v.y, v.z); }
      }
      tube.computeVertexNormals();
    }
    add(tube, k % 2 ? WEED2 : WEED, core, '수초 줄기', 0.0008);
    const NL = 4 + Math.round(rnd() * 3);
    for (let n = 1; n <= NL; n++) { // 잎은 자리·크기·기울기를 조금씩 다르게
      const f = Math.min(0.95, (n - 0.5 + (rnd() - 0.5) * 0.6) / NL), p = curve.getPointAt(f), t = curve.getTangentAt(f);
      const out = new THREE.Vector3(p.x, 0, p.z).normalize();
      const lf = add(leafGeo, rnd() < 0.5 ? WEED : WEED2, core, '수초 잎', 0.0007);
      lf.position.copy(p);
      lf.scale.setScalar(0.65 + rnd() * 0.6);
      const side = new THREE.Vector3().crossVectors(out, t).normalize().multiplyScalar(rnd() < 0.5 ? 1 : -1);
      const up = t.clone().multiplyScalar(0.3 + rnd() * 0.5).add(side).add(new THREE.Vector3(0, 0.3 + rnd() * 0.6, 0)).add(out.clone().multiplyScalar(0.15)).normalize();
      lf.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
      lf.rotateY((rnd() - 0.5) * 0.8);
    }
    if (hasTip) { // 끝: 어깨 위로 빠져나와 고개를 든 잎 셋
      const tip = new THREE.Group();
      tip.position.copy(curve.getPointAt(1));
      tip.rotation.y = way[way.length - 1][0];
      core.add(tip);
      const sway = new THREE.Group();
      tip.add(sway);
      for (const [rz, s] of [[-0.5, 1.1], [0.15, 1.35], [0.7, 0.9]].slice(0, k === 2 ? 2 : 3)) {
        const lf = add(leafGeo, WEED, sway, '수초 잎', 0.0007);
        lf.scale.setScalar(s);
        lf.rotation.set(0.25, 0, rz);
      }
      leaves.push(sway);
    }
  });
  // 스킬 때 주둥이 끝에 맺히는 끈적 풀 덩어리 (주둥이에 붙은 채 커짐)
  // 물풀 덩이: 뾰족한 데 없이 매끈한 액체 방울, 무게로 아래가 살짝 처져 퍼짐
  const goo = (r, k = 0) => {
    const g = new THREE.SphereGeometry(r, 16, 12), P = g.getAttribute('position'), v = new THREE.Vector3();
    for (let n = 0; n < P.count; n++) {
      v.fromBufferAttribute(P, n);
      const d = v.clone().normalize();
      const lump = 1 + 0.05 * Math.sin(d.x * 3.1 + k) * Math.cos(d.z * 2.7 - k); // 액체라 거의 매끈 (살짝만 출렁)
      v.multiplyScalar(lump);
      v.y *= v.y < 0 ? 0.7 : 0.85; // 밑은 처져 납작
      if (v.y < 0) { v.x *= 1.12; v.z *= 1.12; }
      P.setXYZ(n, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  };
  // 주둥이와 덩이를 잇는 늘어진 풀 끈 (위로 갈수록 가늘다가 덩이에 닿으며 다시 굵어짐)
  const strand = (len, r) => new THREE.LatheGeometry([[r * 1.3, 0], [r * 0.7, len * 0.3], [r * 0.5, len * 0.6], [r * 0.9, len * 0.9], [r * 1.4, len]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
  // 스킬 때 주둥이 끝에 맺혀 부푸는 풀 덩이 (끈으로 주둥이에 붙어 말랑 출렁)
  const gobPivot = new THREE.Group();
  gobPivot.position.set(0, 0.034, 0);
  head.add(gobPivot);
  add(strand(0.01, 0.0034), GLUE, gobPivot, '풀 끈', 0.0006);
  const gob = add(goo(0.016, 1.3).translate(0, 0.024, 0), GLUE, gobPivot, '풀 덩어리', 0.0008);
  gobPivot.visible = false;
  // 꾹 누를 때 주둥이에서 몽글 솟아 옆으로 축 처지는 풀
  const oozePivot = new THREE.Group();
  oozePivot.position.set(0, 0.034, 0);
  head.add(oozePivot);
  const oozeStr = add(strand(1, 0.0022), GLUE, oozePivot, '풀 끈', 0.0005);
  const oozeBlob = add(goo(0.009, 0.4), GLUE, oozePivot, '나오는 풀', 0.0007);
  oozePivot.visible = false;

  hooks.lie = 0.028;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.07, 0.02];
  hooks.breath = 2.6;
  // ── 물풀 액체 방울: 떨어지며 길쭉하게 늘어나고, 바닥에 닿으면 철퍽 퍼져 웅덩이가 됐다가 스며 사라짐 ──
  // 날아가는 물풀 방울: 앞(-y)은 둥근 머리, 뒤(+y)로 가늘게 끌리는 꼬리 (꼬리 끝도 뭉툭하게 둥글림)
  const dropG = (() => {
    const r = 0.0068, L = 0.022, pts = [];
    for (let i = 0; i <= 8; i++) { const a = PI - (i / 8) * (PI / 2); pts.push(new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r)); } // 머리 반구
    for (let i = 1; i <= 14; i++) { const f = i / 14; pts.push(new THREE.Vector2(Math.max(0.0007, r * Math.pow(1 - f, 1.6) + 0.0007 * f), f * L)); } // 꼬리
    pts.push(new THREE.Vector2(0, L + 0.0007));
    return new THREE.LatheGeometry(pts, 20);
  })();
  const puddleG = new THREE.CircleGeometry(1, 20).rotateX(-PI / 2);
  // 웅덩이 재질: 바닥과 거의 같은 높이라 깊이 다툼에 져서 사라지지 않게 앞으로 당겨 그림
  const POOL = GLUE.clone();
  POOL.polygonOffset = true;
  POOL.polygonOffsetFactor = -4;
  POOL.polygonOffsetUnits = -4;
  POOL.opacity = 0.35; // 바닥 웅덩이는 더 맑게
  const drops = [];
  const kk = () => (C.fx.parent === C.root ? 1 : C.root.scale.x);
  const floorAt = () => (C.fx.parent === C.root ? 0 : C.root.position.y);
  const UP = new THREE.Vector3(0, 1, 0);
  const liquid = (pos, v, size = 1) => {
    const m = new THREE.Mesh(dropG, GLUE);
    m.castShadow = false;
    m.position.copy(pos);
    C.fx.add(m);
    drops.push({ m, v: v.clone().multiplyScalar(kk()), size: size * kk(), age: 0, pool: null });
  };
  const splash = (obj, y, n, speed = 0.25, size = 1) => { // 사방으로 찰박 튀는 물풀
    const c = C.at(obj, 0, y, 0);
    for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, sp = speed * (0.5 + Math.random() * 0.6); liquid(c, new THREE.Vector3(Math.cos(a) * sp, 0.35 + Math.random() * 0.3, Math.sin(a) * sp), size * (0.6 + Math.random() * 0.6)); }
  };
  let lastT = null;
  const stepDrops = (t) => {
    const dt = lastT === null ? 0 : Math.min(0.05, Math.max(0, t - lastT));
    lastT = t;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i], m = d.m;
      d.age += dt;
      if (d.pool === null) { // (0 도 웅덩이라 !d.pool 로 보면 안 됨)
        d.v.y -= 1.6 * kk() * dt;
        m.position.addScaledVector(d.v, dt);
        const sp = d.v.length() / kk();
        m.quaternion.setFromUnitVectors(UP, d.v.clone().normalize().negate()); // 떨어지는 쪽으로 길쭉
        const st = Math.min(1.6, sp * 2.2); // 빠를수록 꼬리가 길게 끌리고 몸은 가늘어짐 (느려지면 둥글게 뭉침)
        m.scale.set(d.size / (1 + st * 0.25), d.size * (0.35 + st), d.size / (1 + st * 0.25));
        if (m.position.y < floorAt() + 0.001 * kk() || d.age > 2) { // 철퍽 → 웅덩이
          m.geometry = puddleG;
          m.material = POOL;
          m.renderOrder = 2;
          m.quaternion.identity();
          m.position.y = floorAt() + 0.0025 * kk() + (drops.length % 8) * 0.0001 * kk(); // 땅보다 살짝 위
          d.pool = 0;
          m.scale.setScalar(1e-4); // 바뀐 첫 그림에서 반지름 1짜리 원판이 화면을 덮지 않게
          continue;
        }
      } else {
        d.pool += dt;
        const r = d.size * 0.013 * (1 - Math.exp(-d.pool * 9)) * (1 + 0.15 * Math.sin(d.pool * 30) * Math.exp(-d.pool * 6)); // 퍼지며 찰랑
        const fade = d.pool > 1.8 ? Math.max(0, 1 - (d.pool - 1.8) / 0.6) : 1; // 스며 사라짐
        m.scale.set(Math.max(1e-4, r * fade), 1, Math.max(1e-4, r * (0.85 + 0.15 * fade)));
        if (fade <= 0) { C.fx.remove(m); drops.splice(i, 1); }
      }
    }
  };
  hooks.hitFx = () => splash(core, 0.06, 7, 0.22, 1.1);
  hooks.dieFx = () => { splash(core, 0.05, 14, 0.3, 1.4); C.chips(leafGeo, [WEED, WEED2], core, 0.05, 4); };

  hooks.pose = (P, { state, u, t, once }) => {
    stepDrops(t);
    P.tilt = 0; P.sway = Math.sin(t * 1.8); P.gob = 0; P.ooze = 0; P.oozeS = 1; // 머리(뚜껑) 앞으로 기울임 · 잎 너풀 · 주둥이 끝 풀 덩어리 크기
    if (state === 'idle') {
      // 가끔 몸을 좌우로 비틀어 속 물풀을 찰랑 · 잎이 살랑 · 방울 하나가 주둥이에 맺혔다 똑
      const c = t % 6;
      if (c > 3.8 && c < 4.9) { const k = seg(c, 3.8, 4.9); P.ry = 0.28 * Math.sin(k * PI * 3) * (1 - k); P.sway += 2 * Math.sin(k * PI); }
      if (c > 5.2 && once(`dp${Math.floor(t / 6)}`, 0)) liquid(C.at(head, 0, 0.037, 0), new THREE.Vector3(0.03, 0.05, 0.02), 0.6);
      return true;
    }
    if (state === 'walk') {
      const f = (u * 2.2) % 1;
      P.y = Math.abs(Math.sin(f * PI)) * 0.012;
      P.rz = Math.sin(u * 2.2 * PI) * 0.12; // 바닥 모서리를 짚고 뒤뚱 (모서리 들어올림은 apply 에서)
      P.sway = Math.sin(u * 9);
      if (f < 0.12) { P.sy *= 1 - 0.08; P.sxz *= 1.05; }
      return true;
    }
    if (state === 'squeeze') {
      // 꾹 · 꾹 · 꾹 눌릴 때마다 주둥이에서 풀 방울 퐁
      for (const [a, b] of [[0.2, 0.6], [0.8, 1.2], [1.4, 1.8]]) {
        if (u > a && u < b) { const k = Math.sin(seg(u, a, b) * PI); P.sy *= 1 - 0.18 * k; P.sxz *= 1 + 0.1 * k; P.eyes = 'squint'; P.mouth = 'o'; }
      }
      // 눌릴 때 주둥이 끝에서 풀이 몽글 솟아 늘어졌다가 → 톡 떨어져 나가 방울로 퐁
      for (const [i, [a, b]] of [[0.2, 0.6], [0.8, 1.2], [1.4, 1.8]].entries()) {
        if (u > a && u < b) { const k = seg(u, a, b); P.ooze = Math.sin(Math.min(1, k / 0.7) * PI * 0.5) * (k < 0.8 ? 1 : 0); P.oozeS = 1 + 0.6 * k; }
        if (once(`drop${i}`, a + (b - a) * 0.8)) { // 처진 방울이 똑 떨어져 통 옆으로 주르륵
          const side = C.at(head, 1, 0, 0).sub(C.at(head, 0, 0, 0)).setY(0).normalize(); // 효과 좌표 기준 옆쪽
          liquid(C.at(head, 0, 0.05, 0), side.clone().multiplyScalar(0.12).add(new THREE.Vector3((i - 1) * 0.04, 0.12, 0)), 1.8);
          for (let n = 0; n < 6; n++) { // 꾹! 하고 주둥이에서 풀이 분수처럼 퓻 솟아 사방으로 흩뿌려짐
            const a = Math.random() * PI * 2, sp = 0.08 + Math.random() * 0.12;
            liquid(C.at(head, 0, 0.04, 0), new THREE.Vector3(Math.cos(a) * sp, 0.45 + Math.random() * 0.25, Math.sin(a) * sp), 0.7 + Math.random() * 0.6);
          }
        }
        // 눌려 있는 동안 주둥이에서 풀이 주르륵 계속 흘러 넘침
        if (u > a + 0.05 && u < b - 0.05 && Math.floor(u * 25) !== Math.floor((u - 0.016) * 25)) {
          const a2 = Math.random() * PI * 2;
          liquid(C.at(head, 0, 0.04, 0), new THREE.Vector3(Math.cos(a2) * 0.06, 0.1 + Math.random() * 0.08, Math.sin(a2) * 0.06), 0.6 + Math.random() * 0.4);
        }
      }
      if (u > 1.9) P.eyes = 'happy';
      return true;
    }
    if (state === 'attack') {
      // 뒤로 젖혔다 → 주둥이를 앞으로 확 숙이며 찍(0.47초에 닿음) → 바르르 → 제자리
      const lean = smooth(seg(u, 0, 0.27));
      const shot = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.75, 1.1));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.rx = (-0.25 * lean + 0.6 * smooth(shot)) * (1 - back);
      P.tilt = 0.5 * smooth(shot) * (1 - back);
      P.gob = 0.45 * lean * (u < 0.47 ? 1 : 0); // 젖힐 때 주둥이 끝에 풀이 몽글 모였다가 찍! 할 때 뿜어짐
      P.sy *= 1 - 0.12 * smooth(shot) * (1 - back);
      if (once('shot', 0.47)) { const f = C.forward(); for (let n = 0; n < 8; n++) liquid(C.at(head, 0, 0.035, 0), f.clone().multiplyScalar(0.35 + n * 0.08).add(new THREE.Vector3((Math.random() - 0.5) * 0.1, 0.15 + Math.random() * 0.1, 0)), 1 + Math.random() * 0.4); }
      if (u >= 0.47 && u < 0.75) P.rz = Math.sin(u * 60) * 0.05;
      return true;
    }
    if (state === 'skill') {
      // 끈적 풀: 몸을 뒤로 젖히며 주둥이 끝에 풀 덩어리를 부풀려 모음 (바르르) → 닿는 순간(1.1초) 앞으로 휙 숙이며 덩어리를 던짐
      // → 앞뒤로 출렁이며 제자리
      const HIT = 1.1;
      const lean = smooth(seg(u, 0, 0.7));
      const fling = smooth(seg(u, HIT - 0.12, HIT)); // 닿기 직전에 휙 숙이기 시작해 닿는 순간 다 숙임
      const back = smooth(seg(u, HIT + 0.2, HIT + 0.6));
      const sh = smooth(seg(u, 0.6, 0.8)) * (u < HIT - 0.12 ? 1 : 0);
      P.eyes = u < HIT ? 'squint' : 'angry';
      P.mouth = u < HIT ? 'o' : 'grit';
      P.rx = lerp(-0.28 * lean, 0.5, fling) * (1 - back) + 0.12 * wobble(Math.max(0, u - HIT - 0.4), 5, 12) * (u > HIT + 0.4 ? 1 : 0);
      P.tilt = lerp(-0.25 * lean, 0.55, fling) * (1 - back);
      P.rz = Math.sin(u * 52) * 0.03 * sh;
      P.sway += 1.5 * fling * (1 - back); // 던질 때 잎이 휙
      P.gob = u < HIT ? smooth(seg(u, 0.15, HIT - 0.15)) * (1 + 0.06 * Math.sin(u * 30) * sh) : 0;
      // 덩이가 커지는 동안 무게를 못 이긴 풀이 똑똑 흘러내림
      for (const [i, at] of [0.55, 0.75, 0.92].entries()) if (once(`ooze${i}`, at)) liquid(C.at(head, 0, 0.05, 0), new THREE.Vector3((Math.random() - 0.5) * 0.08, 0.02, (Math.random() - 0.5) * 0.08), 0.7);
      if (once('throw', HIT)) {
        const f = C.forward();
        liquid(C.at(head, 0, 0.05, 0), f.clone().multiplyScalar(0.55).add(new THREE.Vector3(0, 0.3, 0)), 2.6); // 큰 풀 덩이 철퍽
        liquid(C.at(head, 0, 0.05, 0), f.clone().multiplyScalar(0.42).add(new THREE.Vector3(0, 0.36, 0)), 1.8);
        splash(head, 0.04, 8, 0.25, 1.1); // 찰박 튀는 풀
      }
      return true;
    }
    if (state === 'die' && once('leak', 0.58)) { // 옆으로 쿵 넘어지면 주둥이에서 물풀이 주르륵 흘러 웅덩이
      for (let n = 0; n < 4; n++) liquid(C.at(head, 0, 0.036, 0), new THREE.Vector3((Math.random() - 0.5) * 0.05, 0.03, (Math.random() - 0.5) * 0.05), 1.2 + n * 0.25);
    }
    return false;
  };

  hooks.apply = (P) => {
    // 통이 기울면 바닥 가운데가 아니라 바닥 모서리를 짚도록 몸을 들어 올림 (모서리가 땅에 파묻히지 않게) · 쓰러질 땐 hooks.lie 가 맡음
    if (P.limp < 0.01) C.body.position.y += 0.027 * P.show * Math.max(Math.abs(Math.sin(P.rx)), Math.abs(Math.sin(P.rz)));
    head.rotation.x = P.tilt;
    gobPivot.visible = P.gob > 0.02;
    gobPivot.scale.set(Math.max(0.001, P.gob), Math.max(0.001, P.gob * (1 + 0.15 * Math.sin(P.sway * 3))), Math.max(0.001, P.gob)); // 말랑 출렁
    oozePivot.visible = P.ooze > 0.02;
    { // 솟을수록 끈이 늘어나고, 무거워진 덩이가 옆으로 축 처짐
      const L = 0.005 + 0.012 * P.ooze * P.oozeS;
      oozeStr.scale.set(1, L, 1);
      oozeBlob.position.set(0, L + 0.004, 0);
      oozeBlob.scale.setScalar(Math.max(0.001, 0.4 + 0.7 * P.ooze));
      oozePivot.rotation.z = 0.9 * P.ooze * (P.oozeS - 1);
    }
    leaves.forEach((g, i) => { g.rotation.x = 0.2 * Math.sin(P.sway + i * 1.7) + 0.6 * P.limp; g.rotation.z = 0.12 * Math.sin(P.sway * 0.8 + i); }); // 끝 잎 너풀
  };

  return C.api;
}
