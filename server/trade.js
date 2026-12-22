// 친구와 아이템 교환 (서버): 신청·수락 → 둘이 가방 물건과 돈을 올림 → 둘 다 '등록하기' → 둘 다 '교환하기' 하면 한꺼번에 맞바꾼다
// 규칙은 shared/trade.js. 거래는 메모리에만 둔다 (한쪽이 나가거나 멀어지면 없던 일로)
// 화면 → 서버
//   'tradeAsk' 친구 sid · 'tradeAnswer' [신청한 sid, 수락?] · 'tradePut' [물건 id, 더할 개수(빼면 -)] · 'tradeCoin' 올릴 돈 (전체 금액)
//   'tradeLock' (등록하기: 이제 내 물건을 못 바꾼다) · 'tradeOk' (교환하기) · 'tradeCancel' · 'tradeSay' 거래 창 대화
// 서버 → 화면
//   'trade' { with, name, me: { items: [[id, n], …], c, lock, ok }, them: {…} } 또는 null (거래 끝)
//   'tradeAsk' [신청한 sid, 이름] · 'tradeMsg' 알림 글 · 'tradeSay' [말한 sid, 이름, 글] · 'tradeDone' (교환을 마쳤다)
import { fromCm } from '../shared/world.js';
import { MONEY_MAX, bagRoom, copyBagFree, itemName } from '../shared/shop.js';
import { TRADE_REACH, TRADE_KEEP, TRADE_ASK_TIME, TRADE_SLOTS, TRADE_SAY_MAX, cannotTrade } from '../shared/trade.js';
import { eul, iga } from '../shared/josa.js';

const GAP = 120; // 너무 빠른 연속 누르기는 무시 (ms)

