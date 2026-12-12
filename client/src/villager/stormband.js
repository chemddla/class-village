// 번개 팔찌 (전격술사 2차 무기, 시안: thunderband-samples.js 라 "두 겹 고리")
// 손목에 나무 고리 두 개를 겹쳐 차고, 그 사이에서 노란 전기가 위아래로 탁탁 튄다. 두 손목에 한 쌍 (equipment.js 가 양손 소켓에 하나씩)
// 소켓은 주먹 가운데라, 매 장면 placeBand 가 아래팔(팔꿈치 관절) 기준 손목 바로 위 자리로 옮긴다 (손을 꺾어도 팔찌는 팔에 붙어 있게)
import * as THREE from 'three';

const PI = Math.PI;
// 고리 반지름: 긴소매 소맷부리(약 0.029) 위에도 걸리게 조금 넉넉하게
const R = 0.0325;
const GAP = 0.0075; // 두 고리 사이 (위아래 반)
const AT = -0.058; // 팔꿈치에서 손목 쪽으로 (손은 -0.078)

// 나뭇결 그림 (한 번만 만들어 함께 쓴다)
let woodMat = null;
function wood() {
  if (woodMat) return woodMat;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#b9864f'; x.fillRect(0, 0, 256, 64);
  x.strokeStyle = 'rgba(70,40,15,0.35)';
  for (let i = 0; i < 9; i++) {
    x.lineWidth = 1 + (i % 3);
    x.beginPath();
    for (let u = 0; u <= 256; u += 8) x.lineTo(u, 6 + i * 6.5 + Math.sin(u * 0.04 + i) * 2.2);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  woodMat = new THREE.MeshStandardMaterial({ color: '#f0dcc4', map: t, roughness: 0.75 });
  return woodMat;
}
const RING = new THREE.TorusGeometry(R, 0.004, 8, 36).rotateX(PI / 2);
// 전기 줄기 모양 여섯 가지를 미리 만들어 두고 돌려 쓴다 (매번 새로 만들면 학생이 많을 때 무겁다)
// 줄기는 고리 둘레 R 자리에서 아래 고리 → 위 고리로 꺾이며 올라간다 (+X 쪽, 그룹을 Y 로 돌려 자리를 바꾼다)
const ARC_CORE = new THREE.MeshBasicMaterial({ color: '#fffbd0', transparent: true, opacity: 0.99, depthWrite: false });
const ARC_GLOW = new THREE.MeshBasicMaterial({ color: '#ffc21a', transparent: true, opacity: 0.6, depthWrite: false });
const ARCS = Array.from({ length: 6 }, (_, k) => {
  const pts = [];
  const n = 5;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const j = i === 0 || i === n ? 0 : 1;
    const a = (u - 0.5) * 0.22 + j * Math.sin(k * 7.1 + i * 3.3) * 0.12;
    const r = R + 0.0045 + j * Math.cos(k * 3.7 + i * 5.1) * 0.003; // 고리 바깥으로 살짝 (고리에 묻히지 않게)
    pts.push(new THREE.Vector3(Math.cos(a) * r, -GAP + 0.0025 + u * (2 * GAP - 0.005), Math.sin(a) * r));
  }
  const path = new THREE.CurvePath();
  for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  return [new THREE.TubeGeometry(path, 15, 0.0013, 4, false), new THREE.TubeGeometry(path, 15, 0.003, 5, false)];
});

export function stormBand() {
  const holder = new THREE.Group();
  holder.name = '번개팔찌';
  for (const y of [-GAP, GAP]) {
    const m = new THREE.Mesh(RING, wood());
    m.name = '나무고리';
    m.position.y = y;
    m.castShadow = true;
    m.userData.outlineWidth = 0.002;
    holder.add(m);
  }
  // 전기 줄기 넷: 자리 하나마다 그룹 (Y 로 돌려 둘레 어디에서 튈지 정한다)
  const slots = Array.from({ length: 4 }, () => {
    const g = new THREE.Group();
    const core = new THREE.Mesh(ARCS[0][0], ARC_CORE);
    const glow = new THREE.Mesh(ARCS[0][1], ARC_GLOW);
    for (const m of [core, glow]) { m.userData.noOutline = true; m.castShadow = false; }
    core.renderOrder = 3; glow.renderOrder = 2;
    g.add(glow, core);
    holder.add(g);
    return { g, core, glow, next: 0 };
  });
  let seed = Math.random() * 100;
  // charge: 기를 모으는 세기 (0 평소 · 1 이상 모으는 중) → 줄기가 더 자주·많이 튄다
  holder.userData.band = {
    animate(t, charge = 0) {
      const live = 2 + Math.min(2, Math.round(charge * 2)); // 평소 두 줄기, 모으면 넷까지
      slots.forEach((s, i) => {
        const on = i < live && Math.sin(t * (11 + i * 3) + i * 2 + seed) > (charge > 0.05 ? -0.6 : 0);
        s.g.visible = on;
        if (!on || t < s.next) return;
        s.next = t + 0.05 + ((seed * 13.7 + i) % 1) * 0.05;
        seed = (seed * 9301 + 49297) % 233280 / 1000;
        const k = Math.floor(seed * 6) % 6;
        s.core.geometry = ARCS[k][0];
        s.glow.geometry = ARCS[k][1];
        s.g.rotation.y = seed * PI * 2;
      });
    },
  };
  return holder;
}

// 팔찌를 손목 위 아래팔 자리로: 소켓 안의 holder 를 (손 · 소켓을 거꾸로 되돌린) 팔꿈치 기준 AT 자리에 둔다
const mHand = new THREE.Matrix4(), mOut = new THREE.Matrix4(), mAt = new THREE.Matrix4().makeTranslation(0, AT, 0);
export function placeBand(o) {
  const sock = o.parent, hand = sock?.parent;
  if (!hand) return;
  hand.updateMatrix();
  sock.updateMatrix();
  mHand.multiplyMatrices(hand.matrix, sock.matrix).invert(); // 팔꿈치 → 소켓 거꾸로
  mOut.multiplyMatrices(mHand, mAt);
  mOut.decompose(o.position, o.quaternion, o.scale);
}
