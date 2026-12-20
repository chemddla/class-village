// 고양이 NPC 가 건물에서 일할 때 손에 쥐는 작은 소품 (villager/work-actions.js 동작이 equip 으로 쥔다)
// 고양이는 어깨가 0.6m 쯤이라 0.9m 작업대·계산대 위에 손이 닿지 않는다: 그래서 작업대 위에서 하는 일 대신
// 손에 든 물건으로 몸 앞에서 하는 일로 보여 준다 (망치로 판자 두드리기 · 사발에 약 빻기 · 장부에 쓰기 …)
// 도구 공간은 equipment.js 와 같다: 쥐는 곳이 원점, 손잡이→머리 방향이 +Y. grip() 으로 감싸면 +Y 가 손의 +Z(팔을 내렸을 때 앞쪽)
// 아주 작게 그린다 (고양이 몸 배율 1.7 을 곱하면 실제 크기 · 머리가 커서 소품도 조금 크게)
import * as THREE from 'three';

const PI = Math.PI;
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const WOOD = () => mat('#b98a55', { roughness: 0.85 });
const DARK = () => mat('#6e4526', { roughness: 0.85 });
const IRON = () => mat('#9aa3ad', { roughness: 0.35, metalness: 0.4 });
const PAPER = () => mat('#fbf6e8', { roughness: 0.9 });

function part(geo, material, parent, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r1, r2, h, n = 10) => new THREE.CylinderGeometry(r1, r2, h, n);
function grip(tool) {
  const g = new THREE.Group();
  g.rotation.x = PI / 2;
  g.add(tool);
  return g;
}
const group = () => new THREE.Group();

