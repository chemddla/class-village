// 전직 퀘스트 시작: 훈련소 접수대에서 여는, 직업 가운데 하나를 고르는 창 (직업 무기를 든 내 캐릭터 그림)
// 1차(openJobPick): 다섯 직업 · 고르면 작업대에서 그 무기를 만들어 전직 / 2차(openJob2Pick): 내 직업의 갈래들 · 고르면 서버에 job2Pick
// 고른 직업은 이 기기에 기억한다 (전직은 여전히 작업대에서 무기를 만들 때 서버가 정한다). 전직하기 전에는 다시 고를 수 있다
import { ei } from './emoji-icons.js';
import * as THREE from 'three';
import { Character } from './character.js';
import { TOOLS, JOBS, JOB2, ANIM, JOB2_LEVEL, job2Options } from '../../shared/world.js';
import { JOB_CHANGE_PRICE } from '../../shared/jobchange.js';
import { ICO } from './icons.js';
import { JOB2_TALES, taleP } from './skill-tales.js';
import { toolSvg } from './item-icons.js';
import { createDog } from './dog.js';
import { makeFireWarp, makeIceWarp, boltWarpPts } from './warp-fx.js';
import { createZaps } from './zap.js';
import { CURVE, setCurveCenter } from './materials.js';

export const JOB_INFO = {
  warrior: { icon: ei('🗡'), en: 'Warrior', weapon: '한손검', obj: '나무 한손검을', color: '#ff7a4d', text: '앞에 서서 한손검을 크게 휘둘러요. 방어력이 가장 높아 오래 버텨요.' },
  archer: { icon: ei('🏹'), en: 'Archer', weapon: '활', obj: '나무 활을', color: '#6fd36b', text: '멀리서 활을 쏘아 쓰러뜨려요. 화살은 작업대에서 만들어요.' },
  mage: { icon: ei('🪄'), en: 'Mage', weapon: '지팡이', obj: '나무 지팡이를', color: '#7aa8ff', text: '지팡이로 마법을 날려요. 몸은 약하지만 속성 공격이 가장 강해요.' },
  thief: { icon: ei('🥷'), en: 'Thief', weapon: '단검', obj: '나무 단검을', color: '#c78bff', text: '단검으로 재빠르게 여러 번 찔러요. 급소를 노려 피해가 들쭉날쭉해요.' },
  healer: { icon: toolSvg('woodCross'), en: 'Healer', weapon: '십자가', obj: '나무 십자가를', color: '#5fce86', text: '십자가로 몬스터를 내려찍고, 나와 파티 친구들의 체력을 채워 줘요. 친구들과 함께 사냥할 때 가장 빛나요.' },
};
const IDS = Object.keys(JOB_INFO);
// 2차 직업 그림: 그 무기 첫 공격 동작의 한 순간 (1차 설명 아래 미리보기 · 2차 고르기 창이 함께 쓴다)
const J2_POSE = {
  knight: [ANIM.SLASH1, 0.25], dual: [ANIM.TWIN1, 0.15], great: [ANIM.GREAT_SLASH3, 0.25],
  long: [ANIM.BOW_AIM, 0.6], cross: [ANIM.CROSS_SHOT, 0.1], hunt: [ANIM.BOW_AIM, 0.6],
  flame: [ANIM.STAFF_CAST, 0.3], frost: [ANIM.ICE_ARROW, 0.5], storm: [ANIM.CHAIN_LIGHTNING, 0.6],
  rogue: [ANIM.DAGGER1, 0.2], ninja: [ANIM.STAR2, 0.15], assassin: [ANIM.KNIFE1, 0.2],
  bard: [ANIM.HARP_STRUM1, 0.2], exorcist: [ANIM.MACE1, 0.2], // 사제(priest)는 없음: 휘두르면 긴 십장이 짧아 보여 세워 들고 선 자세로
};
const j2List = (ids) => ids.map((k) => [k, JOB2[k].tool, J2_POSE[k], { dog: k === 'hunt', warp: JOB2[k].base === 'mage' ? (JOB2[k].el ?? 'none') : null }]);
const DOG_SCALE = 5.6; // 마을에서 따라다니는 사냥개와 같은 크기 (hunt-dog.js SCALE)
const JOB_POSE = { warrior: [ANIM.SLASH1, 0.25], archer: [ANIM.BOW_AIM, 0.6], mage: [ANIM.STAFF_CAST, 0.3], thief: [ANIM.DAGGER1, 0.2], healer: [ANIM.BLESS_CAST, 0.75] }; // [동작, 몇 초째]

