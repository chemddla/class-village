// 포탈: 돌기둥 두 개 + 둥근 아치 + 가운데서 빙글빙글 도는 빛 소용돌이, 위에 가는 곳 이름
import * as THREE from 'three';
import { PORTAL } from '../../shared/world.js';
import { paint, skinToon, basic, addOutline } from './materials.js';
import { mergeSkinned, hewn, wear } from './surface.js';
import { makeLabel } from './label.js';

const H = 2.3; // 기둥 높이 (m)
const DRUMS = 4, ARCH = 9; // 기둥 하나의 돌 토막 수 · 아치 쐐기돌 수 (홀수: 가운데가 이맛돌)
const DRUM_C = [0xd8cfc0, 0xcabfae, 0xd1c8ba];

function swirlTexture() {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  grd.addColorStop(0, '#fffaff');
  grd.addColorStop(0.45, '#c9a6ff');
  grd.addColorStop(1, '#6fd6ff');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  // 소용돌이 팔 세 갈래
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = 5;
  g.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    g.beginPath();
    for (let t = 0; t < 1; t += 0.02) {
      const a = k * (Math.PI * 2 / 3) + t * 5;
      const r = t * S * 0.48;
      g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.center.set(0.5, 0.5);
  return tex;
}

// p: PORTALS 의 한 칸. 돌려주는 것: { group, label, update(t) }
export function buildPortal(p) {
  const group = new THREE.Group();
  group.position.set(p.x, 0, p.z);
  group.rotation.y = p.rot;
  const w = PORTAL.half;
  const parts = [];
  for (const k of [-1, 1]) {
    parts.push(wear(paint(new THREE.CylinderGeometry(0.32, 0.36, 0.22, 8).translate(k * w, 0.11, 0), 0xb3a58e), 'stone'));
    for (let i = 0; i < DRUMS; i++) { // 기둥: 둥근 돌 토막을 쌓는다 (토막마다 굵기·돌아간 각이 조금씩 다르다)
      const r = PORTAL.pillar - 0.03 * (i / DRUMS) - ((i + (k > 0 ? 1 : 0)) % 2) * 0.014, h = (H - 0.2) / DRUMS;
      parts.push(wear(paint(new THREE.CylinderGeometry(r - 0.012, r, h, 8).rotateY(i * 1.3 + k).translate(k * w, 0.2 + h * (i + 0.5), 0), DRUM_C[(i + (k > 0 ? 2 : 0)) % 3]), 'stone'));
    }
  }
  // 기둥 꼭대기를 잇는 반원 아치
  const span = Math.PI / ARCH, long = (w + 0.16) * span; // 쐐기돌 하나의 각과 바깥쪽 길이
  for (let i = 0; i < ARCH; i++) {
    const top = i === (ARCH - 1) / 2; // 한가운데 이맛돌은 조금 크다
    parts.push(hewn(top ? 0.38 : 0.31, long, top ? 0.4 : 0.33, top ? 0xc2b59f : DRUM_C[i % 3], i + 3, 0.05).translate(0, -long / 2, 0).translate(w, 0, 0).rotateZ(span * (i + 0.5)).translate(0, H, 0));
  }
  parts.push(paint(new THREE.OctahedronGeometry(0.16).translate(0, H + w + 0.12, 0), 0xa98cff));
  group.add(addOutline(new THREE.Mesh(mergeSkinned(parts), skinToon), 0.02));

  // 빛 소용돌이: 문 안을 채우는 둥근 판 (아래는 땅에 닿게 길쭉하게)
  const tex = swirlTexture();
  const mat = basic(0xffffff, { map: tex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(w - 0.12, 32).scale(1, (H + w - 0.3) / 2 / (w - 0.12), 1), mat);
  disc.position.y = (H + w - 0.1) / 2;
  group.add(disc);
  // 발밑에 은은하게 빛나는 원
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.0, 24).rotateX(-Math.PI / 2),
    basic(0xc9a6ff, { transparent: true, opacity: 0.35, depthWrite: false }));
  glow.position.y = 0.02;
  group.add(glow);

  const label = makeLabel(`${p.name}`, { bg: 'rgba(245,236,255,0.92)', size: 0.9 });
  label.userData.base = new THREE.Vector3(p.x, H + w + 0.6, p.z);
  return {
    group,
    label,
    update(t) {
      tex.rotation = -t * 1.6;
      mat.opacity = 0.75 + 0.12 * Math.sin(t * 3);
      glow.material.opacity = 0.25 + 0.12 * Math.sin(t * 3 + 1);
    },
  };
}
