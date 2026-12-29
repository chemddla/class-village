// 마을 게시판 (서버·화면 같이 씀): 선생님 공지와, 게임에서 생긴 일이 저절로 붙는 마을 소식
// 학급 저장(따로 한 파일, server/classes.js loadBoard): { seq: 마지막 공지 번호, notes: [공지 …], news: [소식 …] } 둘 다 새것이 앞
//   공지 { i: 번호, s: 글, t: 붙인 때(ms) } · 소식 { k: 종류, w: 누가, s: 무엇, n: 수(레벨·가짓수), t: 때(ms) }
// 소식은 학생이 쓰는 글이 아니다: 서버가 정한 문장(newsText)에 이름·물건 이름만 들어간다. 소식통 고양이 코숏의 말투
import { iga, eul, ro } from './josa.js';

export const NOTE_MAX = 5; // 붙여 둘 수 있는 공지 수
export const NOTE_LEN = 300; // 공지 한 장의 글자 수
export const NEWS_MAX = 40; // 남겨 두는 소식 수 (넘치면 오래된 것부터 뺀다)
const MERGE = 3600e3; // 이 시간 안에 같은 학생이 이어서 한 일(JOIN)은 한 줄로 묶는다
const SAME = 12 * 3600e3; // 이 시간 안에 똑같은 소식은 다시 붙이지 않는다
const JOIN = new Set(['museum', 'decor']);

const pal = (w) => `${w} 친구가`;
const NEWS = {
  built: (e) => `${iga(e.s)} Lv${iga(e.n)} 됐다냥! 마지막 재료는 ${pal(e.w)} 냈다냥`,
  store: (e) => (e.n > 1 ? `${pal(e.w)} 마을 창고를 Lv${ro(e.n)} 키웠다냥` : `${pal(e.w)} 광장에 마을 창고를 열었다냥`),
  feast: (e) => `기부함이 가득 차서 ${e.n}번째 마을 잔치가 열렸다냥!`,
  decor: (e) => (e.n > 1 ? `${pal(e.w)} 마을을 ${e.n}군데나 꾸몄다냥` : `${pal(e.w)} ${e.s} 꾸몄다냥`),
  museum: (e) => `${pal(e.w)} 박물관에 ${e.n > 1 ? `${e.s} 등 ${e.n}가지를` : eul(e.s)} 기증했다냥`,
  fish: (e) => `${pal(e.w)} 전설의 물고기 ${eul(e.s)} 낚았다냥!`,
  bug: (e) => `${pal(e.w)} 전설의 곤충 ${eul(e.s)} 잡았다냥!`,
  fossil: (e) => `${pal(e.w)} 땅에서 전설의 ${eul(e.s)} 캤다냥!`,
  level: (e) => `${pal(e.w)} Lv${iga(e.n)} 됐다냥!`,
  job: (e) => `${pal(e.w)} ${iga(e.s)} 됐다냥!`,
  dungeon: (e) => `${pal(e.w)} ${eul(e.s)} 처음 깼다냥!`,
  raid: (e) => `다 같이 힘을 모아 ${eul(e.s)} 쓰러뜨렸다냥!`,
  home: (e) => (e.s ? `${pal(e.w)} 집을 ${ro(e.s)} 넓혔다냥` : `${pal(e.w)} 마을에 텐트를 쳤다냥`),
  art: (e) => `이번 주 그림으로 ${e.w} 친구의 그림이 뽑혔다냥!`,
};
export const NEWS_KINDS = Object.keys(NEWS);
export const newsText = (e) => (Object.hasOwn(NEWS, e?.k) ? NEWS[e.k](e) : '');

// 선생님이 쓴 글 다듬기: 줄바꿈은 두고 다른 제어 문자는 뺀다 · 빈 줄은 하나까지
export const cleanNote = (s) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, NOTE_LEN);

export function cleanBoard(b) {
  const num = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
  const arr = (v) => (Array.isArray(v) ? v : []);
  const notes = arr(b?.notes).map((e) => ({ i: num(e?.i, 1e9), s: cleanNote(e?.s), t: num(e?.t, 8.64e15) })).filter((e) => e.i && e.s).slice(0, NOTE_MAX);
  const news = arr(b?.news).filter((e) => Object.hasOwn(NEWS, e?.k))
    .map((e) => ({ k: e.k, w: String(e.w ?? '').slice(0, 80), s: String(e.s ?? '').slice(0, 60), n: num(e.n, 1e6), t: num(e.t, 8.64e15) })).slice(0, NEWS_MAX);
  return { seq: Math.max(num(b?.seq, 1e9), 0, ...notes.map((e) => e.i)), notes, news };
}

// 공지 붙이기·떼기 (b 를 바꾼다). 돌려줌: 못 붙인 까닭 ('' = 붙였다)
export function addNote(b, text, now = Date.now()) {
  const s = cleanNote(text);
  if (!s) return '공지 글을 적어 주세요';
  if (b.notes.length >= NOTE_MAX) return `공지는 ${NOTE_MAX}장까지 붙일 수 있어요. 지난 공지를 떼고 붙여 주세요`;
  b.notes.unshift({ i: ++b.seq, s, t: now });
  return '';
}
export function dropNote(b, i) {
  const at = b.notes.findIndex((e) => e.i === i);
  if (at >= 0) b.notes.splice(at, 1);
  return at >= 0;
}

// 소식 붙이기 (b 를 바꾼다): { w: 누가, s: 무엇, n: 수 }. 돌려줌: 바뀌었나
export function addNews(b, k, { w = '', s = '', n = 0 } = {}, now = Date.now()) {
  if (!Object.hasOwn(NEWS, k)) return false;
  if (JOIN.has(k)) { // 이어서 기증·꾸미기: 앞서 붙은 줄의 가짓수만 늘려 맨 앞으로
    const at = b.news.findIndex((e) => e.k === k && e.w === w && now - e.t < MERGE);
    if (at >= 0) {
      const [e] = b.news.splice(at, 1);
      b.news.unshift({ ...e, s, n: e.n + 1, t: now });
      return true;
    }
    n = 1;
  } else if (b.news.some((e) => e.k === k && e.w === w && e.s === s && e.n === n && now - e.t < SAME)) return false;
  b.news.unshift({ k, w, s, n, t: now });
  b.news.length = Math.min(b.news.length, NEWS_MAX);
  return true;
}

// 명단에서 뺀 학생의 소식을 지운다 (던전은 여럿 이름이 한 줄에 있다)
export const forgetName = (b, name) => { b.news = b.news.filter((e) => !e.w.split(', ').includes(name)); };

// '방금' · '12분 전' · '3시간 전' · '2일 전'
export function agoText(t, now = Date.now()) {
  const m = Math.floor((now - t) / 60e3);
  return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
}
