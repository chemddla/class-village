// 버프 칸 (버프창 #buffs · 파티창 .pbuffs): 스킬 그림 위로 지난 시간만큼 그늘이 시계 방향으로 덮인다. 끝나기 5초 전부터 깜빡인다
import { ei } from './emoji-icons.js';
import { JOB2, SKILLS } from '../../shared/world.js';
import { ICO } from './icons.js';

const STEPS = 60; // 그늘을 이만큼 나눠 움직인다 (매 장면 새로 칠하지 않게)
// 돌려주는 함수에 [[스킬 이름, 끝나는 때(ms)], …] 를 넘기면 box 안의 칸을 맞춘다. 길이는 SKILLS 의 dur, 길이가 없는 오라(tune)는 그늘 없이 그림만
export function buffCells(box) {
  const cells = new Map(); // 스킬 이름 → { el, step, ending }
  return (list, now = performance.now()) => {
    for (const [id, c] of cells) if (!list.some((b) => b[0] === id && b[1] > now)) { c.el.remove(); cells.delete(id); }
    for (const [id, until] of list) {
      if (!(until > now)) continue;
      const S = SKILLS[id];
      let c = cells.get(id);
      if (!c) {
        const el = document.createElement('div');
        el.className = 'buff';
        el.title = S?.name ?? JOB2.bard.trait;
        el.innerHTML = ICO[id] ?? ei(S.icon);
        box.appendChild(el);
        cells.set(id, c = { el, step: 0, ending: false });
      }
      if (!S) continue;
      const left = until - now, step = Math.max(0, Math.floor((1 - left / (S.dur * 1000)) * STEPS)), ending = left <= 5000;
      if (c.step !== step) c.el.style.setProperty('--gone', `${((c.step = step) / STEPS) * 100}%`);
      if (c.ending !== ending) c.el.classList.toggle('ending', c.ending = ending);
    }
  };
}
