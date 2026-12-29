// 마을 게시판 (서버): 선생님 공지 + 저절로 붙는 마을 소식 (규칙·문장은 shared/board.js)
// 화면과 주고받는 것:
//   학생 → 서버  board: 게시판 달라고 하기 (들어오거나 다시 붙을 때)
//   서버 → 학생  board: { seq, notes, news } (달라고 하면 그 학생에게, 바뀌면 모두에게)
// 다른 곳에서 소식 붙일 때: room.news?.(종류, { w: 이름, s: 무엇, n: 수 })
// 공지는 선생님 화면(server/index.js TEACHER_API noteAdd · noteDel)에서 같은 저장을 고친다
import { levelOf, JOBS, JOB2 } from '../shared/world.js';
import { addNews } from '../shared/board.js';
import * as classes from './classes.js';

const LOOK = 3000; // 레벨·직업이 바뀌었는지 보는 틈 (ms): 경험치를 주는 곳이 많아 한곳에서 견준다
const LV_STEP = 10; // 레벨 소식은 10 레벨마다

export function setupBoard(room) {
  const code = room.classCode || '_guest';
  const b = classes.loadBoard(code);
  room.onMessage('board', (client) => client.send('board', b));
  room.news = (k, e) => {
    if (!addNews(b, k, e)) return;
    classes.storeBoard(code);
    room.broadcast('board', b);
  };

  const was = new Map(); // 접속 번호 → { lv, job, j2 } (처음 본 때의 것은 소식이 아니다)
  room.boardLook = () => {
    const players = room.state.players;
    for (const sid of was.keys()) if (!players.has(sid)) was.delete(sid);
    for (const [sid, p] of players) {
      if (room.watchers?.has(sid)) continue;
      const now = { lv: Math.floor(levelOf(p.xp ?? 0).lv / LV_STEP) * LV_STEP, job: p.job ?? '', j2: p.j2 ?? '' }, old = was.get(sid);
      was.set(sid, now);
      if (!old) continue;
      if (now.lv > old.lv) room.news('level', { w: p.name, n: now.lv });
      if (now.j2 !== old.j2 && JOB2[now.j2]) room.news('job', { w: p.name, s: JOB2[now.j2].name });
      else if (now.job !== old.job && now.job && JOBS[now.job]) room.news('job', { w: p.name, s: JOBS[now.job].name });
    }
  };
  room.clock?.setInterval(room.boardLook, LOOK);
}
