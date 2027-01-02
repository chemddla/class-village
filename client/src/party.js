// 파티 (화면): 메뉴의 파티 창 (생성·탈퇴·해체·추방), P 로 친구 초대, 오른쪽 초대 창 (수락·거절), 작은 지도의 파티원 자리,
// 왼쪽 내 상태 창 아래 나와 파티원의 미니 체력바와 걸린 버프
// 규칙은 shared/party.js, 판정은 server/party.js
import { ei } from './emoji-icons.js';
import { COLORS, SKILLS, fromCm } from '../../shared/world.js';
import { MERCS } from '../../shared/mercs.js';
import { PARTY_MAX, PARTY_INVITE_REACH, PARTY_ASK_TIME, PARTY_XP, PARTY_LOOT, PARTY_SHARE } from '../../shared/party.js';
import { ICO } from './icons.js';
import { askBox } from './ask.js';
import { TIP_BTN } from './lines.js';
import { buffCells } from './buff-cells.js';

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// toast(글): 알림 · getRoom(): 지금 방 · getMe(): 내 캐릭터 · others: sessionId → { char } · onChange(파티 또는 null): 파티가 바뀔 때 (튜토리얼)
// onList(): 파티 목록을 새로 받았을 때 (친구 우클릭 메뉴를 다시 그린다)
export function createParty({ toast, getRoom, getMe, others, onChange, onList }) {
  const panel = document.getElementById('party-panel');
  const askEl = document.getElementById('party-ask');
  const hud = document.getElementById('party-hud');
  let party = null; // { leader, members: [[sid, 이름, 색], …], mercs: [{ i 용병 번호, sid 함께 싸우는 친구, until }, …] (몬스터 러시에 함께 온 용병은 { i, camp: true }) }
  const pos = new Map(); // 파티원 sid → { x, z } (서버가 0.5초마다 알려 줌, m)
  const hpOf = new Map(); // 나와 파티원 sid → [체력 %, 보호막 %] (서버가 자리와 같이 알려 줌 · 내 것은 tick 이 넣는다)
  const buffsOf = new Map(); // 나와 파티원 sid → [[스킬 이름, 끝나는 때(ms)], …]
  let buffRows = []; // 미니 체력바 줄마다 [sid, 버프 칸을 맞추는 함수]
  let sentBuffs = ''; // 마지막으로 파티원에게 알린 내 버프
  let buffsAt = 0;
  let sentHp = -1; // 마지막으로 서버에 알린 내 체력 %
  let sentSh = 0; // 그때 같이 알린 보호막 %
  let sentAt = 0;
  let hudAt = 0;
  let hudOff = false; // 대결장 등에서는 숨긴다
  let ask = null; // { from, name, until, req: 가입 신청이면 true (나는 파티장) }
  let list = []; // 지금 있는 파티들 [[파티 번호, 파티장 sid, [[sid, 이름, 색], …]], …] (서버 'partyList')
  let askTimer = 0;
  let later = null; // 다른 물음에 답하는 동안 기다리는 용병의 물음 { i, until }
  const mercName = (i) => `${MERCS[i].rank} ${MERCS[i].name}`;
  const mins = (until) => Math.max(1, Math.ceil((until - performance.now()) / 60000)); // 남은 시간 (분)
  const stay = (m) => (m.camp ? '러시 동안' : `${mins(m.until)}분`); // 미니 체력바의 짧은 글
  const size = () => party.members.length + party.mercs.length;
  const send = (type, msg) => getRoom()?.send(type, msg);
  const mySid = () => getRoom()?.sessionId;
  const settled = () => !!party && !party.auto; // 친구와 함께하는 파티인가 (용병과 단둘이면 다른 파티에 들어갈 수 있다)
  const isLeader = () => !!party && party.leader === mySid();

  function render() {
    if (panel.classList.contains('hidden')) return;
    const pct = (v) => Math.round(v * 100);
    const bonus = `<p class="party-note tip"><b>함께 사냥하면 좋은 점</b><br>
        파티 친구와 가까이 붙어서 사냥하면<br>
        곁의 친구 한 명마다<br>
        · 경험치 +${pct(PARTY_XP)}%<br>
        · 재료가 나올 확률 +${pct(PARTY_LOOT)}%<br>
        &nbsp;&nbsp;(4명이 함께면 경험치 +${pct(PARTY_XP * (PARTY_MAX - 1))}%, 재료 +${pct(PARTY_LOOT * (PARTY_MAX - 1))}%)<br>
        · 내가 안 때려도 곁의 친구가 잡으면<br>
        &nbsp;&nbsp;경험치를 조금(${pct(PARTY_SHARE)}%) 받아요<br>
        · 곁에 힐러가 있으면 환영으로 경험치 +${pct(SKILLS.welcome.xpAdd)}%,<br>
        &nbsp;&nbsp;환대로 재료가 나올 확률 +${pct(SKILLS.hospitality.lootAdd)}%<br>
        · 함께 싸우는 고양이 용병도 친구 한 명과 같아요</p>`;
    const how = `<p class="party-note tip"><b>친구 초대하기</b><br>
        친구를 <b>우클릭</b>하거나, 바로 옆에 가서 <b>P</b> 키를 눌러요.</p>`;
    // 지금 있는 다른 파티들: 내가 파티가 없으면 가입 신청 (파티장이 받아 주면 들어가요)
    const rest = list.filter((e) => !party || !e[2].some((m) => m[0] === mySid()));
    const listHtml = `<h4 class="party-sub">지금 있는 파티 <small>(${rest.length})</small></h4>${rest.length ? rest.map(([id, leader, ms]) => `<div class="party-row">
        <i style="background:${hex(COLORS[(ms.find((m) => m[0] === leader)?.[2] ?? 0) % COLORS.length])}"></i>
        <span>${ei('👑')} ${esc(ms.find((m) => m[0] === leader)?.[1] ?? '?')}의 파티 <small>(${ms.length}/${PARTY_MAX}) ${esc(ms.filter((m) => m[0] !== leader).map((m) => m[1]).join(', '))}</small></span>
        ${!settled() && ms.length < PARTY_MAX ? `<button type="button" class="join" data-act="join" data-id="${id}">가입 신청</button>` : ''}
      </div>`).join('') : '<p class="party-note">아직 다른 파티가 없어요.</p>'}`;
    if (!party) {
      panel.innerHTML = `${TIP_BTN}<h3>파티 <small>(P)</small></h3>
        <p class="party-note">아직 파티가 없어요.<br>
        파티를 만들면 내가 <b>파티장</b>이 돼요.</p>
        <button type="button" class="party-main" data-act="create">파티 만들기</button>
        ${listHtml}
        ${how}
        ${bonus}`;
      return;
    }
    const lead = isLeader();
    const rows = party.members.map(([sid, name, color]) => `<div class="party-row">
        <i style="background:${hex(COLORS[color % COLORS.length])}"></i>
        <span>${party.leader === sid ? (ei('👑') + ' ') : ''}${esc(name)}${sid === mySid() ? ' <small>(나)</small>' : ''}</span>
        ${lead && sid !== mySid() ? `<button type="button" data-act="kick" data-sid="${esc(sid)}">내보내기</button>` : ''}
      </div>`).join('') + party.mercs.map(({ i, sid, until, camp }) => `<div class="party-row merc">
        <i>${ICO.merc}</i>
        <span>${mercName(i)} <small>(${camp ? '러시가 끝날 때까지' : `${mins(until)}분 남음`})</small></span>
        ${!camp && (lead || sid === mySid()) ? `<button type="button" data-act="mercbye" data-id="${i}">돌려보내기</button>` : ''}
      </div>`).join('');
    panel.innerHTML = `${TIP_BTN}<h3>파티 <small>(${size()}/${PARTY_MAX})</small></h3>
      <div class="party-list">${rows}</div>
      ${lead ? how : ''}
      ${listHtml}
      ${bonus}
      ${party.members.length < 2 && party.mercs.some((m) => m.camp) ? '<p class="party-note">용병과의 파티는<br>몬스터 러시가 끝나면 저절로 끝나요.</p>' : `<div class="party-btns">
        <button type="button" data-act="leave">파티 나가기</button>
        ${lead ? '<button type="button" class="danger" data-act="disband">파티 없애기</button>' : ''}
      </div>`}
      ${lead && party.members.length > 1 ? '<p class="party-note">파티장이 나가면<br>다음 친구가 파티장이 돼요.</p>' : ''}`;
  }

  // 왼쪽 미니 체력바: 나부터 파티원마다 이름과 체력 막대, 걸린 버프 (파티가 없거나 혼자면 숨김)
  function renderHud() {
    const my = mySid(), pals = party?.mercs ?? [];
    const rows = party ? [...party.members].sort((a, b) => (b[0] === my) - (a[0] === my)) : []; // 내가 맨 위
    const none = rows.length + pals.length < 2;
    hud.classList.toggle('hidden', hudOff || none);
    if (none) { if (hud.childElementCount) hud.innerHTML = ''; return; }
    const key = my + rows.map((m) => m.join(',')).join('|') + (party.leader) + pals.map((m) => `${m.i}:${stay(m)}`).join();
    if (hud.dataset.key !== key) { // 파티원이 바뀌었을 때만 줄을 다시 만든다
      hud.dataset.key = key;
      hud.innerHTML = rows.map(([sid, name, color]) => `<div class="pm${sid === my ? ' me' : ''}" data-sid="${esc(sid)}">
          <span><i style="background:${hex(COLORS[color % COLORS.length])}"></i>${party.leader === sid ? ei('👑') : ''}${esc(name)}</span>
          <div class="bar"><b></b><u></u></div><div class="pbuffs"></div></div>`).join('') + pals.map((m) => `<div class="pm merc"><span>${ICO.merc}${MERCS[m.i].name} <small>${stay(m)}</small></span></div>`).join(''); // 고양이 용병은 다치지 않는다: 이름과 남은 시간만
      buffRows = [...hud.querySelectorAll('.pm[data-sid]')].map((row) => [row.dataset.sid, buffCells(row.querySelector('.pbuffs'))]);
    }
    for (const row of hud.querySelectorAll('.pm[data-sid]')) {
      const [v, sh] = hpOf.get(row.dataset.sid) ?? [100, 0];
      const full = Math.max(100, v + sh); // 내 막대처럼: 보호막은 체력 끝에 잇고, 최대 체력을 넘으면 막대 전체가 그만큼을 담는다
      row.querySelector('b').style.width = row.querySelector('u').style.left = `${(v / full) * 100}%`;
      row.querySelector('u').style.width = `${(sh / full) * 100}%`;
      row.classList.toggle('low', v < 25);
    }
  }

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    if (act === 'create') send('partyCreate');
    else if (act === 'join') send('partyJoin', Number(b.dataset.id));
    else if (act === 'mercbye') send('mercBye', Number(b.dataset.id));
    else if (act === 'leave') send('partyLeave');
    else if (act === 'disband') askBox('파티를 없앨까요?\n모두 파티에서 나가게 돼요.', { title: '파티 없애기', yes: '없애기', no: '그만두기', danger: true }).then((ok) => ok && send('partyDisband'));
    else if (act === 'kick') {
      const name = party?.members.find((m) => m[0] === b.dataset.sid)?.[1] ?? '친구';
      const sid = b.dataset.sid;
      askBox(`${name}님을 파티에서 내보낼까요?`, { title: '내보내기', yes: '내보내기', no: '그만두기', danger: true }).then((ok) => ok && send('partyKick', sid));
    }
  });

  function hideAsk() {
    ask = null;
    clearInterval(askTimer);
    askEl.classList.add('hidden');
    if (later && later.until - performance.now() > 3000) { const { i, until } = later; later = null; showMerc(i, until); }
  }
  // 고양이 용병이 함께 싸우자고 한다 (server/mercteam.js). 친구의 물음에 답하는 중이면 그 뒤에
  function showMerc(i, until = performance.now() + PARTY_ASK_TIME * 1000) {
    if (!MERCS[i]) return;
    if (ask) { later = { i, until }; return; }
    openAsk({ merc: i, until }, `<b>${mercName(i)}</b>${ICO.merc}<br>함께 싸우자고 해요!<br><small>파티가 되어 같은 몬스터를 함께 잡아요</small>`);
  }
  function showAsk(from, name, req = false) {
    if (ask?.merc >= 0) later = { i: ask.merc, until: ask.until }; // 친구가 먼저
    openAsk({ from, name, req, until: performance.now() + PARTY_ASK_TIME * 1000 }, `<b>${esc(name)}</b>님이<br>${req ? '우리 파티에 들어오고 싶대요!' : '같은 파티를 하재요!'}`);
  }
  function openAsk(next, html) {
    ask = next;
    askEl.innerHTML = `<button type="button" class="win-x no" aria-label="다음에요">${ICO.x}</button><p>${html}</p>
      <div><button type="button" class="yes">좋아요</button><button type="button" class="no">다음에요</button></div>
      <small class="left"></small>`;
    askEl.classList.remove('hidden');
    const tick = () => {
      const left = Math.ceil((ask.until - performance.now()) / 1000);
      if (left <= 0) { hideAsk(); return; }
      askEl.querySelector('.left').textContent = `${left}초 안에 골라요`;
    };
    clearInterval(askTimer);
    tick();
    askTimer = setInterval(tick, 500);
  }
  askEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !ask) return;
    const yes = b.classList.contains('yes');
    if (ask.merc >= 0) send('mercAnswer', [ask.merc, yes]);
    else send(ask.req ? 'partyReqAnswer' : 'partyAnswer', [ask.from, yes]);
    hideAsk();
  });

  return {
    // 새 방에 붙을 때마다: 파티 소식 받기 + 지금 파티를 다시 묻기
    attach(r) {
      r.onMessage('party', (v) => {
        party = v && Array.isArray(v.members) ? { ...v, mercs: [...(v.mercs ?? []).map(([i, sid, left]) => ({ i, sid, until: performance.now() + left })), ...(v.camp ?? []).map((i) => ({ i, camp: true }))] } : null;
        const ids = new Set(party?.members.map((m) => m[0]));
        for (const sid of pos.keys()) if (!ids.has(sid)) pos.delete(sid);
        for (const m of [hpOf, buffsOf]) for (const sid of m.keys()) if (!ids.has(sid)) m.delete(sid);
        sentHp = -1; // 새 파티원도 내 체력과 버프를 바로 알게
        sentBuffs = '';
        if (!panel.classList.contains('hidden')) send('partyList');
        render();
        renderHud();
        onChange?.(party);
      });
      r.onMessage('partyPos', (list) => {
        pos.clear();
        for (const [sid, x, z, hp, sh] of list ?? []) {
          pos.set(sid, { x: fromCm(x), z: fromCm(z) });
          if (Number.isFinite(hp)) hpOf.set(sid, [hp, sh || 0]);
        }
        renderHud();
      });
      // 파티원의 버프 [sid, [[스킬 이름, 남은 ms (오라는 0)], …]]: 바뀔 때만 온다
      r.onMessage('partyBuff', ([sid, list]) => buffsOf.set(sid, list.map(([id, left]) => [id, left ? performance.now() + left : Infinity])));
      r.onMessage('partyAsk', ([from, name]) => showAsk(from, name));
      r.onMessage('partyReq', ([from, name]) => showAsk(from, name, true));
      r.onMessage('mercAsk', (i) => showMerc(i));
      r.onMessage('partyList', (v) => { list = Array.isArray(v) ? v : []; render(); onList?.(); });
      r.onMessage('partyMsg', (text) => { toast(text); render(); });
      r.send('partyHello');
    },
    toggle() {
      panel.classList.toggle('hidden');
      if (!panel.classList.contains('hidden')) send('partyList');
      render();
    },
    // 친구 우클릭 메뉴: 파티 목록을 새로 묻는다 (오면 onList)
    refresh() { send('partyList'); },
    // 그 친구에게 할 수 있는 파티 일 → { label, off: 못 함 }
    // 나도 파티 없음·친구도 없음: 초대(파티를 먼저 만든다) · 나는 파티장·친구는 없음: 초대 · 나는 없음·친구는 있음: 가입 신청 · 둘 다 있음: 안 됨
    actFor(sid) {
      if (party?.members.some((m) => m[0] === sid)) return { label: '같은 파티 친구예요', off: true };
      const theirs = list.find((e) => e[2].some((m) => m[0] === sid));
      if (theirs) {
        if (settled()) return { label: '파티 가입 (내 파티가 있어 안 돼요)', off: true };
        if (theirs[2].length >= PARTY_MAX) return { label: `파티 가입 (꽉 찼어요 ${PARTY_MAX}/${PARTY_MAX})`, off: true };
        return { label: '파티 가입 신청', act: 'join' };
      }
      if (party && !isLeader()) return { label: '파티 초대 (파티장만 할 수 있어요)', off: true };
      if (party && party.members.length + party.mercs.filter((m) => m.camp).length >= PARTY_MAX) return { label: `파티 초대 (꽉 찼어요 ${PARTY_MAX}/${PARTY_MAX})`, off: true };
      return { label: '파티 초대', act: 'invite' };
    },
    act(sid, name) {
      const a = this.actFor(sid);
      if (a.act === 'join') send('partyJoin', sid);
      else if (a.act === 'invite') {
        if (!party) {
          askBox(`아직 파티가 없어요.\n파티를 만들고 ${name}님을 초대할까요?`, { title: '파티 초대', yes: '만들고 초대하기', no: '그만두기' }).then((ok) => {
            if (!ok) return;
            if (!party) send('partyCreate'); // 서버가 차례대로 받으니 바로 다음 초대는 새 파티로 간다 (묻는 동안 파티가 생겼으면 그 파티로)
            send('partyInvite', sid);
          });
          return;
        }
        send('partyInvite', sid);
      }
    },
    render,
    // 장면마다: 내 체력·보호막 비율(최대 체력 = 1)을 파티원에게 알리고 (바뀌었을 때만, 0.3초에 한 번까지), 대결장에서는 체력바를 숨긴다
    // healed: 체력을 채워 주는 용병 곁 (파티가 없어도 체력을 알린다) · buffs: 내 버프 [[스킬 이름, 끝나는 때(ms)], …]
    tick(hpFrac, shFrac, hidden, healed, buffs) {
      if (hidden !== hudOff) { hudOff = hidden; renderHud(); }
      if (party?.mercs.length && performance.now() - hudAt > 5000) { hudAt = performance.now(); renderHud(); } // 용병의 남은 시간
      const v = Math.ceil(Math.max(0, Math.min(1, hpFrac)) * 100); // 0 은 쓰러졌을 때만 (힐이 쓰러진 친구를 건너뛴다)
      const sh = Math.ceil(shFrac * 100);
      const now = performance.now();
      if (party) { // 내 줄
        const [ov, os] = hpOf.get(mySid()) ?? [];
        if (ov !== v || os !== sh) { hpOf.set(mySid(), [v, sh]); renderHud(); }
        buffsOf.set(mySid(), buffs);
        for (const [sid, draw] of buffRows) draw(buffsOf.get(sid) ?? [], now);
      }
      if (party?.members.length > 1 && now - buffsAt >= 300) {
        const key = buffs.map(([id, until]) => (SKILLS[id] ? id + until : id)).join(); // 오라는 이어지는 동안 끝나는 때가 계속 밀린다: 켜지고 꺼질 때만 알린다
        if (key !== sentBuffs) { sentBuffs = key; buffsAt = now; send('partyBuff', buffs.map(([id, until]) => [id, SKILLS[id] ? Math.round(until - now) : 0])); }
      }
      if ((!party || party.members.length < 2) && !healed && sentHp >= 100) return; // 다쳤다고 알렸으면 다 나을 때까지는 알린다 (옛 체력이 서버에 남지 않게)
      if ((v === sentHp && sh === sentSh) || now - sentAt < 300) return;
      sentHp = v;
      sentSh = sh;
      sentAt = now;
      send('partyHp', [v, sh]);
    },
    // P: 내가 파티장이고 파티 밖 친구 곁에 있으면 초대하고 true (아니면 false → 내 정보 창)
    invite() {
      const me = getMe();
      if (!isLeader() || !me) return false;
      const inParty = new Set(party.members.map((m) => m[0]));
      let best = null;
      let bestD = PARTY_INVITE_REACH;
      for (const [sid, o] of others) {
        if (inParty.has(sid)) continue;
        const d = Math.hypot(o.char.x - me.x, o.char.z - me.z);
        if (d <= bestD) { best = sid; bestD = d; }
      }
      if (!best) return false;
      send('partyInvite', best);
      return true;
    },
    // 작은 지도에 그릴 파티원 (나 빼고): 보이는 친구는 캐릭터 자리, 멀리 있는 친구는 서버가 알려 준 자리
    // 장면마다 불리므로 여기서 파티원 이름표도 푸른색으로 맞춘다 (새로 보이게 된 친구·파티에서 빠진 친구까지)
    dots() {
      for (const [sid, o] of others) o.char.setParty(!!party && party.members.some((m) => m[0] === sid));
      getMe()?.setParty(!!party); // 내 이름표도 (혼자 만든 파티여도)
      if (!party) return [];
      const out = [];
      for (const [sid, name, color] of party.members) {
        if (sid === mySid()) continue;
        const c = others.get(sid)?.char;
        const p = c ? { x: c.x, z: c.z } : pos.get(sid);
        if (p) out.push({ x: p.x, z: p.z, colorIndex: color, name });
      }
      return out;
    },
    // 용병의 물음이 대화나 시간 지남으로 끝났다: 창도 닫는다
    mercDone(i) { if (later?.i === i) later = null; if (ask?.merc === i) hideAsk(); },
    has: (sid) => !!party?.members.some((m) => m[0] === sid),
  };
}
