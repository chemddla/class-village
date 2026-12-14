// 1차 전직 퀘스트 시작: 네 직업 가운데 하나를 고르는 창 (직업 무기를 든 내 캐릭터 그림 · 고르면 작업대에서 그 무기를 만들어 전직)
// 고른 직업은 이 기기에 기억한다 (전직은 여전히 작업대에서 무기를 만들 때 서버가 정한다). 전직하기 전에는 다시 고를 수 있다
import * as THREE from 'three';
import { Character } from './character.js';
import { TOOLS, JOBS, ANIM } from '../../shared/world.js';

export const JOB_INFO = {
  warrior: { en: 'Warrior', weapon: '목검', obj: '목검을', color: '#ff7a4d', text: '앞에 서서 목검을 크게 휘둘러요. 방어력이 가장 높아 오래 버텨요.' },
  archer: { en: 'Archer', weapon: '활', obj: '활을', color: '#6fd36b', text: '멀리서 활을 쏘아 쓰러뜨려요. 화살은 작업대에서 만들어요.' },
  mage: { en: 'Mage', weapon: '지팡이', obj: '지팡이를', color: '#7aa8ff', text: '지팡이로 마법을 날려요. 몸은 약하지만 속성 공격이 가장 강해요.' },
  thief: { en: 'Thief', weapon: '단검', obj: '단검을', color: '#c78bff', text: '단검으로 재빠르게 여러 번 찔러요. 급소를 노려 피해가 들쭉날쭉해요.' },
};
const IDS = Object.keys(JOB_INFO);
const JOB_POSE = { warrior: [ANIM.SLASH1, 0.25], archer: [ANIM.BOW_AIM, 0.6], mage: [ANIM.STAFF_CAST, 0.3], thief: [ANIM.DAGGER1, 0.2] }; // [동작, 몇 초째]

const key = (name) => `jobPick:${name}`;
export const getJobPick = (name) => { const v = localStorage.getItem(key(name)); return JOB_INFO[v] ? v : ''; };
const setJobPick = (name, job) => localStorage.setItem(key(name), job);

// 직업 무기를 든 내 캐릭터를 직업마다 한 장씩 그린다 (따로 만든 작은 렌더러로 한 번만, 다 그리면 버린다)
let cache = null; // [look 문자열, { job: dataURL }]
function portraits(look) {
  const sig = JSON.stringify(look);
  if (cache?.[0] === sig) return cache[1];
  const W = 240, H = 312; // 카드 그림 칸(가로 3 : 세로 3.9)과 같은 비율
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
  const out = {};
  for (const job of IDS) {
    // 직업마다 첫 공격 자세의 한 순간을 멈춰 찍는다 (몸을 새로 만들어야 동작·도구가 처음부터 맞는다)
    const [anim, t] = JOB_POSE[job];
    const c = new Character('', 0, look);
    c.label.visible = false;
    c.shadow.visible = false;
    c.root.rotation.y = 0.5; // 살짝 비스듬히
    c.setTool(TOOLS.indexOf(JOBS[job].weapon));
    c.setAnim(anim);
    for (let i = 0; i < t * 60; i++) c.update(1 / 60);
    scene.add(c.root);
    renderer.render(scene, camera);
    scene.remove(c.root);
    out[job] = renderer.domElement.toDataURL();
  }
  renderer.dispose();
  renderer.forceContextLoss();
  cache = [sig, out];
  return out;
}

// 고르기 창 열기: onPick(job) 은 시작 단추를 눌렀을 때
export function openJobPick({ name, look, onPick }) {
  const pics = portraits(look);
  const box = document.createElement('div');
  box.id = 'job-pick';
  box.innerHTML = `<div class="jp-frame">
    <p class="jp-head">직업을 선택하시면 상세 설명을 확인할 수 있어요</p>
    <button type="button" class="jp-close" aria-label="닫기">✕</button>
    <div class="jp-cards">${IDS.map((j) => `<button type="button" class="jp-card" data-job="${j}" style="--jc:${JOB_INFO[j].color}">
      <span class="jp-emblem">✦</span>
      <b class="jp-name">${JOBS[j].name}</b><i class="jp-en">${JOB_INFO[j].en}</i><small class="jp-wp">무기: ${JOB_INFO[j].weapon}</small>
      <img src="${pics[j]}" alt="${JOB_INFO[j].obj} 든 ${JOBS[j].name}">
    </button>`).join('')}</div>
    <div class="jp-detail"><p>마음에 드는 직업을 눌러 보세요.</p></div>
  </div>`;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.querySelector('.jp-close').onclick = close;
  box.onclick = (e) => { if (e.target === box) close(); };
  const detail = box.querySelector('.jp-detail');
  for (const b of box.querySelectorAll('.jp-card')) b.onclick = () => {
    const j = b.dataset.job;
    for (const o of box.querySelectorAll('.jp-card')) o.classList.toggle('on', o === b);
    box.querySelector('.jp-cards').classList.add('picking');
    detail.innerHTML = `<p><b style="color:${JOB_INFO[j].color}">${JOBS[j].name}</b><br>${JOB_INFO[j].text.replaceAll('. ', '.<br>')}</p>
      <p class="jp-warn">작업대에서 <b>${JOB_INFO[j].obj}</b> 만들면 전직해요.<br>만들기 전에는 다시 고를 수 있어요.<br>전직하면 바꿀 수 없어요.</p>
      <button type="button" class="jp-go">${JOBS[j].name}의 길로 퀘스트 시작</button>`;
    detail.querySelector('.jp-go').onclick = () => { setJobPick(name, j); close(); onPick(j); };
  };
}
