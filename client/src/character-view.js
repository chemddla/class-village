// 캐릭터 쇼룸: 부드러운 3점 조명 + 반구광으로 고품질 렌더링 확인
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createVillager, PRESETS, EXPRESSIONS, HAIRSTYLES, OUTFITS, HATS, NOSE_STYLES } from './villager/villager.js';
import { EQUIPMENT } from './villager/equipment.js';
import { contactShadow, canvasTexture, setMaxAnisotropy, EYE_STYLES, MOUTH_STYLES } from './villager/textures.js';
import { syncToon } from './villager/toon.js';
import { createMongdang, MONGDANG_MOTIONS } from './monsters/mongdang.js';

// 쇼룸 밖에서도 쓰던 외곽선 도우미는 공용 모듈에서 그대로 내보냄
export { addOutline } from './villager/toon.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
// ACES 톤 매핑: 밝은 곳은 부드럽게 눌러 주고 채도는 살려 화사하게
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// 캔버스 텍스처(눈·볼터치·체크무늬)가 비스듬히 봐도 번지지 않게
setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
// 스튜디오 환경광(IBL): 표면마다 은은한 반사광이 돌아 찰흙처럼 탁한 느낌이 사라짐
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
pmrem.dispose();
// 배경: 위는 하늘색, 아래는 따뜻한 빛
scene.background = canvasTexture('bg', 4, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#bfe3f7');
  gr.addColorStop(0.65, '#e6f4fb');
  gr.addColorStop(1, '#fdf3e2');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});

const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
camera.position.set(0.55, 0.78, 2.7);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.5, 0);
controls.enableDamping = true;
controls.minDistance = 0.8;
controls.maxDistance = 6;
controls.maxPolarAngle = Math.PI * 0.55;

// ── 조명: 반구광 + 키 라이트(따뜻) + 필 라이트(따뜻·약하게) + 림 라이트(뒤에서 외곽선) ──
// 반구광: 맑은 하늘색 + 따뜻한 크림·피치 지면 반사 → 그늘도 회색이 아닌 파스텔 톤으로
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 0.75));

const key = new THREE.DirectionalLight(0xfff1e0, 1.9);
key.position.set(-1.6, 2.6, 2.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -0.9;
key.shadow.camera.right = 0.9;
key.shadow.camera.top = 1.4;
key.shadow.camera.bottom = -0.4;
key.shadow.radius = 6;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.015;
scene.add(key);

const fill = new THREE.DirectionalLight(0xffd2b0, 0.6);
fill.position.set(2.2, 0.9, 1.6);
scene.add(fill);

const rim = new THREE.DirectionalLight(0xf4f8ff, 1.8);
rim.position.set(0.6, 1.8, -2.4);
scene.add(rim);

// ── 바닥: 부드러운 잔디 원판 + 발밑 접지 그림자 ──
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(3, 64).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({
    roughness: 1,
    map: canvasTexture('groundTex', 512, 512, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, '#a9dc86');
      gr.addColorStop(0.7, '#9fd57d');
      gr.addColorStop(1, '#e6f4fb');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }),
  }),
);
ground.receiveShadow = true;
scene.add(ground);
const contact = new THREE.Mesh(
  new THREE.PlaneGeometry(0.55, 0.45).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: contactShadow(), transparent: true, depthWrite: false }),
);
contact.position.y = 0.002;
scene.add(contact);

// 흰 배경일 때만 보이는 그림자 받이 (바닥 없이 그림자만)
const shadowCatcher = new THREE.Mesh(
  new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2),
  new THREE.ShadowMaterial({ opacity: 0.12 }),
);
shadowCatcher.receiveShadow = true;
shadowCatcher.visible = false;
scene.add(shadowCatcher);

let toon = true;

// ── 캐릭터 ──
const villager = createVillager(PRESETS.boy);
villager.root.rotation.y = -0.25;
scene.add(villager.root);
let spin = false;