const key = (name) => `jobPick:${name}`;
export const getJobPick = (name) => { const v = localStorage.getItem(key(name)); return JOB_INFO[v] ? v : ''; };
const setJobPick = (name, job) => localStorage.setItem(key(name), job);

// 직업 무기를 든 내 캐릭터를 직업마다 한 장씩 그린다 (따로 만든 작은 렌더러로, 창을 닫으면 버린다)
// 한꺼번에 그리면 창을 열 때 1.3초, 카드를 누를 때마다 0.6~0.9초 멈춰서 (2026-12-28 학생 기록), 장면마다 조금씩 만들어 다 된 그림부터 빈칸에 넣는다
// list: [[id, 손에 들 도구 이름, [동작, 몇 초째] 없으면 서 있는 자세, { dog 사냥개를 옆에 앉힐지 · warp 발밑 텔레포트 빛 속성 }]]
const cache = new Map(); // look·id 문자열 → dataURL
const picImg = (id, alt) => `<img data-pic="${id}" alt="${alt}" style="visibility:hidden">`;
let studio = null; // { renderer, scene, camera }
let drawing = Promise.resolve(); // 앞의 그림을 다 그린 뒤에 다음 것 (카드를 빨리 여러 번 눌러도 하나씩)
const nextFrame = () => new Promise((r) => { setTimeout(r, 16); });
function fillPics(root, look, list) {
  drawing = drawing.then(async () => {
    for (const item of list) {
      const key = JSON.stringify([look, item[0]]);
      if (!cache.has(key)) {
        await nextFrame();
        if (!root.isConnected) return; // 창을 닫았거나 다른 카드를 눌렀다
        const url = await portrait(look, item);
        if (cache.size > 40) cache.clear(); // 겉모습을 바꾼 뒤 옛 그림이 쌓이지 않게
        cache.set(key, url);
      }
      const img = root.querySelector(`[data-pic="${item[0]}"]`);
      if (img) { img.src = cache.get(key); img.style.visibility = ''; }
    }
  }).catch((e) => console.error(e));
}
function closeStudio() {
  drawing = drawing.then(() => {
    if (!studio || document.getElementById('job-pick')) return; // 그새 다시 열었으면 그대로 쓴다
    studio.renderer.dispose();
    studio.renderer.forceContextLoss();
    studio = null;
  });
}
function openStudio() {
  const W = 288, H = 312; // 가로 12 : 세로 13. 긴 무기와 발밑 효과가 옆에서 잘리지 않을 만큼 넓게 (style.css .jp-next-card img 와 같은 비율)
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff6ec, 0x8a7aa0, 1.7));
  const sun = new THREE.DirectionalLight(0xfff1e0, 2.2);
  sun.position.set(-1.5, 3, 2.5);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xc9b6ff, 1.6); // 뒤에서 비추는 보랏빛 테두리
  rim.position.set(1.5, 1.5, -2.5);
  scene.add(rim);
  // 캐릭터 키는 약 1.9, 조금 가까이 잡는다 (Box3 는 합친 몸 조각 때문에 실제보다 커서 쓰지 않는다)
  const h = 1.6;
  const camera = new THREE.PerspectiveCamera(24, W / H, 0.01, 50);
  camera.position.set(0.15 * h, 0.6 * h, 2.9 * h);
  camera.lookAt(0, 0.5 * h, 0);
  return { renderer, scene, camera };
}
async function portrait(look, [, tool, pose, extra = {}]) {
  studio ??= openStudio();
  const { renderer, scene, camera } = studio;
  // 직업마다 첫 공격 자세의 한 순간을 멈춰 찍는다 (몸을 새로 만들어야 동작·도구가 처음부터 맞는다)
  const [anim, t] = pose ?? [null, 0.3];
  const c = new Character('', 0, look, { deferToon: true, lazy: true });
  let at = performance.now();
  for (const steps of [c.villager.buildSteps(), c.toonSteps()]) for (const _ of steps) if (performance.now() - at > 6) { await nextFrame(); at = performance.now(); }
  c.label.visible = false;
  c.shadow.visible = false;
  c.root.rotation.y = 0.5; // 살짝 비스듬히
  c.setTool(TOOLS.indexOf(tool));
  if (anim !== null) c.setAnim(anim);
  for (let i = 0; i < t * 60; i++) c.update(1 / 60);
  c.root.position.y = 0; // update 가 땅 곡률만큼 내린 것 되돌리기: 들판처럼 (0, 0)에서 먼 곳에서 열면 화면 아래로 사라진다
  // 사냥꾼: 백구 사냥개가 주인 왼쪽 앞에 앉아 같은 쪽을 본다
  const dog = extra.dog ? createDog({ coat: 0, outlineScale: 0.65 }) : null;
  if (dog) {
    dog.root.scale.setScalar(DOG_SCALE);
    dog.root.position.set(-0.42, 0, 0.3);
    dog.root.rotation.y = 0.7;
    dog.play('sit');
    for (let i = 0; i < 40; i++) dog.update(1 / 60);
  }
  await nextFrame();
  // 얼음 서리 재질은 게임에서 보는 자리(CURVE)를 기준으로 땅을 따라 휜다: 준비하고 찍는 동안만 이 그림의 자리(0, 0)로 맞췄다가 바로 되돌린다
  const atHere = (fn) => {
    const { x, y } = CURVE.center, yaw = Math.atan2(CURVE.yaw.x, CURVE.yaw.y);
    setCurveCenter(0, 0);
    try { return fn(); } finally { setCurveCenter(x, y, yaw); }
  };
  const warp = extra.warp ? atHere(() => warpFx(extra.warp)) : null;
  const all = [c.root, dog?.root, warp?.g].filter(Boolean);
  scene.add(...all);
  await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => { setTimeout(r, 8000); })]); // 셰이더는 화면을 막지 않고 미리 (첫 그림에서 0.9초 멈췄다)
  await nextFrame();
  atHere(() => renderer.render(scene, camera));
  scene.remove(...all);
  warp?.dispose();
  return renderer.domElement.toDataURL();
}