// 망치: 짧은 자루 + 쇠머리 (치는 면이 도구 +Z)
function hammer() {
  const g = group();
  part(cyl(0.008, 0.009, 0.13, 8), WOOD(), g, [0, 0.03, 0]);
  part(box(0.028, 0.03, 0.065), IRON(), g, [0, 0.1, 0.006]);
  part(cyl(0.017, 0.017, 0.012, 10), IRON(), g, [0, 0.1, 0.04], [PI / 2, 0, 0]); // 치는 면
  return grip(g);
}
// 판자 조각 (왼손: 두드리거나 다듬는 것)
function plank() {
  const g = group();
  part(box(0.12, 0.018, 0.06), mat('#d8b27a', { roughness: 0.85 }), g, [0, -0.01, 0.025]);
  return g;
}
// 톱: 손잡이 + 넓적한 날
// 손가락 쪽(-Y: 아래팔을 앞으로 내밀면 앞)으로 날이 뻗고 톱니는 -Z(그때 아래)
function saw() {
  const g = group();
  part(box(0.02, 0.05, 0.03), DARK(), g, [0, 0, 0]);
  const blade = part(box(0.004, 0.15, 0.045), IRON(), g, [0, -0.09, -0.012]);
  for (let i = 0; i < 6; i++) part(box(0.005, 0.008, 0.008), IRON(), blade, [0, -0.06 + i * 0.025, -0.024], [PI / 4, 0, 0]); // 톱니
  return g;
}
// 대패: 나무 몸통 + 손잡이 혹 (두 손으로 쥔다)
function woodPlane() {
  const g = group();
  part(box(0.05, 0.035, 0.12), mat('#c99a62', { roughness: 0.8 }), g, [0, -0.01, 0.03]);
  part(cyl(0.012, 0.012, 0.03, 8), DARK(), g, [0, 0.02, 0.0]);
  part(box(0.052, 0.006, 0.03), IRON(), g, [0, 0.003, 0.03]); // 날
  return g;
}
// 손풀무: 두 쪽 나무판 사이 가죽 주름 + 앞 주둥이 (두 손으로 쥐고 누른다)
function bellows() {
  const g = group();
  part(box(0.07, 0.008, 0.11), WOOD(), g, [0, 0.022, 0.04]);
  part(box(0.07, 0.008, 0.11), WOOD(), g, [0, -0.022, 0.04]);
  part(box(0.06, 0.036, 0.09), mat('#8a5a3a', { roughness: 0.9 }), g, [0, 0, 0.035]);
  part(cyl(0.004, 0.009, 0.05, 8), IRON(), g, [0, 0, 0.11], [PI / 2, 0, 0]);
  return g;
}
// 숫돌 (왼손) · 짧은 칼 (오른손)
function whetstone() {
  const g = group();
  part(box(0.1, 0.022, 0.035), mat('#7d8a7a', { roughness: 0.95 }), g, [0.03, 0.015, 0.02]);
  return g;
}
function blade() {
  const g = group();
  part(cyl(0.008, 0.008, 0.045, 8), DARK(), g, [0, 0, 0]);
  part(box(0.024, 0.006, 0.02), IRON(), g, [0, 0.026, 0]);
  part(box(0.018, 0.12, 0.004), mat('#dfe5ec', { roughness: 0.25, metalness: 0.4 }), g, [0, 0.088, 0]);
  return grip(g);
}
// 약사발 (왼손) · 공이 (오른손)
function mortar() {
  const g = group();
  part(cyl(0.045, 0.03, 0.04, 14), mat('#e9e3d6', { roughness: 0.5 }), g, [0, 0.02, 0.03]);
  part(cyl(0.038, 0.038, 0.004, 14), mat('#7fbf7a', { roughness: 0.9 }), g, [0, 0.039, 0.03]); // 빻는 약초
  return g;
}
function pestle() {
  const g = group();
  part(cyl(0.008, 0.013, 0.1, 10), mat('#e9e3d6', { roughness: 0.5 }), g, [0, 0.03, 0]);
  return grip(g);
}
// 물약병: 둥근 병 + 목 + 코르크 (손에 쥐고 위로 세운다)
function potion() {
  const g = group();
  part(new THREE.SphereGeometry(0.03, 12, 10), mat('#ff7fa8', { roughness: 0.15, transparent: true, opacity: 0.85 }), g, [0, 0.02, 0.012]);
  part(cyl(0.011, 0.013, 0.03, 10), mat('#cfeff5', { roughness: 0.15 }), g, [0, 0.058, 0.012]);
  part(cyl(0.012, 0.01, 0.014, 8), mat('#c9955c', { roughness: 0.9 }), g, [0, 0.078, 0.012]);
  return grip(g);
}
// 장부 (왼손: 펼친 책) · 펜 (오른손)
function notebook() {
  const g = group();
  part(box(0.1, 0.012, 0.075), mat('#3f7fb0', { roughness: 0.7 }), g, [-0.03, 0.006, 0.03]); // 왼손에서 몸 가운데 쪽(-X)으로
  part(box(0.094, 0.006, 0.07), PAPER(), g, [-0.03, 0.015, 0.03]);
  part(box(0.002, 0.007, 0.07), mat('#c8bfa8'), g, [-0.03, 0.019, 0.03]); // 가운데 접힌 줄
  return g;
}
function pen() {
  const g = group();
  part(cyl(0.004, 0.004, 0.08, 6), mat('#e2574c', { roughness: 0.4 }), g, [0, 0.025, 0]);
  part(new THREE.ConeGeometry(0.004, 0.012, 6), mat('#2b2b2e'), g, [0, -0.021, 0], [PI, 0, 0]);
  return grip(g);
}
// 종이 한 장 (왼손: 읽기 · 붙이기 · 도장 찍을 서류)
function sheet() {
  const g = group();
  part(box(0.075, 0.003, 0.1), PAPER(), g, [-0.025, 0.01, 0.04]); // 왼손에서 몸 가운데 쪽(-X)으로
  for (let i = 0; i < 4; i++) part(box(0.05, 0.004, 0.004), mat('#9aa3ad'), g, [-0.025, 0.012, 0.01 + i * 0.018]); // 글줄
  return g;
}
// 돋보기
function magnifier() {
  const g = group();
  part(cyl(0.007, 0.008, 0.06, 8), DARK(), g, [0, 0, 0]);
  part(new THREE.TorusGeometry(0.03, 0.006, 8, 18), mat('#e7b74a', { roughness: 0.3, metalness: 0.5 }), g, [0, 0.062, 0]);
  part(cyl(0.028, 0.028, 0.003, 18), mat('#cfeff5', { roughness: 0.05, transparent: true, opacity: 0.45 }), g, [0, 0.062, 0], [PI / 2, 0, 0]);
  return grip(g);
}
// 깃털 먼지떨이
function duster() {
  const g = group();
  part(cyl(0.006, 0.007, 0.09, 8), DARK(), g, [0, 0.02, 0]);
  const F = ['#f4d8e4', '#f8f1e2', '#e8c9a8'];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    part(new THREE.SphereGeometry(0.02, 7, 5).scale(0.55, 1.6, 0.55), mat(F[i % 3], { roughness: 1 }), g, [Math.sin(a) * 0.014, 0.1, Math.cos(a) * 0.014], [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35]);
  }
  return grip(g);
}
// 가위
function scissors() {
  const g = group();
  const M = mat('#dfe5ec', { roughness: 0.25, metalness: 0.4 });
  for (const s of [-1, 1]) {
    part(new THREE.TorusGeometry(0.012, 0.004, 6, 12), mat('#e2574c', { roughness: 0.4 }), g, [s * 0.012, -0.005, 0]);
    part(box(0.006, 0.07, 0.003), M, g, [s * 0.004, 0.04, 0], [0, 0, -s * 0.1]);
  }
  return grip(g);
}
// 빗
function comb() {
  const g = group();
  part(box(0.012, 0.09, 0.008), mat('#e2a74c', { roughness: 0.5 }), g, [0, 0.035, 0]);
  for (let i = 0; i < 8; i++) part(box(0.016, 0.004, 0.004), mat('#e2a74c', { roughness: 0.5 }), g, [0.013, -0.002 + i * 0.01, 0]);
  return grip(g);
}
// 도장: 손잡이 + 빨간 인주 면
function stamp() {
  const g = group();
  part(new THREE.SphereGeometry(0.014, 10, 8), DARK(), g, [0, 0.0, 0]);
  part(cyl(0.007, 0.007, 0.035, 8), DARK(), g, [0, 0.025, 0]);
  part(cyl(0.02, 0.02, 0.015, 12), WOOD(), g, [0, 0.05, 0]);
  part(cyl(0.019, 0.019, 0.004, 12), mat('#d9453a'), g, [0, 0.059, 0]);
  return grip(g);
}
// 꽃다발: 고깔 포장지 + 꽃 몇 송이 (왼손에 세워 든다)
function bouquet() {
  const g = group();
  part(new THREE.ConeGeometry(0.035, 0.1, 10, 1, true), mat('#e9c99a', { roughness: 0.9, side: THREE.DoubleSide }), g, [0, 0.03, 0.01], [PI, 0, 0]);
  const C = ['#ff8fb0', '#ffd24a', '#c4a3f0', '#ff6b5a', '#ffffff'];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    part(new THREE.SphereGeometry(0.016, 8, 6), mat(C[i % C.length]), g, [Math.sin(a) * 0.022, 0.085 + (i % 2) * 0.012, 0.01 + Math.cos(a) * 0.022]);
  }
  part(new THREE.SphereGeometry(0.018, 8, 6), mat('#ff8fb0'), g, [0, 0.1, 0.01]);
  return grip(g);
}
// 모이 바가지 (왼손에 끼고) · 오른손에는 한 줌 모이
function feedBowl() {
  const g = group();
  part(cyl(0.05, 0.035, 0.035, 14), WOOD(), g, [0, 0.018, 0.035]);
  part(cyl(0.045, 0.045, 0.004, 14), mat('#e9c35a', { roughness: 1 }), g, [0, 0.034, 0.035]);
  return g;
}
// 동전 몇 닢 (오른손 끝)
function coins() {
  const g = group();
  const G = mat('#ffcf4a', { roughness: 0.3, metalness: 0.5 });
  for (let i = 0; i < 3; i++) part(cyl(0.014, 0.014, 0.004, 12), G, g, [0, 0.01 + i * 0.005, 0.02]);
  return g;
}
// 사과 (저울에 올릴 과일)
function apple() {
  const g = group();
  part(new THREE.SphereGeometry(0.026, 10, 8), mat('#e0453a', { roughness: 0.4 }), g, [0, 0.02, 0.02]);
  part(cyl(0.002, 0.002, 0.014, 5), DARK(), g, [0, 0.048, 0.02]);
  return g;
}
// 접은 옷 (두 손으로 펴 드는 천)
function cloth() {
  const g = group();
  part(box(0.15, 0.006, 0.08), mat('#7fb6e0', { roughness: 0.95 }), g, [0.07, 0.012, 0.02]); // 오른손에서 몸 가운데 쪽(+X)으로 펴져 왼손까지
  return g;
}
// 망원경 (등대·부두: 접은 채 손에 들고, 가끔 눈 쪽으로)
function spyglass() {
  const g = group();
  part(cyl(0.013, 0.013, 0.07, 10), mat('#8a5a3a', { roughness: 0.6 }), g, [0, 0.0, 0]);
  part(cyl(0.017, 0.017, 0.06, 10), mat('#e7b74a', { roughness: 0.3, metalness: 0.5 }), g, [0, 0.06, 0]);
  return grip(g);
}

