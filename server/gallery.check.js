// 미술관 서버 자가 점검: node server/gallery.check.js (가짜 방에서 그림 걸기 · 바꾸기 · 내리기 · 좋아요 · 댓글 · 이번 주 그림 · 막는 경우)
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'gallery-check-')); // 진짜 저장 폴더를 건드리지 않게
const { toCm } = await import('../shared/world.js');
const { GALLERY_IN } = await import('../shared/house.js');
const { newVillage } = await import('../shared/ages.js');
const { hangOrder, bestArt, ART_MAX, TALK_MAX, TALK_EACH } = await import('../shared/gallery.js');
const { raidWeek } = await import('../shared/raid.js');
const { setupGallery } = await import('./gallery.js');
const classes = await import('./classes.js');

const handlers = {}, said = [], told = [];
const p = { name: '철수', x: 0, z: 0 };
const v = newVillage();
const seen = [], unseen = [];
const room = { clients: [{ userData: { gallery: true }, send: (t, m) => seen.push([t, m]) }, { send: (t, m) => unseen.push([t, m]) }], classCode: 'ZZ-ART', state: { players: new Map([['s1', p]]) }, who: new Map([['s1', { id: 'k1' }]]), onMessage: (t, fn) => { handlers[t] = fn; }, broadcast: (t, m) => told.push([t, m]) };
const client = { sessionId: 's1', userData: {}, send: (t, m) => said.push([t, m]) };
setupGallery(room, v);
const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
const put = (img = IMG) => { client.userData.artAt = 0; handlers.artPut(client, img); return said.at(-1); };

assert.match(put()[1], /미술관 안/); // 밖에서는 못 건다
p.x = toCm(GALLERY_IN[0]); p.z = toCm(GALLERY_IN[1]);
assert.match(put()[1], /먼저 지어요/); // 아직 안 지음
v.built.gallery = 1;
assert.match(put('javascript:alert(1)')[1], /걸지 못했어요/); // 그림이 아닌 것
assert.match(put(`data:image/jpeg;base64,${'A'.repeat(ART_MAX)}`)[1], /걸지 못했어요/); // 너무 큰 것
assert.deepEqual(put(), ['artOk', '걸었어요']);
const g = classes.loadGallery('ZZ-ART');
assert.equal(g.k1.n, '철수');
assert.deepEqual(seen.at(-1), ['galleryPut', ['k1', g.k1]]);
assert.equal(unseen.length, 0); // 미술관에 안 들어온 학생에게는 큰 그림을 보내지 않는다
const first = g.k1.f;
handlers.artPut(client, IMG); // 바로 다시: 너무 잦음
assert.match(said.at(-1)[1], /조금 뒤에/);
put('data:image/jpeg;base64,/9j/4AAQSkZJRgABAg=='); // 바꿔 걸기: 처음 건 때(자리)는 그대로
assert.equal(g.k1.f, first);
assert.match(g.k1.img, /ABAg/);
handlers.gallery(client);
assert.equal(client.userData.gallery, true); // 이제부터 새 그림도 받는다
assert.deepEqual(said.slice(-3), [['galleryWeek', null], ['gallery', g], ['artMine', 'k1']]);

