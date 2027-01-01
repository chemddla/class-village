// 직업 바꾸기 (서버): 마을회관 창구에서 돈을 내고 1차·2차 직업을 바꾼다 (값·규칙은 shared/jobchange.js)
// 화면과 주고받는 것:
//   학생 → 서버  jobChange: 바꿀 직업 id (1차면 JOBS, 2차면 JOB2 열쇠)
//   서버 → 학생  jobChanged: [직업 id, 손에 쥘 무기, [새로 받은 무기들], 낸 돈] · shopNo: 못 바꾼 까닭
import { JOB2, fromCm } from '../shared/world.js';
import { ownList, ownText } from '../shared/shop.js';
import { buildLevel } from '../shared/ages.js';
import { hallDeskNear } from '../shared/house.js';
import { jobChangePrice, jobChangeTier, jobChangeTools, cannotChangeJob } from '../shared/jobchange.js';

const GAP = 600; // 너무 빠른 연속 누르기는 무시 (ms)

// 직업을 바꾸고 값을 뺀다. 돌려줌: { why } 못 바꾼 까닭 · { tools 받은 무기, fresh 그중 새로 생긴 것, price }
//   전에 쓰던 무기(강화 포함)와 배운 스킬은 그대로 둔다. 세던 퀘스트(2차 전직 · 새 계열의 스킬)는 처음부터
export function changeJob(p, id) {
  const st = { job: p.job, j2: p.j2, money: p.c ?? 0 };
  const why = cannotChangeJob(id, st);
  if (why) return { why };
  const price = jobChangePrice(p.job, p.j2), tools = jobChangeTools(p.job, p.j2, id), second = jobChangeTier(p.job, p.j2) === 2;
  const own = ownList(p.own), base = second ? JOB2[id].base : id;
  p.c = st.money - price;
  if (base !== p.job) { p.pk = 0; p.aq = 0; }
  p.job = base;
  p.j2 = second ? id : '';
  p.jq = '';
  p.js = 0;
  p.jn = 0;
  p.jv = '';
  p.dg = p.hk = 0; // 사냥개·사냥매: 다시 사냥꾼이 되면 꺼진 채로
  p.own = ownText([...own, ...tools]);
  return { tools, fresh: tools.filter((t) => !own.includes(t)), price };
}

export function setupJobChange(room) {
  const at = new WeakMap(); // 학생 → 마지막으로 누른 때
  room.onMessage('jobChange', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || p.cuff || typeof id !== 'string') return;
    const now = Date.now();
    if (now - (at.get(p) ?? 0) < GAP) return;
    at.set(p, now);
    const no = (why) => client.send('shopNo', why);
    if (buildLevel(room.village, 'townhall') < 1) return no('마을회관이 Lv1이 되면 직업을 바꿀 수 있어요');
    if (!hallDeskNear(fromCm(p.x), fromCm(p.z), 2.2)) return no('마을회관 안 창구에 더 가까이 가 봐요');
    const was = p.j2 || p.job;
    const r = changeJob(p, id);
    if (r.why) return no(r.why);
    console.log(`[직업 바꾸기] ${p.name} ${was} → ${id} (${r.price}원)`);
    client.send('jobChanged', [id, r.tools[0], r.fresh, r.price]);
    room.saveOf?.(client.sessionId); // 큰돈이 오가니 바로 저장
  });
}
