// 사냥개가 쉴 때 무엇을 할지 정하기 (움직이기는 hunt-dog.js, 몸짓은 dog-tricks.js)
// 할 일 하나 = 걸음 목록. 걸음: { go: [x, z], v 빠르기, how 'snoop' 킁킁대며, pass 멈추지 않고 지나감 } · { face: [x, z] } 그쪽으로 돌아섬 · { do: 몸짓 } 한 번 · { rest: 자세, t 초 }
import { DOG_MOTIONS } from './dog.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const ROAM = 2.1; // 주인 둘레 이 안에서만 논다 (m)

// c: { x, z 개 자리 · me 주인 (x, z, targetRot) · calm 주인이 가만히 있은 시간(초) · pal 가까이 있는 친구 개 {x, z} 또는 null · last 방금 한 일들 }
const JOBS = {
  // 킁킁대며 여기저기
  explore: { w: 5, make: (c) => {
    const steps = []; let a = c.a;
    for (let n = 2 + Math.floor(Math.random() * 2); n > 0; n--) { a += pick([-1, 1]) * rnd(0.5, 1.3); steps.push({ go: c.at(a, rnd(1.1, ROAM)), v: rnd(0.7, 1.0), how: 'snoop' }, { rest: 'snoop', t: rnd(0.7, 1.8) }); }
    const end = Math.random(); if (end < 0.25) steps.push({ do: 'dig' }); else if (end < 0.4) steps.push({ do: 'sneeze' }); else if (end < 0.6) steps.push({ do: 'pounce' });
    return steps;
  } },
  // 주인 앞에 와서 앉아 올려다봄 (가끔 손)
  come: { w: 3, make: (c) => [{ go: c.at(c.me.targetRot + rnd(-0.4, 0.4), 1.0), v: 1.8 }, { face: c.home }, { rest: 'sit', t: rnd(1.5, 3) }, ...(Math.random() < 0.6 ? [{ do: 'paw' }] : []), { rest: 'sit', t: rnd(1.5, 4) }] },
  sit: { w: 2.5, make: (c) => [{ face: c.home }, { rest: 'sit', t: rnd(2, 4) }, ...(Math.random() < 0.5 ? [{ do: 'scratch' }, { rest: 'sit', t: rnd(1, 3) }] : [])] },
  lie: { w: 2, make: () => [{ rest: 'lie', t: rnd(5, 10) }, ...(Math.random() < 0.4 ? [{ do: 'stretch' }] : [])] },
  // 주인이 오래 서 있으면 낮잠
  nap: { w: (c) => (c.calm < 35 ? 0 : c.calm < 90 ? 3 : 8), make: () => [{ rest: 'lie', t: rnd(2, 4) }, { rest: 'nap', t: rnd(14, 28) }, { rest: 'lie', t: rnd(1, 2) }, { do: 'stretch' }] },
  play: { w: 2, make: (c) => [{ face: c.home }, { do: 'play' }, ...(Math.random() < 0.5 ? [{ do: 'bark' }] : [])] },
  bark: { w: 1, make: (c) => [{ face: c.home }, { do: 'bark' }] },
  yawn: { w: 1, make: () => [{ do: 'yawn' }] },
  stretch: { w: 1, make: () => [{ do: 'stretch' }] },
  scratch: { w: 1.5, make: () => [{ do: 'scratch' }] },
  chase: { w: 1.3, make: () => [{ do: 'chase' }] },
  roll: { w: 1.6, make: () => [{ do: 'roll' }] },
  pounce: { w: 1.3, make: () => [{ do: 'pounce' }] },
  // 주인 둘레를 총총 한 바퀴
  circle: { w: 1.5, make: (c) => { const s = pick([-1, 1]); return [1, 2, 3, 4, 5, 6, 7].map((i) => ({ go: c.at(c.a + (s * i * TAU) / 8, 1.35), v: 2.2, pass: i < 7 })); } },
  // 우다다: 이리저리 내달리고 엎드려 헥헥
  zoom: { w: 0.9, make: (c) => { const s = pick([-1, 1]); return [...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => ({ go: c.at(c.a + s * i * rnd(0.8, 1.15), rnd(1.5, ROAM)), v: 4.8, pass: i < 9 })), { rest: 'lie', t: rnd(4, 7) }]; } },
  // 친구 개에게 가서 킁킁 인사하고 같이 놀자고 폴짝
  greet: { w: (c) => (c.pal ? 4 : 0), make: (c) => { const p = c.pal, d = Math.hypot(c.x - p.x, c.z - p.z) || 1, k = Math.min(1, 0.85 / d); return [{ go: [p.x + (c.x - p.x) * k, p.z + (c.z - p.z) * k], v: 2 }, { face: [p.x, p.z] }, { rest: 'snoop', t: 1.4 }, { do: pick(['play', 'play', 'bark', 'roll']) }]; } },
};

export function nextJob(x, z, me, calm, pal, last) {
  const c = { x, z, me, calm, pal, a: Math.atan2(x - me.x, z - me.z), home: [me.x, me.z], at: (a, r) => [me.x + Math.sin(a) * r, me.z + Math.cos(a) * r] };
  const list = Object.entries(JOBS).filter(([k]) => !last.includes(k)).map(([k, j]) => [k, typeof j.w === 'function' ? j.w(c) : j.w]); // 방금 한 일은 잇달아 하지 않음
  let r = Math.random() * list.reduce((s, [, w]) => s + w, 0);
  const name = (list.find(([, w]) => (r -= w) < 0) ?? list[0])[0];
  return { name, steps: JOBS[name].make(c), i: 0, t: 0, ax: me.x, az: me.z };
}
export const doTime = (name) => DOG_MOTIONS[name].dur;
