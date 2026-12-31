// 용병 사무소 창: 함께 싸울 수 있는 고양이 용병 명부 (열리는 레벨은 shared/mercs.js MERC_JOIN · 함께 싸우기는 server/mercteam.js)
import { MERCS, GROUNDS, mercPlaces, MERC_JOIN, mercAt, mercOpen, teamStay, teamMax } from '../../shared/mercs.js';
import { ICO } from './icons.js';
import { mercSvg } from './item-icons.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ORDER = MERCS.map((m, i) => i).sort((a, b) => MERC_JOIN[MERCS[a].id] - MERC_JOIN[MERCS[b].id]);
const where = (m) => (m.at ? mercPlaces(m).map((g) => GROUNDS[g].name).join(' · ') : '모든 사냥터');

// lv: 사무소 레벨 · team: 용병 번호 → { sid, until, ask, name } · now: 서버 시각 · me: 내 번호
export function renderMercPanel(el, { lv, team, now, me }) {
  const row = (i) => {
    const m = MERCS[i], need = MERC_JOIN[m.id], open = mercOpen(i, lv), t = open && team.get(i);
    const at = mercAt(i, now), spot = at.g === 'office' ? '사무소' : `${GROUNDS[at.g].name}${at.away ? '에 파견' : ''}`;
    const state = !open ? `${ICO.lock}<span>사무소 Lv ${need}에 열려요</span>`
      : t && !t.ask ? `${ICO.attack}<span>${t.sid === me ? '나와' : `${esc(t.name)}님과`} 함께 싸우는 중 · ${Math.max(1, Math.ceil((t.until - Date.now()) / 60000))}분 남음</span>`
        : `${ICO.merc}<span>함께 싸울 수 있어요${m.at ? ` · 지금 ${spot}` : ''}</span>`;
    return `<div class="merc-row${open ? '' : ' shut'}${t && !t.ask ? ' out' : ''}"><span class="merc-face">${mercSvg(m.id)}</span><div><h4>${m.rank} ${m.name}<small>Lv ${m.lv}</small></h4><p>${where(m)}</p><p class="merc-state">${state}</p></div></div>`;
  };
  const n = ORDER.filter((i) => mercOpen(i, lv)).length;
  el.innerHTML = `<h3>용병 명부 <small>함께 싸울 수 있는 용병 ${n}/${MERCS.length}</small></h3>
    <p class="inv-help">사냥터에서 몬스터를 잡고 있으면 용병이 찾아와 함께 싸우자고 해요.<br>
    받아 주면 ${teamStay(lv) / 60000}분 동안 파티가 되어 같은 몬스터를 함께 잡고, 경험치와 재료도 더 얻어요. 용병은 나와 같은 레벨로 싸워요.<br>
    한 파티에 용병 ${teamMax(lv)}마리까지. 사무소 레벨이 오르면 더 자주 찾아와요.</p>
    <div class="merc-list">${ORDER.map(row).join('')}</div>`;
}
