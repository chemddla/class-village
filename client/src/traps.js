// 사냥꾼 덫 (SKILLS.setTrap): 땅에 놓인 덫들. 덫 설치 동작이 땅에 닿는 순간(hitFx) 모든 화면이 같은 자리에 놓는다
// 벌린 채 life 초 기다리다, 몬스터가 radius 안에 들어오면 탁 닫힌다 (피해·묶기는 놓은 학생 화면만: snap 콜백 · main.js)
// 닫힌 덫은 bind 초 동안 그 자리에 남았다가(몬스터를 문 채) 땅으로 가라앉아 사라진다
import { makeTrap } from './trap-model.js';
import { curveDrop } from './materials.js';
import { SKILLS } from '../../shared/world.js';

const S = SKILLS.setTrap;
const R = 0.32; // 덫 턱 반지름 (m): 밟는 둘레(radius)보다 작게 보여도 된다 (몬스터 몸이 둘레를 채움)
const SET_TIME = 0.25; // 놓고 나서 턱이 활짝 벌어지는 시간
const SNAP_TIME = 0.08; // 닫히는 데 걸리는 시간
const SINK_TIME = 0.5;

export function createTraps(scene, { ground = () => 0, onSnap = () => {} } = {}) {
  const list = []; // { g, x, z, owner, mine, t, life, state: 'armed'|'shut'|'sink', hold }
  const remove = (tr) => { scene.remove(tr.g); list.splice(list.indexOf(tr), 1); };
  const y = (x, z) => -curveDrop(x, z) + ground(x, z);

  return {
    list,
    // owner: 놓은 캐릭터 (한 사람이 max 개 넘게 놓으면 가장 오래된 것부터 사라짐) · mine: 내가 놓았나
    place(owner, x, z, rot, mine) {
      const own = list.filter((t) => t.owner === owner && t.state === 'armed');
      if (own.length >= S.max) remove(own[0]);
      const g = makeTrap(R);
      g.position.set(x, y(x, z), z);
      g.rotation.y = rot;
      g.userData.set(0.85);
      scene.add(g);
      list.push({ g, x, z, owner, mine, t: 0, life: S.life, state: 'armed', hold: 0 });
    },
    // monsters: 지금 맵 몬스터들 · snap(mon, trap): 내 덫이 물었을 때 피해·묶기 (맞혔으면 true)
    update(dt, { monsters, snap }) {
      for (const tr of [...list]) {
        tr.t += dt;
        if (tr.state === 'armed') {
          tr.g.userData.set(0.85 * Math.max(0, 1 - tr.t / SET_TIME)); // 놓자마자 턱이 펼쳐짐
          if (tr.t > S.life) { tr.state = 'sink'; tr.t = 0; continue; }
          if (tr.t < SET_TIME) continue;
          for (const mon of monsters) {
            let touched = false;
            mon.tryHit(tr.x, tr.z, (mx, mz) => { touched ||= Math.hypot(mx - tr.x, mz - tr.z) < S.radius; return false; });
            if (!touched) continue;
            if (tr.mine && !snap(mon, tr)) continue; // 내 덫: 실제로 맞혀야 닫힘 (이미 쓰러지는 몬스터 등은 그냥 지나감)
            tr.state = 'shut';
            tr.t = 0;
            onSnap(tr);
            break;
          }
        } else if (tr.state === 'shut') {
          tr.g.userData.set(Math.min(1, tr.t / SNAP_TIME));
          tr.g.position.y = y(tr.x, tr.z) + (tr.t < 0.15 ? Math.sin((tr.t / 0.15) * Math.PI) * 0.06 : 0); // 탁! 하고 살짝 튐
          if (tr.t > S.bind) { tr.state = 'sink'; tr.t = 0; }
        } else {
          tr.g.position.y = y(tr.x, tr.z) - (tr.t / SINK_TIME) * 0.25;
          if (tr.t > SINK_TIME) remove(tr);
        }
      }
    },
    clear() { for (const tr of [...list]) remove(tr); },
  };
}
