// 고양이 용병단 (화면): 용병들의 동작과 대화 (shared/mercs.js · server/mercs.js · docs/고양이_용병단_설계.md · 사무소 건물은 build.js)
// 단장은 사무소 안(merc-room.js)에 있고, 사냥터 용병들은 아주 가끔 들러 보고하고 쉬다 간다
// 자리는 서버 시각으로 정해져 모든 화면이 스스로 같은 자리에 그린다. 순찰하다 서 있는 동안 둘레(MERC_LEASH) 몬스터에게 달려가 친다
// 때린 피해는 그 몬스터를 맡은 화면(env.owns)만 서버에 알리고(mercHit), 서버가 모두에게 전한다
// 동료 (server/mercteam.js): 학생과 파티가 된 용병은 그 학생 곁을 따라다니며 그 학생이 때리는 몬스터를 함께 친다. 피해는 그 학생 화면만 알린다(mercAid)
import * as THREE from 'three';
import { MERCS, GROUNDS, TEAM, MERC_ACTS, MERC_DAY, MERC_LEASH, mercAt, mercGround, mercNo, mercDay, mercWhy, mercQuest } from '../../shared/mercs.js';
import { ANIM, TOOLS, MONSTERS, isBlocked, toCm } from '../../shared/world.js';
import { MERC_IN } from '../../shared/house.js';
import { fmtC } from './shop.js';
import { makeCat, HUNT } from './cat-npcs.js';
import { updateCatBody } from './villager/animal-head.js';
import { MERC_COATS, buildMercWear, armMerc } from './villager/merc-wear.js';
import { GREAT_SLASH } from './villager/great-actions.js';
import { makeQuestMark, setQuestMark, floatQuestMark, MARK_LIFT } from './quest-mark.js';

// 제 무기로 치기: 동작이 다른 도구를 쥐여 주지 않게 무기에 맞는 동작을 쓴다 (나머지 무기는 마을 고양이의 HUNT 그대로) · at 맞는 순간 (초, main.js HIT_DELAY 와 같은 뜻)
const OWN = {
  greatSword: { steps: [ANIM.GREAT_SLASH, ANIM.GREAT_SLASH2, ANIM.GREAT_SLASH3], reach: 1.3, at: GREAT_SLASH.dur * GREAT_SLASH.hit },
  twinSword: { steps: [ANIM.TWIN1, ANIM.TWIN2, ANIM.TWIN3], reach: 1.1, at: 0.226 },
  woodKnife: { steps: [ANIM.KNIFE1, ANIM.KNIFE2, ANIM.KNIFE3], reach: 0.9, at: 0.152 },
};

const W = { SPEED: 1.5, RUN: 3.6, SWING: 2.2, STUCK: 4 }; // 걷기·뛰기 (m/s) · 한 대 사이 (초) · 막혀서 이만큼(초) 못 가면 순찰 자리로
const LEAVE = 5000; // 사냥터를 떠나기 이만큼(ms) 전에 인사하고 새 몬스터를 쫓지 않는다
const GREET = 3; // 이만큼(m) 안으로 새로 다가오면 인사

