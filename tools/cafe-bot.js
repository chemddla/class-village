// 카페 수다 시험용 친구: 카페에 들어가 음료를 시키고 테이블에 앉아 홀짝이며, 같은 테이블에 앉은 친구가 말하면 수다로 대답한다
// 사용법: node tools/cafe-bot.js [서버 주소] [자리 번호] [이름]
// 예:     node tools/cafe-bot.js ws://localhost:2567 0      (카페 안 왼쪽 앞 테이블 · 맞은편 자리 1 에 앉으면 같은 테이블)
// 시험 서버(FREE_LOOK)의 /cafe · /go 명령을 쓴다. 끝내려면 Ctrl+C
import { Client } from 'colyseus.js';
import { ANIM, angleToByte, fromCm } from '../shared/world.js';
import { CAFE_SEATS, CAFE_COUNTER } from '../shared/house.js';

const SERVER = process.argv[2] || 'ws://localhost:2567';
const SEAT = Number(process.argv[3] ?? 0);
const NAME = process.argv[4] || '카페친구';
const CHAIR_SEAT = 0.1; // client/src/main.js CHAIR_SEAT 와 같다
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const OPEN = ['오늘 뭐 했어?', '이거 진짜 맛있다!', '요즘 무슨 사냥터 가?', '다음엔 뭐 먹을까?', '여기 분위기 좋다~']; // 먼저 거는 말
const REPLY = ['맞아 맞아 ㅋㅋ', '오 진짜?', '헐 대박!', '나도 그렇게 생각해!', '여기 코코아 진짜 맛있다~', 'ㅋㅋㅋ 웃겨', '그치그치', '다음에 같이 또 오자!'];

const s = CAFE_SEATS[SEAT];
const sit = [s.x + Math.sin(s.rot) * CHAIR_SEAT, s.z + Math.cos(s.rot) * CHAIR_SEAT];
const mates = (room) => [...room.state.players.entries()].filter(([sid, p]) => {
  if (sid === room.sessionId) return false;
  const i = CAFE_SEATS.findIndex((q) => Math.hypot(fromCm(p.x) - q.x, fromCm(p.z) - q.z) < 0.35);
  return i >= 0 && i !== SEAT && CAFE_SEATS[i].t === s.t;
});

async function run() {
  const room = await new Client(SERVER).joinOrCreate('village', { name: NAME, color: 2 });
  await new Promise((ok) => room.onStateChange.once(ok));
  console.log(`${NAME} 접속: ${SERVER} · 자리 ${SEAT}`);
  room.onMessage('*', () => {});
  const me = room.state.players.get(room.sessionId);
  const go = async (x, z) => { room.send('say', `/go ${x.toFixed(2)} ${z.toFixed(2)}`); await sleep(600); };
  const move = (anim) => room.send('m', [me.x, me.z, angleToByte(s.rot), anim, 0]);
  room.send('say', '/cafe'); // 카페가 없으면 짓고 돈도 받는다
  await sleep(800);
  await go(CAFE_COUNTER.x, CAFE_COUNTER.z + CAFE_COUNTER.d / 2 + 0.5);
  if (!me.cf) room.send('cafeOrder', 'cocoa');
  await sleep(600);
  await go(...sit);
  move(ANIM.SIT_DOWN);
  await sleep(800);
  const anim = () => (me.cf ? ANIM.SIT_DRINK : ANIM.SIT);
  move(anim());
  const keep = setInterval(() => move(anim()), 2000); // 앉은 채로 (먹는 동작이 끊기지 않게 · 다 먹지 않고 계속 홀짝인다)
  let lastSay = 0;
  room.onMessage('say', async ([sid, text]) => {
    if (sid === room.sessionId || typeof text !== 'string' || text.startsWith('/')) return;
    if (!mates(room).some(([id]) => id === sid) || Date.now() - lastSay < 1500) return; // 같은 테이블 친구 말에만
    lastSay = Date.now();
    await sleep(900);
    room.send('say', pick(REPLY));
  });
  const chat = setInterval(() => { // 같은 테이블에 친구가 있으면 가끔 먼저 말을 건다
    if (mates(room).length && Date.now() - lastSay > 9000) { lastSay = Date.now(); room.send('say', pick(OPEN)); }
  }, 4000);
  await new Promise((ok) => room.onLeave(ok));
  clearInterval(keep);
  clearInterval(chat);
  console.log('연결 끊김, 다시 들어감');
}

for (;;) {
  try { await run(); } catch (e) { console.log('접속 실패:', e.message); }
  await sleep(3000);
}
