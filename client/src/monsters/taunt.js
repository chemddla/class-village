// 도발 (기사 Lv 40, SKILLS.taunt): 어느 몬스터가 누구에게 도발당했는지 기억하고, 머리 위에 붉은 방패 표시를 띄운다
// 표적은 몬스터마다 스스로 고르므로(pickFoe), 움직이기 직전에 ctx.taunt 에 기사 sid 를 넣어 준다 (main.js). 맡은 화면만 그 값을 보고, 따르는 화면은 받은 상대를 쓴다
import * as THREE from 'three';
import { ICO } from '../icons.js';
import { iconTex, headTop } from '../execute.js';
import { BOSS_KINDS } from '../../../shared/world.js';

const SIZE = 0.6, BOSS_SIZE = 1; // 표시 크기 (m)
const POP = 0.18, FADE = 0.3; // 톡 튀어나오는 · 옅어지는 시간 (초)

export function createTaunts(scene) {
  const on = new Map(); // 몬스터 → { sid, until (ms), sp, t: 뜬 지 초, top }
  let tex = null;
  const drop = (m, q) => { q.sp.removeFromParent(); q.sp.material.dispose(); on.delete(m); };
  return {
    // 도발을 건다. 둘이 걸면 나중에 건 기사 쪽 (이미 있으면 표시는 그대로 이어 쓴다)
    add(m, sid, sec) {
      const until = performance.now() + sec * 1000, q = on.get(m);
      if (q) { Object.assign(q, { sid, until, t: 0 }); return; }
      tex ??= iconTex(ICO.tauntMark, '#5a1210', [255, 70, 50]);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
      sp.renderOrder = 10;
      sp.raycast = () => {};
      scene.add(sp);
      on.set(m, { sid, until, sp, t: 0, top: headTop(m, m.cullR ?? 4) });
    },
    // 이 몬스터를 도발한 기사 sid (없거나 끝났으면 null)
    by(m) { const q = on.get(m); return q && q.until > performance.now() ? q.sid : null; },
    // 도발이 풀린다 (기사가 쓰러짐 · 맵을 떠남 · 몬스터가 제 길에서 너무 멀어짐)
    end(m) { const q = on.get(m); if (q) q.until = Math.min(q.until, performance.now()); },
    // here: 지금 맵의 몬스터들 · ok(sid): 그 기사가 아직 상대할 수 있는지
    update(dt, here, ok) {
      if (!on.size) return;
      const now = performance.now();
      for (const [m, q] of on) {
        if (!here.includes(m) || m.gone) { drop(m, q); continue; }
        if (!(m.hp > 0) || !ok(q.sid)) q.until = Math.min(q.until, now);
        q.t += dt;
        const out = (now - q.until) / 1000; // 끝난 뒤 흐른 초
        if (out > FADE) { drop(m, q); continue; }
        const p = m.root.position, boss = BOSS_KINDS.has(m.kind) || m.server;
        q.sp.visible = m.root.visible;
        const k = Math.min(1, q.t / POP), size = (boss ? BOSS_SIZE : SIZE) * (k + 0.35 * Math.sin(Math.PI * k)) * (1 + 0.05 * Math.sin(q.t * 6));
        q.sp.scale.set(size, size, 1);
        q.sp.position.set(p.x, p.y + q.top + 0.35 + (boss ? 0.5 : 0) + size * 0.4, p.z);
        q.sp.material.opacity = out > 0 ? 1 - out / FADE : 1;
      }
    },
  };
}
