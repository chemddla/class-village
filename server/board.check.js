// 마을 게시판 자가 점검: node server/board.check.js (공지 붙이기·떼기 · 소식 묶기·거르기 · 레벨과 직업 소식 · 저장)
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'board-check-')); // 진짜 저장 폴더를 건드리지 않게
const { NOTE_MAX, NOTE_LEN, NEWS_MAX, NEWS_KINDS, newsText, cleanBoard, addNote, dropNote, addNews, forgetName, agoText } = await import('../shared/board.js');
const { xpAt } = await import('../shared/world.js');
const { setupBoard } = await import('./board.js');
const classes = await import('./classes.js');

// 공지
const b = cleanBoard(null), T = 1e12;
assert.match(addNote(b, '  \n '), /적어/);
assert.equal(addNote(b, ' 첫째 줄\r\n둘째 줄\u0007 ', T), '');
assert.equal(b.notes[0].s, '첫째 줄\n둘째 줄');
for (let i = 1; i < NOTE_MAX; i++) assert.equal(addNote(b, `공지 ${i}`), '');
assert.match(addNote(b, '넘침'), /까지/);
assert.ok(dropNote(b, 1) && !dropNote(b, 1), '한 번만 떼어진다');
assert.equal(addNote(b, 'ㄱ'.repeat(999)), '');
assert.equal(b.notes[0].s.length, NOTE_LEN);
assert.equal(b.notes[0].i, NOTE_MAX + 1, '뗀 번호를 다시 쓰지 않는다 (읽음 표시가 엇갈리지 않게)');

// 소식: 똑같은 것은 다시 안 붙고, 이어서 기증한 것은 한 줄로
assert.ok(addNews(b, 'level', { w: '민준', n: 10 }, T));
assert.ok(!addNews(b, 'level', { w: '민준', n: 10 }, T + 1000));
assert.ok(!addNews(b, 'constructor', {}, T), '없는 종류');
addNews(b, 'museum', { w: '서연', s: '송사리' }, T);
assert.equal(newsText(b.news[0]), '서연 친구가 박물관에 송사리를 기증했다냥');
addNews(b, 'museum', { w: '서연', s: '붕어' }, T + 1000);
assert.equal(newsText(b.news[0]), '서연 친구가 박물관에 붕어 등 2가지를 기증했다냥');
assert.equal(b.news.length, 2);
addNews(b, 'museum', { w: '서연', s: '잉어' }, T + 2 * 3600e3);
assert.equal(b.news.length, 3, '한참 뒤의 기증은 새 줄');
for (const k of NEWS_KINDS) assert.ok(!/undefined|NaN/.test(newsText({ k, w: '민준', s: '무엇', n: 3 })), k);
assert.equal(newsText({ k: 'built', w: '민준', s: '상점', n: 3 }), '상점이 Lv3이 됐다냥! 마지막 재료는 민준 친구가 냈다냥');
addNews(b, 'dungeon', { w: '민준, 서연', s: '숲길 쉬움' }, T);
forgetName(b, '민준');
assert.ok(b.news.length && !b.news.some((e) => e.w.includes('민준')));
for (let i = 0; i < 99; i++) addNews(b, 'level', { w: `학생${i}`, n: 10 }, T);
assert.equal(b.news.length, NEWS_MAX);
assert.deepEqual(cleanBoard(JSON.parse(JSON.stringify(b))), b, '저장했다 읽어도 그대로');
assert.deepEqual([agoText(T, T), agoText(T, T + 5 * 60e3), agoText(T, T + 7200e3), agoText(T, T + 2 * 86400e3)], ['방금', '5분 전', '2시간 전', '2일 전']);

// 서버: 처음 본 레벨·직업은 소식이 아니고, 바뀐 것만
const sent = [], handlers = {};
const p = { name: '민준', xp: xpAt(12), job: '', j2: '' };
const room = { classCode: 'ZZ-BOARD', state: { players: new Map([['s1', p]]) }, onMessage: (t, fn) => { handlers[t] = fn; }, broadcast: (t, m) => sent.push([t, m]) };
setupBoard(room);
room.boardLook();
assert.equal(sent.length, 0);
p.xp = xpAt(19); room.boardLook();
assert.equal(sent.length, 0);
p.xp = xpAt(20); p.job = 'warrior'; room.boardLook();
const d = classes.loadBoard('ZZ-BOARD');
assert.deepEqual(d.news.map(newsText), ['민준 친구가 전사가 됐다냥!', '민준 친구가 Lv20이 됐다냥!']);
p.j2 = 'knight'; room.boardLook();
assert.equal(newsText(d.news[0]), '민준 친구가 기사가 됐다냥!');
const said = [];
handlers.board({ send: (t, m) => said.push([t, m]) });
assert.deepEqual(said, [['board', d]]);
classes.flush();
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(classes.DATA_DIR, 'saves', 'ZZ-BOARD.board.json'), 'utf8')), d);
fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
console.log('마을 게시판 점검 통과');