// 마법사 그림 발밑: 게임의 텔레포트 효과(warp-fx.js 불길·얼음 서리, zap.js 땅 번개)를 가장 볼 만한 한 순간에 멈춰 그린다
// 따로 베껴 그리지 않는다: 게임 효과를 바꾸면 이 그림도 함께 바뀌게
const HERE = { x: 0, y: 0, z: 0 };
function warpFx(el) {
  const g = new THREE.Group();
  if (el === 'electric') {
    const zaps = createZaps(g);
    for (let i = 0; i < 6; i++) zaps.set(`${i}`, boltWarpPts({ ...HERE, rot: 0.5 }, i % 2 ? 1 : -1, (i / 6) * Math.PI * 2 + 0.3, 0.45), { w: 0.85, dots: false, core: '#fffbe0', halo: '#f0a000', haloA: 1 }); // 카드 바탕이 밝아서 테두리를 게임보다 진한 금색으로
    zaps.update(1);
    return { g, dispose: () => zaps.update(2) }; // 줄기를 하나도 주지 않고 부르면 스스로 치운다
  }
  const fx = (el === 'ice' ? makeIceWarp : makeFireWarp)(() => HERE);
  for (let i = 0; i < 13; i++) fx.update(1 / 60);
  g.add(fx.obj);
  return { g, dispose: () => { while (fx.update(0.1)); } }; // 끝까지 돌리면 스스로 치운다
}