// ── 몬스터: 주민 옆에 몽당연필 (마을과 같은 크기 비율: 날개콩처럼 시안 크기 × 2) ──
const mon = createMongdang({
  fxParent: scene,
  onDone(name) {
    if (name === 'die') setTimeout(() => { mon.play('spawn'); sync(); }, 800); // 쓰러져 사라지면 잠깐 뒤 다시 등장
    sync();
  },
});
mon.root.scale.setScalar(3);
mon.root.position.set(-0.42, 0, -0.1);
mon.root.rotation.y = 0.45;
scene.add(mon.root);

// ── 패널 데이터: 버튼 목록은 전부 여기서 만든다 ──
const ACTION_LABELS = { idle: '대기', walk: '걷기', run: '달리기', jump: '점프', flip: '공중제비', wave: '인사', cheer: '환호' };
const LIFE_ACTIONS = { gather: '채집', treeShake: '나무 흔들기', pocket: '과일 줍기', dig: '삽질', fill: '구덩이 덮기', fossilShow: '화석 캐기', eat: '먹기', drink: '물약 마시기', water: '물 주기', slingshot: '새총 쏘기', sitDown: '털썩 앉기', sit: '밑동에 앉기', netSwing: '잠자리채', netHigh: '잠자리채(높이)', netLow: '잠자리채(낮게)', chop: '벌목', chopAgain: '벌목(이어 찍기)', mine: '곡괭이질', mineAgain: '곡괭이질(이어 찍기)', fish: '낚시(연속)', fishCast: '던지기', fishWait: '입질 대기', fishCatch: '낚아채기' };
const COMBAT_ACTIONS = {
  slash1: '기본 베기', slash2: '연속 횡베기', smash: '강공격 내려찍기', guard: '방어', bowShot: '활 쏘기',
  castSpell: '마법 시전', hit: '피격', faint: '기절',
  swordSlash1: '한손검 1타 · 대각선 베기', swordSlash2: '한손검 2타 · 가로 되베기', swordSlash3: '한손검 3타 · 찌르기', swordAir: '한손검 점프 공격', swordSlam: '한손검 내려베기(더블 점프)', swordDash: '한손검 대시 공격',
  daggerStab1: '단검 1타 · 가로 베기', daggerStab2: '단검 2타 · 되베기', daggerStab3: '단검 3타 · 내려찍기', daggerStab5: '단검 4타 · 올려 베기',
  daggerAir: '단검 점프 베기', daggerAir2: '단검 점프 2타', daggerSlam: '단검 내려가며 베기(더블 점프)', daggerDash: '단검 대시 베기', daggerDash2: '단검 대시 2타',
  // 몽둥이 휘두르기 시안 (비교용)
  clubSmash: '몽둥이 A · 대각선(1타)', clubSmash2: '몽둥이 2타', clubSmash3: '몽둥이 3타(야구 스윙)', clubSmash4: '몽둥이 4타(이어 치는 1타)', clubAir: '몽둥이 공중 공격', clubSlam: '몽둥이 내리찍기(더블 점프)', clubDash: '몽둥이 대시 공격', clubOverhead: '몽둥이 B · 내려찍기', clubSide: '몽둥이 C · 옆으로', clubUpper: '몽둥이 D · 올려치기',
  // 스킬
  clubStrike: '강타 · 몽둥이', swordStrike: '강베기 · 한손검', daggerStrike: '올려베기 · 단검', bowStrike: '관통 화살 · 기 모으기', bowStrikeShot: '관통 화살 · 쏘기', staffMeditate: '명상 · 지팡이 기 모으기(마나 채우기)',
};
// 타격 시점 콜백을 눈으로 확인할 수 있도록 잠깐 띄우는 문구
const HIT_TEXT = {
  gather: '줍기!', treeShake: '흔들흔들!', pocket: '쏙!', chop: '쿵!', fishCast: '퐁당', fish: '월척!', fishCatch: '월척!', slash1: '슥!', slash2: '슥슥!',
  smash: '쾅!', bowShot: '슝!', castSpell: '반짝!',
};
const SKINS = [
  { skin: '#ffe2cc', nose: '#ff9a78' },
  { skin: '#ffd3b4', nose: '#ff8a62' },
  { skin: '#e3ad84', nose: '#d4785a' },
  { skin: '#a8714f', nose: '#86492f' },
];
const HAIR_COLORS = ['#3a2a22', '#a65a2e', '#e4b660', '#d9604a', '#6b8fd6', '#f2a5c0', '#f7a8c8', '#8fd0f0', '#b48ee0', '#86d6bf', '#d7dbe2', '#3a2a22/#f08aa0', '#2f2622/#86d6bf', '#d7dbe2/#9b86c9'];
const TOP_COLORS = ['#ffffff', '#f28aa0', '#8cc7f0', '#9ad48a', '#f7d36b', '#b59af0'];
const BOTTOM_COLORS = ['#3f5f8f', '#fff3dc', '#4a4a52', '#c96b5a', '#7fb9a8', '#e7c39b'];
const ACCESSORIES = { crown: '꽃 화관', glasses: '둥근 안경', backpack: '백팩' };

