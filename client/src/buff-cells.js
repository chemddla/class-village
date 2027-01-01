// 버프 칸 (버프창 #buffs · 파티창 .pbuffs): 스킬 그림 위로 지난 시간만큼 그늘이 시계 방향으로 덮인다. 끝나기 5초 전부터 깜빡인다
import { ei } from './emoji-icons.js';
import { JOB2, SKILLS } from '../../shared/world.js';
import { ICO } from './icons.js';

// 칸마다 이름·그림·길이(초): 스킬은 SKILLS 그대로 · 쌓이는 버프(몰아치기·흐름)는 한 번 맞힌 뒤 이어지는 시간
const infoOf = (id) => (id === 'heat' ? { name: '과열', dur: SKILLS.quickLoad.heat } : id === 'tune' ? { name: JOB2.bard.trait } : id === 'rush' ? { name: JOB2.dual.trait, dur: JOB2.dual.rush.gap } : { ...SKILLS[id], dur: SKILLS[id].dur ?? SKILLS[id].stack?.gap });
const STEPS = 60; // 그늘을 이만큼 나눠 움직인다 (매 장면 새로 칠하지 않게)
// 돌려주는 함수에 [[스킬 이름, 끝나는 때(ms), 쌓인 수(쌓이는 버프만)], …] 를 넘기면 box 안의 칸을 맞춘다. 길이는 SKILLS 의 dur, 길이가 없는 오라(tune)는 그늘 없이 그림만
export function buffCells(box) {
  const cells = new Map(); // 스킬 이름 → { el, step, ending }
  return (list, now = performance.now()) => {
    for (const [id, c] of cells) if (!list.some((b) => b[0] === id && b[1] > now)) { c.el.remove(); cells.delete(id); }
    for (const [id, until, n] of list) {
      if (!(until > now)) continue;
      let c = cells.get(id);
      if (!c) {
        const S = infoOf(id);
        const el = document.createElement('div');
        el.className = 'buff';
        el.title = S.name;
        el.innerHTML = (ICO[id] ?? ei(S.icon)) + (n == null ? '' : '<b></b>');
        box.appendChild(el);
        cells.set(id, c = { el, dur: S.dur, step: 0, ending: false, n: null });
      }
      if (n != null && c.n !== n) c.el.lastElementChild.textContent = c.n = n;
      if (!c.dur) continue;
      const left = until - now, step = Math.max(0, Math.floor((1 - left / (c.dur * 1000)) * STEPS)), ending = left <= (n == null || c.dur > 10 ? 5000 : 1000); // 쌓이는 짧은 버프(몰아치기·흐름)는 1초 전부터
      if (c.step !== step) c.el.style.setProperty('--gone', `${((c.step = step) / STEPS) * 100}%`);
      if (c.ending !== ending) c.el.classList.toggle('ending', c.ending = ending);
    }
  };
}
