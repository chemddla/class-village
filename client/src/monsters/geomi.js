// 테이프 거미: 안개 늪 안개 수렁(Lv35~)의 투명 테이프 거미(학용품). 늘 둘이 함께 다닌다
// 생김새: 뒤쪽 배가 테이프 한 통 (옆으로 누운 바퀴처럼 세워짐 · 옆면에 겹겹이 감긴 결과 갇힌 공기 방울 · 누런 종이 심 · 가운데 구멍)
//   앞쪽 머리는 둥근 잿빛 파랑 (큰 눈 둘) · 다리 여덟은 머리 옆에서 나와 무릎에서 꺾임
//   통 아래 뒤에서 테이프 한 줄이 풀려 땅에 끌림 (거미줄 대신) · 풀려 나오는 자리에 은빛 커터 톱니 · 줄 끝에 빨간 손잡이 띠
// 특기: 통이 바퀴처럼 굴러 테이프를 길게 풀었다가 커터로 똑 · 공격: 앞다리 둘을 쳐들었다가 콱 내리찍기 (0.47초에 닿음)
// 스킬: 입에서 앞쪽 부채꼴로 테이프 줄을 촥 (1.0초)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, bounce } from './forestkit.js';
import { canvasTexture } from '../villager/textures.js';

export const GEOMI_MOTIONS = {
  walk: { label: '걷기 (사사삭)', loop: true },
  spin: { label: '테이프 풀기', dur: 2.6 },
  attack: { label: '공격 (앞다리 콱)', dur: 1.4 },
  skill: { label: '스킬 (칭칭 테이프)', dur: 2.2 }, // 닿는 순간 1.0초 (monskill.js SKILL_HIT) 앞쪽 부채꼴로 테이프 줄을 촥
};

const TOP = 0.11;
// 테이프 통 (배): 가운데 높이 · 앞뒤 자리 · 바깥 반지름 · 종이 심 반지름 · 구멍 반지름 · 폭(옆으로)
const ROLL = { y: 0.053, z: -0.028, R: 0.038, rc: 0.021, rh: 0.0175, w: 0.036 };
// 머리: 몸 묶음 안 자리와 타원 반지름
const HEAD_AT = [0, 0.04, 0.03];
const HEAD = { c: [0, 0, 0], r: [0.025, 0.021, 0.022] };
const THIGH = -0.8; // 허벅지가 위로 들린 각 (무릎이 몸보다 높게)

// 테이프 옆면 그림: 겹겹이 감긴 결 (진하고 옅은 고리가 번갈아) + 바깥 테두리 반짝 + 갇힌 공기 방울 (통이 구르면 방울이 돌아 보임)
const sideTex = () => canvasTexture('geomiTapeSide', 128, 128, (g, w, h) => {
  const cx = w / 2, cy = h / 2, R = w / 2;
  const inner = R * (ROLL.rc / ROLL.R);
  g.fillStyle = '#e9d898';
  g.fillRect(0, 0, w, h);
  for (let r = inner; r < R; r += 2.2) {
    const k = (r - inner) / (R - inner);
    const dark = (r * 7) % 3 < 1;
    g.strokeStyle = dark ? `rgba(${Math.round(160 + 30 * k)}, ${Math.round(132 + 30 * k)}, 64, 0.55)` : 'rgba(255, 246, 210, 0.45)';
    g.lineWidth = 1;
    g.beginPath(); g.arc(cx, cy, r, 0, PI * 2); g.stroke();
  }
  // 바깥쪽 몇 겹은 더 맑게 (새 테이프 쪽)
  g.strokeStyle = 'rgba(255, 250, 225, 0.75)';
  g.lineWidth = 3;
  g.beginPath(); g.arc(cx, cy, R - 3, 0, PI * 2); g.stroke();
  // 공기 방울
  g.fillStyle = 'rgba(255, 255, 240, 0.85)';
  for (const [a, rr, s] of [[0.4, 0.78, 3.2], [2.3, 0.62, 2.4], [3.9, 0.86, 2.8], [5.1, 0.7, 2]]) {
    g.beginPath(); g.ellipse(cx + Math.cos(a) * R * rr, cy + Math.sin(a) * R * rr, s * 1.6, s, a + PI / 2, 0, PI * 2); g.fill();
  }
});

