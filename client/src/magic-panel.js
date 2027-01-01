// 마법탑 부여대 창: [무기 속성] 속성 부여 · 속성 강화 · 해제 / [방어구 내성] 내성 부여 (규칙은 shared/magic.js)
// 위에서 속성을 고르고, 아래 목록에서 무기·방어구마다 단추를 누른다
import { ELEMENTS, ELEM_BEATS, ELEM_DULL } from '../../shared/world.js';
import { MONEY, makePrice, LACK } from '../../shared/shop.js';
import { ARMOR_BY_ID } from '../../shared/armor.js';
import { enhKind, enhName } from '../../shared/forge.js';
import { MAGIC_OPEN, RUNE_BY_EL, RESIST_PARTS, RESIST_ELS, UP_MAX, upAtk, hasPrey, resistPct, partCount, magicCost, magicLabel, weaponMagic, baseEl, upCost, upCap, runesIn, clearFee, cannotMagic, cannotUp, cannotClear } from '../../shared/magic.js';
import { LOOT } from '../../shared/loot.js';
import { itemSvg, toolSvg, armorSvg } from './item-icons.js';
import { ICO } from './icons.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const won = (n) => `${Number(n || 0).toLocaleString('ko-KR')}${MONEY}`;
const pic = (id, up) => toolSvg(id, up.includes(id)) ?? armorSvg(ARMOR_BY_ID[id]) ?? '';
const chip = (text, lack = false, cls = '') => `<span class="${lack ? 'lack' : cls}">${esc(text)}</span>`;
const tone = (e) => ELEMENTS[e].tone ?? ELEMENTS[e].color;
const tag = (m) => `<span class="el-tag" style="--el:${tone(m.el)}">${esc(magicLabel(m))}</span>`;
const els2 = (list) => list.map((e) => ELEMENTS[e].name).join('·');
const pctUp = (el, n) => Math.round(upAtk(el) * n * 100);

