// 인형뽑기 인형 모양 (shared/gacha.js DOLLS): 집에 놓는 가구(home.js furnShape)와 인형뽑기 기계 안(gacha.js)이 같이 쓴다
// 바닥(y 0)에 앉은 봉제 인형 · 높이 약 0.55m · 앞이 -z. 귀엽게: 머리가 몸보다 훨씬 크고 납작 동글 · 눈은 크고 낮고 멀리 · 코와 입은 눈 사이에 작게 · 팔다리는 짧고 통통
import * as THREE from 'three';
import { paint } from './materials.js';

const s = (r, x, y, z, c, sx = 1, sy = 1, sz = 1, seg = 10, rz = 0, ry = 0) => paint(new THREE.SphereGeometry(r, seg, Math.max(5, seg - 3)).scale(sx, sy, sz).rotateZ(rz).rotateY(ry).translate(x, y, z), c);
// 제자리에서 기울인 공 (귀·날개·지느러미): rz 앞에서 볼 때 기울기 · ry 위에서 볼 때 돌기
const sr = (r, x, y, z, c, sx, sy, sz, rz = 0, ry = 0) => s(r, x, y, z, c, sx, sy, sz, 10, rz, ry);
const cone = (r, h, x, y, z, c, rx = 0, rz = 0, seg = 8) => paint(new THREE.ConeGeometry(r, h, seg).rotateX(rx).rotateZ(rz).translate(x, y, z), c);
const EYE = 0x2a2230, CHEEK = 0xff9db5, WHITE = 0xffffff, MOUTH = 0x6a4450;
// 머리: 가운데 높이 HY · 반지름 (옆 HX · 위 HT · 앞 HZ)
const HY = 0.32, HX = 0.225, HT = 0.18, HZ = 0.19, HEAD = [HX, HT, HZ, HY, 0];
// 얼굴 겉면에 납작하게 붙인 동그라미 (x, y 는 얼굴 가운데에서 · up 만큼 겉면에서 띄움 · b 는 붙일 공 [옆, 위, 앞 반지름, 높이, z])
function on(r, x, y, c, sx = 1, sy = 1, up = 0, b = HEAD, seg = 9) {
  const z = b[2] * Math.sqrt(Math.max(0, 1 - (x / b[0]) ** 2 - (y / b[1]) ** 2)) + up;
  return s(r, x, b[3] + y, b[4] - z, c, sx, sy, 0.35, seg, 0, -Math.atan2(x / b[0] ** 2, z / b[2] ** 2));
}
// 반짝이는 큰 눈 (흰 점 둘) · 발그레한 볼
function eyes(b = HEAD, x = 0.092, y = -0.035, r = 0.033) {
  const out = [];
  for (const k of [-1, 1]) out.push(on(r, k * x, y, EYE, 0.9, 1.15, 0, b, 12), on(r * 0.36, k * x - r * 0.28, y + r * 0.45, WHITE, 1, 1, r * 0.3, b, 7), on(r * 0.18, k * x + r * 0.3, y - r * 0.4, WHITE, 1, 1, r * 0.3, b, 6));
  return out;
}
const cheeks = (b = HEAD, x = 0.143, y = -0.078) => [-1, 1].map((k) => on(0.027, k * x, y, CHEEK, 1.15, 0.7, 0, b));
// 입: 아래로 볼록한 줄. 'w' 는 둘을 나란히 (동물 입) · 아니면 하나로 웃는 입
const arc = (r, x, y, c, up = 0.004) => paint(new THREE.TorusGeometry(r, 0.0055, 5, 9, Math.PI).rotateZ(Math.PI).translate(x, HY + y, -HZ * Math.sqrt(1 - (x / HX) ** 2 - (y / HT) ** 2) - up), c);
const mouthW = (y = -0.07, up) => [-1, 1].map((k) => arc(0.016, k * 0.016, y, MOUTH, up));
// 같은 틀: 큰 머리 · 작은 몸 · 앞으로 내민 짧은 발 (발바닥 동그라미) · 짧은 팔. o: { body, belly, foot, pad, arm, eyes: false, cheek: false }
function base(c, o = {}) {
  const body = o.body ?? c, out = [paint(new THREE.SphereGeometry(1, 18, 13).scale(HX, HT, HZ).translate(0, HY, 0), c), s(0.125, 0, 0.115, 0.01, body, 1.05, 0.95, 0.95, 12)];
  if (o.belly) out.push(s(0.085, 0, 0.105, -0.065, o.belly, 1, 1, 0.6));
  for (const k of [-1, 1]) {
    out.push(sr(0.05, k * 0.085, 0.045, -0.115, o.foot ?? body, 1, 0.9, 1.15, 0, k * -0.25));
    if (o.pad) out.push(sr(0.026, k * 0.1, 0.047, -0.163, o.pad, 1, 1, 0.45, 0, k * -0.25));
    out.push(sr(0.042, k * 0.125, 0.135, -0.045, o.arm ?? body, 0.8, 1.35, 0.85, k * 0.55));
  }
  if (o.eyes !== false) out.push(...eyes());
  if (o.cheek !== false) out.push(...cheeks());
  return out;
}
// 목 앞 리본
const bow = (c, x = 0, y = 0.165, z = -0.135, k = 1) => [-1, 1].map((d) => sr(0.03 * k, x + d * 0.03 * k, y, z, c, 1.15, 0.8, 0.5, d * 0.35)).concat(s(0.014 * k, x, y, z - 0.012 * k, c, 1, 1, 1, 7));
const PLUSH = {
  // 토끼: 크림 하양 · 한쪽 끝이 접힌 긴 귀 (안은 분홍) · 분홍 리본 · 솜 꼬리
  plushBunny: () => {
    const c = 0xfff6f2, pink = 0xffb8ca, out = base(c, { pad: pink });
    out.push(sr(0.05, -0.085, HY + 0.245, 0.01, c, 0.95, 2.3, 0.6, 0.12), sr(0.03, -0.086, HY + 0.24, -0.018, pink, 0.9, 2.5, 0.35, 0.12));
    out.push(sr(0.05, 0.09, HY + 0.2, 0.01, c, 0.95, 1.5, 0.6, -0.2), sr(0.048, 0.142, HY + 0.235, -0.015, c, 0.95, 1.5, 0.6, -2.2), sr(0.028, 0.144, HY + 0.23, -0.04, pink, 0.85, 1.5, 0.35, -2.2)); // 접힌 귀
    out.push(on(0.013, 0, -0.048, 0xff8fa8, 1.3, 0.9, 0.004), ...mouthW(-0.062), ...bow(0xff9db5), s(0.05, 0, 0.09, 0.13, WHITE, 1, 1, 1, 8));
    return out;
  },
  // 병아리: 노란 동글이 · 작은 주황 부리 · 머리 위 솜털 · 파닥이는 짧은 날개
  plushChick: () => {
    const c = 0xffe27a, out = base(c, { belly: 0xfff3bd, foot: 0xffa552, arm: 0xffd34d });
    out.push(on(0.024, 0, -0.05, 0xff9a3c, 1.25, 0.75, 0.008), on(0.018, 0, -0.064, 0xf0842a, 1.1, 0.6, 0.004));
    out.push(sr(0.024, 0, HY + HT + 0.02, 0, c, 0.65, 1.7, 0.65), sr(0.02, -0.03, HY + HT + 0.008, 0, c, 0.65, 1.6, 0.65, 0.65), sr(0.02, 0.03, HY + HT + 0.008, 0, c, 0.65, 1.6, 0.65, -0.65));
    out.push(s(0.04, 0, 0.13, 0.13, 0xffd34d, 1, 0.8, 1.2));
    return out;
  },
  // 개구리: 연두 · 머리 위 볼록 눈 (반짝) · 활짝 웃는 입 · 크림 배
  plushFrog: () => {
    const c = 0x9bdc7c, out = base(c, { belly: 0xeffbc9, eyes: false });
    for (const k of [-1, 1]) {
      const b = [0.068, 0.068, 0.068, HY + 0.135, -0.03], ex = k * 0.11;
      out.push(s(0.068, ex, b[3], b[4], c, 1, 1, 1, 12), s(0.05, ex, b[3] + 0.004, b[4] - 0.036, WHITE, 1, 1, 0.75, 12), s(0.034, ex - k * 0.006, b[3] + 0.002, b[4] - 0.066, EYE, 1, 1.1, 0.5), s(0.012, ex - k * 0.006 - 0.01, b[3] + 0.016, b[4] - 0.082, WHITE, 1, 1, 0.6, 7));
    }
    out.push(arc(0.05, 0, -0.018, 0x4f8a3c, 0.002));
    return out;
  },
  // 판다: 하얀 큰 얼굴 · 까만 동그란 귀와 처진 눈 무늬 · 까만 팔다리 · 손에 대나무 잎
  plushPanda: () => {
    const K = 0x43434e, out = base(0xfcfbf6, { arm: K, foot: K, pad: 0xffb8ca, eyes: false });
    for (const k of [-1, 1]) {
      out.push(s(0.062, k * 0.155, HY + 0.145, 0.015, K, 1, 1, 0.65));
      out.push(on(0.05, k * 0.095, -0.035, K, 0.95, 1.1), on(0.026, k * 0.09, -0.03, EYE, 1, 1.1, 0.012), on(0.012, k * 0.09 - 0.008, -0.018, WHITE, 1, 1, 0.022, HEAD, 7), on(0.006, k * 0.09 + 0.01, -0.043, WHITE, 1, 1, 0.022, HEAD, 6));
    }
    out.push(on(0.015, 0, -0.05, K, 1.35, 0.85, 0.004), ...mouthW(-0.065));
    out.push(sr(0.03, 0.15, 0.19, -0.09, 0x86cc6a, 0.5, 1.7, 0.3, -0.5), sr(0.026, 0.125, 0.2, -0.095, 0xa5df84, 0.5, 1.6, 0.3, 0.35));
    return out;
  },
  // 고양이: 살구색 · 쫑긋 세모 귀 · 이마 줄무늬 셋 · 크림 입가 · 방울 목걸이 · 말린 꼬리
  plushCat: () => {
    const c = 0xffc588, d = 0xf09a4e, cr = 0xfff5e6, out = base(c, { belly: cr, foot: cr, pad: 0xffb8ca });
    for (const k of [-1, 1]) out.push(cone(0.07, 0.12, k * 0.135, HY + 0.165, 0, c, 0, -k * 0.35, 10), cone(0.042, 0.08, k * 0.133, HY + 0.158, -0.036, 0xffb8ca, 0, -k * 0.35, 8));
    for (const k of [-1, 0, 1]) out.push(on(0.014, k * 0.038, 0.125 - Math.abs(k) * 0.006, d, 0.7, k ? 1.7 : 2.3));
    out.push(on(0.04, 0, -0.07, cr, 1.35, 0.8), on(0.012, 0, -0.05, 0xff8fa8, 1.3, 0.9, 0.014), ...mouthW(-0.063, 0.016));
    out.push(paint(new THREE.TorusGeometry(0.095, 0.012, 6, 16).rotateX(Math.PI / 2).translate(0, 0.17, 0), 0xf0647c), s(0.024, 0, 0.155, -0.115, 0xffd34d, 1, 1, 1, 9));
    const tail = new THREE.CatmullRomCurve3([[0.04, 0.05, 0.12], [0.16, 0.07, 0.17], [0.22, 0.17, 0.14], [0.17, 0.24, 0.13]].map((p) => new THREE.Vector3(...p)));
    out.push(paint(new THREE.TubeGeometry(tail, 12, 0.028, 7), c), s(0.034, 0.17, 0.245, 0.13, d));
    return out;
  },
  // 펭귄: 파스텔 남색 · 하트처럼 갈라진 흰 얼굴 · 작은 부리 · 하늘색 목도리
  plushPenguin: () => {
    const c = 0x5b7fae, out = base(c, { belly: WHITE, foot: 0xffb84d, eyes: false, cheek: false });
    const f = [HX * 1.02, HT * 1.02, HZ * 1.04, HY, 0];
    for (const k of [-1, 1]) out.push(sr(0.1, k * 0.07, HY - 0.025, -0.115, WHITE, 1.05, 1.05, 0.82, 0, k * -0.35));
    out.push(s(0.09, 0, HY - 0.075, -0.112, WHITE, 1.3, 0.75, 0.82));
    const b = [f[0], f[1], f[2] + 0.012, HY, 0];
    out.push(...eyes(b, 0.082, -0.03), ...cheeks(b, 0.125, -0.075), on(0.022, 0, -0.052, 0xffb03a, 1.25, 0.75, 0.012, b));
    out.push(paint(new THREE.TorusGeometry(0.1, 0.024, 7, 16).rotateX(Math.PI / 2).translate(0, 0.165, 0), 0xff8fa3), sr(0.03, 0.07, 0.12, -0.12, 0xff8fa3, 0.8, 1.6, 0.5, 0.15));
    return out;
  },
  // 아기 돼지: 뽀얀 분홍 · 동글납작 코 · 앞으로 접힌 귀 · 머리 위 새싹 · 돌돌 꼬리
  plushPig: () => {
    const c = 0xffc9d6, d = 0xff9db5, out = base(c, { belly: 0xffe3ea, foot: d });
    out.push(paint(new THREE.CylinderGeometry(0.04, 0.043, 0.035, 16).scale(1.2, 1, 0.9).rotateX(Math.PI / 2).translate(0, HY - 0.055, -HZ - 0.002), d));
    for (const k of [-1, 1]) out.push(s(0.008, k * 0.017, HY - 0.053, -HZ - 0.02, 0xc25f7c, 1, 1.4, 0.5, 6), sr(0.058, k * 0.14, HY + 0.13, -0.04, c, 0.85, 1.1, 0.4, k * -0.7), sr(0.034, k * 0.143, HY + 0.127, -0.06, d, 0.85, 1.1, 0.3, k * -0.7));
    for (const k of [-1, 1]) out.push(sr(0.028, k * 0.03, HY + HT + 0.045, 0, 0x8fd16a, 1.2, 0.55, 0.7, k * 0.45)); // 새싹
    out.push(paint(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6).translate(0, HY + HT + 0.015, 0), 0x6fb552));
    out.push(paint(new THREE.TorusGeometry(0.024, 0.009, 6, 12, Math.PI * 1.7).translate(0, 0.12, 0.14), d));
    return out;
  },
  // 아기 공룡: 민트 · 머리부터 꼬리까지 둥근 노란 돌기 · 볼록 주둥이 · 송곳니 하나 · 통통한 꼬리
  plushDino: () => {
    const c = 0x92e3c4, y = 0xffdc7a, out = base(c, { belly: 0xf6fbd0, pad: 0xf6fbd0 });
    out.push(s(0.075, 0, HY - 0.07, -0.135, 0xa9edd2, 1.35, 0.72, 0.95, 12));
    for (const k of [-1, 1]) out.push(s(0.007, k * 0.022, HY - 0.045, -0.2, 0x4f9a80, 1, 1, 0.6, 6));
    out.push(paint(new THREE.TorusGeometry(0.03, 0.0055, 5, 10, Math.PI).rotateZ(Math.PI).translate(0, HY - 0.068, -0.205), 0x4f9a80), cone(0.009, 0.02, 0.02, HY - 0.1, -0.2, WHITE, Math.PI, 0, 6));
    [[HY + 0.185, -0.05, 0.036], [HY + 0.17, 0.07, 0.042], [HY + 0.07, 0.17, 0.038], [0.17, 0.13, 0.03], [0.105, 0.21, 0.026]].forEach(([py, z, r]) => out.push(s(r, 0, py, z, y, 0.55, 1.15, 1.1, 9)));
    out.push(s(0.07, 0, 0.06, 0.15, c, 1, 0.8, 1.4), s(0.04, 0, 0.06, 0.25, c, 0.9, 0.85, 1.4));
    return out;
  },
  // 아기 고래: 동글동글한 하늘색 한 덩이 · 흰 배 · 짧은 지느러미 · 치켜든 하트 꼬리 · 머리 위 물방울
  plushWhale: () => {
    const c = 0x8cc8fa, W = [0.235, 0.19, 0.24, 0.195, 0], w = 0xbfe6ff, out = [];
    out.push(paint(new THREE.SphereGeometry(1, 18, 13).scale(W[0], W[1], W[2]).translate(0, W[3], 0), c), s(0.2, 0, 0.115, -0.03, 0xf4faff, 1.06, 0.58, 1.1, 14));
    out.push(...eyes(W, 0.115, 0.01, 0.034), ...cheeks(W, 0.16, -0.035), paint(new THREE.TorusGeometry(0.02, 0.0055, 5, 9, Math.PI).rotateZ(Math.PI).translate(0, W[3] - 0.008, -W[2] - 0.003), MOUTH));
    for (const k of [-1, 1]) out.push(sr(0.06, k * 0.235, 0.1, -0.02, c, 1.2, 0.45, 0.8, k * -0.4), sr(0.062, k * 0.06, 0.36, 0.27, c, 1.35, 0.7, 0.45, k * 0.55));
    out.push(sr(0.06, 0, 0.27, 0.235, c, 0.8, 1.5, 0.8));
    out.push(paint(new THREE.CylinderGeometry(0.01, 0.014, 0.07, 7).translate(0, 0.41, -0.03), w), s(0.028, -0.036, 0.46, -0.03, w, 1.1, 0.9, 1, 8), s(0.028, 0.036, 0.46, -0.03, w, 1.1, 0.9, 1, 8), s(0.02, 0, 0.5, -0.03, w, 1, 1.2, 1, 8));
    return out;
  },
  // 유니콘: 우유빛 · 통통한 금빛 뿔 · 파스텔 구름 갈기와 앞머리 · 이마 옆 별 대신 분홍 리본 · 솜사탕 꼬리
  plushUnicorn: () => {
    const c = 0xfffafd, P = [0xffb3c6, 0xffd6a8, 0xfff3a8, 0xb8f0c8, 0xb3dcff, 0xd9c2ff], out = base(c, { foot: 0xd9c2ff, eyes: false });
    out.push(...eyes(HEAD, 0.095, -0.03, 0.035));
    out.push(cone(0.034, 0.13, 0, HY + HT + 0.05, -0.05, 0xffd86b, -0.2, 0, 10));
    for (const [y, r] of [[0.012, 0.031], [0.045, 0.024]]) out.push(paint(new THREE.TorusGeometry(r, 0.006, 5, 12).rotateX(Math.PI / 2 - 0.2).translate(0, HY + HT + y, -0.045 - y * 0.2), 0xf2b53a));
    for (const k of [-1, 1]) out.push(cone(0.042, 0.085, k * 0.13, HY + 0.17, 0.01, c, 0, -k * 0.35, 9), cone(0.024, 0.055, k * 0.13, HY + 0.165, -0.018, 0xffb3c6, 0, -k * 0.35, 8));
    P.forEach((col, i) => { const a = 0.25 + i * 0.42; out.push(s(0.062, (i % 2 ? 1 : -1) * 0.035, HY + Math.cos(a) * 0.175, Math.sin(a) * 0.18, col, 1.1, 1, 1)); }); // 뒤 갈기
    out.push(s(0.045, -0.055, HY + 0.145, -0.11, P[0], 1.2, 0.8, 0.8), s(0.04, 0.05, HY + 0.15, -0.105, P[4], 1.2, 0.8, 0.8), s(0.036, -0.115, HY + 0.12, -0.085, P[5], 1.1, 0.9, 0.8)); // 앞머리
    out.push(...mouthW(-0.065), s(0.05, 0, 0.12, 0.15, P[5]), s(0.045, 0.02, 0.18, 0.18, P[0]), s(0.036, -0.015, 0.23, 0.18, P[4]));
    return out;
  },
};
export const plushParts = (id) => (PLUSH[id] ? PLUSH[id]() : null);