export function createGeomi({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '테이프 거미', motions: GEOMI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const TAPE = mat('#eedd9e', 0.18); // 테이프 바깥 둘레: 누런 빛 도는 맑은 테이프, 반들반들
  const SIDE = new THREE.MeshStandardMaterial({ map: sideTex(), roughness: 0.25 });
  const KRAFT = mat('#c99d66', 0.85); // 종이 심
  const KRAFT_IN = mat('#8f6a42', 0.9); // 심 안쪽 (그늘)
  const SKIN = mat('#8394b4', 0.6); // 머리: 잿빛 파랑
  const SKIN_D = mat('#66779a', 0.65);
  const LEG = mat('#424759', 0.55);
  const METAL = mat('#c9ced8', 0.3); // 커터 톱니
  const TAB = mat('#e0574a', 0.6); // 테이프 끝 손잡이 띠
  const CLEAR = new THREE.MeshStandardMaterial({ color: '#f6e7b0', roughness: 0.1, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
  const SHINE = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 });
  const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);

  // ── 테이프 통 (배): 축이 옆(x)을 향해 앞뒤로 구르는 바퀴 모양 ──
  const roll = new THREE.Group();
  roll.position.set(0, ROLL.y, ROLL.z);
  core.add(roll);
  const axisX = (g) => g.rotateZ(PI / 2);
  add(axisX(new THREE.CylinderGeometry(ROLL.R, ROLL.R, ROLL.w, 40, 1, true)), TAPE, roll, '테이프');
  for (const s of [-1, 1]) {
    // 옆면: 감긴 결이 보이는 고리 (바깥 둘레 ~ 종이 심)
    const face = add(new THREE.RingGeometry(ROLL.rc, ROLL.R, 40, 1), SIDE, roll, '테이프 옆면', 0);
    face.rotation.y = s * PI / 2;
    face.position.x = s * ROLL.w / 2;
    // 옆면 UV 를 고리 가운데 기준으로 (RingGeometry 는 바깥 반지름에 맞춰 0~1)
    // 종이 심 테두리
    const rim = add(new THREE.RingGeometry(ROLL.rh, ROLL.rc, 32, 1), KRAFT, roll, '종이 심', 0);
    rim.rotation.y = s * PI / 2;
    rim.position.x = s * (ROLL.w / 2 + 0.0008);
  }
  add(axisX(new THREE.CylinderGeometry(ROLL.rh, ROLL.rh, ROLL.w + 0.0016, 28, 1, true)), new THREE.MeshStandardMaterial({ color: '#8f6a42', roughness: 0.9, side: THREE.BackSide }), roll, '심 안쪽', 0);
  // 둘레 반짝임: 위쪽에 하얀 줄 두 가닥
  for (const [a, wd] of [[0.55, 0.0035], [0.75, 0.0016]]) {
    const m = add(axisX(new THREE.CylinderGeometry(ROLL.R + 0.0004, ROLL.R + 0.0004, ROLL.w * 0.8, 24, 1, true, a, wd / ROLL.R * 3)), SHINE, roll, '반짝', 0);
    m.renderOrder = 2;
  }

  // ── 풀린 테이프 줄: 통 아래 뒤에서 나와 땅에 끌림 (몸 묶음 기준, 통이 돌아도 제자리) ──
  const RIB_N = 18, RIB_W = ROLL.w * 0.86;
  const ribGeo = new THREE.BufferGeometry();
  const ribPos = new Float32Array((RIB_N + 1) * 2 * 3);
  ribGeo.setAttribute('position', new THREE.BufferAttribute(ribPos, 3));
  const ribIdx = [];
  for (let i = 0; i < RIB_N; i++) { const a = i * 2; ribIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  ribGeo.setIndex(ribIdx);
  const ribbon = add(ribGeo, CLEAR, core, '테이프 줄', 0);
  ribbon.castShadow = false;
  ribbon.renderOrder = 3;
  ribbon.frustumCulled = false;
  const tab = add(new THREE.BoxGeometry(RIB_W * 0.5, 0.0015, 0.008), TAB, core, '손잡이 띠', 0.001);
  const pt = new THREE.Vector3(), nx = new THREE.Vector3();
  // len: 땅에 끌리는 길이 (m) · flap: 끝이 나풀거리는 정도 · t: 시간
  function setRibbon(len, flap, t) {
    const a0 = 0.5; // 통 뒤 아래에서 풀려 나오는 자리 (아래에서 뒤로 잰 각)
    const sx = 0, sy = ROLL.y - ROLL.R * Math.cos(a0), sz = ROLL.z - ROLL.R * Math.sin(a0);
    const gy = 0.0015, drop = sz - 0.012;
    const total = 1;
    for (let i = 0; i <= RIB_N; i++) {
      const s = (i / RIB_N) * total;
      if (s < 0.35) { // 내려오는 휜 부분 (2차 곡선)
        const q = s / 0.35;
        const cy = gy, cz = sz - 0.002;
        pt.set(sx, (1 - q) ** 2 * sy + 2 * (1 - q) * q * cy + q * q * gy, (1 - q) ** 2 * sz + 2 * (1 - q) * q * cz + q * q * drop);
      } else { // 땅에 끌리는 부분: 끝으로 갈수록 살짝 들리고 나풀
        const q = (s - 0.35) / 0.65;
        const lift = q * q * (0.006 + flap * 0.012 * (0.6 + 0.4 * Math.sin(t * 9 + q * 5)));
        pt.set(Math.sin(q * 3 + t * 1.3) * 0.004 * q, gy + lift, drop - len * q);
      }
      const roll2 = 0.25 * Math.sin(i * 0.4 + t * 2) * (i / RIB_N); // 띠가 살짝 비틀림
      nx.set(Math.cos(roll2), Math.sin(roll2), 0).multiplyScalar(RIB_W / 2);
      ribPos.set([pt.x - nx.x, pt.y - nx.y, pt.z, pt.x + nx.x, pt.y + nx.y, pt.z], i * 6);
    }
    ribGeo.attributes.position.needsUpdate = true;
    ribGeo.computeVertexNormals();
    ribGeo.computeBoundingSphere();
    tab.position.set(pt.x, pt.y + 0.0008, pt.z - 0.002);
  }

  // ── 머리 ──
  const head = new THREE.Group();
  head.position.set(...HEAD_AT);
  core.add(head);
  add(sph(1, 22, 16).scale(...HEAD.r), SKIN, head, '머리');
  // 배와 머리 잇는 잘록한 허리
  add(sph(0.012, 12, 8).scale(1, 0.85, 1.2).translate(0, 0.006, -0.024), SKIN_D, head, '허리');
  const shape = { parent: head, ...HEAD };
  C.makeFace(shape, { eye: 0.0125, gap: 0.0088, y: 0.002, mouthY: -0.009, mouthW: 0.009, blush: [0.0155, -0.005, 0.008], sclera: 1.45 });
  // 테이프 커터 톱니: 진짜 테이프 받침처럼 테이프가 풀려 나오는 통 뒤 아래에 (통이 굴러도 제자리 · 몸 묶음에 붙임)
  // 은빛 띠가 통 폭만큼 가로로 놓이고, 뾰족한 이 아홉이 바깥(뒤 아래)을 봄
  const CUT_A = 0.5; // setRibbon 의 a0 와 같은 자리
  const cutter = new THREE.Group();
  cutter.position.set(0, ROLL.y - (ROLL.R + 0.004) * Math.cos(CUT_A), ROLL.z - (ROLL.R + 0.004) * Math.sin(CUT_A));
  cutter.rotation.x = CUT_A; // 이가 통 바깥쪽을 향하게
  core.add(cutter);
  add(new THREE.BoxGeometry(ROLL.w * 0.92, 0.003, 0.0065), METAL, cutter, '커터', 0.0008);
  for (const s of [-1, 1]) { // 양 끝을 통 옆에 잇는 작은 받침
    const arm = add(new THREE.BoxGeometry(0.0022, 0.0085, 0.0045), METAL, cutter, '커터 받침', 0.0006);
    arm.position.set(s * ROLL.w * 0.47, 0.004, 0);
  }
  for (let i = 0; i < 9; i++) {
    const th = add(new THREE.ConeGeometry(0.0017, 0.0036, 4).rotateX(PI), METAL, cutter, '커터 이', 0.0005);
    th.position.set(-ROLL.w * 0.42 + i * (ROLL.w * 0.84 / 8), -0.0032, 0);
  }

  // ── 다리 여덟: 머리 옆에서 바깥·위로 올라갔다가 무릎에서 꺾여 땅을 짚음 ──
  const legs = [];
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const hip = new THREE.Group();
      hip.position.set(HEAD_AT[0] + s * 0.018, HEAD_AT[1] - 0.004, HEAD_AT[2] + 0.012 - k * 0.011);
      hip.rotation.y = s * (PI / 2 - 0.75 + k * 0.42);
      core.add(hip);
      add(sph(0.0042, 10, 8), SKIN_D, hip, '다리 뿌리', 0.001);
      const thigh = new THREE.Group();
      hip.add(thigh);
      thigh.rotation.x = THIGH;
      const tl = 0.046 - Math.abs(k - 1.5) * 0.002;
      add(new THREE.CylinderGeometry(0.0028, 0.0034, tl, 8).rotateX(PI / 2).translate(0, 0, tl / 2), LEG, thigh, '다리', 0.0012);
      const knee = new THREE.Group();
      knee.position.z = tl;
      thigh.add(knee);
      add(sph(0.0039, 10, 8), SKIN, knee, '무릎', 0.001);
      const sl = 0.076 - Math.abs(k - 1.5) * 0.003;
      // 무릎 각: 발끝(공 가운데)이 땅 높이에 딱 닿게 (무릎 높이에서 정강이로 내려옴)
      const kneeY = hip.position.y + Math.sin(-THIGH) * tl;
      const kneeA = Math.asin(Math.min(1, kneeY / sl)) - THIGH;
      knee.rotation.x = kneeA;
      add(new THREE.CylinderGeometry(0.0017, 0.0028, sl, 8).rotateX(PI / 2).translate(0, 0, sl / 2), LEG, knee, '다리', 0.0012);
      add(sph(0.0022, 8, 6).translate(0, 0, sl), LEG, knee, '발끝', 0.0008);
      legs.push({ hip, thigh, knee, s, k, base: hip.rotation.y, kneeA });
    }
  }

  // ── 스킬 때 입에서 앞쪽 부채꼴로 뿜는 테이프 줄 다섯 (평소엔 숨김) ──
  const fan = new THREE.Group();
  fan.position.set(0, HEAD_AT[1] - 0.016, HEAD_AT[2] + 0.02);
  fan.visible = false;
  core.add(fan);
  const FAN_MAT = CLEAR.clone();
  const rays = [-0.5, -0.25, 0, 0.25, 0.5].map((a, i) => {
    const g = new THREE.Group();
    g.rotation.y = a;
    fan.add(g);
    const m = add(new THREE.PlaneGeometry(0.013, 1).translate(0, 0.5, 0).rotateX(PI / 2), FAN_MAT, g, '테이프 줄', 0);
    m.rotation.z = i % 2 ? 0.7 : -0.7; // 띠를 살짝 비틀어 옆에서도 보이게
    return g;
  });

  hooks.lie = 0.045;
  hooks.topY = TOP;
  hooks.bangX = 0;
  hooks.angerX = 0.03;
  hooks.sweatAt = [0.022, 0.06, 0.045];
  hooks.breath = 3.0;
  // 튀는 조각: 테이프 쪼가리 (얇은 판) · 테두리선을 빼고 크게 (작은 판에 선을 두르면 까만 부스러기로 보임)
  const bit = new THREE.BoxGeometry(0.02, 0.0016, 0.011);
  const bits = (mats, obj, y, n, speed = 0.3) => {
    const c = C.at(obj, 0, y, 0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2;
      C.fall(bit, mats[i % mats.length], c.clone(), new THREE.Vector3(Math.cos(a) * speed, 0.4 + Math.random() * 0.35, Math.sin(a) * speed).multiplyScalar(0.6 + Math.random() * 0.5), { outline: false, spin: 7 });
    }
  };
  hooks.hitFx = () => bits([TAPE], roll, 0, 4, 0.3);
  hooks.dieFx = () => bits([TAPE, KRAFT], roll, 0, 8, 0.3);

  hooks.pose = (P, { state, u, t, once }) => {
    P.step = 0; P.raise = 0; P.spin = 0; P.strip = 0.04; P.shoot = 0; P.fade = 1; P.flap = 0.3; P.tap = 0; P.nod = 0;
    // 걸음 · 앞다리 쳐들기 · 통 굴리기 · 끌리는 테이프 길이(m) · 뿜은 줄 길이 · 줄 진하기 · 끝 나풀 · 앞다리 톡톡 · 머리 끄덕
    if (state === 'idle') {
      // 앞다리 톡톡: 2.6초마다 두 번 부드럽게 들었다 내림 (켜고 끄기만 하면 다리가 순간 이동해 끊겨 보임)
      const c = t % 2.6;
      P.tap = c < 0.9 ? Math.sin((c / 0.45) * PI) ** 2 : 0;
      P.nod = 0.06 * Math.sin(t * 1.7);
      return false;
    }
    if (state === 'walk') {
      P.step = u * 4;
      P.y = Math.abs(Math.sin(P.step * PI)) * 0.003;
      P.spin = -u * 2.2; // 걸으면 통이 굴러감
      P.flap = 0.8;
      return true;
    }
    if (state === 'spin') {
      // 테이프 풀기: 통이 뒤로 데굴데굴 구르며 테이프를 길게 풀어냄 → 통 뒤를 콕 내려 커터에 대고 똑 → 뿌듯
      const g = seg(u, 0.2, 1.7);
      P.spin = -PI * 4 * smooth(g);
      P.strip = 0.04 + 0.1 * smooth(g) * (1 - smooth(seg(u, 2.0, 2.4)));
      P.flap = 0.5 + 0.8 * Math.sin(g * PI);
      P.ry = 0.2 * Math.sin(g * PI * 3);
      const cut = seg(u, 1.75, 2.0);
      P.rx = -0.14 * Math.sin(cut * PI); // 엉덩이(통)를 뒤로 콕 내림
      if (once('cut', 1.9)) bits([TAPE, METAL], cutter, 0, 3, 0.25);
      if (u > 2.0) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') {
      const up = smooth(seg(u, 0, 0.3));
      const down = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.75, 1.1));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.raise = (up * (1 - down) - 0.3 * smooth(down)) * (1 - back);
      P.rx = (-0.2 * up * (1 - down) + 0.15 * smooth(down)) * (1 - back);
      P.z = 0.02 * smooth(down) * (1 - back);
      P.nod = -0.2 * up * (1 - down) * (1 - back);
      if (once('stab', 0.47)) C.puffs(core, 0.0, 3, { size: 0.6, spread: 0.02, rise: 0.02 });
      if (u >= 0.47 && u < 0.7) { const w = wobble(u - 0.47, 8, 26); P.sy = 1 - 0.12 * w; }
      return true;
    }
    if (state === 'skill') {
      // 칭칭 테이프: 앞다리를 들고 배(통)를 들어 겨눔 (부들부들) → 1.0초에 통이 휙 구르며 입에서 앞쪽 부채꼴로 테이프 줄을 촥 → 줄이 사라지고 다리 내려 제자리
      const HIT = 1.0;
      const aim = smooth(seg(u, 0.05, 0.55)) * (1 - smooth(seg(u, HIT + 0.45, HIT + 0.85)));
      const shake = smooth(seg(u, 0.55, 0.7)) * (u < HIT ? 1 : 0);
      P.raise = 0.85 * aim;
      P.rx = 0.22 * aim - 0.1 * bounce(u - HIT, 7, 20); // 배를 들어 앞으로 숙임 · 뿜을 때 뒤로 움찔
      P.rz = Math.sin(u * 45) * 0.025 * shake;
      P.z = -0.008 * bounce(u - HIT, 7, 20);
      const s = smooth(seg(u, HIT, HIT + 0.3));
      P.spin = s < 1 ? PI * 2 * s : 0; // 통이 한 바퀴 휙 (테이프를 풀어냄) · 한 바퀴면 처음과 같은 모습
      P.shoot = 1 - (1 - seg(u, HIT, HIT + 0.12)) ** 2;
      P.fade = 1 - smooth(seg(u, HIT + 0.45, HIT + 0.9));
      P.flap = 0.3 + shake;
      if (once('shoot', HIT)) bits([TAPE], head, -0.01, 3, 0.25);
      if (u < HIT + 0.5) { P.eyes = 'angry'; P.mouth = 'grit'; }
      else { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    return false;
  };

  hooks.apply = (P, { t }) => {
    roll.rotation.x = P.spin ?? 0;
    head.rotation.x = P.nod ?? 0;
    setRibbon(P.strip ?? 0.04, P.flap ?? 0.3, t);
    // 쓰러지면 몸이 옆으로 누워 줄이 허공에 뜨므로 줄과 손잡이 띠를 옅게 지움
    CLEAR.opacity = 0.78 * (1 - smooth(Math.min(1, P.limp * 2.5)));
    ribbon.visible = CLEAR.opacity > 0.01;
    tab.visible = P.limp < 0.25;
    fan.visible = P.shoot > 0.01 && P.fade > 0.01;
    fan.rotation.x = -P.rx; // 몸을 숙여도 줄은 땅과 나란히
    FAN_MAT.opacity = 0.9 * P.fade;
    for (const [i, g] of rays.entries()) g.scale.set(1, 1, Math.max(0.01, P.shoot * (0.13 + 0.02 * (i % 2))));
    for (const L of legs) {
      const phase = (L.k % 2 === 0) === (L.s > 0) ? 0 : PI;
      const lift = P.step ? Math.max(0, Math.sin(P.step * PI + phase)) : 0;
      const front = L.k === 0;
      L.thigh.rotation.x = THIGH - 0.3 * lift - (front ? 1.1 * P.raise + 0.3 * (P.tap ?? 0) : 0) + 0.75 * P.limp; // 쓰러지면 다리를 몸 쪽으로 오그림
      L.knee.rotation.x = L.kneeA + 0.2 * lift + (front ? 0.4 * P.raise : 0) + 0.95 * P.limp;
      L.hip.rotation.y = L.base + L.s * 0.14 * (P.step ? Math.sin(P.step * PI + phase) : 0);
    }
  };

  return C.api;
}
