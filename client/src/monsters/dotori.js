// 도토리 다람쥐: 깊은 숲 어귀(Lv20~)에 사는 작고 날쌘 다람쥐. 머리에 도토리 깍정이 모자를 쓰고, 두 앞발로 도토리를 꼭 쥐고 다닌다
// 특기: 도토리 오물오물 갉아 먹기 · 공격: 도토리를 머리 위로 들었다가 휙 던짐 (볼주머니에서 새 도토리가 또 나옴)
// 몸 묶음·얼굴·공통 동작은 forestkit.js. 몸 크기 단위는 몽당연필과 같다 (광장 몬스터가 SCALE 배로 키움)
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, outBack, wobble, lerp } from './forestkit.js';

export const DOTORI_MOTIONS = {
  walk: { label: '걷기 (폴짝폴짝)', loop: true },
  nibble: { label: '도토리 오물오물', dur: 2.6 },
  attack: { label: '공격 (도토리 던지기)', dur: 1.5 },
};

const TOP = 0.15;
const NUT_HOLD = [0, 0.05, 0.043]; // 앞발로 쥔 도토리 자리 (몸 기준)

export function createDotori({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '도토리 다람쥐', motions: DOTORI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const FUR = mat('#c8743a', 0.85);
  const FUR2 = mat('#d98c4c', 0.95); // 꼬리 (조금 밝게)
  const BELLY = mat('#f6e3c4', 0.9);
  const DARK = mat('#6e4128', 0.8);
  const NUT = mat('#b9783e', 0.5);
  const CAP = mat('#7f5531', 0.95);
  const PINK = mat('#f0a0a0', 0.9);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸통: 동글동글한 배 · 크림색 배
  add(sph(1, 22, 16).scale(0.038, 0.042, 0.036).translate(0, 0.045, 0), FUR, core, '몸');
  add(sph(1, 16, 12).scale(0.024, 0.03, 0.012).translate(0, 0.043, 0.027), BELLY, core, '배');
  // 뒷발
  for (const s of [-1, 1]) add(sph(1, 12, 8).scale(0.012, 0.007, 0.017).translate(s * 0.019, 0.006, 0.016), DARK, core, '발');

  // 머리 (끄덕·갸웃): 몸 위에 큼직하게
  const head = new THREE.Group();
  head.position.set(0, 0.083, 0.006);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.019, 0], r: [0.035, 0.0315, 0.0315] };
  add(sph(1, 22, 16).scale(...HEAD.r).translate(...HEAD.c), FUR, head, '머리');
  const cheeks = [-1, 1].map((s) => { // 볼주머니 (오물오물할 때 볼록)
    const o = add(sph(1, 14, 10).scale(0.0095, 0.008, 0.008), BELLY, head, '볼');
    o.position.set(s * 0.017, 0.008, 0.022);
    return o;
  });
  const nose = add(sph(0.0045, 10, 8), DARK, head, '코');
  nose.position.copy(C.onShape(HEAD, 0, 0.013, 0.002).p);
  C.makeFace(HEAD, { eye: 0.025, gap: 0.0135, y: 0.023, mouthY: 0.006, mouthW: 0.013, mouth: 'tooth', blush: [0.022, 0.012, 0.012] });
  // 귀: 양옆 위로 쫑긋 (끝에 털 한 가닥)
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.024, 0.038, -0.004);
    g.rotation.z = -s * 0.35;
    head.add(g);
    add(new THREE.ConeGeometry(0.0085, 0.02, 10).translate(0, 0.01, 0), FUR, g, '귀');
    add(new THREE.ConeGeometry(0.0045, 0.012, 8).translate(0, 0.008, 0.003), PINK, g, '귀안');
    add(new THREE.ConeGeometry(0.003, 0.01, 6).translate(0, 0.024, 0), DARK, g, '귀털');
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
  const paws = [-1, 1].map((s) => add(sph(1, 10, 8).scale(0.0075, 0.009, 0.0075), DARK, core, '앞발'));

  // 꼬리: 등 뒤로 크게 말려 올라간 복슬 꼬리 (동그란 털뭉치를 줄지어)
  const tail = new THREE.Group();
  tail.position.set(0, 0.028, -0.03);
  core.add(tail);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.018, -0.03), new THREE.Vector3(0, 0.058, -0.046),
    new THREE.Vector3(0, 0.098, -0.037), new THREE.Vector3(0, 0.118, -0.012), new THREE.Vector3(0, 0.11, 0.006),
  ]);
  const tailBits = [];
  for (let i = 0; i <= 9; i++) {
    const s = i / 9;
    const p = curve.getPoint(s);
    const r = 0.013 + 0.015 * Math.sin(PI * Math.min(1, s * 1.05)) + 0.004 * s;
    const o = add(sph(r, 14, 10), i > 7 ? BELLY : FUR2, tail, '꼬리');
    o.position.copy(p);
    tailBits.push({ o, p, s });
  }

  hooks.lie = 0.04;
  hooks.sweatAt = [0.03, 0.115, 0.02];
  hooks.bangX = 0.045;
  hooks.topY = TOP;
  const furBit = sph(0.006, 8, 6);
  hooks.hitFx = () => C.chips(furBit, [FUR, BELLY], core, 0.06, 5);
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
    P.cheek = 1; P.ear = 0;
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
      const land = f < 0.14 ? 1 - f / 0.14 : 0;
      P.sy *= 1 - 0.12 * land + 0.06 * air;
      P.sxz *= 1 + 0.07 * land;
      P.tx = -0.35 * Math.sin((f - 0.2) * PI * 2);
      P.hx = -0.1 * air;
      return true;
    }
    if (state === 'nibble') {
      // 앉아서 도토리를 입에 갖다 대고 오물오물 (볼이 볼록, 부스러기가 톡톡) → 꿀꺽, 뿌듯
      const up = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, 2.15, 2.45)));
      P.sy *= 1 + 0.05 * up;
      P.rx = -0.1 * up;
      P.nut = [0, lerp(NUT_HOLD[1], 0.083, up), lerp(NUT_HOLD[2], 0.048, up)];
      if (u > 0.35 && u < 2.15) {
        const chew = Math.sin(u * 28);
        P.hx = 0.08 + 0.04 * chew;
        P.nut[1] += 0.002 * chew;
        P.eyes = 'happy';
        P.mouth = 'cat';
        P.cheek = 1 + 0.35 * smooth(seg(u, 0.35, 1.2));
        P.tz += Math.sin(u * 9) * 0.1;
        if (once('c1', 0.6) || once('c2', 1.1) || once('c3', 1.6) || once('c4', 2.0)) crumbs();
      }
      P.ns = u > 1.5 && u < 2.2 ? 1 - 0.3 * seg(u, 1.5, 2.1) : 1; // 조금 갉아 먹혀 작아짐
      if (u >= 2.15) { const w = wobble(u - 2.15, 7, 22); P.sy = 1 - 0.1 * w; P.sxz = 1 + 0.06 * w; P.eyes = 'happy'; P.cheek = 1.35 - 0.35 * seg(u, 2.15, 2.5); }
      return true;
    }
    if (state === 'attack') {
      // 도토리를 머리 위로 번쩍 → 몸을 젖혔다가 휙 던짐(0.47초에 닿음) → 볼주머니에서 새 도토리가 쏙
      const wind = smooth(seg(u, 0, 0.3));
      const fling = seg(u, 0.3, 0.45);
      P.rx = -0.3 * wind;
      P.nut = [0.006, lerp(NUT_HOLD[1], 0.135, wind), lerp(NUT_HOLD[2], -0.005, wind)];
      P.eyes = 'squint';
      P.mouth = 'grit';
      P.tx = 0.3 * wind;
      if (u >= 0.3) {
        const f = 1 - (1 - fling) ** 2;
        P.rx = lerp(-0.3, 0.35, f);
        P.nut = [0.006, lerp(0.135, 0.09, f), lerp(-0.005, 0.07, f)];
        P.tx = lerp(0.3, -0.4, f);
      }
      if (once('throw', 0.42)) throwAcorn();
      if (u > 0.42) {
        P.ns = u < 1.0 ? 0 : outBack(seg(u, 1.0, 1.2), 3);
        const back = smooth(seg(u, 0.55, 0.95));
        P.rx = lerp(0.35, 0, back);
        P.tx = lerp(-0.4, 0, back);
        P.nut = [...NUT_HOLD];
        P.eyes = u < 1.0 ? 'happy' : 'open';
        P.mouth = u < 1.0 ? 'cat' : 'smile';
        P.cheek = u > 0.85 && u < 1.05 ? 1.3 : 1; // 볼주머니에서 꺼냄
      }
      return true;
    }
    // 공통 동작 (발견·화남·맞음·쓰러짐·등장): 꼬리는 바짝 서고, 쓰러지면 축 늘어진다
    if (state === 'notice' || state === 'angry') P.tx = -0.2;
    if (state === 'hit') P.tx = 0.3 * Math.exp(-4 * u);
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx, P.hy, P.hz);
    tail.rotation.set(P.tx + 0.5 * P.limp, 0, P.tz * (1 - P.limp));
    tail.scale.setScalar(1 + 0.12 * P.perk);
    nut.position.set(...P.nut);
    nut.visible = P.ns > 0.01;
    nut.scale.setScalar(Math.max(0.01, P.ns));
    paws.forEach((p, i) => p.position.set(P.nut[0] + (i ? 1 : -1) * 0.012, P.nut[1] - 0.002, P.nut[2] - 0.004));
    for (const c of cheeks) c.scale.setScalar(P.cheek);
    ears.forEach((e, i) => { e.rotation.x = -0.25 * P.ear * (i ? 1 : 0.6) - 0.2 * P.perk; });
  };

  return C.api;
}