const $ = (id) => document.getElementById(id);
const syncers = [];
// 버튼 하나 만들기: isOn()으로 켜짐 표시를 갱신
function button(parent, { label, color, onClick, isOn }) {
  const b = document.createElement('button');
  b.type = 'button';
  if (color) {
    b.className = 'sw';
    b.style.background = color;
    b.setAttribute('aria-label', label);
    b.title = label;
  } else {
    b.className = 'pill';
    b.textContent = label;
  }
  b.onclick = () => { onClick(); sync(); };
  parent.appendChild(b);
  syncers.push(() => {
    const on = isOn();
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  });
}
function sync() { for (const f of syncers) f(); }

const o = villager.options;
for (const [k, e] of Object.entries(EXPRESSIONS)) {
  if (e.hidden) continue;
  button($('expression'), { label: e.label, onClick: () => villager.setExpression(k), isOn: () => villager.state.expression === k });
}
let toastTimer = 0;
function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 700);
}
const onHit = (name) => toast(HIT_TEXT[name] ?? '탁!');
for (const [id, list] of [['action', ACTION_LABELS], ['life-action', LIFE_ACTIONS], ['combat-action', COMBAT_ACTIONS]]) {
  for (const [k, label] of Object.entries(list)) {
    button($(id), { label, onClick: () => villager.setAction(k, onHit), isOn: () => villager.state.action === k });
  }
}
// 1타 → 2타 연속 재생 (게임에서 공격을 두 번 눌렀을 때와 같은 흐름)
button($('combat-action'), {
  label: '몽둥이 연속(1→2→3→4→2타)',
  onClick: () => {
    villager.setAction('clubSmash', onHit);
    [['clubSmash2', 470], ['clubSmash3', 875], ['clubSmash4', 1425], ['clubSmash2', 1830]].forEach(([a, ms]) => setTimeout(() => villager.setAction(a, onHit), ms));
  },
  isOn: () => false,
});
button($('combat-action'), {
  label: '한손검 연속(1→2→3→1타)',
  onClick: () => {
    villager.setAction('swordSlash1', onHit);
    [['swordSlash2', 384], ['swordSlash3', 719], ['swordSlash4', 1277]].forEach(([a, ms]) => setTimeout(() => villager.setAction(a, onHit), ms));
  },
  isOn: () => false,
});
button($('combat-action'), {
  label: '단검 연속(1→2→3→4→1→2→3타)',
  onClick: () => {
    villager.setAction('daggerStab1', onHit);
    [['daggerStab2', 322], ['daggerStab3', 526], ['daggerStab5', 811], ['daggerStab4', 1051], ['daggerStab2', 1373], ['daggerStab3', 1577]].forEach(([a, ms]) => setTimeout(() => villager.setAction(a, onHit), ms));
  },
  isOn: () => false,
});
for (const [k, e] of Object.entries(EQUIPMENT)) {
  if (e.work) continue; // 고양이 건물 일 소품은 빼고
  button($('equipment'), { label: e.label, onClick: () => villager.equip(k), isOn: () => villager.state.equipment === k });
}
// 액션이 끝나 대기로 돌아가거나 장비가 자동으로 바뀌면 버튼 표시도 갱신
villager.onChange = () => sync();
for (const [k, m] of Object.entries(MONGDANG_MOTIONS)) {
  button($('monster'), { label: m.label, onClick: () => mon.play(k), isOn: () => mon.state === k });
}

