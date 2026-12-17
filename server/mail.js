// 우편 (서버, 규칙은 shared/mail.js): 학생 우편함은 room.who 의 학생 자리(ml)에 두고 학생 저장과 함께 저장된다 (server/index.js saveOf)
// 화면과 주고받는 것:
//   학생 → 서버  mail (우편함 보여 줘) · mailRead: 번호 (읽음) · mailTake: 번호 (받기, 'all' = 모두 받기) · mailDel: 번호 (받은 우편 지우기)
//   서버 → 학생  mail: 우편함 [우편 …] (열었을 때·바뀌었을 때) · mailN: 알림 숫자 (들어올 때·바뀔 때) · mailNo: 못 받은 까닭
// 다른 곳에서 보낼 때: room.sendMail(sid, { from, title, text, items }) (레이드 보상 server/raid.js)
import { bagRoom, MONEY_MAX } from '../shared/shop.js';
import { CLOTH_BY_ID, clothList } from '../shared/clothes.js';
import { MAIL_MAX, cleanMail, mailUnread } from '../shared/mail.js';

const GAP = 150; // 너무 빠른 연속 누르기는 무시 (ms)

export function setupMail(room) {
  const boxOf = (sid) => { const w = room.who?.get(sid); if (w) w.ml ??= []; return w?.ml ?? null; };
  const clientOf = (sid) => room.clients.find((c) => c.sessionId === sid);
  const tell = (sid, client = clientOf(sid), list = boxOf(sid)) => { if (client && list) { client.send('mailN', mailUnread(list)); client.send('mail', list); } };

  // 보내기: 우편함이 가득 차면 받은 것부터, 그다음 오래된 것부터 비운다 · client: 막 들어온 학생 (아직 room.clients 에 없을 수 있다)
  room.sendMail = (sid, mail, client = null) => {
    const list = boxOf(sid);
    if (!list) return false;
    const i = list.reduce((a, m) => Math.max(a, m.i), 0) + 1;
    list.push(cleanMail([{ ...mail, i, t: Date.now(), read: false, got: false }])[0]);
    while (list.length > MAIL_MAX) list.splice(Math.max(0, list.findIndex((m) => m.got)), 1);
    tell(sid, client ?? clientOf(sid));
    return true;
  };
  room.mailList = boxOf;

  const ready = (client) => {
    const now = Date.now();
    if (now - (client.userData?.mailAt ?? 0) < GAP) return null;
    client.userData = { ...client.userData, mailAt: now };
    return boxOf(client.sessionId);
  };
  // 우편 하나 받기: 옷은 옷장에 (이미 있으면 그냥), 물건은 가방 칸이 있어야, 돈은 상한까지. 못 받으면 까닭 (받은 것이 없게)
  function take(p, m) {
    if (m.got) return '';
    for (const [k, id, n] of m.items) if (k === 'it' && bagRoom(p.bag, id, p.bl) < n) return '가방이 가득 찼어요. 가방을 비우고 다시 받아요';
    for (const [k, id, n] of m.items) {
      if (k === 'cl' && CLOTH_BY_ID[id]) { const own = clothList(p.cl); if (!own.includes(id)) p.cl = [...own, id].join(','); }
      else if (k === 'it') p.bag.set(id, (p.bag.get(id) ?? 0) + n);
      else if (k === 'c') p.c = Math.min(MONEY_MAX, (p.c ?? 0) + n);
    }
    m.got = true;
    m.read = true;
    return '';
  }

  room.onMessage('mail', (client) => tell(client.sessionId, client));
  room.onMessage('mailRead', (client, i) => {
    const list = ready(client), m = list?.find((x) => x.i === i);
    if (!m || m.read) return;
    m.read = true;
    tell(client.sessionId, client);
  });
  room.onMessage('mailTake', (client, i) => {
    const list = ready(client), p = room.state.players.get(client.sessionId);
    if (!list || !p) return;
    let why = '';
    for (const m of list) if ((i === 'all' || m.i === i) && !m.got) why ||= take(p, m);
    if (why) client.send('mailNo', why);
    tell(client.sessionId, client);
  });
  room.onMessage('mailDel', (client, i) => {
    const list = ready(client), k = list?.findIndex((x) => x.i === i && x.got) ?? -1;
    if (k < 0) return;
    list.splice(k, 1);
    tell(client.sessionId, client);
  });
  // 들어올 때 알림 숫자 (server/index.js onJoin)
  room.mailJoin = (client) => { const list = boxOf(client.sessionId); if (list) client.send('mailN', mailUnread(list)); };
}
