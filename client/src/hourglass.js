// 모래시계 하나 (높이 1, 바닥이 y=0): 모래시계 굴의 큰 모래시계·발판(dungeon-traps.js) · 개미귀신 보스방 둘레(monsters/pitgimmick.js) · 개미귀신의 등(monsters/gaemi.js)이 같이 쓴다
// mk(도형, 'wood'|'gold'|'glass'|'sand', 부모, 이름) → 메시: 재질은 부르는 쪽이 정한다 (땅의 소품은 둥근 지평선 재질, 몬스터는 몸 재질)
import * as THREE from 'three';
import { toon, noSnow, addOutline, paint } from './materials.js';
import { mergeSkinned, surfaced, wear } from './surface.js';

const V2 = (l) => l.map(([r, y]) => new THREE.Vector2(r, y));
const lathe = (l, n = 24) => new THREE.LatheGeometry(V2(l), n);

export function createHourglass(mk) {
  const group = new THREE.Group(), body = new THREE.Group(); // body: 가운데(y 0.5)를 축으로 뒤집힘
  body.position.y = 0.5;
  group.add(body);
  for (const s of [-1, 1]) {
    mk(new THREE.CylinderGeometry(0.4, 0.4, 0.09, 24).translate(0, s * 0.455, 0), 'wood', body, '판');
    mk(new THREE.TorusGeometry(0.4, 0.03, 8, 28).rotateX(Math.PI / 2).translate(0, s * 0.41, 0), 'gold', body, '테');
  }
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Math.PI / 2; mk(new THREE.CylinderGeometry(0.035, 0.035, 0.84, 8).translate(Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35), 'gold', body, '기둥'); }
  const up = mk(lathe([[0.03, 0], [0.13, 0.06], [0.26, 0.17], [0.28, 0.3], [0.0001, 0.33]]), 'sand', body, '윗모래');
  const lo = mk(lathe([[0.0001, 0], [0.28, 0], [0.27, 0.1], [0.14, 0.24], [0.0001, 0.3]]), 'sand', body, '아랫모래');
  const fall = mk(new THREE.CylinderGeometry(0.018, 0.018, 0.38, 6).translate(0, -0.21, 0), 'sand', body, '모래 줄기');
  up.position.y = 0.02; lo.position.y = -0.41;
  const glass = mk(lathe([[0.3, -0.41], [0.31, -0.26], [0.2, -0.1], [0.055, 0], [0.2, 0.1], [0.31, 0.26], [0.3, 0.41]], 28), 'glass', body, '유리');
  glass.renderOrder = 3; glass.castShadow = false;
  return {
    group,
    // f: 위에 남은 모래 0~1 · run: 모래가 떨어지는 중 · spin: 기운 각 (라디안, π 면 뒤집힌 것)
    set(f, run = false, spin = 0) {
      const k = Math.min(1, Math.max(0.03, f)), q = Math.min(1, Math.max(0.03, 1 - f));
      up.scale.set(0.35 + 0.65 * Math.sqrt(k), k, 0.35 + 0.65 * Math.sqrt(k));
      lo.scale.set(0.55 + 0.45 * Math.sqrt(q), q, 0.55 + 0.45 * Math.sqrt(q));
      up.visible = f > 0.04;
      fall.visible = run && f > 0.04;
      body.rotation.z = spin;
    },
  };
}

// 땅에 놓는 소품용 (둥근 지평선 재질이라 y=0 에 두면 땅에 붙는다). 모래 색은 저마다 바꿀 수 있게 따로
const M = {};
export function propHourglass(size, sandColor = 0xf2c25a) {
  M.wood ??= surfaced(noSnow(toon(0xffffff, { vertexColors: true }))); M.gold ??= noSnow(toon(0xd9a548));
  M.glass ??= toon(0xdff4ff, { transparent: true, opacity: 0.28, depthWrite: false });
  const sand = noSnow(toon(sandColor));
  const H = createHourglass((geo, key, parent) => {
    if (key === 'wood') geo = mergeSkinned([wear(paint(geo, 0x94623c), 'wood')]); // 위아래 나무판: 둥글게 켠 나이테
    const m = new THREE.Mesh(geo, key === 'sand' ? sand : M[key]);
    if (key === 'wood') addOutline(m, 0.02 / size);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  });
  H.group.scale.setScalar(size);
  H.color = (c) => sand.color.set(c);
  H.dispose = () => { H.group.removeFromParent(); H.group.traverse((o) => o.geometry?.dispose()); sand.dispose(); };
  return H;
}
