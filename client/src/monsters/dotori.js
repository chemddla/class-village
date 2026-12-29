// 도토리 다람쥐: 깊은 숲 어귀(Lv20~)에 사는 작고 날쌘 다람쥐. 머리에 도토리 깍정이 모자를 쓰고, 두 앞발로 도토리를 꼭 쥐고 다닌다
// 특기: 도토리 오물오물 갉아 먹기 · 공격: 도토리를 머리 위로 들었다가 휙 던짐 (볼주머니에서 새 도토리가 또 나옴)
// 몸 묶음·얼굴·공통 동작은 forestkit.js. 몸 크기 단위는 몽당연필과 같다 (광장 몬스터가 SCALE 배로 키움)
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, outBack, bounce, lerp, keys } from './forestkit.js';

export const DOTORI_MOTIONS = {
  walk: { label: '걷기 (폴짝폴짝)', loop: true },
  nibble: { label: '도토리 오물오물', dur: 2.6 },
  attack: { label: '공격 (도토리 던지기)', dur: 1.5 },
  skill: { label: '스킬 (도토리 세 발)', dur: 1.9 }, // 1.25초에 세 알이 떨어짐 (monskill.js SKILL_HIT)
};

const TOP = 0.15;
const NUT_HOLD = [0, 0.052, 0.05]; // 앞발로 쥔 도토리 자리 (몸 기준)