export function setupTrade(room) {
  const trades = new Map(); // sid → 거래 { a: 쪽, b: 쪽 } (두 사람이 같은 거래를 가리킨다). 쪽 = { sid, items: Map(id → 개수), c, lock, ok }
  const asks = new Map(); // 신청받은 sid → { from, until }
  const players = room.state.players;
  const clientOf = (sid) => room.clients.find((c) => c.sessionId === sid);
  const send = (sid, type, msg) => clientOf(sid)?.send(type, msg);
  const nameOf = (sid) => players.get(sid)?.name ?? '친구';
  const apart = (a, b) => Math.hypot(fromCm(a.x) - fromCm(b.x), fromCm(a.z) - fromCm(b.z));
  const mine = (t, sid) => (t.a.sid === sid ? t.a : t.b);
  const theirs = (t, sid) => (t.a.sid === sid ? t.b : t.a);
  const view = (s) => ({ items: [...s.items], c: s.c, lock: s.lock, ok: s.ok });
  const side = (sid) => ({ sid, items: new Map(), c: 0, lock: false, ok: false });
  const busy = (sid) => trades.has(sid);
  const ready = (client) => {
    const now = Date.now();
    if (now - (client.userData?.tradeAt ?? 0) < GAP) return false;
    client.userData = { ...client.userData, tradeAt: now };
    return true;
  };

  function tell(t) {
    for (const s of [t.a, t.b]) {
      const o = theirs(t, s.sid);
      send(s.sid, 'trade', { with: o.sid, name: nameOf(o.sid), me: view(s), them: view(o) });
    }
  }
  // 거래 끝내기: 두 사람 창을 닫고, 까닭이 있으면 알린다 (whyFor(sid) → 글)
  function end(t, whyFor) {
    for (const s of [t.a, t.b]) {
      if (trades.get(s.sid) === t) trades.delete(s.sid);
      send(s.sid, 'trade', null);
      const why = whyFor?.(s.sid);
      if (why) send(s.sid, 'tradeMsg', why);
    }
  }
  // 무엇이 바뀌면 둘 다 '교환하기'를 다시 눌러야 한다 (모르는 사이에 바뀐 것을 받지 않게)
  const unOk = (t) => { t.a.ok = false; t.b.ok = false; };

  // 신청: 가까이 있고 둘 다 거래 중이 아닐 때
  room.onMessage('tradeAsk', (client, sid) => {
    const me = client.sessionId;
    const p = players.get(me);
    const q = typeof sid === 'string' ? players.get(sid) : null;
    if (!p || !q || sid === me || !ready(client)) return;
    if (busy(me)) return send(me, 'tradeMsg', '이미 거래 중이에요');
    if (busy(sid)) return send(me, 'tradeMsg', `${q.name}님은 다른 친구와 거래 중이에요`);
    if (apart(p, q) > TRADE_REACH) return send(me, 'tradeMsg', `${q.name}님에게 더 가까이 가서 신청해요`);
    const was = asks.get(sid);
    if (was && was.from === me && was.until > Date.now()) return send(me, 'tradeMsg', `${q.name}님의 대답을 기다리는 중이에요`);
    asks.set(sid, { from: me, until: Date.now() + TRADE_ASK_TIME * 1000 });
    send(sid, 'tradeAsk', [me, p.name]);
    send(me, 'tradeMsg', `${q.name}님에게 거래를 신청했어요`);
  });

  room.onMessage('tradeAnswer', (client, m) => {
    const me = client.sessionId;
    if (!Array.isArray(m) || typeof m[0] !== 'string') return;
    const [from, yes] = m;
    const a = asks.get(me);
    if (!a || a.from !== from) return;
    asks.delete(me);
    const p = players.get(me);
    const q = players.get(from);
    if (!p || !q) return send(me, 'tradeMsg', '친구가 마을을 떠났어요');
    if (a.until < Date.now()) return send(me, 'tradeMsg', '신청한 지 오래돼서 없던 일이 됐어요');
    if (!yes) return send(from, 'tradeMsg', `${p.name}님이 거래를 거절했어요`);
    if (busy(me) || busy(from)) return send(me, 'tradeMsg', `${q.name}님은 다른 친구와 거래 중이에요`);
    if (apart(p, q) > TRADE_KEEP) return send(me, 'tradeMsg', `${q.name}님과 너무 멀리 떨어져 있어요`);
    const t = { a: side(from), b: side(me) };
    trades.set(from, t);
    trades.set(me, t);
    tell(t);
    console.log(`[거래] ${q.name} ↔ ${p.name} 시작`);
  });

  // 물건 올리기·내리기: 가진 만큼만, 등록하기 전에만
  room.onMessage('tradePut', (client, m) => {
    const me = client.sessionId;
    const t = trades.get(me);
    const p = players.get(me);
    if (!t || !p || !Array.isArray(m) || !ready(client)) return;
    const s = mine(t, me);
    if (s.lock) return send(me, 'tradeMsg', '등록한 뒤에는 물건을 바꿀 수 없어요');
    const [id, d] = m;
    const why = cannotTrade(id);
    if (why) return send(me, 'tradeMsg', why);
    const add = Math.trunc(Number(d)) || 0;
    if (!add) return;
    const have = p.bag.get(id) ?? 0;
    const cur = s.items.get(id) ?? 0;
    const next = Math.max(0, Math.min(have, cur + add));
    if (next === cur) return add > 0 ? send(me, 'tradeMsg', have ? `가진 ${eul(itemName(id))} 모두 올렸어요` : '가방에 없는 물건이에요') : undefined;
    if (!cur && s.items.size >= TRADE_SLOTS) return send(me, 'tradeMsg', `한 번에 ${TRADE_SLOTS}가지까지 올릴 수 있어요`);
    if (next) s.items.set(id, next); else s.items.delete(id);
    unOk(t);
    tell(t);
  });

  // 돈 올리기: 올릴 금액 전체 (0 이면 내림)
  room.onMessage('tradeCoin', (client, n) => {
    const me = client.sessionId;
    const t = trades.get(me);
    const p = players.get(me);
    if (!t || !p || !ready(client)) return;
    const s = mine(t, me);
    if (s.lock) return send(me, 'tradeMsg', '등록한 뒤에는 돈을 바꿀 수 없어요');
    const c = Math.max(0, Math.min(p.c ?? 0, Math.trunc(Number(n)) || 0));
    if (c === s.c) return;
    s.c = c;
    unOk(t);
    tell(t);
  });

  // 등록하기: 이제 내 물건·돈은 그대로. 둘 다 등록하면 교환하기를 누를 수 있다
  room.onMessage('tradeLock', (client) => {
    const me = client.sessionId;
    const t = trades.get(me);
    if (!t) return;
    const s = mine(t, me);
    if (s.lock) return;
    s.lock = true;
    unOk(t);
    tell(t);
    send(theirs(t, me).sid, 'tradeMsg', `${nameOf(me)}님이 물건을 등록했어요`);
  });

  room.onMessage('tradeOk', (client) => {
    const me = client.sessionId;
    const t = trades.get(me);
    if (!t) return;
    if (!t.a.lock || !t.b.lock) return send(me, 'tradeMsg', '둘 다 등록해야 교환할 수 있어요');
    mine(t, me).ok = true;
    if (t.a.ok && t.b.ok) finish(t);
    else tell(t);
  });

  room.onMessage('tradeCancel', (client) => {
    const me = client.sessionId;
    const t = trades.get(me);
    if (!t) return;
    end(t, (sid) => (sid === me ? '거래를 그만뒀어요' : `${nameOf(me)}님이 거래를 그만뒀어요`));
  });

  // 거래 창 대화: 거래하는 두 사람에게만
  room.onMessage('tradeSay', (client, text) => {
    const me = client.sessionId;
    const t = trades.get(me);
    const p = players.get(me);
    if (!t || !p || typeof text !== 'string') return;
    const now = Date.now();
    if (now - (client.userData?.tradeSayAt ?? 0) < 500) return;
    client.userData = { ...client.userData, tradeSayAt: now };
    const s = text.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, TRADE_SAY_MAX);
    if (!s) return;
    for (const sid of [t.a.sid, t.b.sid]) send(sid, 'tradeSay', [me, p.name, s]);
    console.log(`[거래 대화] ${p.name} → ${nameOf(theirs(t, me).sid)}: ${s}`);
  });

  // 둘 다 교환하기: 아직 다 가졌는지, 받을 자리가 있는지 보고 한꺼번에 맞바꾼다
  function finish(t) {
    const pa = players.get(t.a.sid);
    const pb = players.get(t.b.sid);
    if (!pa || !pb) { end(t, () => '친구가 마을을 떠나서 거래를 그만뒀어요'); return; }
    const fail = (why) => { t.a.lock = t.b.lock = false; unOk(t); tell(t); for (const s of [t.a, t.b]) send(s.sid, 'tradeMsg', why); };
    for (const [s, p] of [[t.a, pa], [t.b, pb]]) {
      for (const [id, n] of s.items) if ((p.bag.get(id) ?? 0) < n) return fail(`${p.name}님 가방에 ${iga(itemName(id))} 모자라요. 다시 올려 주세요`);
      if ((p.c ?? 0) < s.c) return fail(`${p.name}님 돈이 모자라요. 다시 올려 주세요`);
    }
    // 내 것을 뺀 가방에 받을 것이 다 들어가나 (가방 칸·한 칸 개수), 돈은 MONEY_MAX 까지
    const fits = (p, give, get) => {
      const bag = new Map();
      p.bag.forEach((v, k) => bag.set(k, v));
      copyBagFree(p.bag, bag);
      for (const [id, n] of give.items) { const l = (bag.get(id) ?? 0) - n; if (l > 0) bag.set(id, l); else bag.delete(id); }
      for (const [id, n] of get.items) {
        if (bagRoom(bag, id, p.bl) < n) return `${p.name}님 가방에 ${eul(itemName(id))} 넣을 자리가 없어요`;
        bag.set(id, (bag.get(id) ?? 0) + n);
      }
      if ((p.c ?? 0) - give.c + get.c > MONEY_MAX) return `${p.name}님은 돈을 더 가질 수 없어요`;
      return '';
    };
    const why = fits(pa, t.a, t.b) || fits(pb, t.b, t.a);
    if (why) return fail(why);
    const move = (from, to, s) => {
      for (const [id, n] of s.items) {
        const l = (from.bag.get(id) ?? 0) - n;
        if (l > 0) from.bag.set(id, l); else from.bag.delete(id);
        to.bag.set(id, (to.bag.get(id) ?? 0) + n);
      }
      from.c = (from.c ?? 0) - s.c;
      to.c = (to.c ?? 0) + s.c;
    };
    move(pa, pb, t.a);
    move(pb, pa, t.b);
    const text = (s) => [...[...s.items].map(([id, n]) => `${itemName(id)}×${n}`), ...(s.c ? [`${s.c}C`] : [])].join(', ') || '없음';
    console.log(`[거래] ${pa.name} (${text(t.a)}) ↔ ${pb.name} (${text(t.b)}) 교환`);
    for (const s of [t.a, t.b]) send(s.sid, 'tradeDone');
    end(t, () => '교환을 마쳤어요!');
  }

  // 1초마다: 오래된 신청은 지우고, 너무 멀어진 거래는 그만둔다
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [sid, a] of asks) if (a.until < now) asks.delete(sid);
    for (const t of new Set(trades.values())) {
      const pa = players.get(t.a.sid);
      const pb = players.get(t.b.sid);
      if (!pa || !pb) end(t, () => '친구가 마을을 떠나서 거래를 그만뒀어요');
      else if (apart(pa, pb) > TRADE_KEEP) end(t, () => '서로 너무 멀어져서 거래를 그만뒀어요');
    }
  }, 1000);

  return {
    // 학생이 나가거나 연결이 끊기면 거래는 없던 일로
    gone(sid) {
      asks.delete(sid);
      const t = trades.get(sid);
      if (t) end(t, (s) => (s === sid ? '' : `${nameOf(sid)}님이 나가서 거래를 그만뒀어요`));
    },
    stop() { clearInterval(timer); },
  };
}
