// 학급 기부함 (화면): 광장 북동쪽 나무 기부함 + 모인 돈 간판 · 기부함 창 (규칙은 shared/donate.js, 서버는 server/donate.js)
import { ei } from './emoji-icons.js';
import * as THREE from 'three';
import { toon, basic, addOutline } from './materials.js';
import { SHOP_REACH } from '../../shared/shop.js';
import { DONATE, DONATE_GOAL, DONATE_STEPS, FEAST, feastOn, donateTop } from '../../shared/donate.js';
import { fmtC } from './shop.js';
import { fillTextEmoji } from './emoji-icons.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const paint = (geo, color) => { const m = new THREE.Mesh(geo, toon(color)); addOutline(m, 0.02); return m; };
const mins = (ms) => Math.max(1, Math.ceil(ms / 60000));

// 기부함: 받침 기둥 위 나무 상자 (윗면에 금빛 돈 구멍 · 앞에 빨간 하트) + 뒤에 세운 간판 (모인 돈 막대). 앞은 +z
export function createDonateBox(scene) {
  const g = new THREE.Group();
  const WOOD = 0xb67a44, DARK = 0x7a4a26, GOLD = 0xe2b84a, RED = 0xe2574c;
  const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  add(paint(new THREE.BoxGeometry(0.62, 0.08, 0.46), DARK), 0, 0.04, 0); // 받침
  add(paint(new THREE.BoxGeometry(0.16, 0.5, 0.16), WOOD), 0, 0.33, 0); // 기둥
  add(paint(new THREE.BoxGeometry(0.56, 0.42, 0.42), WOOD), 0, 0.79, 0); // 상자
  add(paint(new THREE.BoxGeometry(0.6, 0.05, 0.46), DARK), 0, 1.02, 0); // 뚜껑 테두리
  add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.05), toon(0x2a1a10)), 0, 1.05, 0.02); // 돈 구멍
  add(paint(new THREE.BoxGeometry(0.32, 0.01, 0.1), GOLD), 0, 1.047, 0.02); // 구멍 둘레 금테
  // 앞 하트: 동그라미 둘 + 마름모
  const heart = new THREE.Group();
  for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), toon(RED)); c.position.set(sx * 0.045, 0.03, 0); heart.add(c); }
  const tip = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), toon(RED)); tip.rotation.z = Math.PI / 4; tip.position.set(0, -0.02, 0); heart.add(tip);
  heart.position.set(0, 0.8, 0.212);
  g.add(heart);
  // 간판: 두 기둥 사이 판에 그림(canvas)을 붙인다 → set() 이 모인 돈을 다시 그린다
  for (const sx of [-1, 1]) add(paint(new THREE.BoxGeometry(0.06, 1.5, 0.06), DARK), sx * 0.42, 0.75, -0.3); // 땅(0)부터 간판 위(1.5)까지
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = add(paint(new THREE.BoxGeometry(0.9, 0.45, 0.04), 0xf3e2b8), 0, 1.3, -0.3);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.43), basic(0xffffff, { map: tex })); // basic: 땅이 휘는 만큼 같이 휜다 (그냥 MeshBasicMaterial 이면 판만 떠 보인다)
  face.position.set(0, 0, 0.021);
  board.add(face);
  const draw = (d) => {
    const x = cv.getContext('2d');
    x.fillStyle = '#f7ead0'; x.fillRect(0, 0, 256, 128);
    x.fillStyle = '#5a3820'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center';
    const on = feastOn(d);
    fillTextEmoji(x, on ? '🎉 마을 잔치 중!' : '💗 학급 기부함', 128, 40, () => draw(d));
    const k = Math.min(1, (d?.c ?? 0) / DONATE_GOAL);
    x.fillStyle = '#d9c39a'; x.fillRect(20, 62, 216, 26);
    x.fillStyle = on ? '#f29a4a' : '#e2574c'; x.fillRect(20, 62, 216 * k, 26);
    x.strokeStyle = '#5a3820'; x.lineWidth = 3; x.strokeRect(20, 62, 216, 26);
    x.fillStyle = '#5a3820'; x.font = 'bold 22px sans-serif';
    x.fillText(`${Math.floor(k * 100)}% · 목표 ${DONATE_GOAL.toLocaleString()} C`, 128, 115);
    tex.needsUpdate = true;
  };
  draw(null);
  g.position.set(DONATE.x, 0, DONATE.z);
  g.rotation.y = DONATE.rot; // 앞이 광장 가운데를 본다 (부딪히기도 같은 각: shared/ages.js inBuilt)
  scene.add(g);
  let key = '';
  return {
    root: g,
    near: (x, z) => Math.hypot(x - DONATE.x, z - DONATE.z) <= SHOP_REACH,
    set(d) { const k = `${d?.c}|${feastOn(d)}`; if (k !== key) { key = k; draw(d); } }, // 바뀔 때만 다시 그린다 (잔치가 끝나는 것도 보려고 가끔 부른다)
  };
}

// 기부함 창: 모인 돈 막대 · 잔치 안내 · 내기 단추 · 많이 낸 친구 순위
export function renderDonatePanel(el, { donate: d, money = 0, me = '', send }) {
  const c = d?.c ?? 0;
  const k = Math.min(1, c / DONATE_GOAL);
  const on = feastOn(d);
  let h = `<h3>학급 기부함 <small>내 돈 ${fmtC(money)}</small></h3>`;
  h += `<p class="inv-help">반 친구들이 함께 <b>${fmtC(DONATE_GOAL)}</b>를 모으면<br><b>마을 잔치</b>가 열려요!<br>잔치 동안 <b>${FEAST.min}분</b>, 반 모두 몬스터 경험치가 <b>${FEAST.xp}배</b>예요.</p>`;
  if (on) h += `<p class="note ok">${ei('🎉')} 지금 마을 잔치 중! 앞으로 ${mins(d.until - Date.now())}분 남았어요</p>`;
  h += `<p class="inv-label">모인 돈 <small>${fmtC(c)} / ${fmtC(DONATE_GOAL)}${on && c >= DONATE_GOAL ? ' · 잔치가 끝나면 바로 다음 잔치' : ''}</small></p>`;
  h += `<div class="donate-bar"><i style="width:${(k * 100).toFixed(1)}%"></i></div>`;
  const steps = DONATE_STEPS.filter((n) => n <= money);
  h += `<div class="shop-row"><div class="nm">내기</div><div class="btns">${money > 0 ? steps.map((n) => `<button type="button" data-donate="${n}">${fmtC(n)}</button>`).join('') + `<button type="button" data-donate="${money}">전부</button>` : '<span class="note">낼 돈이 없어요</span>'}</div></div>`;
  const top = donateTop(d, 5);
  h += `<p class="inv-label">많이 낸 친구 <small>${d?.n ? `· 지금까지 잔치 ${d.n}번` : ''}</small></p>`;
  h += top.length ? `<ol class="donate-top">${top.map(([name, n]) => `<li${name === me ? ' class="me"' : ''}>${esc(name)} <small>${fmtC(n)}</small></li>`).join('')}</ol>` : '<p class="inv-help">아직 아무도 안 냈어요. 첫 번째가 되어 봐요!</p>';
  const mine = d?.by?.[me] ?? 0;
  if (mine && !top.some(([name]) => name === me)) h += `<p class="inv-help">내가 낸 돈: ${fmtC(mine)}</p>`;
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-donate]')) b.onclick = () => send('donate', Number(b.dataset.donate));
}