// 고르기 창: cards [{ id, color, name, en, wp, alt }] · detail(id) 설명 HTML · go(id) 시작 단추 글귀 · onGo(id)
function openPick({ head, cards, look, pics, detail, go, onGo }) {
  const box = document.createElement('div');
  box.id = 'job-pick';
  box.style.setProperty('--n', cards.length);
  box.innerHTML = `<div class="jp-frame">
    <button type="button" class="jp-close" aria-label="닫기">${ICO.x}</button>
    <p class="jp-head">${head}</p>
    <div class="jp-cards">${cards.map((c) => `<button type="button" class="jp-card" data-job="${c.id}" style="--jc:${c.color}">
      <span class="jp-emblem">${c.emblem ?? '✦'}</span>
      <b class="jp-name">${c.name}</b><i class="jp-en">${c.en}</i><small class="jp-wp">무기: ${c.wp}</small>
      ${picImg(c.id, c.alt)}
    </button>`).join('')}</div>
    <div class="jp-detail"><p>마음에 드는 직업을 눌러 보세요.</p></div>
  </div>`;
  document.body.appendChild(box);
  fillPics(box, look, pics);
  const close = () => { box.remove(); closeStudio(); };
  box.querySelector('.jp-close').onclick = close;
  box.onclick = (e) => { if (e.target === box) close(); };
  const det = box.querySelector('.jp-detail');
  for (const b of box.querySelectorAll('.jp-card')) b.onclick = () => {
    const j = b.dataset.job;
    for (const o of box.querySelectorAll('.jp-card')) o.classList.toggle('on', o === b);
    box.querySelector('.jp-cards').classList.add('picking');
    det.innerHTML = `${detail(j)}<button type="button" class="jp-go">${go(j)}</button>`;
    const next = det.querySelector('.jp-next');
    if (next) fillPics(next, look, j2List(job2Options(j)));
    det.querySelector('.jp-go').onclick = () => { close(); onGo(j); };
    if (det.getBoundingClientRect().top > innerHeight * 0.7) det.scrollIntoView({ behavior: 'smooth' }); // 휴대폰: 설명이 화면 아래에 생겨 눌러도 아무 일 없는 것처럼 보인다
  };
}

// 1차 고르기 창 열기: onPick(job) 은 시작 단추를 눌렀을 때
export function openJobPick({ name, look, onPick }) {
  openPick({
    head: '직업을 누르면 설명이 나와요',
    look, pics: IDS.map((j) => [j, JOBS[j].weapon, JOB_POSE[j]]),
    cards: IDS.map((j) => ({ id: j, emblem: JOB_INFO[j].icon, color: JOB_INFO[j].color, name: JOBS[j].name, en: JOB_INFO[j].en, wp: JOB_INFO[j].weapon, alt: `${JOB_INFO[j].obj} 든 ${JOBS[j].name}` })),
    detail: (j) => `<p><b style="color:color-mix(in srgb, ${JOB_INFO[j].color} 70%, var(--ink))">${JOBS[j].name}</b><br>${JOB_INFO[j].text.replaceAll('. ', '.<br>')}</p>
      <p class="jp-warn">작업대에서 <b>${JOB_INFO[j].obj}</b> 만들면 전직해요.<br>만들기 전에는 다시 고를 수 있어요.<br>전직한 뒤에는 마을회관에서 ${JOB_CHANGE_PRICE[1].toLocaleString()}원을 내야 바꿀 수 있어요.</p>
      ${nextJobs(j)}`,
    go: (j) => `${JOBS[j].name}의 길로 퀘스트 시작`,
    onGo: (j) => { setJobPick(name, j); onPick(j); },
  });
}

// 지하 던전 들머리의 직업 고르기 (client/src/abyss.js): 그 판에서만 쓰는 직업이라 고른 것을 적어 두지 않는다 · onPick(job)
export function openAbyssJobPick({ look, onPick }) {
  openPick({
    head: '지하 던전: 이번 판에 쓸 직업을 눌러 보세요',
    look, pics: IDS.map((j) => [j, JOBS[j].weapon, JOB_POSE[j]]),
    cards: IDS.map((j) => ({ id: j, emblem: JOB_INFO[j].icon, color: JOB_INFO[j].color, name: JOBS[j].name, en: JOB_INFO[j].en, wp: JOB_INFO[j].weapon, alt: `${JOB_INFO[j].obj} 든 ${JOBS[j].name}` })),
    detail: (j) => `<p><b style="color:color-mix(in srgb, ${JOB_INFO[j].color} 70%, var(--ink))">${JOBS[j].name}</b><br>${JOB_INFO[j].text.replaceAll('. ', '.<br>')}</p>
      <p class="jp-warn">지하 던전 안에서만 이 직업이에요.<br>밖으로 나오면 내 직업·레벨은 그대로예요.<br>출발하기 전에는 다시 고를 수 있어요.</p>`,
    go: (j) => `${JOBS[j].name}로 내려가기`,
    onGo: onPick,
  });
}