// 탭: 외형 꾸미기 / 생활 · 전투 액션
for (const tab of document.querySelectorAll('.tab')) {
  tab.onclick = () => {
    for (const t of document.querySelectorAll('.tab')) {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      $(t.getAttribute('aria-controls')).hidden = !on;
    }
  };
}
for (const [k, h] of Object.entries(HAIRSTYLES)) {
  button($('hair'), { label: h.label, onClick: () => villager.set({ hair: k }), isOn: () => o.hair === k });
}
for (const [id, key, list] of [['noseStyle', 'noseStyle', NOSE_STYLES], ['mouthStyle', 'mouthStyle', MOUTH_STYLES]]) {
  for (const [k, e] of Object.entries(list)) {
    if (e.hidden) continue; // 마네킹 전용 '없음'
    button($(id), { label: e.label, onClick: () => villager.set({ [key]: k }), isOn: () => (o[key] ?? 'classic') === k });
  }
}
for (const [k, e] of Object.entries(EYE_STYLES)) {
  if (e.hidden) continue; // 마네킹 전용 '없음'
  button($('eyeStyle'), { label: e.label, onClick: () => villager.set({ eyeStyle: k }), isOn: () => (o.eyeStyle ?? 'basic') === k });
}
SKINS.forEach((s, i) => button($('skin'), { label: `피부색 ${i + 1}`, color: s.skin, onClick: () => villager.set(s), isOn: () => o.skin === s.skin }));
for (const [id, key, list] of [['hairColor', 'hairColor', HAIR_COLORS], ['top-color', 'top', TOP_COLORS], ['bottomColor', 'bottomColor', BOTTOM_COLORS]]) {
  list.forEach((c) => button($(id), { label: c, color: c.includes('/') ? `linear-gradient(${c.split('/').join(',')})` : c, onClick: () => villager.set({ [key]: c }), isOn: () => o[key] === c }));
}
for (const [k, f] of Object.entries(OUTFITS)) {
  button($('outfit'), { label: f.label, onClick: () => villager.set({ outfit: k }), isOn: () => (o.outfit ?? 'tee') === k });
}
// 하의: 상의와 따로 고른다 (bottomSet: 긴바지가 딸린 상의를 골라도 고른 하의를 입힌다 · villager.js)
const BOTTOMS = { shorts: '반바지', skirt: '치마', pants: '긴바지' };
const bottomNow = () => (OUTFITS[o.outfit]?.bare && !OUTFITS[o.outfit]?.paint ? 'bare'
  : o.bottomSet ? o.bottom : OUTFITS[o.outfit]?.pants ? 'pants' : o.bottom);
for (const [k, label] of Object.entries(BOTTOMS)) {
  button($('bottom'), { label, onClick: () => villager.set({ bottom: k, bottomSet: true }), isOn: () => bottomNow() === k });
}
// 모자는 하나만 쓴다 (다시 누르면 벗음)
for (const [k, h] of Object.entries(HATS)) {
  button($('acc'), { label: h.label, onClick: () => villager.set({ hat: o.hat === k ? 'none' : k }), isOn: () => o.hat === k });
}
for (const [k, label] of Object.entries(ACCESSORIES)) {
  button($('acc'), { label, onClick: () => villager.set({ [k]: !o[k] }), isOn: () => !!o[k] });
}
for (const b of document.querySelectorAll('[data-preset]')) {
  const p = PRESETS[b.dataset.preset];
  syncers.push(() => b.classList.toggle('on', Object.keys(p).every((k) => o[k] === p[k])));
  b.onclick = () => { villager.set(p); sync(); };
}

