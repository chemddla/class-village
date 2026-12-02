// 파티 (화면): 메뉴의 파티 창 (생성·탈퇴·해체·추방), P 로 친구 초대, 오른쪽 초대 창 (수락·거절), 작은 지도의 파티원 자리
// 규칙은 shared/party.js, 판정은 server/party.js
import { COLORS, fromCm, inField } from '../../shared/world.js';
import { PARTY_MAX, PARTY_INVITE_REACH, PARTY_ASK_TIME, PARTY_NEAR, PARTY_XP, PARTY_LOOT, PARTY_BONUS_MAX } from '../../shared/party.js';

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// toast(글): 알림 · getRoom(): 지금 방 · getMe(): 내 캐릭터 · others: sessionId → { char } · onChange(파티 또는 null): 파티가 바뀔 때 (튜토리얼)
export function createParty({ toast, getRoom, getMe, others, onChange }) {
  const panel = document.getElementById('party-panel');
  const askBox = document.getElementById('party-ask');
  let party = null; // { leader, members: [[sid, 이름, 색], …] }
  const pos = new Map(); // 파티원 sid → { x, z } (서버가 0.5초마다 알려 줌, m)
  let ask = null; // { from, name, until }
  let askTimer = 0;
  const send = (type, msg) => getRoom()?.send(type, msg);
  const mySid = () => getRoom()?.sessionId;
  const isLeader = () => !!party && party.leader === mySid();

  function render() {
    if (panel.classList.contains('hidden')) return;
    const me = getMe();
    const field = !!me && inField(me.x, me.z);
    const pct = (v) => Math.round(v * 100);
    const bonus = `<p class="party-note">🎁 파티 사냥 보너스: 둘레 ${PARTY_NEAR}m 안의 파티 친구 한 명마다 경험치 +${pct(PARTY_XP)}%, 부산물 확률 +${pct(PARTY_LOOT)}% (${PARTY_BONUS_MAX}명까지)</p>`;
    if (!party) {
      panel.innerHTML = `<h3>👥 파티</h3>
        <p class="party-note">아직 파티가 없어요. 파티를 만들면 내가 파티장 👑 이 되고, 친구에게 다가가 <b>P</b> 를 눌러 초대할 수 있어요.</p>
        <button type="button" class="party-main" data-act="create"${field ? '' : ' disabled'}>파티 생성</button>
        ${field ? '' : '<p class="party-warn">파티는 들판(사냥터)에서만 만들 수 있어요</p>'}
        ${bonus}`;
      return;
    }
    const lead = isLeader();
    const rows = party.members.map(([sid, name, color]) => `<div class="party-row">
        <i style="background:${hex(COLORS[color % COLORS.length])}"></i>
        <span>${party.leader === sid ? '👑 ' : ''}${esc(name)}${sid === mySid() ? ' <small>(나)</small>' : ''}</span>
        ${lead && sid !== mySid() ? `<button type="button" data-act="kick" data-sid="${esc(sid)}">추방</button>` : ''}
      </div>`).join('');
    panel.innerHTML = `<h3>👥 파티 <small>(${party.members.length}/${PARTY_MAX})</small></h3>
      <div class="party-list">${rows}</div>
      ${lead ? `<p class="party-note">들판에서 파티가 없는 친구에게 ${PARTY_INVITE_REACH}m 안으로 다가가 <b>P</b> 를 누르면 초대해요.</p>` : ''}
      ${bonus}
      <div class="party-btns">
        <button type="button" data-act="leave">파티 탈퇴</button>
        ${lead ? '<button type="button" class="danger" data-act="disband">파티 해체</button>' : ''}
      </div>
      ${lead && party.members.length > 1 ? '<p class="party-note">파티장이 탈퇴하면 다음 친구에게 파티장이 넘어가요.</p>' : ''}`;
  }

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    if (act === 'create') send('partyCreate');
    else if (act === 'leave') send('partyLeave');
    else if (act === 'disband') { if (confirm('파티를 해체할까요? 모두 파티에서 나가요')) send('partyDisband'); }
    else if (act === 'kick') {
      const name = party?.members.find((m) => m[0] === b.dataset.sid)?.[1] ?? '친구';
      if (confirm(`${name}님을 파티에서 내보낼까요?`)) send('partyKick', b.dataset.sid);
    }
  });

  function hideAsk() {
    ask = null;
    clearInterval(askTimer);
    askBox.classList.add('hidden');
  }
  function showAsk(from, name) {
    ask = { from, name, until: performance.now() + PARTY_ASK_TIME * 1000 };
    askBox.innerHTML = `<p>👥 <b>${esc(name)}</b>님이 파티에 초대했어요</p>
      <div><button type="button" class="yes">수락</button><button type="button" class="no">거절</button></div>
      <small></small>`;
    askBox.classList.remove('hidden');
    const tick = () => {
      const left = Math.ceil((ask.until - performance.now()) / 1000);
      if (left <= 0) { hideAsk(); return; }
      askBox.querySelector('small').textContent = `${left}초 안에 골라 주세요`;
    };
    clearInterval(askTimer);
    tick();
    askTimer = setInterval(tick, 500);
  }
  askBox.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !ask) return;
    send('partyAnswer', [ask.from, b.classList.contains('yes')]);
    hideAsk();
  });

  setInterval(render, 1000); // 들판에 들어오고 나갈 때 '파티 생성' 단추를 켜고 끈다 (창이 닫혀 있으면 그리지 않음)

  return {
    // 새 방에 붙을 때마다: 파티 소식 받기 + 지금 파티를 다시 묻기
    attach(r) {
      r.onMessage('party', (v) => {
        party = v && Array.isArray(v.members) ? v : null;
        const ids = new Set(party?.members.map((m) => m[0]));
        for (const sid of pos.keys()) if (!ids.has(sid)) pos.delete(sid);
        render();
        onChange?.(party);
      });
      r.onMessage('partyPos', (list) => {
        pos.clear();
        for (const [sid, x, z] of list ?? []) pos.set(sid, { x: fromCm(x), z: fromCm(z) });
      });
      r.onMessage('partyAsk', ([from, name]) => showAsk(from, name));
      r.onMessage('partyMsg', (text) => { toast(text); render(); });
      r.send('partyHello');
    },
    toggle() {
      panel.classList.toggle('hidden');
      render();
    },
    render,
    // P: 내가 파티장이고 들판에서 파티 밖 친구 곁에 있으면 초대하고 true (아니면 false → 내 정보 창)
    invite() {
      const me = getMe();
      if (!isLeader() || !me || !inField(me.x, me.z)) return false;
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
    dots() {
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
    has: (sid) => !!party?.members.some((m) => m[0] === sid),
  };
}