const TALK = {
  captain: { hi: ['고양이 용병단에 잘 왔다냥', '용병 사무소다냥, 무슨 일이냥?'], take: ['가장 어려운 의뢰가 하나 있다냥', '필드보스를 쓰러뜨려 줄 용사를 찾는다냥'], done: ['훌륭하다냥! 용병단의 이름으로 고맙다냥'],
    story: [['우리 용병단은 여덟 마리다냥', '들판과 숲과 늪에 두 마리씩 나가 있다냥', '부단장은 세 곳을 돌며 모두를 살핀다냥'], ['가끔 한 마리씩 보고하러 들른다냥', '벽난로 앞 방석은 다들 제일 좋아한다냥']] },
  vice: { hi: ['순찰 중이다냥, 이상 없냥?', '부단장 은비다냥'], take: ['마침 손이 모자랐다냥', '이 사냥터를 한 바퀴 정리해 주겠냥?'], done: ['빈틈없는 솜씨다냥, 단장님께도 전하겠다냥'],
    story: [['나는 10분마다 사냥터를 옮긴다냥', '못 찾겠으면 사무소의 단장님께 물어봐라냥']] },
  field1: { hi: ['안녕냥! 신입 용병 콩이다냥!'], take: ['내가 벽난로 장작 당번인데 깜빡했다냥!', '단장님이 아시기 전에 나무 좀 베어 주겠냥?'], done: ['우와, 장작이 산더미다냥!', '단장님께는 비밀이다냥, 쉿!'],
    story: [['나도 언젠가 단장님처럼 큰 검을 들 거다냥', '지금은 몽둥이로 연습 중이다냥!']] },
  field2: { hi: ['쉿, 번개처럼 빠르게 움직여야 한다냥'], take: ['하악냥이랑 깍깍이는 날쌔서 골치다냥', '너도 발이 빠르냥? 도와주겠냥?'], done: ['나보다 빠른 것 같다냥… 제법이다냥!'],
    story: [['번개라는 이름은 단장님이 지어 줬다냥', '눈 깜짝할 사이에 다녀온다고 말이다냥']] },
  forest1: { hi: ['숲 어귀는 내가 지킨다냥'], take: ['비가 와서 흙길이 또 패였다냥', '돌로 메워야 하는데, 바위 좀 캐 주겠냥?'], done: ['이제 발이 안 빠지겠다냥, 고맙다냥'],
    story: [['숲에서는 흙길을 따라가라냥', '길을 벗어나면 지도가 안개에 가려진다냥']] },
  forest2: { hi: ['여기까지 왔냥? 대단하다냥'], take: ['버섯국을 끓이려는데 냄비밖에 없다냥', '순찰 도는 동안 버섯 좀 따 주겠냥?'], done: ['냄비가 넘치겠다냥! 한 그릇 먹고 가라냥'],
    story: [['골짜기 샘물 소리를 들으면 마음이 편하다냥', '밤에는 반딧불도 놀러 온다냥']] },
  swamp1: { hi: ['발밑 조심해라냥, 늪이다냥'], take: ['점심거리를 낚는데 한 마리도 못 잡았다냥', '비옷만 다 젖었다냥, 대신 낚아 주겠냥?'], done: ['이걸 다 네가 낚은 거냥?', '나는 장화 한 짝을 낚았다냥'],
    story: [['진흙물에서는 걸음이 느려진다냥', '싸울 때는 흙길 위가 좋다냥']] },
  swamp2: { hi: ['안개 속에서 용케 찾아왔다냥'], take: ['버들 웅덩이가 온통 몬스터 차지다냥', '힘 좀 빌려주겠냥?'], done: ['든든하다냥, 다음에도 부탁한다냥'],
    story: [['안개가 짙은 날엔 소리로 길을 찾는다냥', '너도 귀를 쫑긋 세워 봐라냥']] },
};
// 사무소에 들른 용병: 인사 · 단장에게 하는 보고 · 단장의 대답
const VISIT = { hi: ['잠깐 들렀다냥, 금방 다시 나간다냥', '사무소에 오니 마음이 놓인다냥'], go: ['사무소에 들렀다 온다냥!', '단장님께 보고하러 간다냥!'], move: ['다음 사냥터로 간다냥!'],
  report: ['단장님, 오늘도 이상 없습니다냥!', '단장님, 순찰 보고 드립니다냥!'], reply: ['수고 많았다냥, 불 좀 쬐고 가라냥', '든든하다냥, 몸조심해라냥'] };