export function renderMagicPanel(el, o) {
  const { tab = 'weapon', bag, up = [], own = [], armors = [], mg = {}, en = {}, magic = 0, shop = 0, money = 0, send, setTab, setEl, ask } = o;
  const arm = tab === 'armor';
  const els = Object.keys(MAGIC_OPEN).filter((e) => !arm || RESIST_ELS.includes(e)).sort((a, b) => MAGIC_OPEN[a] - MAGIC_OPEN[b]);
  const pick = els.includes(o.el) ? o.el : els[0];
  const have = (e) => (arm ? partCount(bag, e) : bag.get(RUNE_BY_EL[e].id) ?? 0);
  const name = ELEMENTS[pick].name, rune = RUNE_BY_EL[pick];
  let h = `<h3>마법탑 Lv${magic} <small>${arm ? `방어구 내성 ${resistPct(magic)}% · 노말 ${resistPct(magic, 'neutral')}%` : `속성 강화 +${upCap(magic)}까지`}</small></h3>`;
  h += `<div class="shop-tabs sub-tabs"><button type="button" data-tab="weapon" class="${arm ? '' : 'on'}">무기 속성</button><button type="button" data-tab="armor" class="${arm ? 'on' : ''}">방어구 내성</button></div>`;
  h += `<p class="inv-label">${arm ? '속성과 가진 부산물' : '속성과 가진 룬'}</p><div class="el-pick">`
    + els.map((e) => {
      const lock = magic < MAGIC_OPEN[e];
      return `<button type="button" data-el="${e}" class="${e === pick ? 'on' : ''}${lock ? ' lock' : ''}" style="--el:${tone(e)}">${lock ? ICO.lock : itemSvg(RUNE_BY_EL[e].id)}<b>${ELEMENTS[e].name}</b><small>${lock ? `Lv${MAGIC_OPEN[e]}` : `${have(e)}개`}</small></button>`;
    }).join('') + '</div>';
  if (arm) h += `<p class="inv-help">${name} 내성 재료: ${LOOT.filter((l) => RESIST_PARTS[pick].includes(l.id)).map((l) => esc(l.name)).join(' · ')}<br>아무것이나 섞어서 낼 수 있어요.${pick === 'neutral' ? '<br>몬스터의 보통 공격은 모두 노말 속성이에요. 자주 막는 만큼 내성은 절반이에요.' : ''}</p>`;
  else h += `<p class="inv-help">${esc(rune.name)}: ${esc(rune.from)}에서 아주 드물게 나와요.${pick === 'neutral' ? '<br>부여하지 않은 무기는 모두 노말 속성이에요. 바로 속성 강화를 할 수 있어요.<br>두 배로 때릴 상대가 없는 대신 강화가 더 세요.' : `<br>${els2(ELEM_BEATS[pick])} 몬스터에게는 2배, ${els2(ELEM_DULL[pick])} 몬스터에게는 반만 들어가요.<br>몬스터 속성이 둘이면 두 배수를 곱해요.${hasPrey(pick) ? '' : `<br>${name} 속성에 약한 몬스터는 아직 없어요.`}`}</p>`;

  const row = (id, body, label = '') => `<div class="shop-row"><div class="nm">${pic(id, up)} ${en[id] ? `<b>+${en[id]}</b> ` : ''}${esc(enhName(id, up))}${label}</div>${body}</div>`;
  const btn = (kind, id, text, why) => `<button type="button" data-${kind}="${esc(id)}" ${why ? 'disabled' : ''}>${text}</button>`;
  const notes = (...w) => [...new Set(w)].filter((x) => x && x !== LACK).map((x) => `<span class="note">${esc(x)}</span>`).join('');
  const money1 = (c) => { const p = makePrice(c, shop); return chip(won(p), money < p, 'c'); };
  if (!arm) {
    const list = own.filter((t) => enhKind(t) === 'weapon');
    if (!list.length) h += '<p class="inv-help">부여할 무기가 없어요.<br>작업장 작업대에서 먼저 만들어요.</p>';
    for (const id of list) {
      const m = weaponMagic(mg, id);
      if (m.el === 'neutral' && !m.n && pick !== 'neutral') { // 아직 부여하지 않은 무기: 고른 속성을 부여한다 (노말을 고르면 아래 속성 강화)
        const c = magicCost(id, pick, magic), why = cannotMagic(id, pick, o);
        h += row(id, `<div class="chips">${chip(`${rune.name} 1`, !(have(pick) > 0))}${money1(c)}</div><div class="btns">${btn('magic', id, `${name} 속성 부여`, why)}${notes(why)}</div>`, ` ${tag(m)}`);
        continue;
      }
      const back = runesIn(id, m), R = RUNE_BY_EL[m.el];
      const whyUp = cannotUp(id, o), whyOff = back ? cannotClear(id, o) : '';
      const c = m.n < UP_MAX ? upCost(id, m.el, m.n, magic) : null;
      h += row(id, (c ? `<div class="chips">${chip(`${R.name} ${c.runes}`, (bag.get(R.id) ?? 0) < c.runes)}${money1(c)}</div><p class="note">+${m.n} → +${m.n + 1} · ${ELEMENTS[m.el].name} 속성 공격력 +${pctUp(m.el, m.n)}% → +${pctUp(m.el, m.n + 1)}%</p>`
        : `<p class="note ok">✔ +${UP_MAX} 다 강화했어요 (속성 공격력 +${pctUp(m.el, UP_MAX)}%)</p>`)
        + `<div class="btns el-btns">${c ? btn('up', id, '속성 강화', whyUp) : ''}${back ? btn('off', id, m.el === baseEl(id) ? '강화 풀기' : '해제', whyOff) : ''}${notes(whyUp && c ? whyUp : '', whyOff)}</div>`, ` ${tag(m)}`);
    }
    h += `<p class="inv-help">속성이 붙은 무기는 그 색을 띠고, 속성 강화를 할수록 진해져요.<br>해제하면 돈을 내고 쓴 룬을 모두 돌려받아요.<br>무기가 부서지거나 팔면 룬도 사라져요. 먼저 해제해요!</p>`;
  } else {
    if (!armors.length) h += '<p class="inv-help">부여할 방어구가 없어요.<br>작업장 작업대에서 먼저 만들어요.</p>';
    for (const id of armors) {
      const c = magicCost(id, pick, magic), why = cannotMagic(id, pick, o);
      h += row(id, `<div class="chips">${chip(`${name} 부산물 ${c.parts}`, have(pick) < c.parts)}${money1(c)}</div><div class="btns">${btn('magic', id, `${name} 내성 ${resistPct(magic, pick)}% 부여`, why)}${notes(why)}</div>`, mg[id] ? ` ${tag(mg[id])}` : '');
    }
    h += '<p class="inv-help">방어구 하나에 내성은 하나예요. 새로 부여하면 앞의 것은 사라져요.</p>';
  }
  el.innerHTML = h;
  const on = (key, f) => { for (const b of el.querySelectorAll(`button[data-${key}]`)) b.onclick = () => f(b.dataset[key]); };
  on('tab', setTab);
  on('el', setEl);
  on('up', (id) => send('magicUp', id));
  on('magic', async (id) => {
    if (arm && mg[id] && !(await ask(`지금 부여한 ${magicLabel(mg[id])}은 사라져요. ${name} 내성으로 바꿀까요?`, { title: '내성 바꾸기', yes: '바꾸기', no: '그대로 두기' }))) return;
    send('magic', [id, pick]);
  });
  on('off', async (id) => {
    const m = weaponMagic(mg, id), base = m.el === baseEl(id); // base: 처음부터 붙은 속성이라 강화만 풀린다
    if (await ask(`${enhName(id, up)}의 ${base ? '속성 강화를 풀까요?' : '속성을 해제할까요?'}\n${RUNE_BY_EL[m.el].name} ${runesIn(id, m)}개를 돌려받고 ${won(makePrice({ price: clearFee(m.n) }, shop))}을 내요.`, { title: base ? '강화 풀기' : '부여 해제', yes: base ? '강화 풀기' : '해제하기', no: '그대로 두기' })) send('magicClear', id);
  });
}
