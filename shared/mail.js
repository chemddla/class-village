// 우편 (서버·화면이 같이 쓴다): 학생마다 우편함 하나. 보상을 가방에 바로 넣지 않고 우편으로 보내 가방이 가득 차도 나중에 받는다
// 우편 하나 = { i: 번호, t: 보낸 시각(ms), from: 보낸 곳, title, text, items: [[종류, id, 개수]], read: 읽음, got: 받음 }
//   종류: 'cl' 옷 (옷장으로, 이미 있으면 그냥 받은 것으로) · 'it' 가방 물건 (가방 칸이 있어야) · 'c' 돈
// 저장은 학생 저장의 ml (server/index.js saveOf) · 규칙은 server/mail.js
export const MAIL_MAX = 50; // 우편함에 둘 수 있는 수 (넘으면 받은 것부터, 그다음 오래된 것부터 지운다)

const str = (v, n) => String(v ?? '').slice(0, n);
export function cleanMail(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const m of list) {
    if (!m || typeof m !== 'object') continue;
    const items = (Array.isArray(m.items) ? m.items : [])
      .filter((x) => Array.isArray(x) && ['cl', 'it', 'c'].includes(x[0]) && (x[0] === 'c' || (typeof x[1] === 'string' && x[1].length <= 40)))
      .map(([k, id, n]) => [k, k === 'c' ? '' : id, Math.max(1, Math.min(1e9, Math.floor(Number(n)) || 1))]).slice(0, 10);
    out.push({ i: Math.floor(Number(m.i)) || 0, t: Math.floor(Number(m.t)) || 0, from: str(m.from, 20), title: str(m.title, 40), text: str(m.text, 300), items, read: !!m.read, got: !!m.got || !items.length });
  }
  return out.slice(-MAIL_MAX);
}
// 알림 숫자: 읽지 않았거나 받을 것이 남은 우편 수
export const mailUnread = (list) => (list ?? []).filter((m) => !m.read || !m.got).length;
// 아직 받지 않은 우편에 이 옷이 들어 있나 (같은 보상을 두 번 보내지 않게)
export const mailHasCloth = (list, id) => (list ?? []).some((m) => !m.got && m.items.some(([k, x]) => k === 'cl' && x === id));
