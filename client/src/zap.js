// 전격 번개 줄기 그림 (전격술사 기본 공격): 손끝 → 첫 몬스터 → 흘러간 몬스터 … 를 꺾인 번개로 잇는다
// 매 장면 set(이름, 점들) 로 그릴 줄기를 알려 주고 update(t) 를 부른다. 그 장면에 set 하지 않은 줄기는 지운다
// 모양은 0.045초마다 새로 뽑아 지글지글 (한 줄기 = 노란 심 + 주황 빛 + 맞은 자리 빛 덩이)
import * as THREE from 'three';

const CORE = new THREE.MeshBasicMaterial({ color: '#fffbd6', transparent: true, opacity: 0.99, depthWrite: false });
const CORE_CRISP = new THREE.MeshBasicMaterial({ color: '#ffd400', transparent: true, opacity: 0.99, depthWrite: false, toneMapped: false }); // 땅 번개: 번진 빛이 없으니 심을 진한 노랑으로 (밝은 땅에 묻히지 않게)
const HALO = new THREE.MeshBasicMaterial({ color: '#ffc21a', transparent: true, opacity: 0.5, depthWrite: false });
let glowTex = null;
function spot(scene) {
  if (!glowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.35, 'rgba(255,214,60,0.6)'); g.addColorStop(1, 'rgba(255,190,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false }));
  s.renderOrder = 5;
  scene.add(s);
  return s;
}

export function createZaps(scene) {
  const beams = new Map(); // 이름 → { core, halo, spots, pts, next, seen }
  const tmp = new THREE.Vector3();
  function build(b) {
    const path = [];
    for (let i = 0; i < b.pts.length - 1; i++) {
      const a = b.pts[i], c = b.pts[i + 1];
      const len = a.distanceTo(c);
      const n = Math.max(3, Math.min(14, Math.round(len / 0.35))); // 0.35m 마다 한 번 꺾는다
      const jag = Math.min(0.4, 0.1 + len * 0.03); // 멀리서도 꺾인 번개로 보이게
      for (let k = 0; k < n; k++) {
        const p = a.clone().lerp(c, k / n);
        if (k > 0) p.add(tmp.set((Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag));
        path.push(p);
      }
    }
    path.push(b.pts.at(-1).clone());
    const curve = new THREE.CurvePath();
    for (let i = 0; i < path.length - 1; i++) curve.add(new THREE.LineCurve3(path[i], path[i + 1]));
    b.core.geometry.dispose();
    b.halo.geometry.dispose();
    b.core.geometry = new THREE.TubeGeometry(curve, path.length * 2, 0.024 * b.w, 4, false);
    b.halo.geometry = new THREE.TubeGeometry(curve, path.length * 2, 0.06 * b.w, 5, false);
    b.halo.visible = !b.crisp;
    b.core.material = b.own ? (b.crisp ? b.own[2] : b.own[0]) : b.crisp ? CORE_CRISP : CORE;
    if (b.own) b.halo.material = b.own[1];
  }
  return {
    // pts: 손끝부터 차례로 (THREE.Vector3, 2개 이상) · w: 굵기 배수 · crisp: 번진 빛 없이 또렷한 심만 · dots: 마디마다 빛 방울 (false 면 줄기만) · alpha: 비침 (1 보다 작으면 이 줄기만 흐려진다) · core/halo: 이 줄기만 다른 색 (체인 라이트닝)
    set(key, pts, { w = 1, crisp = false, dots = true, alpha = 1, core = null, halo = null, haloA = 0.5 } = {}) {
      let b = beams.get(key);
      if (!b) {
        const core = new THREE.Mesh(new THREE.BufferGeometry(), CORE);
        const halo = new THREE.Mesh(new THREE.BufferGeometry(), HALO);
        core.renderOrder = 4; halo.renderOrder = 3;
        core.frustumCulled = halo.frustumCulled = false;
        scene.add(halo, core);
        b = { core, halo, spots: [], pts: [], next: 0, w, crisp };
        beams.set(key, b);
      }
      const moved = pts.length !== b.pts.length || pts.some((p, i) => p.distanceToSquared(b.pts[i]) > 0.04);
      b.pts = pts.map((p) => p.clone());
      b.dots = dots;
      if ((alpha < 1 || core || halo) && !b.own) { b.own = [CORE.clone(), HALO.clone(), CORE_CRISP.clone()]; b.next = 0; } // 흐려지거나 색이 다른 줄기는 재질을 따로 (다른 줄기는 그대로)
      if (b.own) { if (core) b.own[0].color.set(core); if (halo) b.own[1].color.set(halo); }
      b.alpha = alpha; b.haloA = haloA;
      if (b.w !== w || b.crisp !== crisp) { b.w = w; b.crisp = crisp; b.next = 0; }
      if (moved) b.next = 0;
      b.seen = true;
    },
    update(t) {
      for (const [key, b] of beams) {
        if (!b.seen) { // 이번 장면에 그리지 않은 줄기: 치운다
          scene.remove(b.core, b.halo);
          b.core.geometry.dispose(); b.halo.geometry.dispose();
          for (const s of b.spots) { scene.remove(s); s.material.dispose(); }
          b.own?.forEach((m) => m.dispose());
          beams.delete(key);
          continue;
        }
        b.seen = false;
        if (t >= b.next) { b.next = t + 0.045; build(b); }
        if (b.own) { const a = b.alpha ?? 1; b.own[0].opacity = 0.99 * a; b.own[1].opacity = (b.haloA ?? 0.5) * a; b.own[2].opacity = 0.99 * a; }
        // 맞은 자리마다 빛 덩이 (손끝은 작게)
        while (b.spots.length < b.pts.length) b.spots.push(spot(scene));
        b.spots.forEach((s, i) => {
          s.visible = i < b.pts.length && !b.crisp && b.dots;
          if (!s.visible) return;
          s.position.copy(b.pts[i]);
          s.scale.setScalar((i ? 0.55 : 0.32) * (0.8 + Math.random() * 0.4));
        });
      }
    },
  };
}
