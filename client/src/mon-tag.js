// 내가 때린 몬스터 머리 위에 잠깐 뜨는 작은 '레벨 · 이름' 표 (내 화면에만)
// 가볍게: 맞은 몬스터에만 뜨고 동시에 MAX 개까지 · 판(Sprite)은 돌려 쓰고 · 같은 글자 그림은 한 번만 그려 함께 쓰며 ·
// 머리 높이는 맞은 순간에만 잰다 (매 장면 하는 일은 떠 있는 표를 옮기는 것뿐)
import * as THREE from 'three';
import { headTop } from './execute.js';

const MAX = 8; // 동시에 뜨는 수 (넘으면 가장 오래전에 때린 것부터 내린다)
const SHOW = 4, FADE = 0.4; // 마지막으로 때린 뒤 떠 있는 시간 · 그 끝에 흐려지는 시간 (초)
const REMEASURE = 0.3; // 잇달아 때려도 머리 높이는 이 간격(초)으로만 다시 잰다 (날던 몬스터가 내려앉으면 높이가 바뀐다)
const TALL = 0.18, GAP = 0.34; // 표 높이 · 머리와의 사이 (m)
const HIDE_OVER = 5; // 나보다 이만큼 넘게 높은 몬스터는 레벨을 '?' 로
const FONT = 'bold 30px "Maplestory","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const H = 42, PAD = 6, SPACE = 11; // 그림 높이 · 양옆 여백 · 레벨과 이름 사이 (px)
const TEX_KEEP = 24; // 간직하는 그림 수

const hidden = (lv, myLv) => lv - myLv > HIDE_OVER;
const isDown = (m) => m.gone || m.dying || m.state === 'die' || m.state === 'dead' || m.state === 'gone' || !m.root.parent;

export function createMonTags(scene) {
  const texs = new Map(); // '레벨|이름' → { tex, w, lv, name } (최근에 쓴 것이 뒤)
  const tags = new Map(); // 몬스터 → { sp, art, left, top, measured } (최근에 때린 것이 뒤)
  const spare = [];

  function draw(a) {
    const c = a.tex.image, g = c.getContext('2d');
    g.font = FONT;
    const lw = g.measureText(a.lv).width;
    a.w = c.width = Math.ceil(lw + SPACE + g.measureText(a.name).width) + PAD * 2;
    c.height = H;
    g.font = FONT; // 크기를 바꾸면 처음 값으로 돌아간다
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 5.5;
    g.strokeStyle = '#3d2f22';
    const put = (t, x, color) => { g.strokeText(t, x, H / 2 + 1.5); g.fillStyle = color; g.fillText(t, x, H / 2 + 1.5); };
    put(a.lv, PAD, a.lv.endsWith('?') ? '#ff9a86' : '#ffe08a');
    put(a.name, PAD + lw + SPACE, '#ffffff');
    a.tex.dispose(); // 크기가 바뀌었을 수 있다
    a.tex.needsUpdate = true;
  }
  function artOf(lv, name) {
    const key = `${lv}|${name}`;
    let a = texs.get(key);
    if (a) texs.delete(key);
    else {
      const tex = new THREE.CanvasTexture(document.createElement('canvas'));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter; // 작게 줄여 그려도 글자가 깨지지 않게
      draw(a = { tex, w: 0, lv, name });
    }
    texs.set(key, a);
    if (texs.size > TEX_KEEP) {
      const used = new Set([...tags.values()].map((t) => t.art));
      for (const [k, old] of texs) if (old !== a && !used.has(old)) { old.tex.dispose(); texs.delete(k); break; }
    }
    return a;
  }
  // 글꼴이 늦게 오면 그동안 그린 것만 다시 그린다
  document.fonts?.load(FONT, '가A').then(() => { for (const a of texs.values()) draw(a); }).catch(() => {});

  function drop(m, t) {
    t.sp.visible = false;
    spare.push(t.sp);
    tags.delete(m);
  }
  function newSprite() {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false }));
    sp.renderOrder = 11; // 피해 숫자(12)보다 뒤
    sp.raycast = () => {};
    scene.add(sp);
    return sp;
  }

  return {
    // 내가 m 을 때렸다 (lv: 몬스터 레벨 · myLv: 내 레벨)
    hit(m, lv, myLv) {
      const name = m.stats?.name;
      if (!name || !(lv > 0)) return;
      let t = tags.get(m);
      if (t) tags.delete(m);
      else {
        if (tags.size >= MAX) drop(...tags.entries().next().value);
        t = { sp: spare.pop() ?? newSprite(), art: null, left: 0, top: headTop(m), measured: 0 };
      }
      tags.set(m, t);
      t.left = SHOW;
      if (t.measured >= REMEASURE) { t.top = headTop(m); t.measured = 0; }
      const art = artOf(`Lv ${hidden(lv, myLv) ? '?' : lv}`, name);
      if (art === t.art && t.sp.material.map === art.tex) return;
      t.art = art;
      const fresh = !t.sp.material.map;
      t.sp.material.map = art.tex;
      if (fresh) t.sp.material.needsUpdate = true;
    },
    update(dt) {
      for (const [m, t] of tags) {
        t.measured += dt;
        t.left -= dt;
        if (isDown(m)) t.left = Math.min(t.left, FADE); // 쓰러지면 바로 흐려진다
        if (t.left <= 0 || !m.root.parent) { drop(m, t); continue; }
        t.sp.visible = m.root.visible;
        if (!t.sp.visible) continue;
        const p = m.root.position;
        t.sp.position.set(p.x, p.y + t.top + GAP, p.z);
        t.sp.scale.set((TALL * t.art.w) / H, TALL, 1);
        t.sp.material.opacity = Math.min(1, t.left / FADE);
      }
    },
  };
}
