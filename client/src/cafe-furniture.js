// 카페 의자·테이블 모양 (카페 안 cafe-room.js 와 테라스 build.js 가 함께 쓴다)
// 의자: 둥근 방석 · 살짝 벌어진 다리 · 고양이 귀가 달린 등받이. 테이블: 모서리가 둥근 상판 · 도톰한 기둥과 둥근 받침 · 자리마다 동그란 깔개 · 꽃병
// 높이는 앉은 캐릭터 몸에 맞춘다 (앉은 엉덩이 밑이 바닥에서 약 0.37m · 어깨 0.72m: 상판이 어깨보다 조금 낮아야 잔에 손이 닿는다)
import * as THREE from 'three';
import { paint } from './materials.js';

export const CAFE_SEAT_H = 0.4; // 방석 윗면 (바닥에서 m)
export const CAFE_TOP_H = 0.6; // 테이블 윗면
export const CAFE_TOP_R = 0.4; // 상판 반지름
export const CAFE_DISH_R = 0.28; // 잔·접시가 놓이는 자리: 테이블 가운데에서 앉은 쪽으로
const MAT_H = 0.008; // 깔개 두께

const cyl = (rb, rt, h, x, y, z, c, seg = 14) => paint(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), c);
const ball = (r, x, y, z, c, sx = 1, sy = 1, sz = 1, seg = 10) => paint(new THREE.SphereGeometry(r, seg, 7).scale(sx, sy, sz).translate(x, y, z), c);
const lathe = (pts, c, seg = 24) => paint(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), c);
// 두 점을 잇는 둥근 막대 (아래 굵기 ra → 위 굵기 rb)
function rod(a, b, ra, rb, c, seg = 8) {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return paint(new THREE.CylinderGeometry(rb, ra, len, seg).translate(0, len / 2, 0).applyQuaternion(q).translate(...a), c);
}
// 고양이 얼굴 윤곽 (가운데 0,0 · w × h, 위에 두 귀)
function catShape(w, h) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2, r = h * 0.42;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y * 0.5);
  s.quadraticCurveTo(x * 1.02, y * 1.25, x * 0.86, y * 1.6); // 오른쪽 귀
  s.quadraticCurveTo(x * 0.6, y * 1.35, x * 0.42, y); s.lineTo(-x * 0.42, y);
  s.quadraticCurveTo(-x * 0.6, y * 1.35, -x * 0.86, y * 1.6); // 왼쪽 귀
  s.quadraticCurveTo(-x * 1.02, y * 1.25, -x, y * 0.5); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}
const slab = (shape, depth, c, bevel = 0.008) => paint(new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, bevel - depth / 2), c);

// 의자 (앞이 +z · 가운데 0,0 · 바닥 0): wood 나무 색 · dark 다리 색 · cushion 방석 색
export function cafeChair({ wood = 0xc98d55, dark = 0x7a5034, cushion = 0xf6c1cf } = {}) {
  const g = [], H = CAFE_SEAT_H;
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.push(rod([a * 0.2, 0, b * 0.19 - 0.005], [a * 0.145, H - 0.09, b * 0.135], 0.021, 0.029, dark)); // 다리
  for (const a of [-1, 1]) g.push(rod([a * 0.181, 0.13, -0.17], [a * 0.181, 0.13, 0.165], 0.014, 0.014, dark, 6)); // 옆 버팀대
  g.push(rod([-0.18, 0.13, 0], [0.18, 0.13, 0], 0.014, 0.014, dark, 6));
  g.push(lathe([[0, H - 0.1], [0.2, H - 0.1], [0.228, H - 0.085], [0.23, H - 0.065], [0.215, H - 0.05], [0, H - 0.05]], wood)); // 앉는 판
  g.push(lathe([[0.19, H - 0.052], [0.208, H - 0.04], [0.21, H - 0.025], [0.195, H - 0.008], [0.15, H], [0, H]], cushion)); // 폭신한 방석
  for (const a of [-1, 1]) g.push(rod([a * 0.13, H - 0.08, -0.17], [a * 0.125, H + 0.3, -0.245], 0.024, 0.021, dark)); // 등받이 기둥
  const back = [slab(catShape(0.4, 0.23), 0.04, wood), slab(catShape(0.29, 0.14), 0.03, cushion).translate(0, -0.008, 0.017)]; // 고양이 귀 등받이 + 쿠션
  for (const k of back) g.push(k.rotateX(-0.19).translate(0, H + 0.33, -0.235));
  return g;
}

// 테이블 (가운데 0,0 · 바닥 0): seats [[방향(라디안), 깔개 색], …] 앉는 쪽마다 깔개 · flower 꽃 색 · vase [x, z] 꽃병 자리
export function cafeTable({ top = 0xe9c08a, rim = 0xb5773f, leg = 0x7a5034, seats = [], flower = 0xf28aa0, vase = [0, 0] } = {}) {
  const H = CAFE_TOP_H, R = CAFE_TOP_R, g = [];
  g.push(lathe([[0, H - 0.055], [R - 0.04, H - 0.055], [R - 0.006, H - 0.042], [R, H - 0.026], [R - 0.006, H - 0.01], [R - 0.022, H - 0.002]], rim, 32)); // 둥근 테두리
  g.push(lathe([[R - 0.022, H - 0.002], [R - 0.03, H], [0, H]], top, 32)); // 밝은 윗면
  g.push(lathe([[0.215, 0], [0.22, 0.018], [0.2, 0.036], [0.11, 0.055], [0.055, 0.085], [0.04, 0.14], [0.046, 0.24], [0.058, 0.32], [0.046, 0.4], [0.05, 0.46], [0.1, H - 0.075], [0.15, H - 0.055]], leg, 20)); // 받침 + 도톰한 기둥
  for (const [a, c] of seats) {
    const x = Math.sin(a) * CAFE_DISH_R, z = Math.cos(a) * CAFE_DISH_R;
    g.push(cyl(0.105, 0.102, MAT_H, x, H + MAT_H / 2, z, c, 22));
  }
  const [vx, vz] = vase;
  g.push(lathe([[0, H], [0.04, H], [0.056, H + 0.03], [0.052, H + 0.056], [0.028, H + 0.085], [0.034, H + 0.1]], 0xffffff, 12).translate(vx, 0, vz)); // 동그란 꽃병
  g.push(ball(0.036, vx + 0.03, H + 0.115, vz, 0x6fb04a, 1.1, 0.5, 0.7, 6), ball(0.036, vx - 0.03, H + 0.115, vz, 0x6fb04a, 1.1, 0.5, 0.7, 6)); // 잎 둘
  for (let k = 0; k < 5; k++) { const q = (k / 5) * Math.PI * 2; g.push(ball(0.034, vx + Math.cos(q) * 0.036, H + 0.155, vz + Math.sin(q) * 0.036, flower, 1, 0.6, 1, 6)); } // 꽃잎 다섯 (작으면 테두리에 까맣게 뭉친다)
  g.push(ball(0.026, vx, H + 0.172, vz, 0xf7d34a, 1, 0.8, 1, 6));
  return g;
}
export const CAFE_DISH_Y = CAFE_TOP_H + MAT_H; // 깔개 윗면: 잔·접시 바닥