// ── 좋아요 · 댓글 (친구 '7': 학급 학생 번호는 숫자로 온다) ──
const p2 = { name: '영희', x: 0, z: 0 }, said2 = [];
const pal = { sessionId: 's2', userData: {}, send: (t, m) => said2.push([t, m]) };
room.state.players.set('s2', p2);
room.who.set('s2', { id: 7 });
const like = (c, key) => { c.userData.likeAt = 0; handlers.artLike(c, key); };
const say = (c, key, s) => { c.userData.talkAt = 0; handlers.artSay(c, [key, s]); };
like(pal, 'k1'); say(pal, 'k1', '안녕');
assert.deepEqual([g.k1.like, g.k1.say], [[], []]); // 미술관 밖에서는 안 된다
p2.x = p.x; p2.z = p.z;
like(pal, 'k1');
assert.deepEqual(g.k1.like, ['7']);
assert.deepEqual(seen.at(-1), ['galleryTalk', ['k1', ['7'], []]]);
like(pal, 'k1');
assert.deepEqual(g.k1.like, []); // 다시 누르면 취소
like(client, 'k1');
assert.deepEqual(g.k1.like, []); // 내 그림에는 못 누른다
for (const bad of ['constructor', 'none', null, 3]) { like(pal, bad); say(pal, bad, '?'); }
pal.userData.artAt = 0; handlers.artPut(pal, IMG);
like(pal, '7');
assert.deepEqual(g['7'].like, []); // 숫자 번호 학생도 내 그림에는 못 누른다
say(pal, 'k1', `  멋져\n요${'!'.repeat(100)}`);
assert.equal(g.k1.say[0].s.length, TALK_MAX);
assert.ok(g.k1.say[0].s.startsWith('멋져요!'));
handlers.artSay(pal, ['k1', '바로 또']);
assert.match(said2.at(-1)[1], /조금 뒤에/);
say(pal, 'k1', '   '); say(pal, 'k1', 5);
say(pal, 'k1', '둘'); say(pal, 'k1', '셋'); say(pal, 'k1', '넷');
assert.equal(g.k1.say.length, TALK_EACH);
room.muteUntil = new Map([['철수', Date.now() + 9999]]);
say(client, 'k1', '채팅 금지 중');
assert.equal(g.k1.say.length, TALK_EACH);
room.muteUntil.clear();
say(client, '7', '고마워');
handlers.artSayDel(client, ['7', '7', g['7'].say[0].t]); // 쓴 학생이 다르면 그대로
assert.equal(g['7'].say.length, 1);
handlers.artSayDel(pal, ['7', 'k1', g['7'].say[0].t]); // 내 그림에 달린 댓글은 지울 수 있다
assert.equal(g['7'].say.length, 0);
g.k1.say = [{ k: '7', n: '영희', s: '하나', t: 1 }, { k: 'k1', n: '철수', s: '둘', t: 2 }];
handlers.artSayDel(pal, ['k1', 'k1', 2]); // 남의 그림의 남의 댓글은 못 지운다
assert.equal(g.k1.say.length, 2);
handlers.artSayDel(pal, ['k1', '7', 1]); // 내 댓글
assert.deepEqual(g.k1.say.map((c) => c.s), ['둘']);

// ── 이번 주 그림: 주가 바뀌면 1등을 뽑고 좋아요만 비운다 ──
const w = classes.loadArtWeek('ZZ-ART');
assert.equal(w.week, raidWeek());
like(pal, 'k1');
handlers.gallery(client);
assert.deepEqual(g.k1.like, ['7']); // 같은 주에는 그대로
const realNow = Date.now;
Date.now = () => realNow() + 7 * 86400e3; // 다음 주
handlers.gallery(client);
assert.deepEqual(w, { week: raidWeek(), best: { k: 'k1', n: '철수', img: g.k1.img, like: 1 } });
assert.deepEqual([g.k1.like, g.k1.say.length], [[], 1]);
assert.equal(seen.at(-1)[0], 'galleryWeek'); // 보고 있던 친구에게도
const won = w.best.img;
put(); // 새 그림으로 바꿔도 뽑힌 그림은 그대로 · 새 그림은 댓글도 새로
assert.deepEqual([w.best.img, g.k1.say], [won, []]);
Date.now = () => realNow() + 14 * 86400e3; // 그다음 주
handlers.gallery(client);
assert.equal(w.best, null); // 좋아요가 없던 주
assert.equal(bestArt({ a: { like: ['x'], t: 5 }, b: { like: ['y'], t: 3 }, c: { like: [], t: 1 } })[0], 'b'); // 같으면 먼저 건 그림
w.best = { k: 'k1', n: '철수', img: IMG, like: 1 }; // 아래에서 내리면 이번 주 그림도 내려간다
handlers.artDel(client);
assert.equal(g.k1, undefined);
assert.equal(w.best, null);
assert.deepEqual(told.at(-1), ['galleryDel', 'k1']);
// 거는 차례: 처음 건 때 순서
assert.deepEqual(hangOrder({ b: { f: 2 }, a: { f: 1 }, c: { f: 2 } }).map(([k]) => k), ['a', 'b', 'c']);
classes.flush();
fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
console.log('gallery: 모두 통과');