// 1차 직업 설명 아래: 그 직업이 Lv 30에 고를 2차 갈래들 (2차 무기를 든 내 캐릭터 그림 · 이름 · 무기 · 한 줄 설명)
// 앞으로 이 길로 자란다는 느낌만 주는 미리보기라 누를 것은 없다
const NEXT_TEXT = {
  knight: '방패로 막으며 앞에서 오래 버텨요',
  dual: '두 자루 검으로 쉬지 않고 몰아쳐요',
  great: '큰 칼로 느리지만 넓고 세게 베요',
  long: '큰 활로 아주 멀리서 세게 쏘아요',
  cross: '석궁으로 가까이서 빠르게 쏘아요',
  hunt: '사냥개와 함께 사냥감을 몰아 잡아요',
  flame: '불꽃으로 몰려 있는 몬스터를 한꺼번에 태워요',
  frost: '얼음으로 몬스터를 느리게 하고 꽁꽁 얼려요',
  storm: '번개로 여러 번 지져 몬스터를 저리게 해요',
  rogue: '누구보다 빠르게 달리며 쉴 새 없이 베어요',
  ninja: '날쌔게 피하며 멀리서 표창을 던져요',
  assassin: '몰래 다가가 급소를 깊숙이 찔러요',
  priest: '친구들의 체력을 채우고 보호막으로 지켜 줘요',
  bard: '하프를 연주해 친구들을 더 세고 빠르게 해요',
  exorcist: '메이스로 힘껏 때리며 내 체력을 채워요',
};
function nextJobs(job) {
  const ids = job2Options(job);
  if (!ids.length) return '';
  return `<div class="jp-next" style="--jc:${JOB_INFO[job].color}">
    <p class="jp-next-head">${JOBS[job].name} <span>→</span> Lv ${JOB2_LEVEL} 2차 전직</p>
    <div class="jp-next-row" style="--m:${ids.length}">${ids.map((k) => `<div class="jp-next-card">
      ${picImg(k, `${JOB2[k].weapon} 든 ${JOB2[k].name}`)}
      <b>${ei(JOB2[k].icon)} ${JOB2[k].name}</b><small>무기: ${JOB2[k].kind}</small>
      <p>${NEXT_TEXT[k] ?? JOB2[k].look.split('. ')[0]}</p>
    </div>`).join('')}</div>
    <p class="jp-next-note">2차 전직은 Lv ${JOB2_LEVEL}에 퀘스트로 골라요</p>
  </div>`;
}

// 2차 고르기 창 열기: ids 고를 수 있는 2차 직업 id (job2Options) · onPick(id) 은 시작 단추를 눌렀을 때 (서버에 보내는 것은 부르는 쪽)
const J2_COLORS = ['#ff7a4d', '#6fd36b', '#7aa8ff', '#c78bff'];
export function openJob2Pick({ look, ids, onPick }) {
  openPick({
    head: '2차 전직: 갈래를 누르면 설명이 나와요',
    look, pics: j2List(ids),
    cards: ids.map((k, i) => ({ id: k, color: J2_COLORS[i % 4], emblem: JOB2[k].icon, name: JOB2[k].name, en: JOB2[k].hold, wp: JOB2[k].kind, alt: `${JOB2[k].weapon} 든 ${JOB2[k].name}` })),
    detail: (k) => { // 퀘스트 단계 내용은 여기서 알려 주지 않는다 (시작한 뒤 퀘스트 창에서 하나씩 나온다)
      const J = JOB2[k];
      return `<p><b style="color:color-mix(in srgb, ${J2_COLORS[ids.indexOf(k) % 4]} 70%, var(--ink))">${J.name}</b><br>${J.look.replaceAll('. ', '.<br>')}</p>
        ${taleP(JOB2_TALES[k].take)}
        <p>특성 · ${J.trait}<br>${J.traitDesc.split(' · ').join('<br>')}</p>
        <p class="jp-warn">도중에 포기하고 다른 길로 바꿀 수 있어요.<br>2차 전직을 마친 뒤에는 마을회관에서 ${JOB_CHANGE_PRICE[2].toLocaleString()}원을 내야 바꿀 수 있어요.</p>`;
    },
    go: (k) => `${JOB2[k].name}의 길로 퀘스트 시작`,
    onGo: onPick,
  });
}
