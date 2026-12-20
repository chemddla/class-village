// 테이프 거미 '칭칭 테이프' 효과 (monskill.js 가 게임에서, monster-sketch.js 가 시안에서 씀)
// shoot: 거미 입에서 앞쪽 부채꼴로 반투명 테이프 다섯 줄이 촥 날아가 땅에 철썩 붙음 → 잠깐 남았다가 옅어짐 (줄 끝마다 빨간 손잡이 띠)
// wrapOn: 맞은 학생 몸에 테이프 띠 셋이 크게 둘렀다가 조여 칭칭 감김 → 묶인 시간이 끝나면 옅어짐
// 크기는 게임 m 기준 · k 는 단위 배율 (시안은 주민 배율·몬스터 배율로 나눔) · gy(x, z) 땅 높이
import * as THREE from 'three';

const PI = Math.PI;
const sm = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const N = 16; // 줄 한 가닥의 마디 수
const RAYS = 5;
const FLY = 0.2; // 줄 끝이 끝까지 날아가는 시간
const HOLD = 1.1; // 이때부터 옅어짐
const GONE = 1.6;
const MOUTH = 0.19; // 거미 입 높이 (m)
const BANDS = [{ y: 0.32, r: 0.27, tilt: 0.16 }, { y: 0.52, r: 0.25, tilt: -0.12 }, { y: 0.72, r: 0.23, tilt: 0.1 }];

export function createTapeFx(parent, { k = 1, gy = () => 0 } = {}) {
  let root = null;
  const rays = [];
  const bands = [];
  let mat, bandMat, tabMat;
  function build() {
    root = new THREE.Group();
    root.name = '칭칭 테이프';
    parent.add(root);
    mat = new THREE.MeshStandardMaterial({ color: '#f4e4ad', roughness: 0.2, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false });
    bandMat = mat.clone();
    tabMat = new THREE.MeshStandardMaterial({ color: '#e0574a', roughness: 0.6, transparent: true });
    for (let i = 0; i < RAYS; i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3));
      const idx = [];
      for (let j = 0; j < N; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      g.setIndex(idx);
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      m.renderOrder = 3;
      root.add(m);
      const tab = new THREE.Mesh(new THREE.BoxGeometry(0.11 * k, 0.014 * k, 0.07 * k), tabMat);
      root.add(tab);
      rays.push({ m, tab });
    }
    for (const B of BANDS) {
      // 테이프 띠: 열린 원통 (높이 = 테이프 폭) + 위아래 테두리 반짝
      const g = new THREE.Group();
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.1 / B.r, 28, 1, true), bandMat);
      m.renderOrder = 3;
      g.add(m);
      root.add(g);
      bands.push({ g, B });
    }
    hideAll();
  }
  function hideAll() {
    for (const r of rays) { r.m.visible = false; r.tab.visible = false; }
    for (const b of bands) b.g.visible = false;
  }

  let shot = null; // { t, x, z, rays: [{ a, len, w, ph }] }
  let wrap = null; // { t, left, x, z }
  const p = new THREE.Vector3();

  function drawRay(R, ray, t) {
    const pos = R.m.geometry.attributes.position;
    const dx = Math.sin(ray.a), dz = Math.cos(ray.a);
    const reach = ray.len * sm(t / FLY); // 날아간 길이
    const land = sm((t - FLY * 0.5) / 0.22); // 땅에 내려앉음 (0 공중 → 1 땅)
    for (let j = 0; j <= N; j++) {
      const q = j / N;
      const d = 0.15 * k + reach * q;
      const x = shot.x + dx * d, z = shot.z + dz * d;
      const air = (MOUTH * (1 - q) + 0.35 * Math.sin(q * PI) * (1 - q * 0.4)) * (1 - land); // 입에서 나와 살짝 포물선
      const wave = land * 0.025 * Math.max(0, Math.sin(q * 9 + ray.ph)) * q; // 땅에 붙은 뒤 군데군데 들뜸
      p.set(x, gy(x, z) + (0.025 + air + wave) * k, z);
      const tw = 0.35 * Math.sin(q * 5 + ray.ph) * (1 - land * 0.7); // 띠가 비틀림
      const hw = ray.w * 0.5 * k;
      const sx = dz * Math.cos(tw) * hw, sy = Math.sin(tw) * hw, sz = -dx * Math.cos(tw) * hw;
      pos.setXYZ(j * 2, p.x - sx, p.y - sy, p.z - sz);
      pos.setXYZ(j * 2 + 1, p.x + sx, p.y + sy, p.z + sz);
    }
    pos.needsUpdate = true;
    R.m.geometry.computeVertexNormals();
    R.m.visible = true;
    R.tab.visible = true;
    R.tab.position.copy(p);
    R.tab.position.y += 0.006 * k;
    R.tab.rotation.y = ray.a;
  }

  return {
    // x, z: 거미 자리 · a: 겨눈 방향 (sin a 가 x, cos a 가 z) · half: 부채꼴 반각 · r: 닿는 거리 (모두 게임 단위 · 거리는 k 를 곱해 씀)
    shoot(x, z, a, half, r) {
      if (!root) build();
      shot = {
        t: 0, x, z,
        rays: Array.from({ length: RAYS }, (_, i) => ({
          a: a + (i / (RAYS - 1) * 2 - 1) * half * 0.88 + (Math.random() - 0.5) * 0.1,
          len: r * k * (0.88 + Math.random() * 0.14), w: 0.17 + Math.random() * 0.04, ph: Math.random() * 6,
        })),
      };
    },
    // 맞은 학생 자리 (x, z) · sec: 묶인 시간
    wrapOn(x, z, sec) {
      if (!root) build();
      wrap = { t: 0, left: sec + 0.4, x, z };
    },
    // 학생이 움직여도 띠가 따라감
    follow(x, z) { if (wrap) { wrap.x = x; wrap.z = z; } },
    get busy() { return !!(shot || wrap); },
    update(dt) {
      if (!root) return;
      if (shot) {
        shot.t += dt;
        const t = shot.t;
        mat.opacity = 0.92 * (1 - sm((t - HOLD) / (GONE - HOLD)));
        tabMat.opacity = mat.opacity / 0.92;
        shot.rays.forEach((ray, i) => drawRay(rays[i], ray, t));
        if (t >= GONE) { shot = null; for (const r of rays) { r.m.visible = false; r.tab.visible = false; } }
      }
      if (wrap) {
        wrap.t += dt;
        const t = wrap.t;
        bandMat.opacity = 0.88 * (1 - sm((t - (wrap.left - 0.35)) / 0.35));
        bands.forEach(({ g, B }, i) => {
          const c = sm((t - i * 0.06) / 0.18); // 크게 둘렀다가 조임
          const r = (B.r + (1 - c) * 0.35 + 0.012 * Math.sin(t * 30 + i) * (1 - sm(t / 0.5))) * k; // 조일 때 부르르
          g.visible = t > i * 0.06;
          g.position.set(wrap.x, gy(wrap.x, wrap.z) + B.y * k, wrap.z);
          g.scale.set(r, r, r);
          g.rotation.set(B.tilt, t * 0.6 + i, 0);
        });
        if (t >= wrap.left) { wrap = null; for (const b of bands) b.g.visible = false; }
      }
    },
    dispose() {
      if (!root) return;
      root.removeFromParent();
      root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      mat.dispose(); bandMat.dispose(); tabMat.dispose();
      root = null;
    },
  };
}
