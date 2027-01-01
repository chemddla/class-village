// 분신 (닌자 Lv 40, SKILLS.clone): 주인 등 뒤에서 주인의 동작을 lag 초 늦게 그대로 따라 하는 그림자 캐릭터. 주인(나·친구)마다 하나
// 몸은 주인과 같은 모습으로 만들어 검보랏빛 반투명 한 색으로 칠한다 (은신처럼 몸 전체의 깊이를 먼저 그려, 겹친 속 부품이 비치지 않게)
// 따라 하는 법: 매 장면 주인의 자리·방향·동작·도구를 적어 두었다가 lag 초 전 것을 분신에게 준다.
//   동작의 '맞는 순간'은 분신 캐릭터가 스스로 알린다 (Character.onHit → main.js hitFx → cloneHit): 표창을 던지고 단도로 베는 것은 거기서
// 분신은 표창을 든 동안만 보인다 (다른 무기를 들면 사라졌다가, 다시 들면 돌아온다. 시간은 그대로 흐른다)
import * as THREE from 'three';
import { Character } from './character.js';
import { SKILLS, TOOLS, ANIM } from '../../shared/world.js';

const S = SKILLS.clone;
const ALPHA = 0.62, STEALTH_ALPHA = 0.25; // 평소 · 주인이 은신한 동안
const DEPTH = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }); // 깊이만 그린다
const UNSEEN = new THREE.MeshBasicMaterial({ visible: false }); // 외곽선·눈처럼 그리지 않을 부품
const lerpAngle = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

// smoke(x, z, 땅 높이): 나타나고 사라질 때 터지는 연기 (main.js)
export function createNinjaClones(scene, smoke) {
  const clones = new Map(); // 주인 캐릭터 → { char, owner, rate, buf, off, mat, shown }

  // 새로 생긴 부품(처음 만든 몸 · 바꿔 쥔 도구)을 그림자 색으로
  function shade(c) {
    c.char.body.traverse((o) => {
      if (!o.isMesh || o.userData.cloneSeen) return;
      o.userData.cloneSeen = true;
      o.userData.cloneOrig = o.material;
      // 외곽선은 뺀다 · 눈·볼처럼 투명한 그림을 붙인 판도 뺀다 (판 모양 그대로 깊이에 들어가 네모가 생긴다)
      if (o.userData.isOutline || [].concat(o.material).some((m) => m.transparent || m.alphaTest > 0)) { o.material = UNSEEN; return; }
      o.material = c.mat;
      o.renderOrder = 11;
      const d = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, DEPTH) : new THREE.Mesh(o.geometry, DEPTH);
      if (o.isSkinnedMesh) d.bind(o.skeleton, o.bindMatrix);
      d.userData.cloneSeen = true;
      d.renderOrder = 10;
      d.frustumCulled = false;
      o.add(d);
      o.userData.cloneDepth = d;
    });
  }
  function end(owner, poof = true) {
    const c = clones.get(owner);
    if (!c) return;
    clones.delete(owner);
    if (poof && c.shown) smoke(c.char.x, c.char.z, c.char.groundY);
    // 원래 재질을 되돌려 놓고 치운다 (Character.dispose 가 그 캐릭터 몫의 재질·그림을 함께 치운다)
    c.char.body.traverse((o) => {
      if (o.userData.cloneDepth) { o.remove(o.userData.cloneDepth); delete o.userData.cloneDepth; }
      if (o.userData.cloneOrig) { o.material = o.userData.cloneOrig; delete o.userData.cloneOrig; }
    });
    c.char.dispose();
    c.mat.dispose();
  }

  return {
    has: (owner) => clones.has(owner),
    rate: (owner) => clones.get(owner)?.rate ?? 0, // 분신 피해 비율 (부른 순간에 정해진다)
    of: (owner) => clones.get(owner)?.char ?? null,
    count: () => clones.size,
    // 분신을 부른다. color · look: 주인의 색·외형 · rate: 분신 피해 비율 (내 것만 쓴다)
    start(owner, { color = 0, look = {}, rate = 1 } = {}) {
      end(owner, false);
      const char = new Character('', color, look, { seg: 0.35 });
      char.cloneOf = owner;
      char.label.visible = false;
      const c = { char, owner, rate, buf: [], off: owner.targetRot, shown: false,
        mat: new THREE.MeshBasicMaterial({ color: S.shade, transparent: true, opacity: 0, depthWrite: false }) };
      const base = char.villager.onChange;
      char.villager.onChange = () => { base?.(); shade(c); }; // 도구를 바꿔 쥐면 새 도구도 그림자 색으로
      char.setTool(owner.tool);
      shade(c);
      char.setPose(owner.x - Math.sin(c.off) * S.behind, owner.z - Math.cos(c.off) * S.behind, owner.targetRot);
      char.root.visible = false;
      scene.add(char.root);
      clones.set(owner, c);
    },
    end,
    // 매 장면 (주인들이 다 움직인 뒤에)
    step(now, dt) {
      for (const [owner, c] of clones) {
        if (!((owner.cloneUntil ?? 0) > now) || !owner.root.parent || owner.anim === ANIM.FAINT) { end(owner); continue; }
        c.buf.push({ t: now, x: owner.x, z: owner.z, r: owner.targetRot, a: owner.anim, tool: owner.tool, aspd: owner.aspd, tempo: owner.tempo });
        while (c.buf.length > 1 && c.buf[1].t <= now - S.lag * 1000) c.buf.shift();
        const s = c.buf[0], char = c.char;
        // 서는 자리는 주인이 보는 쪽의 뒤. 주인이 휙 돌아서면 분신은 빙 돌아 뒤로 간다 (한 장면에 건너뛰지 않게)
        c.off = lerpAngle(c.off, s.r, Math.min(1, dt * 7));
        char.setPose(s.x - Math.sin(c.off) * S.behind, s.z - Math.cos(c.off) * S.behind, s.r);
        if (char.tool !== s.tool) char.setTool(s.tool);
        char.aspd = s.aspd;
        char.tempo = s.tempo;
        char.setAnim(s.a);
        const show = owner.root.visible && TOOLS[s.tool] === 'shuriken';
        if (show !== c.shown) {
          c.shown = char.root.visible = show;
          if (show) c.mat.opacity = 0;
          if (owner.root.visible) smoke(char.x, char.z, owner.groundY);
        }
        if (!show) continue; // 안 보이는 동안은 동작도 쉰다: 표창을 들지 않았으면 따라 공격하지 않는다
        c.mat.opacity += (((owner.stealthUntil ?? 0) > now ? STEALTH_ALPHA : ALPHA) - c.mat.opacity) * Math.min(1, dt * 8);
        char.update(dt);
      }
    },
  };
}