export function createDotori({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '도토리 다람쥐', motions: DOTORI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const FUR = mat('#c97f42', 0.85); // 참고 그림처럼 붉은 주황보다 조금 누런 밤색
  const FUR2 = mat('#dc9c62', 0.95); // 꼬리 (조금 밝게)
  const BELLY = mat('#f6e3c4', 0.9);
  const DARK = mat('#6e4128', 0.8);
  const NUT = mat('#b9783e', 0.5);
  const CAP = mat('#7f5531', 0.95);
  const PINK = mat('#f0a0a0', 0.9);
  const PAW = mat('#b86c35', 0.85); // 손·발: 털빛 그대로, 조금만 진하게
  const TOE = mat('#9a5a2e', 0.85); // 손가락·발가락 끝
  const EAR_IN = mat('#f2c9a8', 0.9); // 귓속: 연한 살구빛
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 크림색(배·입가·턱)은 따로 공을 붙이지 않고 몸통·머리·주둥이 겉면에 직접 칠한다 (붙인 공은 경계에 윤곽선 턱이 생겨 어색함)
  const FUR_C = new THREE.Color('#c97f42'), CREAM_C = new THREE.Color('#f6e3c4');
  const PAINTED = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, vertexColors: true });
  const paint = (geo, cream) => { // cream(x, y, z) → 0 털빛 ~ 1 크림색
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      c.copy(FUR_C).lerp(CREAM_C, Math.min(1, Math.max(0, cream(pos.getX(i), pos.getY(i), pos.getZ(i)))));
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  };

  // 몸통: 앉은 다람쥐처럼 아래가 넓고 위로 갈수록 좁아지는 서양배 모양 · 참고 그림처럼 앞으로 살짝 숙임
  // 윤곽 점 몇 개를 곡선으로 이어 촘촘히 돌려 만들어 각이 지지 않게. 배의 크림색은 몸통에 직접 칠해 경계에 턱이 없다
  const LEAN = 0.14;
  const bodyCurve = new THREE.CatmullRomCurve3([[0, 0.003], [0.03, 0.006], [0.04, 0.019], [0.04, 0.034], [0.036, 0.052], [0.03, 0.068], [0.025, 0.082], [0.016, 0.094], [0, 0.099]]
    .map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal'); // 서양배 모양: 아래가 넓어 허벅지가 허리에서 툭 튀어나오지 않고, 위쪽도 넉넉해 목에서 머리로 매끄럽게 이어짐
  const bodyProf = bodyCurve.getSpacedPoints(60).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
  bodyProf[0].x = 0; bodyProf[bodyProf.length - 1].x = 0;
  const bodyGeo = new THREE.LatheGeometry(bodyProf, 48);
  { // 세로 칸을 배(앞) 쪽에 몰아 둔다: 크림색 경계만 촘촘하면 되는데 둘레를 고르게 나누면 몸 하나에 삼각형 2만 개가 든다
    const p = bodyGeo.attributes.position, n = bodyGeo.attributes.normal, v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), M = bodyProf.length;
    for (let i = 0; i < p.count; i++) {
      const turn = -0.65 * Math.sin((Math.floor(i / M) / 48) * PI * 2);
      for (const at of [p, n]) { v.fromBufferAttribute(at, i).applyAxisAngle(Y, turn); at.setXYZ(i, v.x, v.y, v.z); }
    }
    bodyGeo.scale(1, 1, 0.92).rotateX(LEAN);
  }
  add(paint(bodyGeo, (x, y, z) => { // 배: 턱 밑에서 다리 사이까지 앞쪽 세로로 긴 타원
    const e = (x / 0.02) ** 2 + ((y - 0.05) / 0.045) ** 2;
    return smooth(seg(1.08 - e, 0, 0.14)) * smooth(seg(z, 0.006, 0.014)); // 경계를 좁게: 넓으면 크림색이 번져 얼룩처럼 보였다 (몸 겉면을 촘촘히 나눠 경계가 계단지지 않게)
  }), PAINTED, core, '몸');
  // 뒷다리 (그려 준 모양대로): 옆구리 중간 높이(엉덩이)에서 시작해 아래로 둥글게 불룩한 달걀꼴 허벅지
  // 발: 허벅지 밑 뒤꿈치에서 땅을 따라 앞으로 뻗는 납작한 관 하나 (뒤꿈치는 허벅지 속, 발끝은 둥글게 모임) · 발가락은 작게 끝에만
  const footGeo = (s) => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.009, -0.006), new THREE.Vector3(0, 0.0062, 0.008), new THREE.Vector3(0, 0.0058, 0.024), new THREE.Vector3(0, 0.0055, 0.035)]);
    const TUB = 18, RAD = 10, geo = new THREE.TubeGeometry(curve, TUB, 1, RAD, false), pos = geo.attributes.position;
    const c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let j = 0; j <= TUB; j++) {
      const t = j / TUB;
      const r = (0.0078 - 0.0016 * Math.sin(PI * Math.min(1, t * 1.6)) + 0.0012 * smooth(seg(t, 0.55, 0.85))) * (t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) * 0.85 + 0.15 : 1);
      curve.getPointAt(t, c);
      for (let i = 0; i <= RAD; i++) {
        const k = j * (RAD + 1) + i;
        v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r);
        v.y *= 0.72; // 납작한 발
        pos.setXYZ(k, c.x + v.x + s * 0.025, c.y + v.y, c.z + v.z);
      }
    }
    geo.computeVertexNormals();
    return geo;
  };
  const toeGeo = new THREE.CapsuleGeometry(0.0023, 0.003, 3, 8).scale(1, 1, 0.7); // 길이 방향 y → 눕히면 앞으로, 위아래로 조금 납작
  // 뒷다리: 허벅지·발·발가락을 엉덩이 축에 묶음 (폴짝 뛸 때 뒤로 박찼다가 앞으로 모음). 모양은 그대로, 축만 엉덩이로
  const HIP = [0.026, 0.03, 0];
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * HIP[0], HIP[1], HIP[2]);
    core.add(leg);
    const legIn = new THREE.Group(); // 원래 자리 그대로 두려고 축만큼 되돌림
    legIn.position.set(-s * HIP[0], -HIP[1], -HIP[2]);
    leg.add(legIn);
    legs.push(leg);
    add(sph(1, 20, 14).scale(0.0195, 0.026, 0.024).rotateX(0.3).translate(s * 0.026, 0.029, 0.006), FUR, legIn, '허벅지');
    add(footGeo(s), PAW, legIn, '발');
    // 발가락: 동그란 알 대신 발끝에서 앞으로 짧게 뻗은 통통한 발가락 셋 (뿌리는 발 속에 묻히고 조금씩 부채꼴로 벌어짐)
    for (const k of [-1, 0, 1]) {
      const t = add(toeGeo, PAW, legIn, '발가락', 0.0007);
      t.position.set(s * 0.025 + k * 0.0042, 0.0017, 0.0372 - Math.abs(k) * 0.0022); // 아랫면이 땅(y=0)에 닿게
      t.rotation.set(PI / 2 + 0.12, 0, 0); // 발끝이 살짝 아래로 숙여 땅을 짚음
    }
  }

  // 머리 (끄덕·갸웃): 숙인 몸 위에 큼직하게. 뒤통수는 둥글고 얼굴은 앞으로 길쭉한 달걀꼴
  const head = new THREE.Group();
  head.position.set(0, 0.082, 0.018);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.019, 0], r: [0.033, 0.03, 0.033] };
  // 머리: 턱 밑 앞쪽만 크림색 (가슴 크림색과 이어짐)
  add(paint(sph(1, 36, 26).scale(...HEAD.r).translate(...HEAD.c), (x, y, z) => smooth(seg(0.009 - y, 0, 0.0035)) * smooth(seg(z, 0.008, 0.015)) * (1 - smooth(seg(Math.abs(x), 0.015, 0.02))) /* 경계를 좁게: 넓으면 턱 밑 크림색이 번져 보였다 */), PAINTED, head, '머리');
  // 주둥이: 작게, 이마에서 앞으로 살짝 나온 코끝. 위쪽(콧등)은 털빛, 아래쪽 반(입가)은 크림색
  const MUZZLE = { parent: head, c: [0, 0.0085, 0.02], r: [0.0118, 0.0095, 0.0148] };
  add(paint(sph(1, 22, 18).scale(...MUZZLE.r).translate(...MUZZLE.c), (x, y) => smooth(seg(0.0095 - y, 0, 0.0022))), PAINTED, head, '주둥이');
  // 볼주머니: 볼 속에 숨어 있다가 오물오물할 때 바깥쪽·앞쪽으로 밀려 나오며 천천히 부풂 (갑자기 나타나지 않게)
  // 머리처럼 위는 털빛, 아래는 크림색으로 칠해 볼이 그대로 부푼 것처럼 보이게
  const CHEEK_IN = [0.009, 0.0052, 0.0135], CHEEK_OUT = [0.015, 0.0045, 0.0205];
  const cheekGeo = paint(sph(1, 14, 10).scale(0.0082, 0.0068, 0.0072), (x, y) => smooth(seg(-y, -0.0015, 0.004)));
  const cheeks = [-1, 1].map(() => add(cheekGeo, PAINTED, head, '볼', 0.0015));
  // 코: 주둥이 맨 끝에 작은 둥근 세모 (위가 넓고 아래로 좁아짐) · 새까맣지 않은 진한 밤색
  const noseGeo = sph(1, 14, 10).scale(0.0033, 0.0024, 0.0026);
  { const pos = noseGeo.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < 0) pos.setX(i, pos.getX(i) * (1 + 0.5 * y / 0.0024)); } noseGeo.computeVertexNormals(); }
  const nose = add(noseGeo, mat('#4a2a20', 0.4), head, '코', 0.0006); // 코가 작아 윤곽선도 가늘게 (굵으면 코 둘레에 고리가 생김)
  nose.position.copy(C.onShape(MUZZLE, 0, 0.0128, 0.0012).p);
  nose.rotation.x = -0.4; // 코끝을 살짝 위로 (주둥이 겉면을 따라)
  C.makeFace(HEAD, { eye: 0.031, gap: 0.0148, y: 0.026, mouthY: 0.0066, mouthW: 0.0095, mouth: 'snout', blush: [0.022, 0.015, 0.011], mouthShape: MUZZLE });
  core.traverse((o) => { if (o.name === '눈') { o.material.roughness = 1; o.material.metalness = 0; } }); // 눈 그림이 빛을 받아 번들거리면 한쪽 눈이 회색으로 흐려 보였다
  // 수염 (참고 그림처럼): 코 바로 뒤 주둥이 옆에서 다섯 가닥이 길고 가늘게 앞·바깥으로 부채꼴로 퍼짐. 머리 폭만큼 길다
  // 꺾임 없이 한 번에 완만하게 휘는 활 모양 (솟았다 처지면 거미 다리처럼 보임) · 밝은 회백색, 끝으로 갈수록 사라지듯 가늘어짐 (윤곽선 없이)
  const WHISK = mat('#ece6dc', 0.6);
  const whiskerGeo = (s, len, bend, back) => { // bend: 가운데가 위로 부푼 정도 (+ 위로 볼록, - 아래로 볼록) · back: 끝이 뒤로 휘는 정도
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * len * 0.5, bend, -back * 0.2), new THREE.Vector3(s * len, 0, -back));
    const TUB = 8, RAD = 3, geo = new THREE.TubeGeometry(curve, TUB, 1, RAD, false), pos = geo.attributes.position;
    const c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let j = 0; j <= TUB; j++) {
      const t = j / TUB, r = 0.00022 * (1 - t) ** 1.3 + 0.00003;
      curve.getPointAt(t, c);
      for (let i = 0; i <= RAD; i++) { const k = j * (RAD + 1) + i; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r); pos.setXYZ(k, c.x + v.x, c.y + v.y, c.z + v.z); }
    }
    geo.computeVertexNormals();
    return geo;
  };
  // [높이, 위아래 기울기, 앞으로 향한 정도, 길이, 휨, 뒤로 휨]: 위 가닥은 위·앞으로, 아래 가닥은 아래·옆으로 퍼짐
  const WHISKERS = [
    [0.0011, 0.32, 0.62, 0.027, 0.0012, 0.003], [0.0005, 0.15, 0.55, 0.031, 0.0009, 0.004], [0, 0.0, 0.48, 0.032, 0.0006, 0.0045],
    [-0.0005, -0.14, 0.42, 0.029, 0.0004, 0.004], [-0.0011, -0.27, 0.36, 0.025, 0.0002, 0.0035],
  ];
  for (const s of [-1, 1]) for (const [dy, a, fwd, len, bend, back] of WHISKERS) {
    const w = add(whiskerGeo(s, len, bend, back), WHISK, head, '수염');
    w.position.set(s * 0.0072, 0.0104 + dy, 0.0335); // 코 바로 뒤 주둥이 옆면 바깥에서 시작 (머리 속에 묻히지 않게)
    w.rotation.set(0, -s * fwd, s * a); // 앞·바깥으로 뻗음 (뒤로 기울면 볼 속에 파묻혀 잘려 보임)
    w.userData.noOutline = true;
  }
  // 귀: 뒤통수 쪽 정수리에 밑동이 넓은 세모로 높이 서고, 살짝 뒤로 젖혀짐 · 연한 귓속 · 끝에 털 다발 (털빛 그대로)
  // 밑동 원판이 머리 겉면 밖으로 뜨지 않게 머리 속으로 깊이 묻고, 묻힌 만큼 길고 넓게 만든다
  const earGeo = new THREE.ConeGeometry(0.0125, 0.04, 16).scale(1, 1, 0.55).translate(0, 0.02, 0);
  const earInGeo = new THREE.ConeGeometry(0.0072, 0.026, 12).scale(1, 1, 0.35).translate(0, 0.017, 0.0042);
  // 귀털: 귀 끝 안쪽에서 시작해 위로 뻗으며 뒤로 살짝 휘고 끝이 뾰족하게 모이는 털 가닥 (동그란 공처럼 안 보이게)
  // 밑동은 그 높이의 귀 단면보다 가늘어 귀 속에 숨고, 굵기가 끝까지 매끄럽게 줄어 귀 끝과 이어져 보인다
  const wisp = (pts, r0, sq = 0.55) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const TUB = 9, RAD = 7, geo = new THREE.TubeGeometry(curve, TUB, 1, RAD, false), pos = geo.attributes.position;
    const c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let j = 0; j <= TUB; j++) {
      const t = j / TUB, r = r0 * (1 - t) ** 0.9 + 0.00015;
      curve.getPointAt(t, c);
      for (let i = 0; i <= RAD; i++) {
        const k = j * (RAD + 1) + i;
        v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r);
        v.z *= sq; // 귀처럼 앞뒤로 납작하게
        pos.setXYZ(k, c.x + v.x, c.y + v.y, c.z + v.z);
      }
    }
    geo.computeVertexNormals();
    return geo;
  };
  const tuftGeos = [-1, 1].map((s) => [ // 왼귀·오른귀: 바깥쪽(s)으로 휘게 따로 만든다 (scale.x = -1 로 뒤집으면 면이 뒤집혀 보임)
    wisp([[0, 0.025, 0], [0, 0.033, -0.0006], [s * 0.0004, 0.04, -0.0022], [s * 0.0012, 0.0455, -0.0045]], 0.0042),
    wisp([[0, 0.027, 0], [s * 0.0015, 0.0335, -0.0008], [s * 0.0035, 0.0385, -0.0025]], 0.0026),
  ]);
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0155, 0.031, -0.004); // 밑동이 머리 폭의 안쪽에 들어가야 옆에서 볼 때 귀가 머리 옆면을 타고 내려오지 않음
    g.rotation.set(-0.1, s * 0.18, -s * 0.09); // 뒤로·바깥으로 조금, 귓속이 앞을 보게
    head.add(g);
    add(earGeo, FUR, g, '귀');
    add(earInGeo, EAR_IN, g, '귀안');
    const [main, side] = tuftGeos[s < 0 ? 0 : 1]; // 가운데 긴 가닥 + 바깥쪽 짧은 가닥
    add(main, FUR, g, '귀털', 0.0015);
    add(side, FUR, g, '귀털', 0.0012);
    return g;
  });
  // 도토리 깍정이 모자: 정수리에 살짝 비스듬히
  const hat = new THREE.Group();
  hat.position.set(0.004, 0.046, 0.003);
  hat.rotation.set(-0.15, 0, -0.28);
  head.add(hat);
  add(new THREE.SphereGeometry(0.0165, 18, 8, 0, PI * 2, 0, PI / 2).scale(1, 0.62, 1), CAP, hat, '모자');
  add(new THREE.CylinderGeometry(0.0172, 0.0172, 0.003, 18).translate(0, 0.0005, 0), CAP, hat, '모자테');
  add(new THREE.CylinderGeometry(0.0018, 0.0024, 0.009, 8).translate(0, 0.013, 0), DARK, hat, '꼭지');

  // 앞발과 도토리: 도토리는 따로 움직이고, 앞발은 도토리를 따라간다
  const nutGeo = sph(1, 14, 10).scale(0.0105, 0.0125, 0.0105);
  const capGeo = new THREE.SphereGeometry(0.0112, 14, 6, 0, PI * 2, 0, PI / 2).scale(1, 0.75, 1);
  const nutCapGeo = capGeo.clone().translate(0, 0.004, 0);
  const makeNut = (parent) => {
    const g = new THREE.Group();
    parent.add(g);
    add(nutGeo, NUT, g, '도토리');
    add(nutCapGeo, CAP, g, '깍정이');
    return g;
  };
  const nut = makeNut(core);
  // 팔: 어깨에서 손까지 관 하나 (윗팔 → 팔꿈치 → 아랫팔 → 손목 → 둥근 손). 뼈 셋(어깨·팔꿈치·손)에 나눠 붙여 이음매 없이 휜다
  // 손은 도토리 옆에 오고, 팔꿈치는 옆구리 쪽 아래로 꺾인다 (두 마디 길이로 팔꿈치 자리를 계산). 손가락 셋이 도토리 앞쪽을 감쌈
  const SHOULDER = [0.025, 0.072, 0.014]; // 어깨는 몸통 옆면에 묻히고 팔만 몸통 밖으로 드러나게
  const L1 = 0.0225, L2 = 0.021; // 어깨→팔꿈치, 팔꿈치→손 가운데 (아랫팔이 길면 어색함)
  const R_SH = 0.0085, R_EL = 0.0071, R_WR = 0.0056, R_HAND = 0.0071;
  const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
  const armR = (y) => { // 팔 길이 방향(y) 굵기: 어깨 둥근 끝 → 팔꿈치 → 손목 → 손 (손은 손목에서 매끄럽게 부풂)
    const L = L1 + L2;
    let tube;
    if (y < 0) tube = Math.sqrt(Math.max(0, R_SH * R_SH - y * y));
    else if (y < L1) tube = lerp(R_SH, R_EL, smooth(y / L1));
    else tube = lerp(R_EL, R_WR, smooth(Math.min(1, (y - L1) / (L2 - 0.005))));
    if (y > L) tube *= Math.max(0, 1 - (y - L) / 0.004);
    const hand = Math.sqrt(Math.max(0, R_HAND * R_HAND - ((y - L) * 0.9) ** 2));
    return smax(tube, hand, 0.003);
  };
  const armProf = [];
  { const y0 = -R_SH, y1 = L1 + L2 + R_HAND / 0.9, N = 26; for (let k = 0; k <= N; k++) { const y = y0 + (y1 - y0) * k / N; armProf.push(new THREE.Vector2(k === 0 || k === N ? 0 : armR(y), y)); } }
  const armGeoBase = new THREE.LatheGeometry(armProf, 12);
  { // 뼈 무게: 팔꿈치 둘레 ±0.009 에서 윗팔→아랫팔로, 손목 둘레에서 아랫팔→손으로 부드럽게 넘김
    const pos = armGeoBase.attributes.position, idx = [], wt = [];
    for (let k = 0; k < pos.count; k++) {
      const y = pos.getY(k);
      const w1 = smooth(seg(y, L1 - 0.009, L1 + 0.009)), w2 = smooth(seg(y, L1 + L2 - 0.012, L1 + L2 - 0.003));
      idx.push(0, 1, 2, 0); wt.push(1 - w1, w1 - w2 * w1, w2 * w1, 0);
    }
    armGeoBase.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
    armGeoBase.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
  }
  core.updateMatrixWorld(true);
  const arms = [-1, 1].map(() => {
    const b0 = new THREE.Bone(), b1 = new THREE.Bone(), b2 = new THREE.Bone();
    b1.position.y = L1; b2.position.y = L2;
    b0.add(b1); b1.add(b2); core.add(b0);
    const m = new THREE.SkinnedMesh(armGeoBase, FUR);
    m.name = '팔'; m.castShadow = true; m.userData.outlineWidth = 0.002;
    core.add(m);
    core.updateMatrixWorld(true);
    m.bind(new THREE.Skeleton([b0, b1, b2]));
    m.frustumCulled = false; // 뼈가 움직여 원래 자리 밖으로 나가도 사라지지 않게
    return { b0, b1, b2 };
  });
  // 손가락 하나: 손 속(도토리 옆)에서 시작해 도토리 겉면을 따라 앞쪽으로 휘는 관. 끝으로 갈수록 가늘다가 둥글게 닫힘
  // 손 묶음 기준 도토리 가운데는 (-s*0.0115, 0.001, 0.003)
  const fingerGeo = (s, k) => {
    const yk = k * 0.0036 + 0.001, R = 0.0105 * Math.sqrt(1 - (yk - 0.001) ** 2 / 0.0125 ** 2) + 0.0021;
    const th0 = 1.4, th1 = 1.0 + Math.abs(k) * 0.08; // 옆(손 속) → 조금만 앞으로: 손끝만 짧게 도토리에 걸침 (길면 징그러움)
    const pts = [];
    for (let i = 0; i <= 6; i++) { const th = lerp(th0, th1, i / 6); pts.push(new THREE.Vector3(-s * 0.0115 + s * R * Math.sin(th), yk - k * 0.0006 * (i / 6), 0.003 + R * Math.cos(th))); }
    const curve = new THREE.CatmullRomCurve3(pts), TUB = 9, RAD = 7;
    const geo = new THREE.TubeGeometry(curve, TUB, 1, RAD, false), pos = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let j = 0; j <= TUB; j++) {
      const t = j / TUB, r = 0.0022 * (t > 0.55 ? Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2)) * 0.9 + 0.1 : 1);
      curve.getPointAt(t, c);
      for (let i = 0; i <= RAD; i++) { const q = j * (RAD + 1) + i; v.fromBufferAttribute(pos, q).sub(c).multiplyScalar(r); pos.setXYZ(q, c.x + v.x, c.y + v.y, c.z + v.z); }
    }
    geo.computeVertexNormals();
    return geo;
  };
  const paws = [-1, 1].map((s) => {
    const g = new THREE.Group();
    core.add(g);
    for (const k of [-1, 0, 1]) add(fingerGeo(s, k), PAW, g, '손가락', 0.0008); // 손가락: 손에서 나와 도토리 앞면을 따라 휘어 감쌈 (도토리보다 앞에 있어 가려지지 않음)
    return g;
  });
  const _a = new THREE.Vector3(), _c = new THREE.Vector3(), _e = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  const _q = new THREE.Quaternion(), _q0 = new THREE.Quaternion();

  // 꼬리: 등 뒤에서 솟아 머리 위까지 올라갔다가 끝이 뒤로 휘어 넘어가는 큰 복슬 꼬리
  // 관 하나로 만들어 이음매가 없다: 뿌리는 가늘고, 위로 갈수록 풍성해졌다가 끝에서 둥글게 모인다. 가장자리는 털결처럼 살짝 울퉁불퉁
  const tail = new THREE.Group();
  tail.position.set(0, 0.02, -0.024); // 뿌리를 엉덩이 속에 묻어 굵게 붙임
  core.add(tail);
  // 아래쪽은 등에 바짝 붙어 올라가고, 머리 높이를 넘어서며 가장 풍성해졌다가, 끝이 뒤로 둥글게 넘어가며 살짝 처짐
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.014, 0.024), new THREE.Vector3(0, 0.002, 0.002), // 뿌리를 엉덩이 한가운데까지 묻어 끊긴 구멍이 밖으로 보이지 않게
    new THREE.Vector3(0, 0.004, -0.016), new THREE.Vector3(0, 0.022, -0.028), new THREE.Vector3(0, 0.05, -0.032),
    new THREE.Vector3(0, 0.086, -0.036), new THREE.Vector3(0, 0.118, -0.053), new THREE.Vector3(0, 0.142, -0.08),
    new THREE.Vector3(0, 0.153, -0.11), new THREE.Vector3(0, 0.149, -0.14), // 끝이 뒤로 넘어가는 곳을 길고 완만하게 돌려야 안쪽이 접히지 않음 (급하면 뒤에서 주름처럼 패였다)
  ]);
  const TUB = 64, RAD = 25;
  const tailR = (s) => (0.016 + 0.0175 * smooth(Math.min(1, s / 0.7))) * (s > 0.82 ? Math.sqrt(Math.max(0, 1 - ((s - 0.82) / 0.18) ** 2)) * 0.75 + 0.25 : 1); // 뿌리부터 제법 굵게 → 위쪽이 가장 풍성 → 끝은 둥글게 모임
  const tailGeo = new THREE.TubeGeometry(curve, TUB, 1, RAD, false);
  {
    const pos = tailGeo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
    // 꼬리 빛깔: 한 가지 밝은 색이면 납작한 판처럼 보여서, 뿌리는 몸빛처럼 진하고 털 다발 끝은 밝게, 다발 사이 골은 진하게
    const col = new Float32Array(pos.count * 3), cc = new THREE.Color();
    const ROOT = new THREE.Color('#c27a3e'), MID = new THREE.Color('#dc9c62'), TIP = new THREE.Color('#f0c48e'), GROOVE = new THREE.Color('#b36d36');
    for (let j = 0; j <= TUB; j++) {
      const sj = j / TUB;
      curve.getPointAt(sj, c);
      for (let i = 0; i <= RAD; i++) {
        const k = j * (RAD + 1) + i, ang = (i / RAD) * PI * 2;
        v.fromBufferAttribute(pos, k).sub(c);
        // 털 뭉치: 꼬리 길이를 따라 흐르는 굵은 털 다발 일곱 가닥 (나선으로 돌면 꽈배기처럼 보여서 거의 곧게) + 끝으로 갈수록 복슬
        // 털 뭉치: 둘레 다섯 다발이 꼬리 길이를 따라 몽글몽글 솟았다 들어가고, 이웃 다발끼리 엇갈려서 가장자리가 물결치는 복슬 꼬리
        // (길게 곧은 다발만 두면 줄무늬 호스처럼 보였다)
        const band = ang * 5 / (PI * 2), bi = Math.floor(band), bf = band - bi;
        const across = Math.sin(bf * PI) ** 0.8; // 다발 한가운데가 솟음
        const along = Math.pow(0.5 + 0.5 * Math.cos(sj * PI * 2 * 6.5 + bi * 2.1), 1.5); // 길이 방향으로 뭉치 (다발마다 어긋남)
        const lock = across * (0.45 + 0.55 * along);
        const fluff = 1 + (0.1 + 0.08 * sj) * (lock - 0.45) * Math.min(1, sj * 4);
        cc.copy(ROOT).lerp(MID, smooth(Math.min(1, sj / 0.45))).lerp(TIP, 0.4 * lock * Math.min(1, sj * 3)).lerp(GROOVE, 0.3 * (1 - lock) ** 2 * Math.min(1, sj * 3));
        col[k * 3] = cc.r; col[k * 3 + 1] = cc.g; col[k * 3 + 2] = cc.b;
        v.multiplyScalar(tailR(sj) * fluff);
        v.x *= 0.84; // 옆에서 볼 때 조금 넓적하게
        pos.setXYZ(k, c.x + v.x, c.y + v.y, c.z + v.z);
      }
    }
    tailGeo.computeVertexNormals();
    tailGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const TAILM = mat('#ffffff', 0.95);
  TAILM.vertexColors = true;
  add(tailGeo, TAILM, tail, '꼬리');
  const tipR = tailR(1) * 1.02;
  add(sph(1, 14, 10).scale(tipR * 0.78, tipR, tipR), mat('#e2a870', 0.95), tail, '꼬리', 0).position.copy(curve.getPointAt(1)); // 꼬리 끝 막음 (테두리 선 없이 · 꼬리 끝 빛깔로: 선이 있으면 뒤에서 꼬리 끝에 동그란 고리가 보였다)

  hooks.lie = 0.04;
  hooks.sweatAt = [0.03, 0.115, 0.02];
  hooks.bangX = 0.045;
  hooks.topY = TOP;
  const furBit = new THREE.SphereGeometry(1, 10, 6).scale(0.0028, 0.0016, 0.0062); // 털 뭉치: 작고 길쭉·납작하게 (크고 동그란 공은 물방울·땡땡이처럼 보였다)
  hooks.hitFx = () => C.chips(furBit, [FUR, BELLY], core, 0.06, 4);
  hooks.dieFx = () => C.chips(furBit, [FUR, FUR2, BELLY], core, 0.06, 5);

  const throwAcorn = () => { // 던진 도토리: 앞으로 휙 날아가 통통 튀다 사라짐
    const from = C.at(nut, 0, 0, 0);
    const v = C.forward().multiplyScalar(0.75).add(new THREE.Vector3(0, 0.28, 0));
    const o = C.fall(nutGeo, NUT, from, v, { life: 1.4, spin: 18 });
    add(nutCapGeo, CAP, o, '던진깍정이');
  };
  const crumbs = () => C.chips(sph(0.0028, 6, 5), [NUT, CAP], head, 0.004, 2, 0.15);

  hooks.pose = (P, { state, u, t, once }) => {
    // 부품 기본 자세
    P.hx = 0; P.hy = 0; P.hz = 0; // 머리
    P.tx = Math.sin(t * 1.7) * 0.06; P.tz = Math.sin(t * 1.3) * 0.1; // 꼬리 살랑
    P.nut = [...NUT_HOLD]; P.ns = 1; // 도토리 자리·크기
    P.cheek = 1; P.ear = 0; P.kick = 0; // kick: 뒷다리 (+ 뒤로 박참, - 앞으로 모음)
    if (state === 'idle') {
      // 도토리를 꼭 쥐고 두리번, 가끔 꼬리를 홱 털기
      const c = t % 6.5;
      const look = c > 3.6 && c < 5.2 ? Math.sin(seg(c, 3.6, 5.2) * PI * 2) : 0;
      P.hy = 0.5 * look;
      P.hz = Math.sin(t * 0.9) * 0.08;
      const flick = c > 1.2 && c < 1.7 ? Math.sin(seg(c, 1.2, 1.7) * PI * 3) : 0;
      P.tx += 0.25 * flick;
      P.ear = c > 5.4 && c < 5.7 ? Math.sin(seg(c, 5.4, 5.7) * PI * 2) : 0;
      P.sy *= 1 + 0.01 * Math.sin(t * 5);
      return false;
    }
    if (state === 'walk') {
      // 폴짝폴짝: 뛰면 앞으로 숙이고, 꼬리는 늦게 따라 출렁
      const ph = u * 3.0;
      const f = ph % 1;
      const air = Math.sin(f * PI);
      P.y = air * 0.022;
      P.rx = 0.12 + 0.12 * air;
      const near = Math.min(f, 1 - f); // 땅에 닿는 순간까지 남은 거리 (앞뒤 모두)
      const land = near < 0.12 ? Math.cos((near / 0.12) * PI / 2) ** 2 : 0; // 닿기 직전부터 찌부가 차올랐다 풀림 (닿는 순간 툭 찌그러지지 않게)
      P.sy *= 1 - 0.12 * land + 0.06 * air;
      P.sxz *= 1 + 0.07 * land;
      P.tx = -0.35 * Math.sin((f - 0.2) * PI * 2);
      P.hx = -0.1 * air;
      P.kick = 0.55 * Math.sin(seg(f, 0, 0.55) * PI) ** 1.5 - 0.25 * Math.sin(seg(f, 0.5, 1) * PI); // 박차며 뒤로 쭉 → 내려앉기 전 앞으로 모아 착지 (예전엔 다리가 몸에 붙은 채 통째로 뛰었다 · 너무 뻗으면 앞에서 볼 때 장대발처럼 보임)
      return true;
    }
    if (state === 'nibble') {
      // 앉아서 도토리를 입에 갖다 대고 오물오물 (볼이 볼록, 부스러기가 톡톡) → 꿀꺽, 뿌듯
      const up = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, 2.15, 2.45)));
      P.sy *= 1 + 0.05 * up;
      P.rx = -0.1 * up;
      P.nut = [0, lerp(NUT_HOLD[1], 0.081, up), lerp(NUT_HOLD[2], 0.062, up)];
      if (u > 0.35 && u < 2.15) {
        const chew = Math.sin(u * 28);
        const e = smooth(seg(u, 0.35, 0.5)) * (1 - smooth(seg(u, 1.95, 2.15))); // 오물오물은 살며시 시작해 살며시 멎음
        P.hx = (0.08 + 0.04 * chew) * e;
        P.nut[1] += 0.002 * chew * e;
        P.eyes = 'happy';
        P.mouth = 'cat';
        P.cheek = 1 + 0.35 * smooth(seg(u, 0.35, 1.2)) + 0.025 * chew * e; // 차오르면서 씹을 때마다 볼이 살짝 들썩
        P.tz += Math.sin(u * 9) * 0.1 * e;
        if (once('c1', 0.6) || once('c2', 1.1) || once('c3', 1.6) || once('c4', 2.0)) crumbs();
      }
      P.ns = u < 2.15 ? 1 - 0.3 * seg(u, 1.5, 2.1) : 0.7 + 0.3 * smooth(seg(u, 2.2, 2.5)); // 조금 갉아 먹혀 작아졌다가, 볼주머니에서 채워 넣어 살며시 다시 통통
      if (u >= 2.15) { const w = bounce(u - 2.15, 6, 22); P.sy *= 1 - 0.1 * w; P.sxz *= 1 + 0.06 * w; P.eyes = 'happy'; P.cheek = 1.35 - 0.35 * smooth(seg(u, 2.15, 2.55)); } // 꿀꺽: 숨 쉬던 몸에서 이어 출렁
      return true;
    }
    if (state === 'attack') {
      // 도토리를 머리 위로 번쩍 (정수리 위·조금 앞: 뒤로 들면 머리 바로 뒤에 솟은 꼬리 속에 도토리와 팔이 묻혀 사라졌다) → 몸을 젖혔다가 휙 던짐(0.47초에 닿음) → 볼주머니에서 새 도토리가 쏙
      const wind = smooth(seg(u, 0, 0.3));
      const fling = seg(u, 0.3, 0.45);
      P.rx = -0.18 * wind; // 살짝만 젖힘 (많이 젖히면 든 손이 꼬리 속으로 들어감)
      P.nut = [0.006, lerp(NUT_HOLD[1], 0.16, wind), lerp(NUT_HOLD[2], 0.022, wind)];
      P.eyes = 'squint';
      P.mouth = 'grit';
      P.tx = -0.15 * wind; // 꼬리는 뒤로 젖혀 비켜 줌 (앞으로 숙이면 든 도토리를 덮었다)
      if (u >= 0.3) {
        const f = 1 - (1 - fling) ** 2;
        P.rx = lerp(-0.18, 0.35, f);
        P.nut = [0.006, lerp(0.16, 0.09, f), lerp(0.022, 0.07, f)];
        P.tx = lerp(-0.15, -0.4, f);
      }
      if (once('throw', 0.42)) throwAcorn();
      if (u >= 0.45) { // 다 던진 자세에서 이어서 천천히 되돌아옴 (손도 던진 자리에서 쥐는 자리로)
        const back = smooth(seg(u, 0.55, 0.95));
        P.rx = lerp(0.35, 0, back);
        P.tx = lerp(-0.4, 0, back);
        const hb = smooth(seg(u, 0.5, 1.0));
        P.nut = [lerp(0.006, NUT_HOLD[0], hb), lerp(0.09, NUT_HOLD[1], hb), lerp(0.07, NUT_HOLD[2], hb)];
      }
      if (u > 0.42) {
        P.ns = u < 1.0 ? 0 : outBack(seg(u, 1.0, 1.2), 3);
        P.eyes = u < 1.0 ? 'happy' : 'open';
        P.mouth = u < 1.0 ? 'cat' : 'smile';
        P.cheek = 1 + 0.3 * Math.sin(PI * seg(u, 0.75, 1.15)); // 볼주머니에서 꺼냄: 볼이 부풀었다 가라앉음
      }
      return true;
    }
    if (state === 'skill') {
      // 도토리 세 발: 볼주머니를 빵빵하게 채움 → 머리 위로 들었다 휙 · 휙 · 휙 (왼쪽·가운데·오른쪽으로 몸을 돌려 가며) → 1.25초에 셋 다 떨어짐 → 뿌듯
      const TH = [0.42, 0.68, 0.94]; // 손을 떠나는 순간
      const up = (i) => TH[i] - 0.15; // 머리 위로 다 든 순간
      const K = (rest, high, low) => [[0, rest], [up(0), high], [TH[0], low], [up(1), high], [TH[1], low], [up(2), high], [TH[2], low], [1.4, rest]];
      P.rx = keys(u, K(0, -0.18, 0.35));
      P.tx = keys(u, K(0, -0.15, -0.4));
      P.nut = [0.006 * (u > 0.1 && u < 1.3 ? 1 : 0), keys(u, K(NUT_HOLD[1], 0.16, 0.09)), keys(u, K(NUT_HOLD[2], 0.022, 0.07))];
      P.ry = keys(u, [[0, 0], [up(0), -0.35], [TH[0], -0.38], [up(1), 0], [TH[1], 0], [up(2), 0.35], [TH[2], 0.38], [1.4, 0]]);
      P.cheek = 1 + 0.35 * smooth(seg(u, 0, 0.22)) * (1 - smooth(seg(u, 0.9, 1.15))) + 0.06 * Math.sin(PI * seg(u, TH[0], TH[1])) + 0.06 * Math.sin(PI * seg(u, TH[1], TH[2]));
      TH.forEach((th, i) => { if (once(`t${i}`, th - 0.02)) throwAcorn(); });
      // 손에 든 도토리: 던지면 없어졌다가 볼주머니에서 쏙 (마지막 알 뒤에는 떨어질 때 다시)
      let ns = 1;
      for (let i = 0; i < 3; i++) if (u >= TH[i] - 0.02) ns = i < 2 ? (u < TH[i] + 0.03 ? 0 : outBack(seg(u, TH[i] + 0.03, TH[i] + 0.12), 3)) : (u < 1.3 ? 0 : outBack(seg(u, 1.3, 1.45), 3));
      P.ns = ns;
      if (u > 0.2 && u < 1.1) { P.eyes = 'squint'; P.mouth = 'grit'; }
      if (u >= 1.1) { P.eyes = 'happy'; P.mouth = 'cat'; }
      if (u >= 1.25) { const w = bounce(u - 1.25, 6, 22); P.sy *= 1 + 0.08 * w; P.sxz *= 1 - 0.04 * w; P.tx += 0.3 * w; } // 셋 다 떨어지면 신나서 통
      return true;
    }
    // 공통 동작 (발견·화남·맞음·쓰러짐·등장): 꼬리는 바짝 서고, 쓰러지면 축 늘어진다
    if (state === 'notice' || state === 'angry') P.tx = -0.2;
    if (state === 'angry') { // 화남: 다람쥐답게 꼬리를 홱홱 털고 뒷발로 땅을 탁탁 구름 (눈썹만 찌푸리면 밋밋했다)
      const on = smooth(seg(u, 0.05, 0.2)) * (1 - smooth(seg(u, 0.85, 1.05)));
      P.tx += 0.3 * Math.sin(u * PI * 2 * 4.5) * on;
      const stamp = Math.max(0, Math.sin(u * PI * 2 * 3)) ** 2 * on;
      P.kick = -0.22 * stamp;
      P.y += 0.004 * stamp; // 발끝을 들 때 뒤꿈치가 땅에 묻히지 않게 몸을 살짝 들썩
    }
    if (state === 'hit') P.tx = 0.3 * Math.exp(-4 * u);
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx, P.hy, P.hz);
    legs.forEach((l) => (l.rotation.x = P.kick ?? 0));
    P.red = 0; // 화남 때 공통 동작이 넣는 붉은 기운을 끔: 주황 털이 빨갛게 바뀌어 보였다 (화난 눈·김으로 충분)
    tail.rotation.set(P.tx + 0.5 * P.limp, 0, P.tz * (1 - P.limp));
    tail.scale.setScalar(1 + 0.12 * P.perk);
    nut.position.set(...P.nut);
    nut.visible = P.ns > 0.01;
    nut.scale.setScalar(Math.max(0.01, P.ns));
    paws.forEach((p, i) => p.position.set(P.nut[0] + (i ? 1 : -1) * 0.0115, P.nut[1] - 0.001, P.nut[2] - 0.003));
    arms.forEach((a, i) => { // 어깨 → 팔꿈치 → 손: 두 마디 길이로 팔꿈치 자리를 구해 뼈를 돌림 (손이 닿지 않으면 마디를 늘임)
      const s = i ? 1 : -1;
      _a.set(s * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
      _c.copy(paws[i].position).add(_d.set(s * 0.0015, -0.001, -0.002));
      const d = Math.max(1e-5, _a.distanceTo(_c));
      _d.copy(_c).sub(_a).divideScalar(d); // 어깨 → 손 방향
      let l1 = L1, l2 = L2;
      if (d >= (L1 + L2) * 0.995) { const k = d / ((L1 + L2) * 0.995); l1 *= k; l2 *= k; }
      const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
      _p.set(s * 1.0, -0.9, -0.15); // 팔꿈치가 꺾이는 쪽: 아래로 처지고 조금 바깥·뒤 (옆으로 벌어지면 가로 막대처럼 보임)
      _p.addScaledVector(_d, -_p.dot(_d)).normalize();
      _e.copy(_a).addScaledVector(_d, along).addScaledVector(_p, h);
      a.b0.position.copy(_a);
      a.b0.quaternion.setFromUnitVectors(_up, _p.copy(_e).sub(_a).normalize());
      _q.setFromUnitVectors(_up, _p.copy(_c).sub(_e).normalize());
      a.b1.quaternion.copy(_q0.copy(a.b0.quaternion).invert().multiply(_q));
      a.b1.position.y = _e.distanceTo(_a);
      a.b2.position.y = _c.distanceTo(_e);
    });
    const ck = Math.min(1, Math.max(0, (P.cheek - 1) / 0.35)); // 0 볼 속 ~ 1 가득 부풂
    cheeks.forEach((c, i) => {
      const s = i ? 1 : -1;
      c.position.set(s * lerp(CHEEK_IN[0], CHEEK_OUT[0], ck), lerp(CHEEK_IN[1], CHEEK_OUT[1], ck), lerp(CHEEK_IN[2], CHEEK_OUT[2], ck));
      c.scale.setScalar(lerp(0.8, 1.2, ck));
      c.visible = ck > 0.001; // 다 들어가 있을 땐 그리지 않음 (어차피 머리 속)
    });
    ears.forEach((e, i) => { e.rotation.x = -0.25 * P.ear * (i ? 1 : 0.6) - 0.2 * P.perk; });
  };

  return C.api;
}