// 함께 싸우자는 말 · 함께 가게 됐을 때 · 거절당했을 때 · 헤어질 때
const JOIN = {
  captain: '좋은 솜씨다냥. 내 검도 보태겠다냥, 함께 싸우겠냥?', vice: '빈틈을 내가 메우겠다냥. 함께 싸우겠냥?',
  field1: '나도 끼워 줘라냥! 같이 싸우자냥!', field2: '둘이면 더 빠르다냥. 함께 싸우겠냥?',
  forest1: '숲에서는 둘이 든든하다냥. 함께 싸우겠냥?', forest2: '혼자는 힘들어 보인다냥. 도와줘도 되겠냥?',
  swamp1: '늪에서는 등을 맡길 동료가 필요하다냥. 함께 싸우겠냥?', swamp2: '안개가 짙다냥. 함께 싸우자냥.',
};
const PAL = { yes: ['좋다냥, 같이 가자냥!', '등은 내게 맡겨라냥!'], no: ['알겠다냥, 몸조심해라냥', '다음에 함께하자냥'], bye: ['즐거운 사냥이었다냥!', '또 함께 싸우자냥!'], hi: ['든든하지 않냥?', '다음 몬스터는 어디 있냥?'] };
const PALS = { side: 1.5, talk: 1.3, far: 18, from: 7, part: 3.2 }; // 학생 옆에 서는 거리 · 이야기할 때 거리 · 이보다 멀면 근처로 옮겨 온다 · 달려오기 시작하는 거리 (m) · 헤어지는 인사 (초)
const WHY = {
  ok: '내 의뢰는 오늘 이미 끝냈다냥, 내일 또 와라냥',
  day: `오늘 의뢰 ${MERC_DAY}건을 다 했다냥, 푹 쉬고 내일 보자냥`,
  tool: '이 일에는 도구가 있어야 한다냥, 작업대에서 만들어 와라냥',
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// 무엇을 얼마나 (받기 전에는 mercQuest 로 만든 것을 넣는다)
export function mercText(q) {
  const { kinds, boss, act } = MERCS[mercNo(q.m)].q;
  if (boss) return `필드보스 ${q.n}마리 쓰러뜨리기`;
  if (act) return `${GROUNDS[q.g].name}에서 ${MERC_ACTS[act].text(q.n)}`;
  return `${GROUNDS[q.g].name}에서 ${kinds ? kinds.map((k) => MONSTERS[k].name).join('·') : '몬스터'} ${q.n}마리 쓰러뜨리기`;
}
const mercUnit = (q) => MERC_ACTS[MERCS[mercNo(q.m)].q.act]?.unit ?? '마리';
export const mercName = (i) => `${MERCS[i].rank} ${MERCS[i].name}`;

// env: { scene, village 마을 그룹, labels 마을 이름표 목록, send, puff(x, z) 떠난 자리의 연기, here() 지금 맵, monsters(), alive(m), owns(id), me(), lv(), ready() 의뢰를 받을 수 있나,
//   open() 사무소가 서 있나, sid() 내 번호, charOf(sid) 그 학생 캐릭터, foe(sid) 그 학생이 방금 때린 몬스터, girth(m) 몬스터 몸 반지름 }
export function createMercs(env) {
  let off = 0; // 서버 시각 - 이 기기 시각 (ms): 태블릿 시계가 틀려도 같은 자리에
  let mc = null; // 내 의뢰 (서버 who.mc)
  let talking = -1;
  let team = new Map(); // 용병 번호 → { sid, until, ask, name } (서버 mercTeam)
  const made = []; // 만든 용병들: 그리기·막힘은 main.js 가 마을 고양이와 함께 챙긴다
  const now = () => Date.now() + off;
  const mine = () => mercDay(mc, new Date(now() + 9 * 3600e3).toISOString().slice(0, 10));
  const cats = MERCS.map((def, i) => ({ def, i, char: null, g: '', step: 0, cool: 0, hitT: 0, target: null, stuck: 0, near: false }));

  function make(cat) { // 그 맵에 처음 들어갔을 때 만든다 (들어올 때 여덟 마리를 한꺼번에 만들지 않게)
    const { def } = cat;
    cat.char = makeCat({ name: mercName(cat.i), coat: MERC_COATS[def.id], size: def.size, dress: (rig) => buildMercWear(rig, def.id) });
    armMerc(cat.char, def.id, TOOLS.indexOf(def.tool));
    cat.holder = new THREE.Group(); // 다른 맵이면 통째로 숨긴다
    cat.holder.add(cat.char.root);
    env.scene.add(cat.holder);
    cat.mark = makeQuestMark();
    cat.mark.visible = false;
    cat.char.root.add(cat.mark);
    made.push(cat);
  }
  // 그 용병 머리 위 표시: done 다 한 의뢰를 알릴 수 있다 · do 이 용병의 의뢰를 하는 중 · take 받을 의뢰가 있다 (다른 의뢰를 하는 중이면 없음)
  function markOf(i) {
    if (!env.ready()) return null;
    const m = mine(), why = mercWhy(m, i, env.lv(), env.own());
    return why === 'done' ? 'done' : why === 'mine' ? 'do' : !why && !m.q ? 'take' : null;
  }
  function showMark(cat) {
    const k = talking === cat.i ? null : markOf(cat.i);
    if (k !== cat.mk) {
      cat.mk = k;
      cat.mark.visible = !!k;
      cat.char.titleLift = k ? MARK_LIFT : 0; // 말풍선은 표시 위로
      if (k) setQuestMark(cat.mark, k);
    }
    if (k) floatQuestMark(cat.mark, cat.char.label);
  }

  // 순찰 자리에서 가장 가까운 몬스터 (필드보스·졸개는 이름이 달라 빠진다)
  function prey(p) {
    let best = null, bd = MERC_LEASH;
    for (const m of env.monsters()) {
      if (!GROUNDS[p.g]?.id.test(m.id ?? '') || !env.alive(m)) continue;
      const d = Math.hypot(m.root.position.x - p.x, m.root.position.z - p.z);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  // (x, z) 에서 stop(m) 앞까지 걸어간다. 닿았으면 true
  function walk(cat, x, z, stop, speed, dt) {
    const { char } = cat, dx = x - char.x, dz = z - char.z, d = Math.hypot(dx, dz);
    if (d <= stop + 0.05) { cat.stuck = 0; return true; }
    const s = Math.min(speed * dt, d - stop), to = Math.atan2(dx, dz);
    // 나무·바위에 닿으면 비스듬히 비켜 간다 (75도까지만: 늘 조금씩 가까워져 같은 자리를 맴돌지 않는다)
    const rot = [0, 0.7, -0.7, 1.3, -1.3].map((a) => to + a).find((a) => !isBlocked(char.x + Math.sin(a) * s, char.z + Math.cos(a) * s, 0.3));
    if (rot === undefined) { cat.stuck += dt; char.targetRot = to; char.setAnim(ANIM.IDLE); return false; }
    char.setPose(char.x + Math.sin(rot) * s, char.z + Math.cos(rot) * s, rot);
    char.setAnim(speed > W.SPEED ? ANIM.RUN : ANIM.WALK);
    return false;
  }
  function act(cat, p, dt) {
    const { char, def } = cat, H = OWN[def.tool] ?? HUNT[def.weapon];
    cat.cool -= dt;
    if (cat.hitT > 0 && (cat.hitT -= dt) <= 0 && cat.target && env.alive(cat.target) && env.owns(cat.target.id)) env.send('mercHit', [cat.i, cat.target.id]);
    if (char.actLeft > 0) return; // 휘두르는 중
    const m = p.walk || cat.bye ? null : prey(p);
    if (m) {
      const { x, z } = m.root.position;
      if (cat.stuck < W.STUCK && walk(cat, x, z, H.reach + 0.2, W.RUN, dt)) {
        char.targetRot = Math.atan2(x - char.x, z - char.z);
        if (cat.cool > 0) { char.setAnim(ANIM.IDLE); return; }
        cat.target = m;
        cat.cool = W.SWING;
        cat.hitT = H.at;
        char.setAnim(H.steps[cat.step++ % H.steps.length]);
      } else if (cat.stuck >= W.STUCK) char.setAnim(ANIM.IDLE); // 막힌 곳 너머 몬스터: 다음 순찰까지 지켜본다
      return;
    }
    if (cat.stuck >= W.STUCK && p.walk) { char.setPose(p.x, p.z, char.targetRot); cat.stuck = 0; }
    const far = Math.hypot(p.x - char.x, p.z - char.z);
    if (walk(cat, p.x, p.z, 0, far > 1 ? W.RUN : W.SPEED * 1.1, dt)) {
      if (p.rot !== undefined) char.targetRot = p.rot; // 사무소 안: 단장은 문 쪽, 들른 용병은 단장이나 벽난로·지도·의뢰판을 본다
      char.setAnim(p.walk ? ANIM.WALK : ANIM.IDLE); // 순찰 자리를 따라잡아도 걷는 중이면 걷기 그대로 (걷기·서기가 번갈아 떨지 않게)
    }
  }

  // ── 동료 ──
  // 학생 뒤쪽 옆자리. 용병이 둘이면 양옆으로
  function palSpot(cat, t, here) {
    const o = env.charOf(t.sid);
    if (!o || !GROUNDS[here]?.in(o.x, o.z)) return { g: '', pal: t }; // 다른 맵에 있으면 보이지 않는다
    const s = [...team].some(([i, u]) => u.sid === t.sid && i < cat.i) ? 1 : -1, a = o.targetRot + Math.PI + s * 0.9;
    return { g: here, x: o.x + Math.sin(a) * PALS.side, z: o.z + Math.cos(a) * PALS.side, walk: false, pal: t, o };
  }
  // 멀리 있던 용병이 학생 쪽으로 달려오기 시작하는 자리
  function comeFrom({ o, x, z }) {
    for (let k = 0; k < 8; k++) {
      const a = o.targetRot + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.6;
      const at = [o.x + Math.sin(a) * PALS.from, o.z + Math.cos(a) * PALS.from];
      if (!isBlocked(...at, 0.4)) return at;
    }
    return [x, z];
  }
  function palAct(cat, p, dt) {
    const { char, def } = cat, { o, pal } = p, H = OWN[def.tool] ?? HUNT[def.weapon];
    cat.cool -= dt;
    if (cat.hitT > 0 && (cat.hitT -= dt) <= 0 && pal.sid === env.sid() && cat.target && env.alive(cat.target)) env.send('mercAid', [cat.i, cat.target.id, toCm(char.x), toCm(char.z)]);
    if (char.actLeft > 0) return;
    const away = Math.hypot(o.x - char.x, o.z - char.z);
    if (away > PALS.far || (cat.stuck >= W.STUCK && away > 4)) { env.puff(char.x, char.z); char.setPose(...comeFrom(p), char.targetRot); cat.stuck = 0; return; }
    const m = pal.ask ? null : env.foe(pal.sid), at = m?.root.position;
    if (m && Math.hypot(at.x - o.x, at.z - o.z) < TEAM.reach) {
      if (walk(cat, at.x, at.z, H.reach + Math.max(0, env.girth(m) - 0.35), away > 6 ? 6.5 : 4.6, dt)) {
        char.targetRot = Math.atan2(at.x - char.x, at.z - char.z);
        if (cat.cool > 0) { char.setAnim(ANIM.IDLE); return; }
        cat.target = m;
        cat.cool = W.SWING;
        cat.hitT = H.at;
        char.setAnim(H.steps[cat.step++ % H.steps.length]);
      }
      return;
    }
    // 따라가기: 곁에 있으면 서 있고, 조금 멀어지면 옆자리까지 뛴다
    if (away < 2.6 && !cat.follow) { char.targetRot = pal.ask ? Math.atan2(o.x - char.x, o.z - char.z) : o.targetRot; char.setAnim(ANIM.IDLE); return; }
    cat.follow = !walk(cat, p.x, p.z, 0.15, away > 5 ? 7 : 4.6, dt);
  }

  // 손짓·끄덕임은 스스로 끝나지 않는 동작이라 secs 뒤에 멈춘다 (안 멈추면 그 자리에 굳는다)
  const pose = (cat, anim, secs) => { cat.char?.setAnim(anim); cat.poseT = secs; };
  let slow = 0;
  function update(dt) {
    const here = env.here(), t = now(), me = env.me();
    let one = false;
    for (const cat of cats) {
      const pal = team.get(cat.i);
      if (cat.part > 0 && talking !== cat.i && ((cat.part -= dt) <= 0 || pal || cat.g !== here)) { // 헤어지는 인사를 마치면 연기와 함께 제자리로
        if (!pal && cat.g === here) env.puff(cat.char.x, cat.char.z);
        cat.part = 0;
        if (!pal) cat.g = '';
      }
      const p = talking === cat.i ? cat.p : (cat.p = pal ? palSpot(cat, pal, here) : cat.part > 0 ? { g: here, x: cat.char.x, z: cat.char.z, walk: false } : mercAt(cat.i, t, env.open())), on = p.g === here; // 이야기하는 동안은 떠나지 않는다
      if (!cat.char) {
        if (!on || one || !me) continue; // 한 장면에 한 마리씩
        make(cat);
        one = true;
      }
      cat.holder.visible = on;
      if (!on) { if (cat.g && cat.g === here && Math.hypot(cat.char.x - MERC_IN[0], cat.char.z - MERC_IN[1]) > 1) env.puff(cat.char.x, cat.char.z); cat.g = ''; cat.bye = false; continue; }
      const { char } = cat;
      if (cat.g !== p.g) { cat.g = p.g; cat.stuck = 0; cat.near = true; char.setPose(...(p.pal ? comeFrom(p) : [p.x, p.z]), p.rot ?? 0); }
      if (cat.poseT > 0 && (cat.poseT -= dt) <= 0 && (char.anim === ANIM.TALK || char.anim === ANIM.NOD || char.anim === ANIM.WAVE)) { char.setAnim(ANIM.IDLE); char.actLeft = 0; }
      if (talking === cat.i) {
        char.targetRot = Math.atan2(me.x - char.x, me.z - char.z);
        if (char.actLeft <= 0) char.setAnim(ANIM.IDLE);
      } else if (cat.part > 0) { if (char.actLeft <= 0 && char.anim !== ANIM.WAVE) char.setAnim(ANIM.IDLE); }
      else if (p.pal) palAct(cat, p, dt);
      else act(cat, p, dt);
      if (cat.line && (cat.lineT -= dt) <= 0 && (!p.pal || Math.hypot(p.o.x - char.x, p.o.z - char.z) < 4 || cat.lineT < -4)) { char.say(cat.line, 5); if (char.actLeft <= 0) char.setAnim(cat.part > 0 || p.pal?.ask ? ANIM.WAVE : ANIM.NOD); cat.poseT = 2; cat.line = ''; }
      const next = !p.pal && !(cat.part > 0) && talking < 0 && p.g !== 'office' ? mercAt(cat.i, t + LEAVE, env.open()).g : p.g;
      if (next !== p.g && !cat.bye) { char.say(pick(next === 'office' ? VISIT.go : VISIT.move), 4); if (char.actLeft <= 0) char.setAnim(ANIM.WAVE); }
      cat.bye = next !== p.g;
      if (p.report && !cat.report && talking < 0) { char.say(pick(VISIT.report), 4); pose(cat, ANIM.TALK, 3.5); cat.replyT = 4.5; }
      cat.report = p.report;
      if (cat.replyT > 0 && (cat.replyT -= dt) <= 0 && talking < 0 && cats[0].g === 'office') { cats[0].char.say(pick(VISIT.reply), 4); pose(cats[0], ANIM.NOD, 2.4); } // 단장이 학생과 나가 있으면 대답이 없다
      const close = !!me && Math.hypot(me.x - char.x, me.z - char.z) < GREET;
      if (close && !cat.near && !p.pal && !(cat.part > 0) && talking < 0 && cat.char.actLeft <= 0 && !cat.char.bubble) { char.say(pick(hello(cat)), 3); if (!prey(p)) char.setAnim(ANIM.WAVE); }
      cat.near = close;
      showMark(cat);
      cat.lag = (cat.lag ?? 0) + dt;
      if ((slow + cat.i) % (char.animEvery ?? 1)) continue; // 멀거나 화면 밖이면 몇 장면에 한 번만 (main.js 가 정한다)
      char.update(Math.min(cat.lag, 0.25));
      cat.lag = 0;
      updateCatBody(char.villager.rig, char.time, false);
    }
    slow++;
  }

  const hello = ({ def, i, p }) => (p?.pal ? (p.pal.ask ? [JOIN[def.id]] : PAL.hi) : i && p?.g === 'office' ? VISIT.hi : TALK[def.id].hi);
  const near = (x, z, reach) => {
    let best = -1, bd = reach;
    for (const { char, holder, i } of cats) {
      const d = holder?.visible ? Math.hypot(char.x - x, char.z - z) : Infinity;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  // 대화창 고르기 (client/src/talk.js 의 items)
  function items(i) {
    const m = mine(), why = env.ready() ? mercWhy(m, i, env.lv(), env.own()) : 'tut', T = TALK[MERCS[i].id];
    const bye = { label: '다음에 또 올게' };
    const t = team.get(i), mineToo = t?.sid === env.sid();
    if (mineToo && t.ask) return [
      { label: '좋아, 함께 싸우자!', run: () => env.answer(i, true), say: () => [pick(PAL.yes)], then: [{ label: '가자!' }] },
      { label: '지금은 혼자 할게', run: () => env.answer(i, false), say: () => [pick(PAL.no)], then: [bye] },
    ];
    const quest = () => {
      if (why === 'done') return { label: '의뢰를 마쳤어요!', run: () => env.send('mercDone', i), say: () => (m.q.m === MERCS[i].id ? T.done : ['오, 의뢰를 마쳤냥? 내가 대신 전하겠다냥', '수고했다냥, 보상을 받아라냥!']), then: [bye] };
      if (why === 'mine') return { label: '의뢰가 뭐였더라?', say: () => [`${mercText(m.q)}다냥`, `지금까지 ${m.q.h}${mercUnit(m.q)}, ${m.q.n - m.q.h}${mercUnit(m.q)} 남았다냥`] };
      if (why) return { label: '의뢰 있어요?', say: () => [why === 'lv' ? `내 의뢰는 Lv ${MERCS[i].q.lv}부터 맡길 수 있다냥` : why === 'tut' ? '마을 생활부터 익히고 오라냥 (튜토리얼)' : WHY[why]] };
      const q = mercQuest(i, env.lv(), now());
      return { label: m.q ? '다른 의뢰로 바꾸기' : '의뢰 받기', say: () => [...T.take, `${mercText(q)}! 보상은 경험치 ${env.paced(q.xp)}, ${fmtC(q.c)}이다냥`, ...(m.q ? ['지금 하던 의뢰는 그만두게 된다냥, 괜찮냥?'] : [])], then: [
        { label: '좋아, 맡을게!', run: () => env.send('mercTake', i), say: () => ['부탁한다냥! 다 하면 용병단 누구에게나 알려 달라냥'], then: [{ label: '다녀올게!' }] },
        { label: '조금 있다가' },
      ] };
    };
    return [quest(),
      ...(mineToo ? [{ label: '이제 돌아가도 돼', run: () => env.send('mercBye', i), say: () => [pick(PAL.bye)], then: [bye] }] : []),
      ...(MERCS[i].id === 'captain' ? [{ label: '부단장은 어디 있어요?', say: () => [team.has(1) && !team.get(1).ask ? `은비는 지금 ${team.get(1).name}님과 함께 사냥 중이다냥` : mercAt(1, now(), env.open()).g === 'office' ? '마침 사무소에 들렀다냥, 여기 어디 있을 거다냥' : `은비는 지금 ${GROUNDS[mercGround(1, now())].name}에 있다냥`] }] : []),
      { label: '이야기 나누기', say: () => pick(T.story) }, bye];
  }

  return {
    cats: made, update, near, items,
    char: (i) => cats[i].char,
    greeting: (i) => pick(hello(cats[i])),
    gesture: (i) => pose(cats[i], ANIM.TALK, 2.5),
    talkWith: (i) => {
      talking = i;
      if (i < 0) return;
      const { char } = cats[i], me = env.me();
      cats[i].hitT = 0;
      if (team.get(i)?.sid === env.sid() && Math.hypot(char.x - me.x, char.z - me.z) < PALS.talk) { // 함께 싸우다 바싹 붙어 있으면 한 걸음 물러선다 (겹쳐 서면 내 캐릭터에 가려진다)
        const to = Math.atan2(char.x - me.x, char.z - me.z);
        const a = [0, 0.7, -0.7, 1.4, -1.4, 2.4, -2.4, 3.1].map((k) => to + k).find((k) => !isBlocked(me.x + Math.sin(k) * PALS.talk, me.z + Math.cos(k) * PALS.talk, 0.3));
        if (a !== undefined) { char.setPose(me.x + Math.sin(a) * PALS.talk, me.z + Math.cos(a) * PALS.talk, a + Math.PI); me.setPose(me.x, me.z, a); }
      }
      char.setAnim(ANIM.IDLE);
    },
    // 서버가 보낸 내 의뢰: 막 다 했으면 그 의뢰를 돌려준다 (알림)
    onState([t, next]) {
      const was = mc?.q;
      off = t - Date.now();
      mc = next;
      return was && next?.q && was.m === next.q.m && was.h < was.n && next.q.h >= next.q.n ? next.q : null;
    },
    // 서버가 보낸 동료 목록: 새로 묻는 용병은 달려와 말을 걸고, 끝난 용병은 인사하고 떠난다
    onTeam(list) {
      const old = team;
      team = new Map((list ?? []).map(([i, sid, left, ask, name]) => [i, { sid, until: Date.now() + left, ask: !!ask, name }]));
      for (const [i, t] of team) {
        const was = old.get(i), cat = cats[i];
        if (was?.sid === t.sid && was.ask === t.ask) continue;
        cat.line = t.ask ? JOIN[cat.def.id] : pick(PAL.yes);
        cat.lineT = t.ask ? 0.4 : 0;
        cat.target = null;
        cat.follow = true;
      }
      for (const [i, t] of old) if (!team.has(i)) {
        const cat = cats[i];
        cat.target = null;
        cat.line = '';
        if (cat.char && cat.holder.visible) { cat.part = PALS.part; cat.line = pick(t.ask ? PAL.no : PAL.bye); cat.lineT = 0; }
      }
    },
    team: () => team,
    now, // 서버 시각
    quest: () => (env.ready() ? mine().q : null),
    today: () => mine().ok.length,
  };
}
