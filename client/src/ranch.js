// 사육장 관리소 장부 계산대 창: 기르는 몬스터 목록 (종류 · 레벨 · 맡긴 학생) · 내 몬스터 맡기기 / 데려오기
// 한 사람에 한 마리만 맡긴다 (server/build.js release · ranchTake)
import { ei } from './emoji-icons.js';
import { MONSTERS } from '../../shared/world.js';
import { ranchMax, ranchKinds, petOf } from '../../shared/ages.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const nm = (kind) => esc(MONSTERS[kind]?.name ?? kind);

// list: village.ranch [[종류, 레벨, 맡긴 이름]] · lv: 사육장 레벨 · bag: 내 가방 Map · me: 내 이름
// tab: 'mine' 내 몬스터 · 'keep' 기르는 몬스터 · null 이면 모두 (건물 안에서는 main.js 창 위 탭 줄)
export function renderRanchPanel(el, { tab = null, list = [], lv = 0, bag, me = '', send }) {
  const mine = list.find((e) => e[2] === me.slice(0, 12));
  let h = '<h3>사육장 관리소</h3>';
  h += `<p class="inv-help">나무 그물로 잡은 몬스터를 사육장에 맡겨 길러요. <b>한 사람에 한 마리</b>만 맡길 수 있어요.<br>기르는 몬스터는 가끔 울타리 안에 부산물을 떨어뜨려요.</p>`;
  if (tab !== 'keep') {
  h += '<p class="inv-label">내 몬스터</p>';
  if (mine) {
    h += `<div class="shop-row"><div class="nm">${ei('🐾')} ${nm(mine[0])} <small>Lv${mine[1]} · 사육장에서 자라는 중</small></div><div class="btns"><button type="button" data-take>데려오기</button></div></div>`;
  } else {
    const pets = [...bag].map(([k, n]) => [k, n, petOf(k)]).filter(([, n, pet]) => n > 0 && pet);
    if (!pets.length) h += '<p class="inv-help">가방에 잡은 몬스터가 없어요. 체력을 절반 아래로 줄이고 나무 그물을 던져 잡아 봐요.</p>';
    for (const [k, n, pet] of pets) {
      const ok = ranchKinds(lv).includes(pet.kind);
      h += `<div class="shop-row"><div class="nm">${ei('🐾')} ${nm(pet.kind)} <small>Lv${pet.lv} ×${n}${ok ? '' : ' · 사육장을 더 키워야 해요'}</small></div><div class="btns"><button type="button" data-put="${esc(k)}"${ok ? '' : ' disabled'}>맡기기</button></div></div>`;
    }
  }
  }
  if (tab !== 'mine') {
  h += `<p class="inv-label">기르는 몬스터 <small>${list.length}/${ranchMax(lv)}</small></p>`;
  if (!list.length) h += '<p class="inv-help">아직 기르는 몬스터가 없어요.</p>';
  for (const [kind, mlv, who] of list) h += `<div class="shop-row"><div class="nm">${ei('🐾')} ${nm(kind)} <small>Lv${mlv} · ${who ? `${esc(who)}${who === me.slice(0, 12) ? ' (나)' : ''}` : '누가 맡겼는지 몰라요'}</small></div></div>`;
  }
  el.innerHTML = h;
  el.querySelector('button[data-take]')?.addEventListener('click', () => send('ranchTake'));
  for (const b of el.querySelectorAll('button[data-put]')) b.onclick = () => send('release', b.dataset.put);
}
