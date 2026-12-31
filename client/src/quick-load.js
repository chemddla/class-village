// 퀵로딩 (석궁수 Lv 40, SKILLS.quickLoad): dur 초 동안 장전 없이 쏘고, 끝나면 heat 초 동안 뜨거워져 볼트를 못 쏜다
// 캐릭터마다 quickUntil(ms) 하나로 정한다 (친구 화면도 시전 동작에서 붙는다): 그 전까지 켜짐 · 그 뒤 heat 초는 과열
// 보이는 것: 석궁 앞의 은은한 빛 → 끝나기 3초 전부터 붉게 → 과열 중에는 벌겋게 달아오르고 김이 난다
import * as THREE from 'three';
import { FX } from './fx.js';
import { quickOn, heatOn } from './quick-time.js';
import { SKILLS, TOOLS } from '../../shared/world.js';

const S = SKILLS.quickLoad, HEAT = S.heat * 1000;
let tex = null;
function glowTex() {
  if (tex) return tex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(0.35, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return (tex = new THREE.CanvasTexture(cv));
}
const GOLD = new THREE.Color('#ffd98a'), RED = new THREE.Color('#ff4a26'), v = new THREE.Vector3(), q = new THREE.Vector3();

// 매 장면: chars 의 석궁 앞 빛을 맞춘다. 빛은 켜져 있는 캐릭터에게만 하나씩 만든다
export function createQuickGlow(scene) {
  const glows = new Map(); // 캐릭터 → { s, puff }
  return (chars, dt) => {
    const now = performance.now();
    for (const [c, o] of glows) if (!chars.includes(c) || !(quickOn(c, now) || heatOn(c, now))) { scene.remove(o.s); o.s.material.dispose(); glows.delete(c); }
    for (const c of chars) {
      const hot = heatOn(c, now);
      if (!hot && !quickOn(c, now)) continue;
      let o = glows.get(c);
      if (!o) {
        o = { s: new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, toneMapped: false })), puff: 0 };
        o.s.renderOrder = 3;
        scene.add(o.s);
        glows.set(c, o);
      }
      o.s.visible = c.root.visible && TOOLS[c.tool] === 'crossbow';
      if (!o.s.visible) continue;
      // 석궁에 얹힌 볼트 촉 자리 (없으면 손 앞)
      const sock = c.villager.rig.rightSocket, tip = sock.getObjectByName('화살촉');
      (tip ?? sock).getWorldPosition(v);
      if (tip) v.lerp(sock.getWorldPosition(q), 0.25);
      o.s.position.copy(v);
      const warm = hot ? 1 : THREE.MathUtils.smoothstep(S.dur - (c.quickUntil - now) / 1000, S.dur - 3, S.dur); // 마지막 3초에 붉어진다
      o.s.material.color.copy(GOLD).lerp(RED, warm);
      const beat = 0.5 + 0.5 * Math.sin(now / (warm > 0.05 ? 70 : 160));
      o.s.scale.setScalar(0.34 + 0.05 * beat + 0.16 * warm);
      o.s.material.opacity = (0.4 + 0.12 * beat + 0.35 * warm) * (hot ? Math.min(1, (c.quickUntil + HEAT - now) / 700) : 1); // 다 식을 때쯤 사그라든다
      o.puff -= dt;
      if (hot && o.puff <= 0) { o.puff = 0.22; FX.burst('soot', 1, v.x, v.y + 0.08, v.z, { floor: c.groundY }); } // 위로 오르는 작은 연기 (석궁과 붉은 빛을 가리지 않게)
    }
  };
}
