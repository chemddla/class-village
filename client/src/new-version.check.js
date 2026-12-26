// 새 버전 알아보기 자가 점검: node client/src/new-version.check.js
import assert from 'node:assert/strict';
import { assetsIn, isNewer, newVersion } from './new-version.js';

const page = (main, css = 'main-Aa_1-x.css') => `<!doctype html><script type="module" crossorigin src="/assets/${main}"></script>
<link rel="modulepreload" href="/assets/toon-C7v_yc3M.js"><link rel="stylesheet" href="/assets/${css}">`;
const now = '/assets/main-Ct63zy5u.js /assets/toon-C7v_yc3M.js /assets/main-Aa_1-x.css /assets/later-1.js';

assert.equal(assetsIn(page('main-Ct63zy5u.js')).size, 3);
assert.equal(isNewer(now, page('main-Ct63zy5u.js')), false, '같은 버전 (나중에 더 부른 파일이 있어도)');
assert.equal(isNewer(now, page('main-B8YPaU6h.js')), true, '코드가 바뀜');
assert.equal(isNewer(now, page('main-Ct63zy5u.js', 'main-Bb.css')), true, '꾸밈만 바뀜');
assert.equal(isNewer('/@vite/client /src/main.js', '<script src="/src/main.js"></script>'), false, '개발 서버');
assert.equal(isNewer(now, '<h1>잠깐 뒤에 다시</h1>'), false, '첫 화면이 아닌 글을 받으면 그대로');

// 받기: 실패하면 한 번 더, 끝내 안 되면 그대로 둔다
globalThis.location = { pathname: '/' };
globalThis.document = { querySelectorAll: () => now.split(' ').map((u) => ({ getAttribute: (k) => (k === 'src' ? u : null) })) };
let calls = 0;
const answer = (...list) => { calls = 0; globalThis.fetch = async () => { const a = list[Math.min(calls++, list.length - 1)]; if (a instanceof Error) throw a; return a; }; };
const good = (main) => ({ ok: true, text: async () => page(main) });
answer(good('main-Ct63zy5u.js')); assert.equal(await newVersion(), false); assert.equal(calls, 1);
answer(new Error('끊김'), good('main-B8YPaU6h.js')); assert.equal(await newVersion(), true); assert.equal(calls, 2);
answer({ ok: false }); assert.equal(await newVersion(), false); assert.equal(calls, 2);
console.log('new-version.check: ok');
