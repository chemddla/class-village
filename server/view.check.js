// 한 반이 몰려 들어와도 모두에게 모두가 보이나: 진짜 서버를 띄워 40명이 잇달아 들어온다 (Encoder.BUFFER_SIZE, server/index.js)
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'view-check-'));
process.env.DATA_DIR = dir;
process.env.GAME_PORT = String(20000 + Math.floor(Math.random() * 20000));
const say = console.log, warned = [];
console.log = () => {};
console.warn = (...a) => warned.push(a.join(' '));
await import('./index.js');
const { Client } = await import('colyseus.js');
const client = new Client(`ws://localhost:${process.env.GAME_PORT}`), rooms = [], N = 40;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
for (let i = 0; i < N; i++) {
  const r = await client.joinOrCreate('village', { name: `학생${i}`, color: 1 });
  r.onMessage('*', () => {});
  rooms.push(r);
}
const least = () => Math.min(...rooms.map((r) => r.state.players?.size ?? 0));
for (let k = 0; k < 50 && least() < N; k++) await wait(100);
assert.equal(least(), N, `가장 적게 보이는 학생에게 ${least()} / ${N}명`);
assert.deepEqual(warned.filter((w) => w.includes('overflow')), [], '보내는 자리가 넘치지 않는다');
say(`view.check: ok (${N}명이 몰려 들어와도 모두에게 ${N}명이 보임)`);
rmSync(dir, { recursive: true, force: true });
process.exit(0);
