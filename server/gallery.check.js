// 미술관 서버 자가 점검: node server/gallery.check.js (가짜 방에서 그림 걸기 · 바꾸기 · 내리기 · 막는 경우)
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'gallery-check-')); // 진짜 저장 폴더를 건드리지 않게
const { toCm } = await import('../shared/world.js');
const { GALLERY_IN } = await import('../shared/house.js');
const { newVillage } = await import('../shared/ages.js');
const { hangOrder, ART_MAX } = await import('../shared/gallery.js');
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
assert.deepEqual(said.slice(-2), [['gallery', g], ['artMine', 'k1']]);
handlers.artDel(client);
assert.equal(g.k1, undefined);
assert.deepEqual(told.at(-1), ['galleryDel', 'k1']);
// 거는 차례: 처음 건 때 순서
assert.deepEqual(hangOrder({ b: { f: 2 }, a: { f: 1 }, c: { f: 2 } }).map(([k]) => k), ['a', 'b', 'c']);
classes.flush();
fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
console.log('gallery: 모두 통과');