// 크게 키우기: 고양이 머리가 커서 실제 크기 소품은 손에 묻혀 안 보인다 (작은 것일수록 더 키운다)
const big = (make, k) => { const f = () => { const o = make(); o.scale.multiplyScalar(k); return o; }; return f; };

// equipment.js EQUIPMENT 에 더한다 (work: 쇼룸 장비 목록에서 뺀다)
export const WORK_GEAR = {
  wHammer: { label: '망치', right: hammer, left: plank, work: true },
  wSaw: { label: '톱', right: saw, left: plank, work: true },
  wPlane: { label: '대패', right: woodPlane, left: plank, work: true },
  wBellows: { label: '손풀무', right: bellows, work: true },
  wGrind: { label: '숫돌', right: big(blade, 1.2), left: big(whetstone, 1.3), work: true },
  wPestle: { label: '약사발', right: big(pestle, 1.4), left: big(mortar, 1.5), work: true },
  wPotion: { label: '물약병', right: big(potion, 1.5), work: true },
  wWrite: { label: '장부', right: big(pen, 1.3), left: big(notebook, 1.4), work: true },
  wRead: { label: '종이', left: big(sheet, 1.5), work: true },
  wInspect: { label: '돋보기', right: big(magnifier, 1.4), work: true },
  wDust: { label: '먼지떨이', right: big(duster, 1.3), work: true },
  wSnip: { label: '가위', right: big(scissors, 1.5), work: true },
  wComb: { label: '빗', right: big(comb, 1.4), work: true },
  wStamp: { label: '도장', right: big(stamp, 1.4), left: big(sheet, 1.5), work: true },
  wArrange: { label: '꽃다발', left: big(bouquet, 1.5), work: true },
  wFeed: { label: '모이 바가지', left: big(feedBowl, 1.3), work: true },
  wCount: { label: '동전', right: big(coins, 1.6), work: true },
  wWeigh: { label: '사과', right: big(apple, 1.5), work: true },
  wFold: { label: '옷', right: big(cloth, 1.4), work: true },
  wLook: { label: '망원경', right: big(spyglass, 1.4), work: true },
};
