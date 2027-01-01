// 용병단 대사가 의뢰 자료와 어긋나지 않는지 본다: node client/src/merc-talk.check.js
import assert from 'node:assert/strict';
import { MERC_ALL, MERC_ACTS } from '../../shared/mercs.js';
import { MONSTERS } from '../../shared/world.js';
import { TALK } from './merc-talk.js';

const EMOJI = /\p{Extended_Pictographic}/u;
const MAX = 40; // 말풍선 한 줄
// 일마다 대사에 꼭 들어 있어야 하는 낱말 (의뢰 차례가 밀리면 여기서 걸린다)
const WORD = { chop: /나무|장작|땔감/, mine: /돌|바위/, fish: /낚|생선|물고기/, bug: /벌레|나비/, grab: /주워|줍|치워/, see: /살펴|돌아|순찰/, dg: /던전/ };
const FLOWER = /꽃|버섯/;

assert.deepEqual(Object.keys(TALK).sort(), MERC_ALL.map((m) => m.id).sort(), '용병마다 대사');
const seen = new Map();
let lines = 0;
for (const m of MERC_ALL) {
  const t = TALK[m.id], { list } = m.q;
  assert.ok(t.hi.length && t.story.length, `${m.name} 인사·이야기`);
  assert.equal(t.take.length, list.length, `${m.name} 의뢰 수와 take 수`);
  assert.equal(t.done.length, list.length, `${m.name} 의뢰 수와 done 수`);
  for (const l of [t.hi, ...t.take, ...t.done, ...t.story].flat()) {
    lines++;
    assert.ok(typeof l === 'string' && l.length <= MAX, `${m.name} 긴 줄 (${l.length}): ${l}`);
    assert.ok(!EMOJI.test(l), `${m.name} 이모지: ${l}`);
    assert.ok(/냥/.test(l) || /…$/.test(l), `${m.name} 고양이 말투: ${l}`);
    assert.ok(!seen.has(l) || seen.get(l) === m.id, `${seen.get(l)}·${m.id} 같은 줄: ${l}`);
    seen.set(l, m.id);
  }
  for (const [k, d] of list.entries()) {
    const say = t.take[k].join(' ');
    assert.ok(t.take[k].length >= 2 && t.done[k].length >= 1, `${m.name} ${k} 부탁 두 줄·고마움 한 줄`);
    if (d.act) assert.ok(MERC_ACTS[d.act] && (d.act === 'flower' ? FLOWER : WORD[d.act]).test(say), `${m.name} ${k} ${d.act}: ${say}`);
    const named = Object.values(MONSTERS).filter((o) => o.name && say.includes(o.name)).map((o) => o.name);
    const want = (d.kinds ?? []).map((id) => MONSTERS[id].name);
    for (const n of named) assert.ok(want.some((w) => w.includes(n) || n.includes(w)), `${m.name} ${k} 의뢰에 없는 몬스터: ${n}`);
  }
}
console.log(`용병단 대사 통과 (용병 ${MERC_ALL.length}마리 · ${lines}줄)`);
