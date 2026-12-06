// 파티 (화면): 메뉴의 파티 창 (생성·탈퇴·해체·추방), P 로 친구 초대, 오른쪽 초대 창 (수락·거절), 작은 지도의 파티원 자리,
// 오른쪽 가운데 파티원 미니 체력바
// 규칙은 shared/party.js, 판정은 server/party.js
import { COLORS, fromCm } from '../../shared/world.js';
import { PARTY_MAX, PARTY_INVITE_REACH, PARTY_ASK_TIME, PARTY_NEAR, PARTY_XP, PARTY_LOOT, PARTY_SHARE } from '../../shared/party.js';

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// toast(글): 알림 · getRoom(): 지금 방 · getMe(): 내 캐릭터 · others: sessionId → { char } · onChange(파티 또는 null): 파티가 바뀔 때 (튜토리얼)
export function createParty({ toast, getRoom, getMe, others, onChange }) {
  const panel = document.getElementById('party-panel');
  const askBox = document.getElementById('party-ask');
  const hud = document.getElementById('party-hud');
  let party = null; // { leader, members: [[sid, 이름, 색], …] }
  const pos = new Map(); // 파티원 sid → { x, z } (서버가 0.5초마다 알려 줌, m)
  const hpOf = new Map(); // 파티원 sid → 체력 % (서버가 자리와 같이 알려 줌)
  let sentHp = -1; // 마지막으로 서버에 알린 내 체력 %
  let sentAt = 0;
  let hudOff = false; // 대결장 등에서는 숨긴다
  let ask = null; // { from, name, until }
  let askTimer = 0;
  const send = (type, msg) => getRoom()?.send(type, msg);
  const mySid = () => getRoom()?.sessionId;
  const isLeader = () => !!party && party.leader === mySid();

  function render() {
    if (panel.classList.contains('hidden')) return;
    const pct = (v) => Math.round(v * 100);
    const bonus = `<p class="party-note"><b>🎁 함께 사냥하면 좋은 점</b><br>
        파티 친구와 가까이 붙어서 사냥하면<br>
        · 경험치 +${pct(PARTY_XP)}%<br>
        · 재료가 나올 확률 +${pct(PARTY_LOOT)}%<br>
        (친구가 여러 명이어도 똑같아요)<br>
        · 내가 안 때려도 곁의 친구가 잡으면<br>
        &nbsp;&nbsp;경험치를 조금(${pct(PARTY_SHARE)}%) 받아요</p>`;
    const how = `<p class="party-note"><b>👋 친구 초대하기</b><br>
        친구 바로 옆에 가서 <b>P</b> 키를 눌러요.</p>`;
    if (!party) {
      panel.innerHTML = `<h3>👥 파티</h3>
        <p class="party-note">아직 파티가 없어요.<br>
        파티를 만들면 내가 <b>파티장 👑</b>이 돼요.</p>
        <button type="button" class="party-main" data-act="create">파티 만들기</button>
        ${how}
        ${bonus}`;
      return;
    }
    const lead = isLeader();
    const rows = party.members.map(([sid, name, color]) => `<div class="party-row">
        <i style="background:${hex(COLORS[color % COLORS.length])}"></i>
        <span>${party.leader === sid ? '👑 ' : ''}${esc(name)}${sid === mySid() ? ' <small>(나)</small>' : ''}</span>
        ${lead && sid !== mySid() ? `<button type="button" data-act="kick" data-sid="${esc(sid)}">내보내기</button>` : ''}
      </div>`).join('');
    panel.innerHTML = `<h3>👥 파티 <small>(${party.members.length}/${PARTY_MAX})</small></h3>
      <div class="party-list">${rows}</div>
      ${lead ? how : ''}
      ${bonus}
      <div class="party-btns">
        <button type="button" data-act="leave">파티 나가기</button>
        ${lead ? '<button type="button" class="danger" data-act="disband">파티 없애기</button>' : ''}
      </div>
      ${lead && party.members.length > 1 ? '<p class="party-note">👑 파티장이 나가면<br>다음 친구가 파티장이 돼요.</p>' : ''}`;
  }

  // 오른쪽 가운데 미니 체력바: 나를 뺀 파티원마다 이름과 체력 막대 (파티가 없거나 혼자면 숨김)
  function renderHud() {
    const mates = party ? party.members.filter((m) => m[0] !== mySid()) : [];
    hud.classList.toggle('hidden', hudOff || !mates.length);
    if (!mates.length) { if (hud.childElementCount) hud.innerHTML = ''; return; }
    const key = mates.map((m) => m.join(',')).join('|') + (party.leader);
    if (hud.dataset.key !== key) { // 파티원이 바뀌었을 때만 줄을 다시 만든다
      hud.dataset.key = key;
      hud.innerHTML = mates.map(([sid, name, color]) => `<div class="pm" data-sid="${esc(sid)}">
          <span><i style="background:${hex(COLORS[color % COLORS.length])}"></i>${party.leader === sid ? '👑' : ''}${esc(name)}</span>
          <div class="bar"><b></b></div></div>`).join('');
    }
    for (const row of hud.children) {
      const v = hpOf.get(row.dataset.sid) ?? 100;
      const w = `${v}%`;
      const b = row.querySelector('b');
      if (b.style.width !== w) b.style.width = w;
      row.classList.toggle('low', v < 25);
    }
  }

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    if (act === 'create') send('partyCreate');
    else if (act === 'leave') send('partyLeave');
    else if (act === 'disband') { if (confirm('파티를 없앨까요?\n모두 파티에서 나가게 돼요.')) send('partyDisband'); }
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
    askBox.innerHTML = `<p>👥 <b>${esc(name)}</b>님이<br>같은 파티를 하재요!</p>
      <div><button type="button" class="yes">좋아요</button><button type="button" class="no">다음에요</button></div>
      <small></small>`;
    askBox.classList.remove('hidden');
    const tick = () => {
      const left = Math.ceil((ask.until - performance.now()) / 1000);
      if (left <= 0) { hideAsk(); return; }
      askBox.querySelector('small').textContent = `${left}초 안에 골라요`;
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

  return {
    // 새 방에 붙을 때마다: 파티 소식 받기 + 지금 파티를 다시 묻기
    attach(r) {
      r.onMessage('party', (v) => {
        party = v && Array.isArray(v.members) ? v : null;
        const ids = new Set(party?.members.map((m) => m[0]));
        for (const sid of pos.keys()) if (!ids.has(sid)) pos.delete(sid);
        for (const sid of hpOf.keys()) if (!ids.has(sid)) hpOf.delete(sid);
        sentHp = -1; // 새 파티원도 내 체력을 바로 알게
        render();
        renderHud();
        onChange?.(party);
      });
      r.onMessage('partyPos', (list) => {
        pos.clear();
        for (const [sid, x, z, hp] of list ?? []) {
          pos.set(sid, { x: fromCm(x), z: fromCm(z) });
          if (Number.isFinite(hp)) hpOf.set(sid, hp);
        }
        renderHud();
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
    // 장면마다: 내 체력 비율(0~1)을 파티원에게 알리고 (바뀌었을 때만, 0.3초에 한 번까지), 대결장에서는 체력바를 숨긴다
    tick(hpFrac, hidden) {
      if (hidden !== hudOff) { hudOff = hidden; renderHud(); }
      if (!party || party.members.length < 2) return;
      const v = Math.round(Math.max(0, Math.min(1, hpFrac)) * 100);
      const now = performance.now();
      if (v === sentHp || now - sentAt < 300) return;
      sentHp = v;
      sentAt = now;
      send('partyHp', v);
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
    has: (sid) => !!party?.members.some((m) => m[0] === sid),
  };
}