// ── 상단 바 ──
const sky = scene.background;
let white = false;
$('bg').onclick = () => {
  white = !white;
  scene.background = white ? new THREE.Color('#ffffff') : sky;
  ground.visible = !white;
  shadowCatcher.visible = white;
  $('bg').textContent = white ? '배경: 순백색' : '배경: 잔디';
};
$('outline').onclick = () => {
  toon = !toon;
  $('outline').textContent = `외곽선: ${toon ? 'ON' : 'OFF'}`;
  $('outline').classList.toggle('on', toon);
};
$('outline').classList.toggle('on', toon);
$('spin').onclick = () => {
  spin = !spin;
  $('spin').classList.toggle('on', spin);
};
$('glb').onclick = async () => {
  const btn = $('glb');
  btn.disabled = true;
  btn.textContent = '내보내는 중…';
  try {
    // 외곽선 껍질과 툰 재질은 화면 전용이므로 원래 3D 재질로 되돌린 상태로 내보냄
    syncToon(villager.root, false);
    const glb = await new GLTFExporter().parseAsync(villager.root, { binary: true });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
    a.download = `villager-${o.hair}.glb`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch (err) {
    console.error(err);
    alert('GLB 내보내기에 실패했어요. 콘솔을 확인해 주세요.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'GLB 내보내기';
  }
};
sync();

// 패널에 가려지지 않게 화면 중심을 패널 반대쪽으로 옮김
function resize() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const panel = $('panel').getBoundingClientRect();
  if (w > 760) camera.setViewOffset(w, h, (panel.width + 16) / 2, 0, w, h);
  else camera.setViewOffset(w, h, 0, panel.height / 2, w, h);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (spin) villager.root.rotation.y += dt * 0.6;
  villager.update(t, dt);
  mon.update(dt);
  syncToon(villager.root, toon);
  // 뛰어오르면 발밑 그림자가 작고 옅어짐
  const k = 1 - Math.min(0.6, villager.root.position.y * 2.5);
  contact.scale.setScalar(k);
  contact.material.opacity = k;
  controls.update();
  renderer.render(scene, camera);
});

// ── 외부 게임 로직에서 캐릭터를 다루는 전역 컨트롤러 ──
// CharacterApp.setAction('chop', () => 나무체력--, () => console.log('끝'))
window.CharacterApp = {
  villager,
  actions: { ...ACTION_LABELS, ...LIFE_ACTIONS, ...COMBAT_ACTIONS },
  equipment: Object.keys(EQUIPMENT),
  setAction(name, onHitCallback, onCompleteCallback) {
    villager.setAction(name, onHitCallback, onCompleteCallback);
  },
  setExpression(name) {
    if (!EXPRESSIONS[name]) throw new Error(`없는 표정: ${name}`);
    villager.setExpression(name);
  },
  equip(itemId) {
    if (!EQUIPMENT[itemId]) throw new Error(`없는 장비: ${itemId}`);
    villager.equip(itemId);
  },
  // 'boy' | 'girl' 같은 프리셋 이름, 또는 바꿀 값만 담은 객체 ({ hair: 'pony', glasses: true })
  setPreset(config) {
    const patch = typeof config === 'string' ? PRESETS[config] : config;
    if (!patch) throw new Error(`없는 프리셋: ${config}`);
    villager.set(patch);
    sync();
  },
};

// 개발 중 점검용
window.__show = { renderer, scene, camera, villager, mon, syncToon: (on) => syncToon(villager.root, on) };
