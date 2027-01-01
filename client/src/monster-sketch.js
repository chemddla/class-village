// 쪼렙 몬스터 시안 화면: 마을과 같은 툰 그림체로 하찮고 귀여운 몬스터 여러 마리를 나란히 세워 본다
import * as THREE from 'three';
import { fillGlowLamps, swayToon } from './materials.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createVillager, PRESETS } from './villager/villager.js';
import { canvasTexture } from './villager/textures.js';
import { syncToon } from './villager/toon.js';
import { angerMark, angerPulse } from './monsters/anger.js';
import { createNalgaekong } from './monsters/nalgaekong.js';
import { roundCanopy, trunkGeometry, canopyPerches, seasonLeaves } from './village.js';
import { eraserChunk, eraserSleeve } from './monsters/banjjok.js';
import { PINK, csm, bump, hBlink, catEars, catFace, catTail, makeHaak, HAAK_MOTIONS, HAAK_EYES } from './monsters/haaknyang.js';
import { makePigeon, GUGU_MOTIONS, STAND_Y, foldWings, waddle, gBlink, gease, gseg, poseSmoother } from './monsters/gugu.js';
import { makeChulBody, CHUL_MOTIONS } from './monsters/chul.js';
import { makeAegomBody, AEGOM_MOTIONS, AEGOM_LINE, AEGOM_BABY, POT_STYLES } from './monsters/aegom.js';
import { makeJjaek, JJAEK_MOTIONS, jReset, jStand } from './monsters/jjaek.js';
import { createDotori, DOTORI_MOTIONS } from './monsters/dotori.js';
import { createGosum, GOSUM_MOTIONS } from './monsters/gosum.js';
import { createBeoseot, BEOSEOT_MOTIONS } from './monsters/beoseot.js';
import { COMMON_MOTIONS } from './monsters/forestkit.js';
import { createIkki, IKKI_MOTIONS } from './monsters/ikki.js';
import { createGaeguri, GAEGURI_MOTIONS } from './monsters/gaeguri.js';
import { createBueong, BUEONG_MOTIONS } from './monsters/bueong.js';
import { createBandi, BANDI_MOTIONS } from './monsters/bandi.js';
import { createSaseum, SASEUM_MOTIONS } from './monsters/saseum.js';
import { createNeukdae, NEUKDAE_MOTIONS } from './monsters/neukdae.js';
import { createSomgeum, SOMGEUM_MOTIONS } from './monsters/somgeum.js';
import { createUreong, UREONG_MOTIONS } from './monsters/ureong.js';
import { createMulpul, MULPUL_MOTIONS } from './monsters/mulpul.js';
import { createGamul, GAMUL_MOTIONS } from './monsters/gamul.js';
import { createWaegari, WAEGARI_MOTIONS } from './monsters/waegari.js';
import { createMeok, MEOK_MOTIONS } from './monsters/meok.js';
import { createJangeo, JANGEO_MOTIONS } from './monsters/jangeo.js';
import { createGeobuk, GEOBUK_MOTIONS } from './monsters/geobuk.js';
import { createGeomi, GEOMI_MOTIONS } from './monsters/geomi.js';
import { createYeou, YEOU_MOTIONS } from './monsters/yeou.js';
import { createJeongal, JEONGAL_MOTIONS } from './monsters/jeongal.js';
import { createSeonin, SEONIN_MOTIONS } from './monsters/seonin.js';
import { createTtat, TTAT_MOTIONS } from './monsters/ttat.js';
import { createDomabaem, DOMABAEM_MOTIONS } from './monsters/domabaem.js';
import { createSapo, SAPO_MOTIONS } from './monsters/sapo.js';
import { createDoksuri, DOKSURI_MOTIONS } from './monsters/doksuri.js';
import { createSanyang, SANYANG_MOTIONS } from './monsters/sanyang.js';
import { createKobeura, KOBEURA_MOTIONS } from './monsters/kobeura.js';
import { createSoettong, SOETTONG_MOTIONS } from './monsters/soettong.js';
import { createJakal, JAKAL_MOTIONS } from './monsters/jakal.js';
import { createMira, MIRA_MOTIONS } from './monsters/mira.js';
import { createTokki, TOKKI_MOTIONS } from './monsters/tokki.js';
import { createBunpil, BUNPIL_MOTIONS } from './monsters/bunpil.js';
import { createAlpaka, ALPAKA_MOTIONS } from './monsters/alpaka.js';
import { createDambi, DAMBI_MOTIONS } from './monsters/dambi.js';
import { createPenggwin, PENGGWIN_MOTIONS } from './monsters/penggwin.js';
import { createBada, BADA_MOTIONS } from './monsters/bada.js';
import { createWonsung, WONSUNG_MOTIONS } from './monsters/wonsung.js';
import { createDurumi, DURUMI_MOTIONS } from './monsters/durumi.js';
import { createYakeu, YAKEU_MOTIONS } from './monsters/yakeu.js';
import { createPyobeom, PYOBEOM_MOTIONS } from './monsters/pyobeom.js';
import { createAgiyong, AGIYONG_MOTIONS } from './monsters/agiyong.js';
import { createSeorin, SEORIN_MOTIONS } from './monsters/seorin.js';
import { createGaemi, GAEMI_MOTIONS } from './monsters/gaemi.js';
import { createSphinx, SPHINX_MOTIONS } from './monsters/sphinx.js';
import { createParao, PARAO_MOTIONS } from './monsters/parao.js';
import { createJulja, JULJA_MOTIONS } from './monsters/julja.js';
import { createSorage, SORAGE_MOTIONS } from './monsters/sorage.js';
import { createSilo, SILO_MOTIONS } from './monsters/silo.js';
import { createIlgak, ILGAK_MOTIONS } from './monsters/ilgak.js';
import { createMaemeo, MAEMEO_MOTIONS } from './monsters/maemeo.js';
import { createOncheon, ONCHEON_MOTIONS } from './monsters/oncheon.js';
import { createYeonyong, YEONYONG_MOTIONS } from './monsters/yeonyong.js';
import { createTapeFx } from './monsters/tapefx.js';
import { createManyeon, MANYEON_MOTIONS } from './monsters/manyeon.js';
import { createAkeo, AKEO_MOTIONS } from './monsters/akeo.js';
import { createDukkeobi, DUKKEOBI_MOTIONS } from './monsters/dukkeobi.js';
import { createDog, DOG_MOTIONS, COATS } from './dog.js';
import { TRICKS } from './dog-tricks.js';
import { createRaidBoss } from './monsters/raidboss.js';
import { RAID_PATTERNS } from '../../shared/raid.js';
import { createMulgam, MULGAM_MOTIONS } from './monsters/mulgam.js';
import { createUdu, UDU_MOTIONS } from './monsters/udu.js';
import { createDaram, DARAM_MOTIONS } from './monsters/daram.js';
import { createEomgom, EOMGOM_MOTIONS } from './monsters/eomgom.js';
import { makeMagpie, caw, makeKkakkak, KKAK_MOTIONS, kReset, kPhase, kStand, kPuff, createKkakkak, KKAK_STATES } from './monsters/kkakkak.js';

const PI = Math.PI;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = canvasTexture('monsterBg', 4, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#bfe3f7');
  gr.addColorStop(0.65, '#e6f4fb');
  gr.addColorStop(1, '#fdf3e2');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});

const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
camera.position.set(0, 0.55, 3.6);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.28, 0);
controls.enableDamping = true;
controls.minDistance = 0.5;
controls.maxDistance = 6;
controls.maxPolarAngle = PI * 0.52;

scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 0.85));
const key = new THREE.DirectionalLight(0xfff1e0, 1.9);
key.position.set(-1.6, 2.6, 2.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -2, right: 2, top: 1.5, bottom: -1 });
key.shadow.radius = 5;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.01;
scene.add(key);
const fill = new THREE.DirectionalLight(0xffd2b0, 0.6);
fill.position.set(2.2, 0.9, 1.6);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xf4f8ff, 1.5);
rim.position.set(0.6, 1.8, -2.4);
scene.add(rim);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(4, 64).rotateX(-PI / 2),
  new THREE.MeshStandardMaterial({
    roughness: 1,
    map: canvasTexture('monsterGround', 512, 512, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, '#a9dc86');
      gr.addColorStop(0.75, '#9fd57d');
      gr.addColorStop(1, '#e6f4fb');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }),
  }),
);
ground.receiveShadow = true;
scene.add(ground);

// ── 부품 도우미 ──
const mat = (color, rough = 0.6) => new THREE.MeshStandardMaterial({ color, roughness: rough });
const BLACK = mat('#2b1d14', 0.3);
const WHITE = mat('#ffffff', 0.3);
const BLUSH = mat('#ff9fae', 0.8);

function mesh(geo, m, parent, name = '부품') {
  const o = new THREE.Mesh(geo, m);
  o.name = name;
  o.castShadow = true;
  parent.add(o);
  return o;
}
const ball = (r, n = 32) => new THREE.SphereGeometry(r, n, Math.round(n * 0.75));

// 점 눈(+반짝이) 두 개를 얼굴 앞쪽에 붙인다. 외곽선은 두르지 않는다
function dotEyes(parent, { x, y, z, r = 0.012, big = false }) {
  for (const s of [-1, 1]) {
    if (big) {
      const w = mesh(ball(r * 1.9), WHITE, parent, '눈');
      w.position.set(s * x, y, z);
      w.scale.z = 0.6;
      const p = mesh(ball(r * 0.8), BLACK, parent, '눈');
      p.position.set(s * x + s * r * 0.5, y - r * 0.4, z + r * 1.05); // 초점 없이 바깥으로 살짝 벌어진 멍한 눈
    } else {
      const e = mesh(ball(r), BLACK, parent, '눈');
      e.position.set(s * x, y, z);
      e.scale.set(1, 1.25, 0.6);
      const hl = mesh(ball(r * 0.35, 12), WHITE, parent, '눈');
      hl.position.set(s * x + r * 0.35, y + r * 0.45, z + r * 0.55);
    }
  }
}
function blush(parent, { x, y, z, r = 0.012 }) {
  for (const s of [-1, 1]) {
    const b = mesh(ball(r, 16), BLUSH, parent, '눈');
    b.position.set(s * x, y, z);
    b.scale.set(1.4, 0.7, 0.3);
  }
}
// 작은 입: 얇은 반원 고리
function smallMouth(parent, { y, z, r = 0.008, frown = false }) {
  const m = mesh(new THREE.TorusGeometry(r, r * 0.28, 8, 16, PI), BLACK, parent, '눈');
  m.position.set(0, y, z);
  m.rotation.z = frown ? 0 : PI;
  return m;
}

// ── 몬스터들 ──
const monsters = [];

// 1. 말랑콩: 슬라임. 통통 튀려다 늘 바닥에 철퍼덕
monsters.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const a = t * PI;
    const r = Math.sin(a) * 0.1 * (1 + 0.25 * (1 - t)); // 아래가 퍼진 물방울 모양
    pts.push(new THREE.Vector2(Math.max(r, 0.0001), -Math.cos(a) * 0.055 + 0.055));
  }
  pts[0].set(0.0001, 0);
  const goo = new THREE.MeshStandardMaterial({ color: '#8fe0b0', roughness: 0.25 });
  mesh(new THREE.LatheGeometry(pts, 40), goo, body, '몸');
  dotEyes(body, { x: 0.03, y: 0.06, z: 0.1, r: 0.011 });
  blush(body, { x: 0.06, y: 0.045, z: 0.092, r: 0.01 });
  smallMouth(body, { y: 0.043, z: 0.107, r: 0.006 });
  const drop = mesh(ball(0.012, 16), mat('#bfe8ff', 0.2), body, '땀');
  drop.position.set(0.075, 0.095, 0.03);
  drop.scale.set(0.8, 1.3, 0.8);
  return {
    g, name: '말랑콩', desc: '튀어 오르려다 늘 실패하는 슬라임',
    update(t) {
      const p = (t * 1.6) % 1;
      const hop = Math.max(0, Math.sin(p * PI * 2)) * 0.02; // 고작 2cm 뜀
      const sq = 1 + Math.sin(p * PI * 2 + PI / 2) * 0.12;
      body.position.y = hop;
      body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      drop.position.y = 0.095 + Math.sin(t * 5) * 0.004;
    },
  };
});

// 2. 먼지톨: 교실 구석 먼지뭉치. 눈이 멍하고 가끔 재채기로 털이 날림
monsters.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.085;
  g.add(body);
  const fluff = mat('#a7a3a8', 1);
  mesh(ball(0.07), fluff, body, '몸');
  const rnd = (i) => (Math.sin(i * 127.1) * 43758.5453) % 1;
  const tufts = [];
  for (let i = 0; i < 34; i++) {
    const u = Math.abs(rnd(i)), v = Math.abs(rnd(i + 50));
    const th = Math.acos(1 - 2 * u), ph = v * PI * 2;
    const d = new THREE.Vector3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
    if (d.z > 0.55 && d.y > -0.4 && d.y < 0.5) continue; // 얼굴 자리는 비워 둠
    const t = mesh(ball(0.02 + Math.abs(rnd(i + 99)) * 0.018, 12), fluff, body, '털');
    t.position.copy(d.multiplyScalar(0.066));
    tufts.push(t);
  }
  dotEyes(body, { x: 0.024, y: 0.008, z: 0.064, r: 0.009, big: true });
  smallMouth(body, { y: -0.02, z: 0.069, r: 0.005, frown: true });
  for (const s of [-1, 1]) { // 이쑤시개 같은 다리
    const leg = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 8), BLACK, g, '다리');
    leg.position.set(s * 0.025, 0.015, 0);
    const foot = mesh(ball(0.009, 12), BLACK, g, '발');
    foot.position.set(s * 0.025, 0.004, 0.006);
    foot.scale.set(1, 0.6, 1.5);
  }
  return {
    g, name: '먼지톨', desc: '교실 구석 먼지뭉치, 재채기하면 털이 빠짐',
    update(t) {
      const c = t % 3.2;
      const sneeze = c > 2.6 ? Math.sin((c - 2.6) / 0.6 * PI) : 0;
      body.rotation.z = Math.sin(t * 2.2) * 0.12 * (1 - sneeze);
      body.rotation.x = -sneeze * 0.35;
      body.scale.setScalar(1 + sneeze * 0.12);
      tufts.forEach((tf, i) => tf.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.06 + sneeze * 0.25));
    },
  };
});

// 3. 꼬마송이: 갓이 너무 커서 자꾸 앞으로 고꾸라질 뻔하는 버섯
monsters.push(() => {
  const g = new THREE.Group();
  const pivot = new THREE.Group();
  g.add(pivot);
  const stemPts = [[0.03, 0], [0.036, 0.01], [0.037, 0.04], [0.032, 0.07], [0.0001, 0.075]].map(([r, y]) => new THREE.Vector2(r, y));
  mesh(new THREE.LatheGeometry(stemPts, 32), mat('#fbeed6', 0.8), pivot, '몸');
  dotEyes(pivot, { x: 0.014, y: 0.038, z: 0.034, r: 0.007 });
  blush(pivot, { x: 0.026, y: 0.028, z: 0.03, r: 0.007 });
  smallMouth(pivot, { y: 0.027, z: 0.0365, r: 0.004 });
  const cap = new THREE.Group();
  cap.position.y = 0.068;
  pivot.add(cap);
  const capGeo = new THREE.SphereGeometry(0.09, 40, 24, 0, PI * 2, 0, PI * 0.5).scale(1, 0.72, 1);
  mesh(capGeo, mat('#ef6a5a', 0.55), cap, '갓');
  mesh(new THREE.CircleGeometry(0.09, 40).rotateX(PI / 2), mat('#f6d9bd', 0.9), cap, '갓밑').userData.noOutline = true;
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, el = i === 0 ? PI / 2 : 0.55 + (i % 3) * 0.28;
    const d = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el) * 0.72, Math.sin(a) * Math.cos(el));
    const s = mesh(ball(0.014, 12), WHITE, cap, '점');
    s.position.copy(d.multiplyScalar(0.09));
    s.scale.set(1, 0.55, 1);
    s.lookAt(s.position.clone().multiplyScalar(2).add(cap.getWorldPosition(new THREE.Vector3())));
  }
  return {
    g, name: '꼬마송이', desc: '갓이 너무 무거워서 맨날 휘청',
    update(t) {
      const c = t % 2.4;
      const fall = c < 1.5 ? Math.pow(c / 1.5, 2.2) : Math.max(0, 1 - (c - 1.5) / 0.25);
      pivot.rotation.x = fall * 0.42 - (c > 1.5 && c < 1.9 ? Math.sin((c - 1.5) / 0.4 * PI) * 0.12 : 0);
      cap.rotation.z = Math.sin(t * 3) * 0.04;
    },
  };
});

// 4. 싹감자: 머리에 싹이 난 감자. 짧은 팔로 만세를 하지만 팔이 안 보일 만큼 짧음
monsters.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.07;
  g.add(body);
  const geo = ball(0.07, 40).scale(1, 1.12, 0.92);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.06 * Math.sin(v.x * 60 + 1) * Math.sin(v.y * 47) + 0.04 * Math.sin(v.z * 70 + v.y * 30);
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  geo.computeVertexNormals();
  mesh(geo, mat('#c99a5e', 0.9), body, '몸');
  for (const [x, y, z] of [[-0.04, 0.035, 0.045], [0.045, -0.03, 0.045], [-0.02, -0.05, 0.05]]) {
    const d = mesh(ball(0.006, 10), mat('#8d6538', 1), body, '눈'); // 감자 눈(움푹 점)
    d.position.set(x, y, z);
  }
  dotEyes(body, { x: 0.02, y: 0.012, z: 0.062, r: 0.008 });
  blush(body, { x: 0.038, y: -0.004, z: 0.057, r: 0.008 });
  smallMouth(body, { y: -0.005, z: 0.066, r: 0.005 });
  const sprout = new THREE.Group();
  sprout.position.y = 0.075;
  body.add(sprout);
  const green = mat('#7ccf5b', 0.6);
  mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.03, 8).translate(0, 0.015, 0), green, sprout, '싹줄기');
  const leaves = [];
  for (const s of [-1, 1]) {
    const lf = mesh(ball(0.014, 16).scale(1.6, 0.35, 0.9).translate(s * 0.02, 0, 0), green, sprout, '잎');
    lf.position.y = 0.03;
    leaves.push(lf);
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const a = mesh(ball(0.011, 12).scale(1, 1.4, 1).translate(0, 0.01, 0), mat('#c99a5e', 0.9), body, '팔');
    a.position.set(s * 0.068, -0.01, 0.005);
    arms.push([a, s]);
  }
  return {
    g, name: '싹감자', desc: '팔이 너무 짧아 만세도 티가 안 남',
    update(t) {
      sprout.rotation.z = Math.sin(t * 4) * 0.25;
      leaves.forEach((l, i) => (l.rotation.z = Math.sin(t * 4 + i * PI) * 0.15));
      const cheer = (Math.sin(t * 2.5) + 1) / 2;
      arms.forEach(([a, s]) => (a.rotation.z = -s * (0.2 + cheer * 1.2)));
      body.position.y = 0.07 + Math.abs(Math.sin(t * 2.5)) * 0.006;
    },
  };
});

// 5. 지우개벌레: 지우개 가루가 뭉쳐 생긴 애벌레. 자벌레처럼 꼬물꼬물 기어감
monsters.push(() => {
  const g = new THREE.Group();
  const colors = ['#ffb3c1', '#ffc4cf', '#ffb3c1', '#ffc4cf'];
  const segs = [];
  for (let i = 0; i < 4; i++) {
    const r = 0.03 - i * 0.003;
    const s = mesh(new RoundedBoxGeometry(r * 2, r * 1.7, r * 1.9, 3, r * 0.6), mat(colors[i], 0.95), g, '마디');
    segs.push([s, r]);
  }
  const head = segs[0][0];
  dotEyes(head, { x: 0.012, y: 0.006, z: 0.0285, r: 0.006 });
  blush(head, { x: 0.022, y: -0.005, z: 0.026, r: 0.006 });
  smallMouth(head, { y: -0.006, z: 0.029, r: 0.0035 });
  for (const s of [-1, 1]) {
    const an = mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.02, 6).translate(0, 0.01, 0), BLACK, head, '더듬이');
    an.position.set(s * 0.01, 0.022, 0);
    an.rotation.z = -s * 0.35;
    const tip = mesh(ball(0.004, 10), BLACK, an, '눈');
    tip.position.y = 0.021;
  }
  g.rotation.y = 0.9; // 옆모습이 보이게 비스듬히
  return {
    g, name: '지우개벌레', desc: '지우개 가루가 뭉쳐 생김, 엄청 느림',
    update(t) {
      const w = t * 3;
      segs.forEach(([s, r], i) => {
        const hump = Math.max(0, Math.sin(w - i * 0.9)) * 0.018;
        s.position.set(0, r * 0.85 + hump, 0.045 - i * 0.046 + Math.sin(w - i * 0.9) * 0.004);
        s.rotation.x = Math.cos(w - i * 0.9) * 0.18;
      });
    },
  };
});

// 6. 날개콩: 노란 솜뭉치 새. 날개를 열심히 파닥이지만 1cm밖에 못 뜸
monsters.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const yellow = mat('#ffe07a', 0.85);
  mesh(ball(0.065, 40).scale(1, 0.95, 1).translate(0, 0.062, 0), yellow, body, '몸');
  const tuft = mesh(ball(0.012, 12).scale(0.6, 1.4, 0.6), yellow, body, '머리털');
  tuft.position.set(0, 0.128, 0.005);
  tuft.rotation.z = 0.3;
  dotEyes(body, { x: 0.022, y: 0.075, z: 0.058, r: 0.008 });
  blush(body, { x: 0.042, y: 0.058, z: 0.05, r: 0.009 });
  const beak = mesh(new THREE.ConeGeometry(0.009, 0.014, 12).rotateX(PI / 2), mat('#ff9d3c', 0.6), body, '부리');
  beak.position.set(0, 0.062, 0.066);
  const wings = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group();
    piv.position.set(s * 0.06, 0.07, 0);
    body.add(piv);
    const w = mesh(ball(0.02, 16).scale(0.5, 1, 0.8).translate(s * 0.008, -0.016, 0), yellow, piv, '날개');
    wings.push([piv, s, w]);
  }
  for (const s of [-1, 1]) {
    const f = mesh(ball(0.008, 10).scale(1.3, 0.5, 1.6), mat('#ff9d3c', 0.6), g, '발');
    f.position.set(s * 0.02, 0.004, 0.012);
  }
  return {
    g, name: '날개콩', desc: '열심히 파닥여도 1cm밖에 못 뜸',
    update(t) {
      const c = t % 2.6;
      const fly = c < 1.6 ? Math.sin((c / 1.6) * PI) : 0;
      body.position.y = fly * 0.012;
      const flap = c < 1.6 ? Math.sin(t * 40) : Math.sin(t * 3) * 0.2;
      wings.forEach(([p, s]) => (p.rotation.z = s * (0.3 + flap * 0.7)));
      body.rotation.z = c > 1.6 ? Math.sin((c - 1.6) * 12) * 0.06 * (2.6 - c) : 0;
    },
  };
});

// ── 필기도구 몬스터 (monsters.html?set=stationery) ──
const stationery = [];

// 1. 몽당연필: 너무 깎여서 엄지만 해진 연필. 지우개 쪽으로 서서 뒤뚱뒤뚱, 가끔 깎이는 꿈에 뱅글
stationery.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  // 육각 기둥: 평평한 면이 앞을 보도록 30도 돌림
  const part = (r1, r2, h, y, m, name, n = 6) =>
    mesh(new THREE.CylinderGeometry(r1, r2, h, n).rotateY(n === 6 ? PI / 6 : 0).translate(0, y + h / 2, 0), m, body, name);
  part(0.036, 0.036, 0.02, 0, mat('#ff9fb0', 0.95), '지우개', 24);
  part(0.04, 0.04, 0.014, 0.02, mat('#c9ccd3', 0.35), '쇠테', 24);
  part(0.04, 0.04, 0.06, 0.034, mat('#ffd23f', 0.6), '몸');
  part(0.008, 0.04, 0.035, 0.094, mat('#f3d2a2', 0.9), '나무');
  part(0.003, 0.008, 0.007, 0.129, mat('#4a4a52', 0.5), '심', 12); // 뭉툭하게 닳은 심
  dotEyes(body, { x: 0.013, y: 0.07, z: 0.035, r: 0.007 });
  blush(body, { x: 0.021, y: 0.058, z: 0.033, r: 0.006 });
  smallMouth(body, { y: 0.057, z: 0.036, r: 0.004 });
  return {
    g, name: '몽당연필', desc: '너무 깎여서 키가 엄지만 함',
    update(t) {
      const c = t % 3.2;
      if (c < 2.2) {
        body.position.y = Math.abs(Math.sin(t * 6)) * 0.006;
        body.rotation.set(0, 0, Math.sin(t * 6) * 0.12);
      } else {
        const k = (c - 2.2) / 1; // 연필깎이에 들어간 듯 한 바퀴 뱅글
        body.position.y = 0;
        body.rotation.set(0, k * k * (3 - 2 * k) * PI * 2, Math.sin(k * PI * 3) * 0.08);
      }
    },
  };
});

// 2. 닳은지우개: 열심히 문지르는데 닳는 건 자기 자신. 문지를수록 지우개 가루가 쌓임
stationery.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  mesh(new RoundedBoxGeometry(0.11, 0.055, 0.065, 3, 0.012).translate(0, 0.0275, 0), mat('#f4f1ea', 0.95), body, '몸');
  mesh(new RoundedBoxGeometry(0.06, 0.059, 0.069, 3, 0.006).translate(0.028, 0.0295, 0), mat('#3d8fe0', 0.7), body, '종이');
  const face = new THREE.Group();
  face.position.x = -0.03; // 종이 띠 밖으로 나온 하얀 쪽에 얼굴
  body.add(face);
  dotEyes(face, { x: 0.01, y: 0.033, z: 0.033, r: 0.006 });
  blush(face, { x: 0.018, y: 0.022, z: 0.032, r: 0.005 });
  smallMouth(face, { y: 0.021, z: 0.0335, r: 0.0035 });
  const crumbs = [];
  for (let i = 0; i < 5; i++) {
    const cr = mesh(ball(0.006 + (i % 2) * 0.003, 10).scale(1.6, 0.7, 1), mat('#d9cfc4', 1), g, '가루');
    cr.position.set(-0.075 - i * 0.008, 0.003, 0.02 - i * 0.011);
    crumbs.push(cr);
  }
  return {
    g, name: '닳은지우개', desc: '문지를수록 자기만 닳음',
    update(t) {
      const rub = Math.sin(t * 7);
      body.position.x = rub * 0.015;
      body.rotation.y = rub * 0.05;
      const pile = (t % 5) / 5; // 가루가 점점 쌓였다가 (누가 치워서) 사라짐
      crumbs.forEach((cr, i) => cr.scale.setScalar(Math.max(0.001, Math.min(1, pile * 5 - i))));
    },
  };
});

// 3. 똑딱이(볼펜): 할 줄 아는 건 똑딱뿐. 똑! 할 때마다 볼펜심이 나와 키가 살짝 커짐. 몸은 makeTtok, 동작은 TTOK 에서 골라 씀
function makeTtok() {
  const g = new THREE.Group();
  const root = new THREE.Group(); // 동작이 통째로 옮기는 자리 (g 는 배치가 씀)
  g.add(root);
  const tilt = new THREE.Group(); // 뾰족한 촉 끝(원점)을 축으로 기울임
  root.add(tilt);
  const body = new THREE.Group();
  tilt.add(body);
  const NAVY = mat('#2f4a7a', 0.7);
  const SILVER = mat('#c9ccd3', 0.35);
  const R = 0.0145; // 몸통 반지름 (볼펜처럼 가늘게)
  const cyl = (r1, r2, h, y, m, name) => mesh(new THREE.CylinderGeometry(r1, r2, h, 24).translate(0, y + h / 2, 0), m, body, name);
  // 아래로 갈수록 좁아지는 몸: 위쪽은 몸통에 매끄럽게 붙고(기울기 0) 아래는 촉으로 이어지는 곡선
  const lathe = (y0, y1, r0, r1, curve, m, name) => {
    const pts = [];
    for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(new THREE.Vector2(r0 + (r1 - r0) * curve(u), y0 + (y1 - y0) * u)); }
    return mesh(new THREE.LatheGeometry(pts, 24), m, body, name);
  };
  lathe(0, 0.012, 0.0012, 0.0045, (u) => u, SILVER, '촉');
  lathe(0.012, 0.052, 0.0045, R, (u) => Math.sin((u * PI) / 2), NAVY, '손잡이');
  cyl(R, R, 0.073, 0.052, mat('#7cc3f0', 0.4), '몸');
  cyl(R + 0.0008, R + 0.0008, 0.012, 0.125, NAVY, '머리');
  const KNOB = 0.133;
  // 머리 꼭대기 심 넣는 구멍 (평소엔 꼭지에 가려 안 보이고, 꼭지를 열면 보임)
  const hole = mesh(new THREE.CircleGeometry(0.0034, 16).rotateX(-PI / 2).translate(0, 0.1372, 0), mat('#15151a', 0.9), body, '구멍');
  hole.userData.noOutline = true;
  const knob = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 16).translate(0, 0.01, 0), NAVY, body, '똑딱이');
  mesh(new RoundedBoxGeometry(0.006, 0.06, 0.005, 2, 0.002).translate(0, 0.1, -(R + 0.0025)), SILVER, body, '클립');
  const nib = mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 0.007, 8).translate(0, -0.0035, 0), mat('#3a3a40', 0.4), body, '볼펜심');
  nib.position.y = 0.002;
  // 눈·볼은 몸에 그린 것처럼: 타원을 몸통 곡면에 감아 붙임 (튀어나오지 않음)
  const decal = (rx, ry, ang, y, color, lift) => {
    const geo = new THREE.CircleGeometry(1, 24);
    const p = geo.attributes.position, rs = R + lift;
    for (let i = 0; i < p.count; i++) {
      const a = ang + (p.getX(i) * rx) / rs;
      p.setXYZ(i, Math.sin(a) * rs, y + p.getY(i) * ry, Math.cos(a) * rs);
    }
    geo.computeVertexNormals();
    return mesh(geo, mat(color, 0.6), body, '눈');
  };
  for (const s of [-1, 1]) {
    decal(0.0042, 0.0055, s * 0.42, 0.097, '#2a2a2e', 0.0003);
    decal(0.0013, 0.0013, s * 0.42 + 0.1, 0.0992, '#ffffff', 0.0004); // 눈 반짝
    decal(0.0048, 0.0026, s * 0.8, 0.0875, '#f6a3b4', 0.0003);
  }
  const smile = smallMouth(body, { y: 0.086, z: 0.0148, r: 0.003 });
  const frown = smallMouth(body, { y: 0.083, z: 0.0148, r: 0.003, frown: true });
  const sweat = mesh(ball(0.0035, 12).scale(0.8, 1.3, 0.8), mat('#bfe8ff', 0.2), body, '땀');
  sweat.position.set(0.0145, 0.11, 0.008);
  // 윤곽선 두께를 부품 크기와 상관없이 모두 같게 (긴 몸통만 굵고 촉·꼭지·클립은 가늘어 들쭉날쭉했음)
  body.traverse((o) => { if (o.isMesh) o.userData.outlineWidth = 0.0018; });
  const P = {
    g, root, tilt, body, knob,
    reset() { // 매 프레임 처음 자세에서 시작
      for (const o of [root, tilt, body]) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); }
      knob.position.set(0, KNOB, 0);
      knob.rotation.set(0, 0, 0);
      P.nib(0);
      P.sad(false);
      sweat.visible = false;
    },
    press(k) { knob.position.y = KNOB - k * 0.008; }, // 1 = 끝까지 눌림, 음수면 튀어나옴
    nib(k) { // 0 = 쏙 들어감, 1 = 다 나옴. 심이 나온 만큼 몸을 들어 심 끝이 땅에 닿게
      nib.scale.y = Math.max(0.001, k);
      body.position.y = k * 0.005;
    },
    lean(ax, az = 0) { // 촉 끝을 축으로 기울임. 기운 만큼 몸 두께로 들어 땅에 안 묻히게
      tilt.rotation.set(ax, 0, az);
      root.position.y = Math.max(root.position.y, Math.max(Math.abs(Math.sin(ax)), Math.abs(Math.sin(az))) * R);
    },
    sad(on) { smile.visible = !on; frown.visible = on; },
    drip(t) {
      sweat.visible = true;
      sweat.position.y = 0.11 - ((t * 0.6) % 1) * 0.02;
    },
  };
  P.reset();
  return P;
}
// a 초에 똑! 누름 (0.12초 동안 눌렸다 올라옴)
const tap = (c, a) => (c > a && c < a + 0.12 ? Math.sin(((c - a) / 0.12) * PI) : 0);
// a 초에 나오기 시작해 b 초에 들어가는 심 (0.06초 만에 툭)
const nibOut = (c, a, b) => Math.min(1, Math.max(0, (c - a) / 0.06)) * (1 - Math.min(1, Math.max(0, (c - b) / 0.06)));
const TTOK = [
  { name: '똑딱', desc: '대기: 촉으로 서서 휘청휘청, 가끔 똑! 딱!', fn(P, t) {
    const c = t % 6;
    P.lean(Math.sin(t * 1.7) * 0.05, Math.sin(t * 2.3) * 0.07); // 뾰족한 촉으로 서 있느라 늘 휘청
    P.press(tap(c, 3) + tap(c, 3.8));
    P.nib(nibOut(c, 3.03, 3.83));
    if (c > 3.1 && c < 3.8) P.body.scale.y = 1 + Math.sin(((c - 3.1) / 0.7) * PI) * 0.02; // 심 나오면 뿌듯
  } },
  { name: '콩콩 걷기', desc: '촉으로 콩콩, 땅에 닿을 때마다 똑딱', fn(P, t) {
    const c = t % 3.2, ph = (c / 0.4) % 1, n = Math.floor(c / 0.4);
    P.root.position.x = Math.sin((c / 3.2) * PI * 2) * 0.035;
    P.root.rotation.y = Math.cos((c / 3.2) * PI * 2) * 0.6; // 가는 쪽으로 몸을 틂
    P.root.position.y = Math.sin(ph * PI) * 0.018;
    P.lean(0.08, Math.sin(ph * PI * 2) * 0.12);
    P.press(ph < 0.3 ? Math.sin((ph / 0.3) * PI) : 0); // 내려앉는 힘에 똑
    const f = Math.min(1, (ph * 0.4) / 0.06); // 심이 툭 튀지 않게 0.06초에 걸쳐
    P.nib(n % 2 ? f : 1 - f);
  } },
  { name: '화들짝', desc: '놀라면 꼭지가 튀어나오고 심이 쑥', fn(P, t) {
    const c = t % 2.8;
    const sq = bump(c, 0.42, 0.6); // 움찔
    P.body.scale.set(1 + sq * 0.05, 1 - sq * 0.08, 1 + sq * 0.05);
    if (c > 0.6 && c < 1.05) {
      const j = Math.sin(((c - 0.6) / 0.45) * PI);
      P.root.position.y = j * 0.05;
      P.body.scale.set(1 - j * 0.05, 1 + j * 0.1, 1 - j * 0.05);
    }
    if (c > 0.6 && c < 2.1) {
      const pop = c < 0.7 ? (c - 0.6) / 0.1 : c < 1.7 ? 1 : 1 - ease((c - 1.7) / 0.4); // 튀어나왔다가 스르르 들어감
      P.press(-2.2 * pop + Math.sin(t * 40) * 0.2 * pop);
      P.sad(true);
      P.drip(t);
    }
    P.nib(nibOut(c, 0.6, 2.1));
    if (c > 1.05 && c < 2.1) P.lean(0, Math.sin(t * 22) * 0.04 * clamp01((c - 1.05) / 0.1) * clamp01((2.1 - c) / 0.15)); // 바들바들
  } },
  { name: '콕 찌르기', desc: '공격: 똑! 심을 꺼내 눕듯이 앞으로 콕', fn(P, t) {
    const c = t % 2.4;
    let ax = 0, z = 0;
    if (c > 0.3 && c < 0.7) ax = -1.15 * ease((c - 0.3) / 0.4); // 뒤로 젖혀 촉이 앞을 보게
    else if (c >= 0.7 && c < 0.82) { ax = -1.15; z = 0.05 * ((c - 0.7) / 0.12); } // 콕!
    else if (c >= 0.82 && c < 1.1) { ax = -1.15; z = 0.05; }
    else if (c >= 1.1 && c < 1.6) { const k = ease((c - 1.1) / 0.5); ax = -1.15 * (1 - k); z = 0.05 * (1 - k); }
    P.root.position.z = z;
    P.lean(ax + Math.sin(t * 50) * 0.03 * bump(c, 0.82, 1.1));
    P.press(tap(c, 0.1) + tap(c, 1.8));
    P.nib(nibOut(c, 0.13, 1.83));
    P.sad(c > 0.4 && c < 1.2); // 힘주느라 입꼬리 내림
  } },
  { name: '아야', desc: '맞으면 납작 → 꼭지가 퐁 빠져 날았다 다시 쏙', fn(P, t) {
    const c = t % 2.2;
    const hit = c < 0.12 ? c / 0.12 : Math.max(0, 1 - (c - 0.12) / 0.35);
    P.body.scale.set(1 + hit * 0.12, 1 - hit * 0.2, 1 + hit * 0.12);
    P.root.position.z = -0.015 * Math.min(1, c / 0.12) * (c < 0.6 ? 1 : Math.max(0, 1 - (c - 0.6) / 0.4));
    P.lean(-0.25 * hit + (c > 0.12 && c < 1.2 ? Math.sin((c - 0.12) * 14) * 0.08 * (1 - (c - 0.12) / 1.08) : 0));
    if (c > 0.05 && c < 0.85) { // 머리 위로 퐁 날았다가 빙글 돌며 제자리로
      const k = (c - 0.05) / 0.8;
      P.knob.position.y += Math.sin(k * PI) * 0.1;
      P.knob.rotation.x = k * PI * 2;
    }
    if (c < 1.2) { P.sad(true); P.drip(t); }
  } },
  { name: '비틀 꽈당', desc: '쓰러질 때: 촉 끝에서 비틀비틀 꽈당, 그 바람에 똑', fn(P, t) {
    const c = t % 3.6;
    const wob = c < 0.8 ? Math.sin((c / 0.8) * PI * 5) * 0.15 * (c / 0.8) : 0; // 0.8초에 딱 0 이 되게 (꽈당으로 툭 끊기지 않게)
    const fall = c < 0.8 ? 0 : c < 1.1 ? ease((c - 0.8) / 0.3) : c < 3 ? 1 : 1 - ease(Math.min(1, (c - 3) / 0.4));
    if (c > 1.1 && c < 1.3) P.root.position.y = Math.sin(((c - 1.1) / 0.2) * PI) * 0.008; // 눕고 한 번 통
    P.lean(0, wob + (fall * PI) / 2);
    P.press(tap(c, 1.08)); // 꽈당 하는 순간 똑
    P.nib(nibOut(c, 1.11, 3));
    if (c > 0.8 && c < 3) P.sad(true);
  } },
  { name: '낙서', desc: '똑! 심을 꺼내 바닥에 용수철 낙서',
    setup(P) { // 바닥에 남는 볼펜 자국 (배치 자리 g 에 둠: 몸이 움직여도 자국은 그대로)
      const path = (u) => { const a = u * PI * 10; return new THREE.Vector3(-0.05 + u * 0.1 - Math.sin(a) * 0.012, 0, Math.cos(a) * 0.012 - 0.012); };
      return { path, ...crayonLine(P.g, path, { N: 400, W: 0.0014, color: '#2f4a7a' }) };
    },
    fn(P, t, S) {
      const c = t % 6, start = S.path(0);
      let u = 0;
      if (c < 0.4) { // 낙서 시작할 자리로 폴짝
        const k = ease(c / 0.4);
        P.root.position.lerpVectors(new THREE.Vector3(), start, k);
        P.root.position.y = Math.sin(k * PI) * 0.02;
      } else if (c < 4.6) {
        u = c < 0.8 ? 0 : Math.min(1, (c - 0.8) / 3.4);
        P.root.position.copy(S.path(u));
        const e = ease(clamp01((c - 0.4) / 0.3)) * (1 - ease(clamp01((c - 4.25) / 0.3))); // 숙였다가 다 그리면 스르르 바로 섬
        P.lean(e * (0.3 + Math.sin(t * 9) * 0.04), e * Math.sin(t * 7) * 0.05); // 앞으로 숙여 끄적끄적
      } else if (c < 5.6) { // 다 그리고 뿌듯하게 똑, 폴짝, 두리번
        u = 1;
        P.root.position.copy(S.path(1));
        P.root.position.y = c < 4.9 ? Math.sin(((c - 4.6) / 0.3) * PI) * 0.015 : 0;
        P.root.rotation.y = Math.sin(((c - 4.6) / 1.0) * PI * 2) * 0.6;
      } else { // 처음 자리로 폴짝 (다음 바퀴가 그 자리에서 이어지게)
        u = 1;
        const k = ease((c - 5.6) / 0.4);
        P.root.position.lerpVectors(S.path(1), new THREE.Vector3(), k);
        P.root.position.y = Math.sin(k * PI) * 0.02;
      }
      P.press(tap(c, 0.45) + tap(c, 4.6));
      P.nib(nibOut(c, 0.48, 4.63));
      S.line.geometry.setDrawRange(0, Math.floor(u * S.N) * 6); // 촉이 지나간 데까지만 그어짐
    } },
  { name: '똑딱 연타', desc: '긴장하면 똑딱똑딱 멈추질 못함 → 휴', fn(P, t) {
    const c = t % 4;
    if (c > 0.3 && c < 2.38) { // 0.13초씩 16번: 마지막엔 심이 들어간 채로 끝남
      const k = (c - 0.3) / 0.13, f = Math.min(1, (k % 1) / 0.4);
      P.press(Math.sin((k % 1) * PI));
      P.nib(Math.floor(k) % 2 ? 1 - f : f);
      const e = clamp01((c - 0.3) / 0.1) * clamp01((2.38 - c) / 0.1);
      P.lean(e * Math.sin(t * 31) * 0.03, e * Math.sin(t * 27) * 0.04);
      P.sad(true);
      P.drip(t);
    } else if (c >= 2.4 && c < 3.4) { // 휴~ 하고 푹 꺼짐
      const k = Math.sin((c - 2.4) * PI);
      P.body.scale.set(1 + k * 0.04, 1 - k * 0.06, 1 + k * 0.04);
      P.lean(k * 0.15);
    }
  } },
  { name: '심 갈아 끼우기', desc: '똑! 똑! 심이 안 나옴 → 꼭지 열고 샤프심 쏙 → 똑!',
    setup(P) { // 새 샤프심 (몸에 붙여 몸 따라 움직임, 머리 속으로 들어가면 몸에 가려짐)
      const lead = mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 0.07, 8).translate(0, 0.035, 0), mat('#4a4a52', 0.5), P.body, '샤프심');
      lead.userData.outlineWidth = 0.0018;
      return { lead };
    },
    fn(P, t, S) {
      const c = t % 5;
      // 1) 똑! 똑! 똑! 눌러도 심이 안 나와서 갸웃 (마지막 똑은 4번에서)
      P.press(tap(c, 0.2) + tap(c, 0.5) + tap(c, 0.8) + tap(c, 3.3));
      const tiltZ = 0.18 * ease(clamp01((c - 0.3) / 0.4)) * (1 - ease(clamp01((c - 1.2) / 0.3))); // 갸웃
      const lookUp = -0.12 * ease(clamp01((c - 1.5) / 0.3)) * (1 - ease(clamp01((c - 2.6) / 0.3))); // 둥실 뜬 심을 올려다봄
      P.lean(lookUp, tiltZ);
      if (c > 0.9 && c < 1.3) { P.sad(true); P.drip(t); }
      // 2) 꼭지를 퐁 열어 옆으로 젖힘 → 다 넣고 다시 닫음
      const open = c < 1.3 ? 0 : c < 1.5 ? ease((c - 1.3) / 0.2) : c < 2.8 ? 1 : c < 3.1 ? 1 - ease((c - 2.8) / 0.3) : 0;
      P.knob.position.x += open * 0.016;
      P.knob.position.y += open * 0.012;
      P.knob.rotation.z = -open * 1.3;
      // 3) 새 샤프심이 머리 위에 둥실 → 구멍으로 쏙
      S.lead.visible = c > 1.5 && c < 2.8;
      if (S.lead.visible) {
        const appear = Math.min(1, (c - 1.5) / 0.15);
        const down = c < 2.0 ? 0 : ease(Math.min(1, (c - 2.0) / 0.7));
        S.lead.position.set(0, 0.165 - down * 0.098 + (1 - down) * Math.sin(t * 6) * 0.003, 0);
        S.lead.scale.set(appear, appear, appear);
      }
      // 4) 닫고 똑! 심이 나오자 신나서 폴짝
      P.nib(nibOut(c, 3.33, 4.7));
      if (c > 3.45 && c < 3.85) P.root.position.y = Math.sin(((c - 3.45) / 0.4) * PI) * 0.025;
    } },
];
stationery.push(() => {
  const P = makeTtok();
  return { g: P.g, name: '똑딱이', desc: '할 줄 아는 건 똑딱뿐', update(t) { P.reset(); TTOK[0].fn(P, t); } };
});
const ttok = TTOK.map((m) => () => {
  const P = makeTtok();
  const S = m.setup?.(P);
  return { g: P.g, name: m.name, desc: m.desc, update(t) { P.reset(); m.fn(P, t, S); } };
});

// 4. 마른풀: 뚜껑을 잃어버려서 다 말라 버린 딱풀. 열심히 돌려 올려도 부서져 내려감
stationery.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const ORANGE = mat('#ff8a3d', 0.6);
  const cyl = (r, h, y, m, name) => mesh(new THREE.CylinderGeometry(r, r, h, 32).translate(0, y + h / 2, 0), m, body, name);
  const dial = cyl(0.033, 0.012, 0, ORANGE, '돌리개');
  cyl(0.035, 0.085, 0.012, mat('#fbfbf7', 0.5), '몸');
  cyl(0.0356, 0.034, 0.016, ORANGE, '상표');
  const glue = mesh(new THREE.CylinderGeometry(0.026, 0.027, 0.03, 24).translate(0, 0.095, 0), mat('#efe4b0', 1), body, '풀');
  dotEyes(body, { x: 0.012, y: 0.074, z: 0.034, r: 0.007 });
  smallMouth(body, { y: 0.061, z: 0.0355, r: 0.005, frown: true });
  const cap = mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.04, 32).rotateZ(PI / 2), ORANGE, g, '뚜껑'); // 저 멀리 굴러간 뚜껑
  cap.position.set(0.085, 0.037, -0.04);
  cap.rotation.y = 0.6;
  return {
    g, name: '마른풀', desc: '뚜껑 잃어버려서 다 말라 버림',
    update(t) {
      const c = t % 3;
      const up = c < 1.6 ? c / 1.6 : Math.max(0, 1 - (c - 1.6) / 0.15); // 천천히 올라왔다 툭 꺼짐
      glue.position.y = up * 0.02;
      dial.rotation.y = c < 1.6 ? c * 6 : 0;
      body.rotation.z = c > 1.6 && c < 2.2 ? Math.sin((c - 1.6) * 30) * 0.05 * (2.2 - c) : 0;
    },
  };
});

// 5. 포스트잇: 붙었다 하면 금방 떨어짐. 윗부분이 슬슬 말리다가 뒤로 벌러덩
stationery.push(() => {
  const g = new THREE.Group();
  const H = 0.1;
  const geo = new THREE.BoxGeometry(0.1, H, 0.005, 1, 16, 1).translate(0, H / 2, 0);
  const base = geo.attributes.position.array.slice();
  const note = mesh(geo, mat('#fff27a', 0.8), g, '몸');
  note.userData.outlineWidth = 0.002; // 얇은 종이라 외곽선도 얇게
  note.frustumCulled = false; // 매 프레임 모양이 바뀜
  const face = new THREE.Group();
  face.position.y = 0.05;
  g.add(face);
  dotEyes(face, { x: 0.018, y: 0.004, z: 0, r: 0.008 });
  blush(face, { x: 0.032, y: -0.008, z: -0.001, r: 0.007 });
  const mouth = smallMouth(face, { y: -0.012, z: 0.001, r: 0.005 });
  const curlZ = (u, curl) => -curl * u * u * 0.06; // 높이 u(0~1)에서 뒤로 말린 정도
  return {
    g, name: '포스트잇', desc: '붙었다 하면 금방 떨어짐',
    update(t) {
      const c = t % 4;
      const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
      const curl = c < 3.5 ? sm((c - 1.6) / 1) : 1 - sm((c - 3.5) / 0.3);
      const fall = c < 3.5 ? sm((c - 2.6) / 0.4) : 1 - sm((c - 3.5) / 0.3);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y0 = base[i * 3 + 1], u = y0 / H;
        p.setY(i, y0 - curl * u ** 4 * 0.02);
        p.setZ(i, base[i * 3 + 2] + curlZ(u, curl) + Math.sin(t * 8 + u * 4) * 0.003 * u * (1 - fall));
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
      face.position.z = 0.003 + curlZ(0.5, curl);
      mouth.rotation.z = fall > 0.3 ? 0 : PI; // 넘어질 땐 시무룩
      g.rotation.x = -fall * 1.45;
    },
  };
});

// 6. 연필밥: 연필 깎다 나온 부스러기. 할 줄 아는 건 데굴데굴 구르기뿐이라 늘 어지러움
stationery.push(() => {
  const g = new THREE.Group();
  const R = 0.06;
  const roll = new THREE.Group();
  roll.position.y = R;
  g.add(roll);
  const spin = new THREE.Group();
  roll.add(spin);
  const disc = new THREE.Group();
  disc.rotation.x = PI / 2; // 깔때기 모양이 앞을 보게 세움
  spin.add(disc);
  // 깔때기처럼 바깥이 앞으로 솟은 얇은 고리를 돌려 만들고, 가장자리만 주름지게
  const frill = (r0, r1, color, name) => {
    const y = (r, d) => r * 0.35 + d;
    const pts = [[r0, -0.003], [r1, -0.003], [r1, 0.003], [r0, 0.003], [r0, -0.003]].map(([r, d]) => new THREE.Vector2(r, y(r, d)));
    const geo = new THREE.LatheGeometry(pts, 64);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const f = Math.max(0, (Math.hypot(x, z) - 0.025) / 0.035);
      p.setY(i, p.getY(i) + Math.sin(Math.atan2(z, x) * 7) * 0.009 * f);
    }
    geo.computeVertexNormals();
    mesh(geo, mat(color, 0.9), disc, name);
  };
  frill(0.0005, 0.05, '#e9c48f', '나무');
  frill(0.05, R, '#e8504a', '색칠');
  dotEyes(spin, { x: 0.012, y: 0.006, z: 0.01, r: 0.006, big: true });
  smallMouth(spin, { y: -0.01, z: 0.008, r: 0.004, frown: true });
  return {
    g, name: '연필밥', desc: '구를 줄만 알아서 늘 어지러움',
    update(t) {
      const x = Math.sin(t * 1.3) * 0.06;
      roll.position.x = x;
      spin.rotation.z = -x / R; // 미끄러지지 않고 굴러감
      roll.rotation.y = Math.sin(t * 0.9) * 0.3;
    },
  };
});

// ── 들판 몬스터 (monsters.html?set=field) ──
const field = [];

// 1. 깍지모자: 도토리. 깍지가 너무 커서 자꾸 눈까지 흘러내림, 짧은 팔로 밀어 올림
field.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, a = t * PI;
    pts.push(new THREE.Vector2(Math.max(Math.sin(a) * 0.058 * (0.62 + 0.38 * t), 0.0001), (1 - Math.cos(a)) / 2 * 0.12));
  }
  const brown = mat('#c98a4b', 0.7);
  mesh(new THREE.LatheGeometry(pts, 40), brown, body, '몸');
  dotEyes(body, { x: 0.019, y: 0.064, z: 0.054, r: 0.008 });
  blush(body, { x: 0.036, y: 0.05, z: 0.047, r: 0.008 });
  smallMouth(body, { y: 0.049, z: 0.057, r: 0.005 });
  const cap = new THREE.Group();
  body.add(cap);
  const capMat = new THREE.MeshStandardMaterial({ color: '#7a5230', roughness: 1, side: THREE.DoubleSide });
  const capGeo = new THREE.SphereGeometry(0.07, 40, 20, 0, PI * 2, 0, PI * 0.5).scale(1, 0.62, 1);
  const cp = capGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) { // 깍지 비늘 오돌토돌
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    const k = 1 + 0.035 * Math.sin(Math.atan2(z, x) * 14) * Math.sin(y * 260);
    cp.setXYZ(i, x * k, y, z * k);
  }
  capGeo.computeVertexNormals();
  mesh(capGeo, capMat, cap, '깍지');
  mesh(new THREE.TorusGeometry(0.069, 0.006, 8, 40).rotateX(PI / 2), capMat, cap, '깍지');
  mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.022, 8).translate(0, 0.052, 0), mat('#5e3d22', 1), cap, '꼭지');
  const arms = [];
  for (const s of [-1, 1]) {
    const a = mesh(ball(0.01, 12).scale(1, 1.6, 1).translate(0, 0.012, 0), brown, body, '팔');
    a.position.set(s * 0.055, 0.045, 0.005);
    arms.push([a, s]);
  }
  return {
    g, name: '깍지모자', desc: '모자가 커서 자꾸 눈을 가림',
    update(t) {
      const c = t % 3;
      // 0~1.8초 동안 슬금슬금 흘러내리다가, 팔로 쑥 밀어 올림
      const slip = c < 1.8 ? Math.pow(c / 1.8, 1.6) : Math.max(0, 1 - (c - 1.8) / 0.25);
      const push = c > 1.6 && c < 2.3 ? Math.sin((c - 1.6) / 0.7 * PI) : 0;
      cap.position.y = 0.086 - slip * 0.036;
      cap.rotation.z = slip * 0.12;
      cap.rotation.x = slip * 0.1;
      arms.forEach(([a, s]) => (a.rotation.z = -s * (0.25 + push * 2.2)));
      body.rotation.z = Math.sin(t * 2) * 0.05 + slip * 0.04;
    },
  };
});

// 2. 쭈뼛솔: 솔방울. 겁먹으면 비늘을 쭈뼛 세우는데 하나도 안 무서움
field.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.072;
  g.add(body);
  const pine = mat('#9a6a3c', 0.85);
  const A = 0.045, B = 0.058;
  mesh(ball(1, 32).scale(A, B, A), pine, body, '몸');
  const scales = [];
  const scaleGeo = ball(0.017, 14).scale(1, 0.4, 1.25).translate(0, 0, 0.012);
  const scaleMat = mat('#b07a45', 0.85);
  for (let row = 0; row < 7; row++) {
    const y = -0.05 + row * 0.0165;
    const rr = A * Math.sqrt(Math.max(0.05, 1 - (y / B) ** 2));
    const n = Math.max(4, Math.round(rr / 0.0055));
    for (let j = 0; j < n; j++) {
      const phi = (j + (row % 2) * 0.5) / n * PI * 2;
      const wrapped = Math.atan2(Math.sin(phi), Math.cos(phi));
      if (Math.abs(wrapped) < 0.75 && y > -0.03 && y < 0.03) continue; // 얼굴 자리
      const piv = new THREE.Group();
      piv.position.set(Math.sin(phi) * rr, y, Math.cos(phi) * rr);
      piv.rotation.y = phi;
      const tilt = new THREE.Group();
      piv.add(tilt);
      body.add(piv);
      mesh(scaleGeo, scaleMat, tilt, '비늘');
      scales.push([tilt, row * 0.3 + j * 0.07]);
    }
  }
  dotEyes(body, { x: 0.015, y: 0.006, z: 0.043, r: 0.007 });
  blush(body, { x: 0.028, y: -0.006, z: 0.036, r: 0.007 });
  const mouth = smallMouth(body, { y: -0.01, z: 0.045, r: 0.0045, frown: true });
  for (const s of [-1, 1]) {
    const f = mesh(ball(0.009, 10).scale(1, 0.6, 1.5), BLACK, g, '발');
    f.position.set(s * 0.018, 0.005, 0.008);
  }
  return {
    g, name: '쭈뼛솔', desc: '겁먹으면 비늘을 세우는데 안 무서움',
    update(t) {
      const c = t % 3.2;
      const puff = c > 1.8 ? Math.sin(Math.min(1, (c - 1.8) / 1.2) * PI) : 0;
      scales.forEach(([s, ph]) => (s.rotation.x = 0.95 - puff * 0.85 + Math.sin(t * 3 + ph) * 0.04));
      body.rotation.z = Math.sin(t * 34) * 0.04 * puff + Math.sin(t * 1.8) * 0.04;
      body.position.y = 0.072 + puff * 0.006;
      mouth.scale.setScalar(1 + puff * 0.6);
    },
  };
});

// 3. 홀씨동이: 민들레. 바람이 살짝만 불어도 홀씨가 다 날아가 대머리가 됨
field.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const leaf = mat('#7ccf5b', 0.7);
  mesh(ball(0.042, 32).scale(1, 0.9, 1).translate(0, 0.038, 0), leaf, body, '몸');
  for (let i = 0; i < 5; i++) { // 발밑 톱니 잎
    const a = i / 5 * PI * 2 + 0.3;
    const l = mesh(ball(0.02, 12).scale(0.55, 0.18, 1.5).translate(0, 0, 0.03), mat('#5fb546', 0.8), g, '잎');
    l.position.y = 0.004;
    l.rotation.y = a;
  }
  dotEyes(body, { x: 0.015, y: 0.042, z: 0.036, r: 0.007 });
  blush(body, { x: 0.028, y: 0.032, z: 0.031, r: 0.007 });
  smallMouth(body, { y: 0.03, z: 0.0385, r: 0.004 });
  const stem = mesh(new THREE.CylinderGeometry(0.0035, 0.0045, 0.05, 8).translate(0, 0.025, 0), leaf, body, '줄기');
  stem.position.y = 0.072;
  const head = new THREE.Group();
  head.position.y = 0.125;
  body.add(head);
  mesh(ball(0.009, 14), mat('#c9b98a', 1), head, '씨방');
  const fluff = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });
  const stalkMat = new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: 1 });
  const seeds = [];
  const N = 30;
  for (let i = 0; i < N; i++) { // 골고루 퍼진 방향 (피보나치 구)
    const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), ph = i * 2.39996;
    const d = new THREE.Vector3(Math.cos(ph) * r, y, Math.sin(ph) * r);
    const s = new THREE.Group();
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    head.add(s);
    const stalk = mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.03, 5).translate(0, 0.015, 0), stalkMat, s, '홀씨');
    stalk.userData.noOutline = true;
    mesh(ball(0.008, 10).scale(1, 0.55, 1).translate(0, 0.031, 0), fluff, s, '홀씨');
    seeds.push({ s, d, order: (i * 7) % N });
  }
  return {
    g, name: '홀씨동이', desc: '바람 한 번에 대머리가 됨',
    update(t) {
      const c = t % 6;
      body.rotation.z = Math.sin(t * 1.5) * 0.06;
      head.rotation.z = Math.sin(t * 1.5 - 0.6) * 0.1;
      for (const { s, d, order } of seeds) {
        const t0 = 0.6 + order * 0.11; // 하나씩 차례로 날아감
        if (c > 5) { // 다시 자라남
          s.position.set(0, 0, 0);
          s.scale.setScalar((c - 5) / 1);
        } else if (c > t0) {
          const k = c - t0;
          s.position.set(d.x * 0.02 + k * 0.05, d.y * 0.02 + k * 0.07 + Math.sin(k * 6) * 0.004, d.z * 0.02);
          s.scale.setScalar(Math.max(0.001, 1 - k * 0.7));
        } else {
          s.position.set(0, 0, 0);
          s.scale.setScalar(1);
        }
      }
    },
  };
});

// 4. 뚜껑집: 집을 잃어버려서 병뚜껑을 메고 다니는 달팽이
field.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const skin = mat('#d9e8a6', 0.45);
  const foot = mesh(new THREE.CapsuleGeometry(0.02, 0.09, 6, 16).rotateX(PI / 2).scale(1.1, 0.75, 1), skin, body, '몸');
  foot.position.set(0, 0.015, 0);
  const head = new THREE.Group();
  head.position.set(0, 0.035, 0.06);
  body.add(head);
  mesh(ball(0.025, 24).scale(1, 1.1, 1), skin, head, '머리');
  blush(head, { x: 0.017, y: -0.004, z: 0.019, r: 0.006 });
  smallMouth(head, { y: -0.006, z: 0.0245, r: 0.004 });
  const stalks = [];
  for (const s of [-1, 1]) {
    const st = new THREE.Group();
    st.position.set(s * 0.01, 0.018, 0.004);
    head.add(st);
    mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.03, 8).translate(0, 0.015, 0), skin, st, '더듬이');
    const e = mesh(ball(0.0075, 14), BLACK, st, '눈');
    e.position.y = 0.032;
    const hl = mesh(ball(0.0025, 8), WHITE, st, '눈');
    hl.position.set(0.002, 0.035, 0.005);
    stalks.push([st, s]);
  }
  // 병뚜껑: 옆으로 세운 빨간 톱니 원통
  const capGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.022, 84, 1, false);
  const cp = capGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), z = cp.getZ(i), r = Math.hypot(x, z);
    if (r < 0.04) continue;
    const k = 1 + 0.05 * Math.sign(Math.sin(Math.atan2(z, x) * 21));
    cp.setX(i, x * k);
    cp.setZ(i, z * k);
  }
  capGeo.computeVertexNormals();
  const shell = new THREE.Group();
  shell.position.set(0, 0.062, -0.012);
  body.add(shell);
  const capMesh = mesh(capGeo, mat('#e8504a', 0.35), shell, '뚜껑');
  capMesh.rotation.z = PI / 2;
  const liner = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.002, 40), mat('#f3efe6', 0.8), shell, '뚜껑안');
  liner.rotation.z = PI / 2;
  liner.position.x = 0.011;
  g.rotation.y = 0.9;
  return {
    g, name: '뚜껑집', desc: '집 잃고 병뚜껑을 메고 다님',
    update(t) {
      const w = t * 2.2;
      foot.scale.z = 1 + Math.sin(w) * 0.07;
      head.position.z = 0.06 + Math.sin(w) * 0.006;
      shell.rotation.z = Math.sin(w) * 0.06;
      shell.position.y = 0.062 + Math.abs(Math.sin(w)) * 0.003;
      const c = t % 4;
      const droop = c > 2.8 ? Math.sin((c - 2.8) / 1.2 * PI) : 0; // 가끔 더듬이가 축 처짐
      stalks.forEach(([st, s], i) => {
        st.rotation.z = -s * 0.3 + Math.sin(t * 3 + i * 1.7) * 0.15;
        st.rotation.x = 0.2 + droop * 1.1;
      });
    },
  };
});

// 5. 멍돌: 들판 조약돌. 하는 일이라곤 눈 깜빡이기, 아주 가끔 한 뼘 콩 뛰기
field.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const geo = ball(0.06, 40).scale(1.18, 0.68, 1);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.035 * Math.sin(v.x * 40 + 2) * Math.sin(v.z * 33) + 0.02 * Math.sin(v.y * 60);
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  geo.computeVertexNormals();
  const rock = mesh(geo, mat('#b9b3ab', 0.95), body, '몸');
  rock.position.y = 0.04;
  const moss = mesh(ball(0.016, 12).scale(1.4, 0.5, 1), mat('#88c46a', 1), body, '이끼');
  moss.position.set(-0.025, 0.08, -0.01);
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = mesh(ball(0.007, 14).scale(1, 1.3, 0.5), BLACK, body, '눈');
    e.position.set(s * 0.02, 0.05, 0.058);
    eyes.push(e);
  }
  const mouth = mesh(new THREE.CapsuleGeometry(0.0018, 0.01, 4, 8).rotateZ(PI / 2), BLACK, body, '눈');
  mouth.position.set(0, 0.036, 0.06);
  return {
    g, name: '멍돌', desc: '하는 일이라곤 눈 깜빡이기',
    update(t) {
      const c = t % 2.5;
      const blink = c > 2.3 ? 0.1 : 1;
      eyes.forEach((e) => (e.scale.y = blink));
      const h = t % 7.5;
      const hop = h > 6.8 && h < 7.2 ? Math.sin((h - 6.8) / 0.4 * PI) : 0;
      body.position.y = hop * 0.012;
      body.scale.set(1 + (h > 7.2 ? Math.sin((h - 7.2) / 0.3 * PI) * 0.06 : 0), 1 - (h > 7.2 ? Math.sin((h - 7.2) / 0.3 * PI) * 0.06 : 0), 1);
    },
  };
});

// 6. 점하나: 점이 하나뿐인 쪼렙 무당벌레. 날개를 열심히 펴 보지만 못 날아오름
field.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const under = mesh(ball(0.048, 24).scale(1, 0.55, 1.15), mat('#3a2a22', 0.6), body, '배');
  under.position.y = 0.024;
  const red = new THREE.MeshStandardMaterial({ color: '#e8453c', roughness: 0.3, side: THREE.DoubleSide });
  const shells = [];
  const wingMat = new THREE.MeshStandardMaterial({ color: '#e8f4ff', roughness: 0.3, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const piv = new THREE.Group();
    piv.position.set(0, 0.02, 0.01);
    body.add(piv);
    const geo = new THREE.SphereGeometry(0.055, 24, 14, s < 0 ? -PI / 2 : PI / 2, PI, 0, PI / 2).scale(1, 0.78, 1.15);
    const half = mesh(geo, red, piv, '등딱지');
    half.position.z = -0.01;
    const wing = mesh(ball(0.03, 14).scale(0.7, 0.08, 1.4), wingMat, body, '속날개');
    wing.position.set(s * 0.02, 0.05, -0.02);
    wing.visible = false;
    shells.push([piv, s, wing]);
  }
  // 점 하나 (오른쪽 등딱지에만)
  const spot = mesh(ball(0.014, 16).scale(1, 1, 0.25), BLACK, shells[1][0], '점');
  const n = new THREE.Vector3(0.55, 0.75, 0.2).normalize();
  spot.position.set(n.x * 0.055, n.y * 0.055 * 0.78, n.z * 0.055 * 1.15 - 0.01);
  spot.lookAt(spot.position.clone().add(new THREE.Vector3(n.x / 1, n.y / 0.6, n.z / 1.3)).add(new THREE.Vector3(0, 0.03, 0.01)));
  const head = new THREE.Group();
  head.position.set(0, 0.03, 0.065);
  body.add(head);
  mesh(ball(0.026, 24).scale(1.1, 0.9, 0.9), mat('#2b1d14', 0.4), head, '머리');
  dotEyes(head, { x: 0.011, y: 0.006, z: 0.02, r: 0.0055, big: true });
  blush(head, { x: 0.02, y: -0.006, z: 0.016, r: 0.005 });
  for (const s of [-1, 1]) {
    const an = mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.022, 6).translate(0, 0.011, 0), BLACK, head, '더듬이');
    an.position.set(s * 0.008, 0.018, 0.008);
    an.rotation.set(0.5, 0, -s * 0.4);
    const tip = mesh(ball(0.0035, 8), BLACK, an, '눈');
    tip.position.y = 0.022;
  }
  return {
    g, name: '점하나', desc: '점이 하나뿐, 날개 펴도 못 날아',
    update(t) {
      const c = t % 3.6;
      const open = c > 1 && c < 2.6 ? Math.min(1, (c - 1) / 0.25, (2.6 - c) / 0.25) : 0;
      shells.forEach(([piv, s, wing]) => {
        piv.rotation.z = s * open * 0.9;
        piv.rotation.x = -open * 0.35;
        wing.visible = open > 0.3;
        wing.rotation.z = s * (0.3 + Math.sin(t * 45) * 0.5) * open;
      });
      body.position.y = open * (0.004 + Math.abs(Math.sin(t * 22)) * 0.003);
      body.rotation.x = -open * 0.12;
      head.rotation.y = open ? 0 : Math.sin(t * 2) * 0.25;
    },
  };
});

// ── 학용품 몬스터 (monsters.html?set=school) ──
const school = [];

// 1. 띠용자: 플라스틱 자. 똑바로 서 있질 못하고 누가 튕긴 것처럼 띠용띠용 휘청
school.push(() => {
  const g = new THREE.Group();
  const plastic = mat('#8fd3ef', 0.35);
  const tickMat = mat('#2b5a75', 0.6);
  const SEG = 6, H = 0.022, W = 0.036, D = 0.006;
  const joints = [];
  let parent = g;
  for (let i = 0; i < SEG; i++) {
    const j = new THREE.Group();
    j.position.y = i === 0 ? 0.006 : H;
    parent.add(j);
    mesh(new THREE.BoxGeometry(W, H + 0.002, D).translate(0, H / 2, 0), plastic, j, '몸');
    for (let k = 0; k < 3; k++) { // 눈금
      const len = k === 0 ? 0.012 : 0.006;
      const tk = mesh(new THREE.BoxGeometry(len, 0.0012, 0.001), tickMat, j, '눈금');
      tk.position.set(-W / 2 + len / 2 + 0.002, 0.003 + k * (H / 3), D / 2 + 0.0004);
      tk.userData.noOutline = true;
    }
    joints.push(j);
    parent = j;
  }
  const face = joints[3];
  dotEyes(face, { x: 0.008, y: 0.014, z: D / 2 + 0.001, r: 0.0055 });
  blush(face, { x: 0.013, y: 0.006, z: D / 2 + 0.0005, r: 0.005 });
  smallMouth(face, { y: 0.006, z: D / 2 + 0.001, r: 0.0035 });
  for (const s of [-1, 1]) {
    const f = mesh(ball(0.008, 10).scale(1, 0.6, 1.4), BLACK, g, '발');
    f.position.set(s * 0.011, 0.004, 0.004);
  }
  return {
    g, name: '띠용자', desc: '똑바로 서 본 적이 없음',
    update(t) {
      const c = t % 2.4;
      const boing = Math.exp(-c * 2.4) * Math.cos(c * 15) * 0.22;
      joints.forEach((j, i) => (j.rotation.z = i === 0 ? boing * 0.3 : 0.03 + boing));
    },
  };
});

// 2. 끄레용(줄줄크레파스): 종이옷이 자꾸 발목까지 줄줄 흘러내려서 부끄러움. 몸은 makeJooljool, 동작은 JOOL 에서 골라 씀
function makeJooljool() {
  const g = new THREE.Group();
  const root = new THREE.Group(); // 동작이 통째로 옮기는 자리 (g 는 배치가 씀)
  g.add(root);
  const tilt = new THREE.Group(); // 몸과 종이옷을 함께 기울이는 곳: 따로 기울이면 종이옷이 몸통을 뚫고 지나감
  root.add(tilt);
  const body = new THREE.Group();
  tilt.add(body);
  const crayon = mat('#5b8ff0', 0.55);
  mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.074, 32).translate(0, 0.037, 0), crayon, body, '몸');
  mesh(new THREE.CylinderGeometry(0.009, 0.022, 0.02, 32).translate(0, 0.084, 0), crayon, body, '몸');
  mesh(ball(0.009, 16).scale(1, 0.45, 1).translate(0, 0.094, 0), crayon, body, '몸'); // 살짝 뭉툭하게 닳은 끝
  // 얼굴은 몸통 겉면에 딱 붙인 스티커처럼: 평면 도형을 원기둥 둘레로 휘어 붙여 튀어나오지 않게
  const R = 0.022;
  const decal = (geo, lift, m) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) / (R + lift);
      p.setXYZ(i, Math.sin(a) * (R + lift), p.getY(i), Math.cos(a) * (R + lift));
    }
    geo.computeVertexNormals();
    const o = mesh(geo, m, body, '눈');
    o.userData.noOutline = true;
    o.castShadow = false;
    return o;
  };
  const disc = (r) => new THREE.RingGeometry(0, r, 24, 6); // 가운데까지 잘게 나눠야 휘었을 때 몸통 안으로 파고들지 않음
  const eyes = [], calmEyes = [];
  for (const s of [-1, 1]) {
    eyes.push(decal(disc(0.005).scale(1, 1.25, 1).translate(s * 0.009, 0.062, 0), 0.0003, BLACK));
    eyes.push(decal(disc(0.0018).translate(s * 0.009 + 0.0018, 0.0645, 0), 0.0005, WHITE));
    calmEyes.push(decal(new THREE.RingGeometry(0.0034, 0.0046, 16, 1, PI, PI).translate(s * 0.009, 0.0635, 0), 0.0003, BLACK)); // 휴~ 감은 눈 ‿
  }
  const gasp = decal(new THREE.RingGeometry(0.0017, 0.0029, 16, 1).scale(1, 1.2, 1).translate(0, 0.053, 0), 0.0003, BLACK); // 당황한 o 입
  const cheekMat = mat('#ff9fae', 0.8);
  const cheeks = [-1, 1].map((s) => decal(disc(0.006).scale(1.4, 0.7, 1).translate(s * 0.016, 0.054, 0), 0.0002, cheekMat));
  const smile = decal(new THREE.RingGeometry(0.0025, 0.0036, 16, 1, PI, PI).translate(0, 0.0555, 0), 0.0003, BLACK);
  const frown = decal(new THREE.RingGeometry(0.0025, 0.0036, 16, 1, 0, PI).translate(0, 0.0515, 0), 0.0003, BLACK);
  const CHEEK = new THREE.Color('#ff9fae'), CHEEK_HOT = new THREE.Color('#ff5f7e');
  const sweat = mesh(ball(0.004, 12).scale(0.8, 1.3, 0.8), mat('#bfe8ff', 0.2), body, '땀');
  sweat.position.set(0.02, 0.075, 0.012);
  const wrapper = new THREE.Group();
  tilt.add(wrapper);
  // 종이옷: 안팎 두 면 + 위아래 단면이 있는 얇은 관 (두께 0.7mm 쯤, 끝을 살짝 둥글려 종이 같은 두께감)
  const PIN = 0.0229, POUT = 0.0236, PH = 0.038, e = 0.0002;
  const prof = [[PIN, 0], [POUT - e, 0], [POUT, e], [POUT, PH - e], [POUT - e, PH], [PIN, PH], [PIN, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(new THREE.LatheGeometry(prof, 40), mat('#fff4dc', 0.95), wrapper, '종이옷');
  for (const y of [0.006, 0.032]) {
    const st = mesh(new THREE.CylinderGeometry(POUT + 0.0002, POUT + 0.0002, 0.0035, 40, 1, true).translate(0, y, 0), mat('#3d6ccc', 0.8), wrapper, '줄무늬');
    st.userData.noOutline = true;
  }
  g.traverse((o) => { if (o.isMesh) o.userData.outlineWidth = 0.0022; }); // 윤곽선을 기본(몸 0.0048)의 절반쯤으로 얇게
  const UP = 0.008; // 종이옷을 제대로 입었을 때 높이
  const P = {
    g, root, tilt, body, wrapper, UP, TIP: 0.098,
    fit() { // 동작 뒤에 부름: 몸이 납작하게 퍼지면 종이옷도 같이 넓어져야 뚫리지 않음
      const k = Math.max(body.scale.x, body.scale.z);
      if (wrapper.scale.x < k) wrapper.scale.x = wrapper.scale.z = k;
    },
    lean(a) { // 바닥 모서리를 축으로 기운 것처럼: 기운 만큼 들어 올려 땅에 묻히지 않게
      tilt.rotation.x = a;
      root.position.y = Math.max(root.position.y, Math.abs(Math.sin(a)) * 0.024);
    },
    reset() { // 매 프레임 처음 자세에서 시작
      for (const o of [root, tilt, body, wrapper]) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); }
      wrapper.position.y = UP;
      P.shy(0);
      P.face();
      sweat.visible = false;
    },
    face(mode) { // 'gasp' 당황(o 입) · 'calm' 안심(감은 눈) · 없으면 보통. shy 다음에 부름
      eyes.forEach((o) => (o.visible = mode !== 'calm'));
      calmEyes.forEach((o) => (o.visible = mode === 'calm'));
      gasp.visible = mode === 'gasp';
      if (mode === 'gasp') smile.visible = frown.visible = false;
    },
    slip(s) { // 0 = 제대로 입음, 1 = 발목에 쭈글쭈글 모임
      wrapper.position.y = UP * (1 - s);
      wrapper.scale.set(1 + s * 0.12, 1 - s * 0.5, 1 + s * 0.12);
    },
    shy(k, sad = k > 0.4) { // 볼이 진해지고, sad 면 입이 시무룩
      cheeks.forEach((o) => o.material.color.lerpColors(CHEEK, CHEEK_HOT, k)); // 지금 쓰는 툰 재질에 바로
      smile.visible = !sad;
      frown.visible = sad;
    },
    drip(t) {
      sweat.visible = true;
      sweat.position.y = 0.075 - ((t * 0.6) % 1) * 0.02;
    },
    hop(h) { // 폴짝 (종이옷 끌어올릴 때)
      body.position.y = h * 0.012;
      body.scale.set(1 + h * 0.04, 1 - h * 0.06, 1 + h * 0.04);
    },
  };
  P.reset();
  return P;
}
// 바닥에 크레파스로 그은 선: path(0~1) 를 따라 깐 납작한 띠 하나. setDrawRange 로 그은 만큼만 보이게 (마디 하나 = 6)
function crayonLine(parent, path, { N = 240, W = 0.0035, color = '#5b8ff0', opacity = 1 } = {}) {
  // 크레파스로 그은 결: 길이 방향 왁스 줄 + 들쭉날쭉한 가장자리 + 종이 결 빈틈 (투명 바탕에 흰색, 색은 재질이 곱함)
  const stroke = canvasTexture('crayonStroke', 256, 64, (c, w, h) => {
    let s = 3;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    c.lineCap = 'round';
    for (let i = 0; i < 700; i++) {
      const y = h / 2 + (r() + r() + r() - 1.5) * h * 0.42, x = r() * w;
      c.strokeStyle = `rgba(255,255,255,${0.35 + r() * 0.65})`;
      c.lineWidth = 0.8 + r() * 2.4;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8 + r() * 40, y + (r() - 0.5) * 2); c.stroke();
      c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w + 8 + r() * 40, y); c.stroke(); // 오른쪽 끝에서 넘친 줄을 왼쪽에 이어 붙여 반복 이음매를 없앰
    }
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 1600; i++) { // 종이 결에 크레파스가 안 묻은 빈틈
      c.fillStyle = `rgba(0,0,0,${0.4 + r() * 0.6})`;
      c.fillRect(r() * w, r() * h, 0.6 + r() * 1.6, 0.6 + r() * 1.2);
    }
  });
  const pos = [], uv = [], idx = [];
  let len = 0, prev = path(0);
  for (let i = 0; i <= N; i++) {
    const p = path(i / N), q = path(Math.min(1, (i + 1) / N)), d = i < N ? q.clone().sub(p) : p.clone().sub(path((i - 1) / N));
    len += p.distanceTo(prev);
    prev = p;
    const nx = -d.z, nz = d.x, nl = Math.hypot(nx, nz) || 1;
    pos.push(p.x + (nx / nl) * W, 0.0008, p.z + (nz / nl) * W, p.x - (nx / nl) * W, 0.0008, p.z - (nz / nl) * W);
    uv.push(len / 0.03, 1, len / 0.03, 0); // 3cm 마다 무늬 반복
    if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // 투명 재질이라 툰 변환·외곽선에서 빠짐 (syncToon 이 건너뜀)
  const ink = new THREE.MeshStandardMaterial({ color, opacity, roughness: 0.9, map: stroke, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const line = mesh(geo, ink, parent, '낙서');
  line.castShadow = false;
  line.receiveShadow = true;
  return { line, N };
}
// 물구나무로 뒤집는 동안(th) 땅에 안 묻히게 들어 올릴 높이
const flipLift = (P, th) => Math.max((P.TIP * (1 - Math.cos(th))) / 2, Math.abs(Math.sin(th)) * 0.024);
// a 초부터 끌어올리기 시작: 흘러내림 정도(1 → 0)와 폴짝 높이
const pullUp = (c, a) => ({ s: c < a ? 1 : 1 - ease(Math.min(1, (c - a) / 0.25)), h: c > a && c < a + 0.3 ? Math.sin((c - a) / 0.3 * PI) : 0 });
const JOOL = [
  { name: '줄줄', desc: '대기: 가만히 있다가 가끔 종이옷이 줄줄 → 폴짝 끌어올림', fn(P, t) {
    const c0 = t % 6.8;
    if (c0 < 3.4) { // 앞 절반은 숨만 쉬며 가만히 (흘러내림은 6.8초에 한 번)
      P.body.scale.y = 1 + Math.sin(t * 2.4) * 0.012;
      return;
    }
    const c = c0 - 3.4;
    const s = c < 2.2 ? (c / 2.2) ** 2 : pullUp(c, 2.7).s;
    P.slip(s);
    P.wrapper.rotation.y = Math.sin(t * 3) * 0.06 * s; // 흘러내리며 살짝 비틀림
    P.tilt.rotation.z = Math.sin(t * 22) * 0.035 * s; // 부끄러워 바들바들 (종이옷도 같이)
    P.hop(pullUp(c, 2.7).h);
    P.shy(s);
    if (s > 0.3) P.drip(t);
  } },
  { name: '콩콩 걷기', desc: '뛸 때마다 종이옷이 조금씩 흘러내림', fn(P, t) {
    const c = t % 3.6;
    if (c < 2.4) {
      const ph = (c / 0.4) % 1, n = Math.floor(c / 0.4), h = Math.sin(ph * PI);
      const s = Math.min(1, (n + ph) * 0.17);
      P.root.position.x = Math.sin((c / 2.4) * PI * 2) * 0.035;
      P.root.rotation.y = Math.cos((c / 2.4) * PI * 2) * 0.6; // 가는 쪽으로 몸을 틂
      P.body.position.y = h * 0.014;
      P.slip(s);
      P.wrapper.position.y += h * 0.007; // 종이옷이 몸을 반만 따라 뜀
      P.shy(s);
    } else {
      const { s, h } = pullUp(c, 2.9);
      P.slip(s);
      P.tilt.rotation.z = Math.sin(t * 22) * 0.035 * s;
      P.hop(h);
      P.shy(s);
      if (s > 0.3) P.drip(t);
    }
  } },
  { name: '화들짝', desc: '놀라 뛰어오르면 종이옷만 바닥에 남음', fn(P, t) {
    const c = t % 2.8;
    if (c > 0.55 && c < 0.7) P.body.scale.set(1.05, 0.9, 1.05); // 움찔
    if (c > 0.7 && c < 1.15) {
      const j = Math.sin((c - 0.7) / 0.45 * PI);
      P.body.position.y = j * 0.05;
      P.body.scale.set(1 - j * 0.06, 1 + j * 0.12, 1 - j * 0.06);
    }
    const s = c < 0.7 ? 0 : c < 0.85 ? (c - 0.7) / 0.15 : pullUp(c, 2.2).s;
    P.slip(s);
    if (c > 0.7 && c < 2.2) {
      P.shy(1);
      P.drip(t);
      if (c > 1.15) P.tilt.rotation.z = Math.sin(t * 22) * 0.03;
    }
    const { h } = pullUp(c, 2.2);
    if (h) P.hop(h);
  } },
  { name: '쏙 숨기', desc: '부끄러우면 종이옷을 얼굴까지 올려 숨고 빼꼼', fn(P, t) {
    const c = t % 4, HIDE = 0.034, PEEK = 0.02;
    let y;
    if (c < 0.4) y = P.UP + ease(c / 0.4) * (HIDE - P.UP);
    else if (c < 1.4) y = HIDE;
    else if (c < 2.2) y = HIDE - ease((c - 1.4) / 0.8) * (HIDE - PEEK); // 슬금슬금 내려 눈만 빼꼼
    else if (c < 2.5) y = PEEK;
    else if (c < 2.6) y = PEEK + ((c - 2.5) / 0.1) * (HIDE - PEEK); // 눈 마주치자 다시 쏙
    else if (c < 3.4) y = HIDE;
    else y = HIDE - ease((c - 3.4) / 0.6) * (HIDE - P.UP);
    P.wrapper.position.y = y;
    const hidden = (y - P.UP) / (HIDE - P.UP);
    P.tilt.rotation.z = Math.sin(t * 20) * 0.025 * hidden;
    P.body.scale.y = 1 - hidden * 0.03;
    P.shy(Math.min(1, hidden * 1.5), false);
  } },
  { name: '빙글 조이기', desc: '빙글 돌아 종이옷을 조였다가 어질어질', fn(P, t) {
    const c = t % 3.6;
    P.body.rotation.y = ease(Math.min(1, c / 0.9)) * PI * 4;
    P.wrapper.rotation.y = ease(Math.min(1, Math.max(0, (c - 0.15) / 0.9))) * PI * 4; // 종이옷이 한 박자 늦게 따라 돎
    if (c < 2.4) {
      const tight = Math.min(1, c / 0.9); // 좁히면 몸통을 뚫으니, 위로 바짝 당겨 올라가는 것으로 조임을 보임
      P.wrapper.scale.set(1, 1 + tight * 0.05, 1);
      P.wrapper.position.y = P.UP + tight * 0.004;
    } else P.slip(((c - 2.4) / 1.2) * 0.4); // 스르르 다시 풀림
    const dizzy = c > 0.9 && c < 2.6 ? 1 - (c - 0.9) / 1.7 : 0;
    P.tilt.rotation.z = Math.sin(t * 9) * 0.14 * dizzy;
    P.lean(Math.cos(t * 9) * 0.14 * dizzy);
    P.shy(dizzy * 0.4, false);
  } },
  { name: '콕 찌르기', desc: '공격: 뒤로 젖혔다가 뾰족한 끝으로 콕', fn(P, t) {
    const c = t % 2.2;
    let lean = 0, z = 0;
    if (c < 0.5) lean = -0.35 * ease(c / 0.5);
    else if (c < 0.62) { const k = (c - 0.5) / 0.12; lean = -0.35 + 1.25 * k; z = 0.03 * k; }
    else if (c < 0.9) { lean = 0.9; z = 0.03; }
    else if (c < 1.4) { const k = ease((c - 0.9) / 0.5); lean = 0.9 * (1 - k); z = 0.03 * (1 - k); }
    // 콕 하는 바람에 종이옷이 쑥 내려갔다 돌아옴
    P.slip(c > 0.62 && c < 1.4 ? 0.35 * Math.min(1, (c - 0.62) / 0.2) : c >= 1.4 && c < 1.7 ? 0.35 * (1 - (c - 1.4) / 0.3) : 0);
    P.root.position.z = z;
    P.lean(lean);
    P.shy(0.2, c > 0.3 && c < 1.0); // 힘주느라 입꼬리 내림
  } },
  { name: '아야', desc: '맞으면 납작 → 종이옷이 퐁 벗겨졌다 다시 씌워짐', fn(P, t) {
    const c = t % 2.2;
    const hit = c < 0.12 ? c / 0.12 : Math.max(0, 1 - (c - 0.12) / 0.35);
    P.body.scale.set(1 + hit * 0.15, 1 - hit * 0.25, 1 + hit * 0.15);
    P.root.position.z = -0.015 * Math.min(1, c / 0.12) * (c < 0.6 ? 1 : Math.max(0, 1 - (c - 0.6) / 0.4));
    P.lean(-0.3 * hit + (c > 0.12 && c < 1.2 ? Math.sin((c - 0.12) * 14) * 0.08 * (1 - (c - 0.12) / 1.08) : 0));
    if (c > 0.05 && c < 0.85) { // 머리 위로 쏙 빠져 날았다가 다시 씌워짐. 몸 위로 완전히 나간 뒤에만 기울어 몸통을 안 뚫음
      const k = (c - 0.05) / 0.8, y = P.UP + Math.sin(k * PI) * 0.13;
      P.wrapper.position.y = y;
      P.wrapper.rotation.z = Math.max(0, (y - P.TIP) / 0.04) * 0.7;
    }
    if (c < 1.2) { P.shy(1); P.drip(t); }
  } },
  { name: '데굴 쓰러짐', desc: '쓰러질 때: 비틀비틀 꽈당, 종이옷이 스르르 벗겨짐', fn(P, t) {
    const c = t % 3.6;
    const wob = c < 0.7 ? Math.sin(c * 20) * 0.12 * (c / 0.7) : 0;
    const fall = c < 0.7 ? 0 : c < 1 ? ease((c - 0.7) / 0.3) : c < 3 ? 1 : 1 - ease(Math.min(1, (c - 3) / 0.4));
    const rz = wob + (fall * PI) / 2;
    P.tilt.rotation.z = rz;
    P.root.position.y = Math.abs(Math.sin(rz)) * 0.024 + (c > 1 && c < 1.25 ? Math.sin(((c - 1) / 0.25) * PI) * 0.008 : 0); // 눕고 한 번 통
    const off = c > 1.3 && c < 3 ? ease(Math.min(1, (c - 1.3) / 1)) : 0; // 누운 채 종이옷이 발끝 쪽으로 빠져나감
    P.wrapper.position.y = P.UP - off * 0.05;
    if (c > 0.7 && c < 3) P.shy(1, true);
  } },
  { name: '낙서', desc: '물구나무 서서 끝으로 바닥에 달팽이 낙서, 종이옷이 얼굴로 흘러내려 앞이 안 보임',
    setup(P) { // 바닥에 남는 크레파스 자국: 길을 따라 깐 납작한 띠 하나 (배치 자리 g 에 둠: 몸이 움직여도 자국은 그대로)
      const path = (u) => { const r = 0.05 * (1 - u) + 0.008, a = u * PI * 5; return new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r); }; // 바깥에서 안으로 도는 달팽이
      return { path, ...crayonLine(P.g, path) };
    },
    fn(P, t, S) {
      const c = t % 6, start = S.path(0);
      let u = 0, th = 0, wy = P.UP;
      if (c < 0.4) { // 낙서 시작할 자리로 폴짝
        const k = ease(c / 0.4);
        P.root.position.lerpVectors(new THREE.Vector3(), start, k);
        P.root.position.y = Math.sin(k * PI) * 0.02;
      } else if (c < 4.4) {
        if (c < 0.8) th = ease((c - 0.4) / 0.4) * PI; // 앞으로 데굴 물구나무
        else if (c < 3.8) { th = PI; u = (c - 0.8) / 3; }
        else { th = PI + ease((c - 3.8) / 0.4) * PI; u = 1; } // 다시 앞으로 데굴 바로 서기
        P.root.position.copy(S.path(u));
        P.root.position.y = flipLift(P, th);
        if (c > 0.8 && c < 3.8) th += Math.sin(t * 9) * 0.06; // 박박 칠하느라 흔들흔들
        P.tilt.rotation.x = th;
        // 거꾸로 서면 종이옷이 얼굴 쪽(아래)으로 흘러내려 눈을 가림, 바로 서면 다시 발목으로
        if (c > 0.7 && c < 3.8) wy = P.UP + ease(Math.min(1, (c - 0.7) / 0.6)) * 0.03;
        else if (c >= 3.8) wy = P.UP + 0.03 * (1 - ease(Math.min(1, (c - 4.1) / 0.3)));
        P.wrapper.position.y = wy;
        P.shy(c > 0.8 ? 0.6 : 0, false);
      } else { // 다 그리고 뿌듯하게 내려다보며 빙글
        const k = (c - 4.4) / 1.6;
        P.root.position.copy(S.path(1));
        P.root.rotation.y = Math.sin(k * PI * 2) * 0.8;
        P.lean(0.25 * Math.sin(Math.min(1, k * 2) * PI));
        P.hop(c < 4.7 ? Math.sin(((c - 4.4) / 0.3) * PI) : 0);
        P.shy(0.7, false);
        u = 1;
      }
      S.line.geometry.setDrawRange(0, c >= 0.8 ? Math.floor(u * S.N) * 6 : 0); // 끝이 지나간 데까지만 그어짐
    } },
];
school.push(() => {
  const P = makeJooljool();
  return { g: P.g, name: '끄레용', desc: '종이옷이 자꾸 발목까지 흘러내림', update(t) { P.reset(); JOOL[0].fn(P, t); P.fit(); } };
});
const jooljool = JOOL.map((m) => () => {
  const P = makeJooljool();
  const S = m.setup?.(P);
  return { g: P.g, name: m.name, desc: m.desc, update(t) { P.reset(); m.fn(P, t, S); P.fit(); } };
});

// 3. 더듬클립: 한쪽 끝이 펴져서 더듬이처럼 됨. 뭘 집지도 못하고 통통 튐
school.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const metal = mat('#ff7fa8', 0.4); // 분홍 코팅 클립
  const P = [[-0.006, 0.045], [-0.006, 0.095], [0.003, 0.106], [0.012, 0.095], [0.012, 0.02], [-0.003, 0.006], [-0.018, 0.02],
    [-0.018, 0.112], [-0.001, 0.127], [0.016, 0.112], [0.016, 0.075]];
  const curve = new THREE.CatmullRomCurve3(P.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  mesh(new THREE.TubeGeometry(curve, 200, 0.0028, 8), metal, body, '몸').userData.noOutline = true; // 가는 철사라 외곽선이 덮으면 시커멓게 보임
  const ant = new THREE.Group(); // 펴진 끝
  ant.position.set(-0.006, 0.045, 0);
  body.add(ant);
  mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.05, 8).translate(0, -0.025, 0), metal, ant, '더듬이').userData.noOutline = true;
  ant.rotation.z = -2.3;
  dotEyes(body, { x: 0.009, y: 0.07, z: 0.005, r: 0.0055, big: true });
  smallMouth(body, { y: 0.055, z: 0.004, r: 0.004 });
  return {
    g, name: '더듬클립', desc: '한쪽이 펴져서 더듬이가 됨',
    update(t) {
      const p = (t * 1.4) % 1;
      const hop = Math.max(0, Math.sin(p * PI * 2));
      body.position.y = hop * 0.014;
      body.scale.set(1 + (1 - hop) * 0.04, 1 - (1 - hop) * 0.06 + hop * 0.04, 1);
      ant.rotation.z = -2.3 + Math.sin(t * 9) * 0.25;
      body.rotation.y = Math.sin(t * 0.8) * 0.4;
    },
  };
});

// 4. 마지막물감: 다 짜서 홀쭉해진 물감. 끝을 돌돌 말고 힘껏 짜야 겨우 한 방울
school.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const paint = mat('#ffcf3f', 0.45);
  const geo = new THREE.CylinderGeometry(0.026, 0.026, 0.08, 32, 16).translate(0, 0.06, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = THREE.MathUtils.clamp((p.getY(i) - 0.02) / 0.08, 0, 1);
    p.setZ(i, p.getZ(i) * (1 - 0.85 * Math.pow(1 - f, 1.5))); // 아래로 갈수록 납작
    p.setX(i, p.getX(i) * (1 + 0.2 * (1 - f)));
  }
  geo.computeVertexNormals();
  mesh(geo, paint, body, '몸');
  const roll = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.066, 20).rotateZ(PI / 2), paint, body, '말린끝');
  roll.position.y = 0.014;
  mesh(new THREE.CylinderGeometry(0.012, 0.026, 0.012, 32).translate(0, 0.106, 0), paint, body, '어깨');
  const cap = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 18).translate(0, 0.119, 0), mat('#f5f5f5', 0.5), body, '뚜껑');
  cap.userData.noOutline = false;
  dotEyes(body, { x: 0.01, y: 0.07, z: 0.024, r: 0.0065 });
  blush(body, { x: 0.019, y: 0.062, z: 0.021, r: 0.006 });
  const mouth = smallMouth(body, { y: 0.06, z: 0.0245, r: 0.004, frown: true });
  const drop = mesh(ball(0.009, 16).scale(1, 0.8, 1), paint, g, '방울');
  return {
    g, name: '마지막물감', desc: '힘껏 짜야 겨우 한 방울',
    update(t) {
      const c = t % 2.8;
      const sq = c > 1.1 && c < 1.7 ? Math.sin((c - 1.1) / 0.6 * PI) : 0;
      body.scale.set(1 + sq * 0.1, 1 - sq * 0.12, 1 + sq * 0.1);
      roll.rotation.x = sq * 0.6;
      mouth.scale.setScalar(1 + sq * 0.8);
      if (c > 1.4 && c < 2.6) { // 퐁! 하고 나와서 뚜껑 위에 얹힘
        const k = c - 1.4;
        const top = 0.126 * (1 - sq * 0.12);
        drop.position.set(0, top + 0.006 + Math.max(0, Math.sin(Math.min(k / 0.35, 1) * PI)) * 0.02, 0);
        drop.scale.setScalar(Math.min(1, k / 0.1) * (k > 1 ? 1 - (k - 1) / 0.2 : 1));
        drop.visible = true;
      } else drop.visible = false;
    },
  };
});

// 5. 헛철컥: 스테이플러. 철컥철컥 열심히 찍는데 심이 하나도 없음
school.push(() => {
  const g = new THREE.Group();
  const base = mesh(new RoundedBoxGeometry(0.042, 0.014, 0.13, 3, 0.006), mat('#3a3a42', 0.5), g, '바닥');
  base.position.y = 0.007;
  const plate = mesh(new THREE.BoxGeometry(0.026, 0.002, 0.03), mat('#d8dde3', 0.3), g, '받침');
  plate.position.set(0, 0.0145, 0.045);
  const tongue = mesh(ball(0.01, 14).scale(1.2, 0.35, 1.2), BLUSH, g, '혀');
  tongue.position.set(0, 0.016, 0.03);
  const arm = new THREE.Group();
  arm.position.set(0, 0.018, -0.056);
  g.add(arm);
  const red = mat('#e8504a', 0.4);
  mesh(new RoundedBoxGeometry(0.036, 0.026, 0.126, 3, 0.009).translate(0, 0.013, 0.061), red, arm, '몸');
  dotEyes(arm, { x: 0.009, y: 0.015, z: 0.124, r: 0.0055 });
  blush(arm, { x: 0.014, y: 0.007, z: 0.122, r: 0.0045 });
  g.rotation.y = 0.35;
  return {
    g, name: '헛철컥', desc: '철컥철컥 해도 심이 없음',
    update(t) {
      const c = t % 3;
      const open = c < 1.5 ? Math.abs(Math.sin(c / 1.5 * PI * 3)) * 0.5 : 0.08 + Math.sin(t * 2) * 0.03;
      arm.rotation.x = -open;
      g.position.y = c < 1.5 ? Math.max(0, -Math.cos(c / 1.5 * PI * 6)) * 0.004 : 0;
      g.rotation.z = c > 1.5 ? -0.05 : 0; // 아무것도 안 나와서 시무룩
    },
  };
});

// 6. 뱅글컴퍼스: 바늘을 꽂고 한 바퀴 돌고 나면 어지러워서 한참 휘청
school.push(() => {
  const g = new THREE.Group();
  const R = 0.03; // 바늘에서 연필까지 반 거리
  const spin = new THREE.Group();
  spin.position.x = -R;
  g.add(spin);
  const body = new THREE.Group();
  body.position.x = R;
  spin.add(body);
  const metal = mat('#cdd6e0', 0.3);
  const head = mesh(ball(0.022, 24).translate(0, 0.104, 0), mat('#6aa8e8', 0.5), body, '머리');
  head.name = '머리';
  mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.02, 10).translate(0, 0.134, 0), mat('#6aa8e8', 0.5), body, '손잡이');
  dotEyes(body, { x: 0.008, y: 0.106, z: 0.02, r: 0.0055, big: true });
  smallMouth(body, { y: 0.095, z: 0.0205, r: 0.0035, frown: true });
  const legs = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group();
    piv.position.y = 0.098;
    body.add(piv);
    piv.rotation.z = s * Math.asin(R / 0.094);
    mesh(new THREE.CylinderGeometry(0.0035, 0.004, 0.08, 10).translate(0, -0.04, 0), metal, piv, '다리');
    if (s < 0) { // 바늘 다리
      mesh(new THREE.ConeGeometry(0.0025, 0.014, 8).rotateX(PI).translate(0, -0.087, 0), mat('#8e98a3', 0.3), piv, '바늘');
    } else { // 연필 다리
      mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.02, 6).translate(0, -0.078, 0), mat('#ffcf3f', 0.6), piv, '연필');
      mesh(new THREE.ConeGeometry(0.005, 0.008, 6).rotateX(PI).translate(0, -0.092, 0), mat('#2b1d14', 0.5), piv, '연필');
    }
    legs.push(piv);
  }
  const ring = mesh(new THREE.TorusGeometry(2 * R, 0.0012, 4, 72).rotateX(PI / 2), mat('#7a7a80', 0.8), g, '동그라미');
  ring.position.set(-R, 0.0015, 0);
  ring.userData.noOutline = true;
  return {
    g, name: '뱅글컴퍼스', desc: '한 바퀴 돌면 어지러워 휘청',
    update(t) {
      const c = t % 5;
      const k = Math.min(1, c / 2);
      spin.rotation.y = k * k * (3 - 2 * k) * PI * 4; // 두 바퀴 뱅글
      const dizzy = c > 2 ? Math.exp(-(c - 2) * 1.2) : 0;
      body.rotation.z = Math.sin(t * 7) * 0.12 * dizzy;
      body.rotation.x = Math.cos(t * 7) * 0.08 * dizzy;
    },
  };
});

// ── 지우개 조각 몬스터 (monsters.html?set=eraser) ──
const eraser = [];

const RUBBER = (c) => mat(c, 0.95);

// 1. 귀퉁이: 지우개 모서리가 똑 떨어져 나온 조각. 모서리로 서 보려다 매번 콩 넘어짐
eraser.push(() => {
  const g = new THREE.Group();
  const W = 0.062, H = 0.046, D = 0.046;
  const body = new THREE.Group();
  body.position.x = -W / 2;
  g.add(body);
  const m = mesh(eraserChunk(W, H, D, { broken: ['+x', '-z'], seed: 1 }), RUBBER('#f4f1ea'), body, '몸');
  m.position.set(W / 2, H / 2, 0);
  dotEyes(m, { x: 0.011, y: 0.004, z: D / 2, r: 0.0065 });
  blush(m, { x: 0.02, y: -0.006, z: D / 2 - 0.001, r: 0.006 });
  const mouth = smallMouth(m, { y: -0.006, z: D / 2 + 0.001, r: 0.004 });
  return {
    g, name: '귀퉁이', desc: '모서리로 서 보려다 맨날 넘어짐',
    update(t) {
      const c = t % 3;
      let a;
      if (c < 1.4) { const k = c / 1.4; a = k * k * (3 - 2 * k) * 1.25; }
      else if (c < 1.8) a = 1.25 + Math.sin((c - 1.4) * 30) * 0.05;
      else if (c < 2.1) a = 1.25 * (1 - ((c - 1.8) / 0.3) ** 2);
      else a = Math.abs(Math.sin((c - 2.1) * 16)) * 0.14 * Math.exp(-(c - 2.1) * 5);
      body.rotation.z = a;
      mouth.rotation.z = c > 1.8 && c < 2.6 ? 0 : PI; // 넘어지면 입이 삐죽
    },
  };
});

// 2. 반쪽이: 반으로 부러진 지우개. 나머지 반쪽을 찾아 두리번두리번
eraser.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const W = 0.072, H = 0.04, D = 0.038;
  const m = mesh(eraserChunk(W, H, D, { broken: ['+x'], seed: 2, amp: 0.0045, r: 0.009, soft: true }), RUBBER('#f6f3ec'), body, '몸');
  m.position.y = H / 2;
  eraserSleeve(body, W, H, D, 0.009); // 종이 옷은 왼쪽 절반만 남음
  dotEyes(body, { x: 0.0075, y: H * 0.55, z: D / 2, r: 0.0042 }); // 반쪽이는 작은 점눈
  body.children.slice(-4).forEach((e) => (e.position.x += 0.017)); // 눈은 맨살 쪽으로
  smallMouth(body, { y: H * 0.32, z: D / 2 + 0.001, r: 0.0035, frown: true }).position.x = 0.017;
  return {
    g, name: '반쪽이', desc: '나머지 반쪽을 찾아 두리번',
    update(t) {
      const c = t % 4;
      // 왼쪽 보고 멈칫, 오른쪽 보고 멈칫, 한숨
      const look = c < 1 ? 0.7 * Math.sin(c / 1 * PI / 2) : c < 2 ? 0.7 : c < 2.6 ? 0.7 - 1.4 * ((c - 2) / 0.6) : c < 3.4 ? -0.7 : -0.7 * (1 - (c - 3.4) / 0.6);
      body.rotation.y = look;
      body.position.y = Math.abs(Math.sin(t * 5)) * 0.003;
      body.rotation.z = c > 3.4 ? Math.sin((c - 3.4) / 0.6 * PI) * 0.08 : 0;
    },
  };
});

// 3. 꼬질이: 연필 가루가 잔뜩 묻은 조각. 뒹굴수록 더 꼬질꼬질
eraser.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const W = 0.06, H = 0.042, D = 0.044;
  const dirty = canvasTexture('dirtyEraser', 128, 128, (c, w, h) => {
    c.fillStyle = '#ece6da';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const x = ((i * 37) % 128), y = ((i * 71 + 19) % 128), r = 8 + (i * 13) % 18;
      const gr = c.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(70,70,82,0.55)');
      gr.addColorStop(1, 'rgba(70,70,82,0)');
      c.fillStyle = gr;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  const m = mesh(eraserChunk(W, H, D, { broken: ['-x', '+y'], seed: 3 }), new THREE.MeshStandardMaterial({ map: dirty, roughness: 0.95 }), body, '몸');
  m.position.y = H / 2;
  dotEyes(body, { x: 0.011, y: 0.024, z: D / 2, r: 0.0065, big: true });
  smallMouth(body, { y: 0.012, z: D / 2 + 0.001, r: 0.004, frown: true });
  const crumbs = [];
  for (let i = 0; i < 5; i++) { // 흘린 연필 가루
    const cr = mesh(ball(0.0035 + (i % 3) * 0.0012, 8), mat('#4a4a55', 0.8), g, '가루');
    cr.position.set(Math.cos(i * 1.9) * 0.05, 0.002, Math.sin(i * 1.9) * 0.04 + 0.01);
    crumbs.push(cr);
  }
  return {
    g, name: '꼬질이', desc: '연필 가루 묻어 꼬질, 닦을수록 번짐',
    update(t) {
      const roll = Math.sin(t * 2.4);
      body.rotation.z = roll * 0.22;
      body.position.x = roll * 0.008;
      body.position.y = Math.abs(roll) * 0.006; // 모서리로 굴러서 살짝 들림
      crumbs.forEach((cr, i) => (cr.position.y = 0.002 + Math.max(0, Math.sin(t * 4.8 + i)) * 0.004));
    },
  };
});

// 4. 가루삼형제: 지우개 가루 셋. 셋이 합쳐도 지우개 귀퉁이만 함, 쫄쫄 줄지어 따라감
eraser.push(() => {
  const g = new THREE.Group();
  const kids = [];
  [[0.03, '#f4f1ea'], [0.023, '#ffc4cf'], [0.017, '#f4f1ea']].forEach(([s, col], i) => {
    const b = new THREE.Group();
    g.add(b);
    const m = mesh(eraserChunk(s, s * 0.85, s, { broken: ['+x', '-x', '+y'], seed: 4 + i, r: s * 0.18, amp: s * 0.08 }), RUBBER(col), b, '몸');
    m.position.y = s * 0.425;
    dotEyes(b, { x: s * 0.2, y: s * 0.5, z: s / 2, r: s * 0.13 });
    blush(b, { x: s * 0.35, y: s * 0.34, z: s / 2 - 0.001, r: s * 0.11 });
    kids.push([b, s, i]);
  });
  return {
    g, name: '가루삼형제', desc: '셋이 합쳐도 지우개 한 귀퉁이',
    update(t) {
      kids.forEach(([b, s, i]) => {
        const ph = t * 6 - i * 1.3;
        const x = 0.045 - i * 0.04 + Math.sin(t * 0.9 - i * 0.6) * 0.015;
        b.position.set(x, Math.max(0, Math.sin(ph)) * 0.012, Math.cos(t * 0.9 - i * 0.6) * 0.006);
        b.rotation.z = Math.sin(ph) * 0.12;
        const sq = Math.max(0, -Math.sin(ph));
        b.scale.set(1 + sq * 0.1, 1 - sq * 0.15, 1 + sq * 0.1);
      });
    },
  };
});

// 5. 콕콕이: 샤프로 콕콕 찔려서 샤프심이 박힌 분홍 조각. 늘 겁먹고 바들바들
eraser.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const W = 0.056, H = 0.044, D = 0.046;
  const m = mesh(eraserChunk(W, H, D, { broken: ['-x'], seed: 7 }), RUBBER('#ffb3c1'), body, '몸');
  m.position.y = H / 2;
  const leadMat = mat('#3a3a42', 0.4);
  const leads = [];
  [[-0.012, -0.008, 0.034, 0.35, -0.3], [0.006, 0.006, 0.042, -0.15, 0.25], [0.017, -0.012, 0.028, -0.45, -0.2]].forEach(([x, z, len, rz, rx]) => {
    const piv = new THREE.Group();
    piv.position.set(x, H - 0.004, z);
    piv.rotation.set(rx, 0, rz);
    body.add(piv);
    mesh(new THREE.CylinderGeometry(0.0014, 0.0014, len, 6).translate(0, len / 2, 0), leadMat, piv, '샤프심');
    leads.push([piv, rz, rx]);
  });
  for (const [x, z] of [[-0.004, 0.012], [0.012, 0.014], [-0.018, 0.008]]) { // 찔린 구멍
    const hole = mesh(new THREE.CircleGeometry(0.0022, 10).rotateX(-PI / 2), leadMat, body, '구멍');
    hole.position.set(x, H + 0.0003, z);
    hole.userData.noOutline = true;
  }
  dotEyes(body, { x: 0.011, y: 0.024, z: D / 2, r: 0.006, big: true });
  smallMouth(body, { y: 0.012, z: D / 2 + 0.001, r: 0.0035, frown: true });
  const tear = mesh(ball(0.004, 12).scale(0.8, 1.3, 0.8), mat('#bfe8ff', 0.2), body, '눈물');
  return {
    g, name: '콕콕이', desc: '샤프에 찔려서 심이 박힘',
    update(t) {
      body.position.x = Math.sin(t * 45) * 0.0012; // 바들바들
      const c = t % 2.8;
      const flinch = c > 2.2 ? Math.sin((c - 2.2) / 0.6 * PI) : 0; // 또 찔릴까 봐 움찔
      body.scale.set(1 + flinch * 0.06, 1 - flinch * 0.12, 1 + flinch * 0.06);
      leads.forEach(([p, rz, rx], i) => {
        p.rotation.z = rz + Math.sin(t * 9 + i * 2) * 0.08 + flinch * 0.15 * Math.sign(rz);
        p.rotation.x = rx + Math.cos(t * 8 + i) * 0.05;
      });
      const k = (t * 0.7) % 1; // 눈물 주르륵
      tear.position.set(0.019, 0.022 - k * 0.014, D / 2 + 0.001);
      tear.scale.setScalar(k < 0.85 ? 1 : (1 - k) / 0.15);
    },
  };
});

// 6. 딸기향조각: 딸기 모양 향기 지우개가 부서진 반쪽. 향기만 아직 폴폴
eraser.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const pts = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28, a = t * PI;
    pts.push(new THREE.Vector2(Math.max(Math.sin(a) * 0.044 * (0.5 + 0.5 * t), 0.0001), (1 - Math.cos(a)) / 2 * 0.078));
  }
  const geo = new THREE.LatheGeometry(pts, 56);
  const p = geo.attributes.position;
  const CUT = 0.012;
  for (let i = 0; i < p.count; i++) if (p.getX(i) > CUT) p.setX(i, CUT); // 오른쪽을 잘라 냄
  geo.computeVertexNormals();
  mesh(geo, mat('#ff5a6e', 0.85), body, '몸');
  // 부서진 단면: 잘린 자리의 윤곽을 따라 만든 연분홍 판, 울퉁불퉁하게
  const side = [];
  for (const q of pts) if (q.x > CUT) side.push([Math.sqrt(q.x * q.x - CUT * CUT), q.y]);
  const shape = new THREE.Shape();
  side.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
  for (let i = side.length - 1; i >= 0; i--) shape.lineTo(-side[i][0], side[i][1]);
  const cutGeo = new THREE.ShapeGeometry(shape, 8);
  cutGeo.rotateY(PI / 2); // 판이 +x 쪽을 바라보게 (모양의 x → 월드 -z)
  const cp = cutGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const y = cp.getY(i), z = cp.getZ(i);
    cp.setX(i, CUT + 0.0006 + (Math.sin(y * 420) * Math.sin(z * 380) * 0.6 + Math.sin(y * 900 + z * 700) * 0.4) * 0.002);
  }
  cutGeo.computeVertexNormals();
  mesh(cutGeo, new THREE.MeshStandardMaterial({ color: '#ffd9de', roughness: 0.95, side: THREE.DoubleSide }), body, '단면');
  const seedMat = mat('#ffe27a', 0.6);
  for (let i = 0; i < 14; i++) { // 딸기씨 (부서진 쪽은 빼고)
    const t = 0.25 + (i % 5) * 0.13, ph = PI * 0.55 + i * 0.55;
    if (Math.sin(ph) * 0.044 > CUT - 0.006) continue;
    const a = t * PI, r = Math.sin(a) * 0.044 * (0.5 + 0.5 * t);
    if (Math.abs(Math.sin(ph)) < 0.45 && Math.cos(ph) > 0 && t > 0.4 && t < 0.75) continue; // 얼굴 자리
    const s = mesh(ball(0.0028, 8).scale(1, 1.5, 0.5), seedMat, body, '씨');
    s.position.set(Math.sin(ph) * r * 1.01, (1 - Math.cos(a)) / 2 * 0.078, Math.cos(ph) * r * 1.01);
    s.lookAt(s.position.clone().multiplyScalar(2).setY(s.position.y));
    s.userData.noOutline = true;
  }
  const green = mat('#6cc45a', 0.7);
  for (let i = 0; i < 5; i++) {
    const lf = mesh(ball(0.012, 12).scale(0.6, 0.2, 1.4).translate(0, 0, 0.012), green, body, '꼭지잎');
    lf.position.y = 0.077;
    lf.rotation.set(-0.25, i / 5 * PI * 2 + 0.6, 0);
  }
  mesh(new THREE.CylinderGeometry(0.002, 0.0025, 0.012, 8).translate(0, 0.083, 0), green, body, '꼭지');
  dotEyes(body, { x: 0.011, y: 0.044, z: 0.04, r: 0.0065 });
  blush(body, { x: 0.021, y: 0.036, z: 0.035, r: 0.0055 });
  smallMouth(body, { y: 0.035, z: 0.0415, r: 0.004 });
  const hs = new THREE.Shape(), s = 0.006;
  hs.moveTo(0, -s);
  hs.bezierCurveTo(s * 1.7, -s * 0.1, s * 1.1, s * 1.4, 0, s * 0.55);
  hs.bezierCurveTo(-s * 1.1, s * 1.4, -s * 1.7, -s * 0.1, 0, -s);
  const heartGeo = new THREE.ExtrudeGeometry(hs, { depth: 0.002, bevelEnabled: false });
  const hearts = [0, 1, 2].map(() => {
    const h = mesh(heartGeo, mat('#ff8fb1', 0.6), g, '향기');
    h.userData.noOutline = true;
    return h;
  });
  g.rotation.y = -0.55; // 부서진 단면이 보이게
  return {
    g, name: '딸기향조각', desc: '향기는 남았는데 반쪽뿐',
    update(t) {
      body.rotation.z = Math.sin(t * 1.6) * 0.06;
      body.position.y = Math.abs(Math.sin(t * 3.2)) * 0.003;
      hearts.forEach((h, i) => {
        const k = (t * 0.45 + i / 3) % 1;
        h.position.set(-0.01 + Math.sin(k * 7 + i * 2) * 0.012, 0.09 + k * 0.06, 0);
        h.rotation.y = 0.55 + Math.sin(k * 5) * 0.4;
        h.scale.setScalar(Math.sin(k * PI) * 1.1);
      });
    },
  };
});

// ── 반쪽이 모션 시안 (monsters.html?set=banjjok): 같은 반쪽이로 게임에 쓸 동작을 하나씩 반복 ──
const banjjok = [];
const seg = (u, a, b) => THREE.MathUtils.clamp((u - a) / (b - a), 0, 1);
const ease = (x) => x * x * (3 - 2 * x);

// g(자리) > move(이동·점프) > body(바닥 가운데 기준 기울기·찌부) > 지우개
// 반쪽이 눈 모양들: e 는 얼굴 표면에 놓인 눈 하나의 자리(깜빡일 때 e 를 위아래로 납작하게), s 는 -1 왼눈 / 1 오른눈
const GRAY = mat('#9a948c', 0.9);
const EYE_STYLES = {
  dot: { name: '점눈', desc: '작은 까만 점 + 반짝', gap: 0.0075, build(e) {
    mesh(ball(0.0042, 14).scale(1, 1.25, 0.6), BLACK, e, '눈');
    mesh(ball(0.0015, 8), WHITE, e, '눈').position.set(0.0014, 0.0019, 0.0025);
  } },
  sparkle: { name: '반짝 큰 눈', desc: '크고 촉촉, 반짝이 두 개', gap: 0.0105, build(e) {
    mesh(ball(0.0085, 18).scale(1, 1.2, 0.5), BLACK, e, '눈');
    mesh(ball(0.0029, 10), WHITE, e, '눈').position.set(0.0027, 0.0038, 0.0042);
    mesh(ball(0.0014, 8), WHITE, e, '눈').position.set(-0.0028, -0.0036, 0.0038);
  } },
  blank: { name: '멍한 눈', desc: '흰자에 눈동자가 바깥으로 쏠림', gap: 0.0095, build(e, s) {
    mesh(ball(0.0075, 18).scale(1, 1.1, 0.4), WHITE, e, '눈');
    mesh(ball(0.003, 10).scale(1, 1, 0.5), BLACK, e, '눈').position.set(s * 0.0025, -0.0015, 0.003);
  } },
  happy: { name: '웃는 반달눈', desc: '^ ^ 늘 기분 좋아 보임', gap: 0.0085, build(e) {
    const arc = mesh(new THREE.TorusGeometry(0.0045, 0.0013, 8, 16, PI), BLACK, e, '눈');
    arc.position.set(0, -0.0015, 0.0005);
  } },
  sleepy: { name: '졸린 눈', desc: '눈꺼풀이 반쯤 내려옴', gap: 0.0085, build(e) {
    mesh(new THREE.SphereGeometry(0.0065, 16, 8, 0, PI * 2, PI / 2, PI / 2).scale(1, 1, 0.5), BLACK, e, '눈');
    mesh(new THREE.CapsuleGeometry(0.0011, 0.014, 4, 8).rotateZ(PI / 2), BLACK, e, '눈').position.z = 0.0005;
  } },
  odd: { name: '짝짝이 눈', desc: '반쪽이라 눈도 짝짝이', gap: 0.009, build(e, s) {
    const r = s < 0 ? 0.0075 : 0.0038;
    mesh(ball(r, 16).scale(1, 1.2, 0.55), BLACK, e, '눈');
    mesh(ball(r * 0.35, 8), WHITE, e, '눈').position.set(r * 0.35, r * 0.45, r * 0.55);
    if (s > 0) e.position.y -= 0.002;
  } },
  erased: { name: '반쯤 지워진 눈', desc: '오른눈이 지우개에 반 지워짐', gap: 0.0085, build(e, s) {
    if (s < 0) {
      mesh(ball(0.006, 14).scale(1, 1.25, 0.6), BLACK, e, '눈');
      mesh(ball(0.0021, 8), WHITE, e, '눈').position.set(0.002, 0.0027, 0.0035);
      return;
    }
    mesh(new THREE.SphereGeometry(0.006, 14, 10, -PI / 2, PI).scale(1, 1.25, 0.6), BLACK, e, '눈'); // 왼쪽 반만 남음
    const smudge = mesh(ball(0.0055, 12).scale(1.1, 1.3, 0.15), GRAY, e, '눈'); // 지운 자국
    smudge.position.set(0.0035, 0, -0.0004);
    smudge.userData.noOutline = true;
  } },
  sad: { name: '시무룩 눈썹', desc: '세로 콩눈 + 처진 눈썹', gap: 0.0085, build(e, s) {
    mesh(ball(0.0045, 14).scale(1, 1.55, 0.6), BLACK, e, '눈');
    mesh(ball(0.0016, 8), WHITE, e, '눈').position.set(0.0014, 0.003, 0.0026);
    const brow = mesh(new THREE.CapsuleGeometry(0.0011, 0.007, 4, 8).rotateZ(PI / 2), BLACK, e, '눈썹');
    brow.position.set(0, 0.0115, 0.0003);
    brow.rotation.z = -s * 0.38; // 안쪽 끝이 올라간 걱정 눈썹
  } },
};

function makeBanjjok(color = '#f6f3ec', { sleeve = true, broken = '+x', seed = 2, eyes: eyeStyle = 'dot' } = {}) {
  const W = 0.072, H = 0.04, D = 0.038;
  const g = new THREE.Group();
  const move = new THREE.Group();
  g.add(move);
  const body = new THREE.Group();
  move.add(body);
  const m = mesh(eraserChunk(W, H, D, { broken: [broken], seed, amp: 0.0045, r: 0.009, soft: true }), RUBBER(color), body, '몸');
  m.position.y = H / 2;
  let faceX = 0;
  if (sleeve) {
    eraserSleeve(body, W, H, D, 0.009);
    faceX = 0.017; // 얼굴은 맨살 쪽
  }
  const eyes = [];
  const ES = EYE_STYLES[eyeStyle];
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(faceX + s * ES.gap, H * 0.55, D / 2);
    body.add(e);
    ES.build(e, s);
    eyes.push(e);
  }
  const mouth = smallMouth(body, { y: H * 0.3, z: D / 2 + 0.001, r: 0.0035, frown: true });
  mouth.position.x = faceX;
  return {
    g, move, body, eyes, mouth, W, H, D,
    liftZ: (a) => (W / 2) * Math.abs(Math.sin(a)), // 옆으로 기울 때 모서리가 땅에 안 박히게
    liftX: (a) => (D / 2) * Math.abs(Math.sin(a)), // 앞뒤로 기울 때
    eye(sx, sy) { eyes.forEach((e) => e.scale.set(sx, sy, 1)); },
    reset() {
      move.position.set(0, 0, 0);
      move.rotation.set(0, 0, 0);
      body.rotation.set(0, 0, 0);
      body.scale.set(1, 1, 1);
      this.eye(1, 1);
      mouth.rotation.z = 0;
      mouth.scale.setScalar(1);
    },
  };
}
function motion(name, desc, period, fn, extra) {
  banjjok.push(() => {
    const B = makeBanjjok();
    extra?.(B);
    return { g: B.g, name, desc, update(t) { B.reset(); fn(t % period, B, t); } };
  });
}
const blinkAt = (B, t) => { if (t % 2.7 > 2.58) B.eye(1, 0.15); };

// 1. 대기: 왼쪽 오른쪽 두리번, 반쪽이 없으면 한숨
motion('대기', '두리번두리번, 없으면 한숨', 4, (c, B, t) => {
  B.body.rotation.y = c < 1 ? 0.7 * Math.sin(c * PI / 2) : c < 2 ? 0.7 : c < 2.6 ? 0.7 - 1.4 * ((c - 2) / 0.6) : c < 3.4 ? -0.7 : -0.7 * (1 - (c - 3.4) / 0.6);
  B.move.position.y = Math.abs(Math.sin(t * 5)) * 0.002;
  if (c > 3.4) {
    const k = Math.sin((c - 3.4) / 0.6 * PI);
    B.body.rotation.z = k * 0.08;
    B.move.position.y += B.liftZ(k * 0.08);
    B.eye(1, 1 - 0.6 * k);
  } else blinkAt(B, t);
});

// 2. 걷기: 부러진 쪽이 무거워서 늘 그쪽으로 기운 채 뒤뚱뒤뚱
motion('걷기', '단면 쪽이 무거워 기우뚱 뒤뚱', 2 * PI / 0.7, (c, B, t) => {
  const ph = (t * 2.5) % 1;
  const side = Math.floor(t * 2.5) % 2 ? 1 : -1;
  const hop = Math.sin(ph * PI);
  const tilt = side * 0.14 * hop - 0.07;
  B.body.rotation.z = tilt;
  B.body.scale.set(1 + (1 - hop) * 0.05, 1 - (1 - hop) * 0.07, 1);
  B.move.position.set(Math.sin(t * 0.7) * 0.035, hop * 0.01 + B.liftZ(tilt), 0);
  B.body.rotation.y = Math.cos(t * 0.7) * 0.55; // 가는 쪽을 봄
  blinkAt(B, t);
});

// 3. 발견: 깜짝 폴짝! 혹시 내 반쪽? 하고 앞으로 쭉 기울여 기대
motion('발견', '깜짝! 혹시 내 반쪽?', 2.8, (c, B, t) => {
  const crouch = Math.sin(seg(c, 0.05, 0.3) * PI);
  const jump = Math.sin(seg(c, 0.3, 0.7) * PI);
  const land = Math.sin(seg(c, 0.7, 0.85) * PI);
  B.body.scale.set(1 + (crouch + land) * 0.08, 1 - (crouch + land) * 0.14, 1);
  const lean = ease(seg(c, 0.85, 1.1)) * (1 - ease(seg(c, 2.0, 2.3)));
  const rx = lean * (0.2 + Math.sin(t * 28) * 0.025);
  B.body.rotation.x = rx;
  B.move.position.y = jump * 0.026 + B.liftX(rx);
  const wide = c > 0.3 && c < 2.2;
  if (wide) { B.eye(1.5, 1.6); B.mouth.rotation.z = PI; B.mouth.scale.setScalar(1.3); } else blinkAt(B, t);
  B.bang.visible = wide;
  B.bang.scale.setScalar(ease(seg(c, 0.3, 0.45)) * (1 + Math.sin(seg(c, 0.45, 0.7) * PI) * 0.25));
}, (B) => {
  const bang = new THREE.Group();
  bang.position.set(0.017, B.H + 0.03, 0);
  const orange = mat('#ff9d3c', 0.5);
  mesh(new THREE.CapsuleGeometry(0.0042, 0.014, 4, 10), orange, bang, '느낌표').position.y = 0.014;
  mesh(ball(0.0045, 10), orange, bang, '느낌표').position.y = -0.003;
  B.move.add(bang);
  B.bang = bang;
});

// 4. 공격 ①: 뒤로 젖혀 힘 모았다가 몸통으로 쿵! 박고 어질
motion('공격 ① 몸통박치기', '젖혔다가 쿵! 박고 어질어질', 2.8, (c, B, t) => {
  const wind = ease(seg(c, 0, 0.6)), lunge = ease(seg(c, 0.6, 0.75)), recover = ease(seg(c, 1.0, 1.4)), back = ease(seg(c, 1.4, 2.1));
  let rx = -0.35 * wind;
  if (c >= 0.6) rx = -0.35 + 0.95 * lunge;
  if (c >= 1.0) rx = 0.6 * (1 - recover);
  const z = c < 0.6 ? -0.012 * wind : c < 1.4 ? -0.012 + 0.065 * lunge : 0.053 * (1 - back);
  B.body.rotation.x = rx;
  B.body.scale.set(1 + wind * (1 - lunge) * 0.06, 1 - wind * (1 - lunge) * 0.1, 1);
  B.move.position.set(0, B.liftX(rx), z);
  const dizzy = c > 0.8 ? 1 - seg(c, 0.8, 1.8) : 0;
  B.body.rotation.y = Math.sin(t * 13) * 0.18 * dizzy;
  if (c < 0.6) B.eye(1.1, 0.35); // 끙차
  else if (c < 0.8) B.eye(1.4, 1.4);
  else if (dizzy > 0) B.eye(1, 0.6 + 0.4 * Math.sin(t * 13));
  B.stars.forEach((s, i) => {
    const k = seg(c, 0.75, 1.3);
    const a = i / B.stars.length * PI * 2 + 0.4;
    s.visible = k > 0 && k < 1;
    s.position.set(0.017 + Math.cos(a) * k * 0.035, B.H * 0.6 + Math.sin(a) * k * 0.03, B.D / 2 + 0.065);
    s.scale.setScalar(Math.sin(k * PI));
    s.rotation.z = k * 4;
  });
}, (B) => {
  const yel = mat('#ffd34d', 0.5);
  B.stars = [0, 1, 2, 3, 4].map(() => {
    const s = mesh(new THREE.OctahedronGeometry(0.006, 0).scale(1, 1, 0.4), yel, B.g, '별');
    s.userData.noOutline = true;
    return s;
  });
});

// 5. 공격 ②: 앞으로 엎드려 박박 문질러 지우기, 가루가 폴폴
motion('공격 ② 박박 문지르기', '엎드려 박박 지우면 가루 폴폴', 2.8, (c, B, t) => {
  const lean = ease(seg(c, 0, 0.3)) * (1 - ease(seg(c, 1.7, 2.0)));
  const rx = 0.45 * lean;
  const rubbing = c > 0.3 && c < 1.7;
  const rub = rubbing ? Math.sin((c - 0.3) * PI * 2 * 6) : 0;
  B.body.rotation.x = rx;
  B.body.rotation.z = rub * 0.07;
  B.move.position.set(rub * 0.016, B.liftX(rx) + B.liftZ(rub * 0.07), 0.012 * lean);
  if (rubbing) B.eye(1.1, 0.3);
  else if (c > 2.0 && c < 2.6) { // 뿌듯
    B.move.position.y += Math.sin(seg(c, 2.0, 2.35) * PI) * 0.008;
    B.mouth.rotation.z = PI;
    B.eye(1, 0.4);
  } else blinkAt(B, t);
  // 가루가 하나씩 밀려 나와 살짝 튀었다가 바닥에 내려앉아 쌓이고, 끝나면 사라짐
  B.crumbs.forEach((cr, i) => {
    const t0 = 0.32 + i * 0.11;
    const k = seg(c, t0, t0 + 0.35);
    const fade = 1 - seg(c, 2.3, 2.7);
    cr.visible = c > t0 && fade > 0;
    const s = i % 2 ? 1 : -1;
    const x1 = s * (0.022 + (i % 4) * 0.009), z1 = B.D / 2 + 0.012 + (i % 3) * 0.011;
    cr.position.set(x1 * k, 0.0015 + Math.sin(k * PI) * 0.012, B.D / 2 * (1 - k) + z1 * k);
    cr.rotation.set(k * 3 * s, i * 1.3 + k * 2, k * 4);
    if (k >= 1) cr.rotation.set(0, i * 1.3, 0); // 바닥에 납작 누움
    cr.scale.setScalar(fade);
  });
}, (B) => {
  // 지우개 가루: 문지를 때 밀려 나오는 가늘고 꼬불꼬불 말린 실 모양
  const rm = RUBBER('#d6cebf');
  B.crumbs = Array.from({ length: 12 }, (_, i) => {
    const len = 0.009 + (i % 4) * 0.003, curl = 1.2 + (i % 3) * 0.9;
    const pts = [];
    for (let j = 0; j <= 10; j++) {
      const u = j / 10;
      pts.push(new THREE.Vector3(u * len - len / 2, Math.sin(u * curl * PI) * 0.0018, Math.cos(u * curl * PI) * 0.0012));
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0014 - (i % 2) * 0.0003, 5);
    const cr = mesh(tube, rm, B.g, '가루');
    cr.userData.noOutline = true; // 가는 실이라 외곽선을 두르면 시커메짐
    return cr;
  });
});

// 6. 맞음: 찌그러지며 뒤로 밀리고, 부러진 쪽에서 조각이 톡 떨어짐
motion('맞음', '찌그러지고 조각이 톡 떨어짐', 2.4, (c, B, t) => {
  const hit = ease(seg(c, 0.12, 0.2)) * (1 - ease(seg(c, 0.35, 1.1)));
  const rx = -0.3 * hit;
  B.body.rotation.x = rx;
  B.body.scale.set(1 + 0.2 * hit, 1 - 0.3 * hit, 1 + 0.1 * hit);
  B.move.position.set(Math.sin(t * 50) * 0.003 * hit, B.liftX(rx), -0.035 * hit);
  if (hit > 0.05) { B.eye(1.3, 0.12); B.mouth.scale.setScalar(1.4); } else blinkAt(B, t);
  const k = seg(c, 0.18, 0.75);
  const fade = 1 - seg(c, 1.8, 2.2);
  B.chip.visible = c > 0.18 && fade > 0;
  B.chip.position.set(B.W / 2 + 0.004 + k * 0.05, (B.H * 0.6) * (1 - k) + 0.006 * k + Math.sin(k * PI) * 0.03, 0.004);
  B.chip.rotation.set(k * 5, 0, -k * 7);
  B.chip.scale.setScalar(fade);
}, (B) => {
  B.chip = mesh(eraserChunk(0.012, 0.011, 0.012, { broken: ['+x', '-x', '+y'], seed: 11, r: 0.002, amp: 0.001 }), RUBBER('#f6f3ec'), B.g, '조각');
});

// 7. 쓰러짐: 부들부들 → 폴짝 → 단면 쪽으로 쿵 → 눈 꼭 감고 → 펑 사라졌다 다시 등장
motion('쓰러짐', '단면 쪽으로 쿵, 펑 사라짐', 4.2, (c, B, t) => {
  if (c < 0.4) { B.move.position.x = Math.sin(t * 60) * 0.003; B.eye(1.4, 1.4); }
  const hop = Math.sin(seg(c, 0.4, 0.75) * PI) * 0.02;
  const a = -PI / 2 * ease(seg(c, 0.55, 0.95)) + Math.sin(seg(c, 0.95, 1.2) * PI) * 0.12;
  B.body.rotation.z = a;
  B.move.position.y = hop + B.liftZ(a);
  if (c > 0.95) { B.eye(1.2, 0.12); B.mouth.scale.setScalar(1.3); }
  const gone = ease(seg(c, 2.2, 2.55));
  const back = ease(seg(c, 3.5, 3.9));
  if (c >= 3.5) { B.body.rotation.z = 0; B.move.position.y = 0; B.eye(1, 1); B.mouth.scale.setScalar(1); }
  B.body.scale.setScalar(c < 3.5 ? 1 - gone : back);
  if (c >= 3.5) B.body.scale.set(back, back * (1 + Math.sin(back * PI) * 0.2), back);
  B.puffs.forEach((p, i) => {
    const k = seg(c, 2.2, 2.9);
    const ang = i / B.puffs.length * PI * 2;
    p.visible = k > 0 && k < 1;
    p.position.set(Math.cos(ang) * (0.01 + k * 0.04), 0.012 + k * 0.012 + Math.sin(ang) * 0.004, Math.sin(ang) * (0.01 + k * 0.04));
    p.scale.setScalar(Math.sin(k * PI) * 1.2);
  });
}, (B) => {
  const wm = mat('#ffffff', 0.9);
  B.puffs = Array.from({ length: 7 }, () => mesh(ball(0.011, 12), wm, B.g, '연기'));
});

// 8. 특기: 다른 반쪽이 와서 맞대 보지만 색도 모양도 안 맞음 → 상대는 떠나고 시무룩
motion('특기 짝 맞추기', '맞대 봤는데 안 맞아서 시무룩', 5.4, (c, B, t) => {
  const P = B.partner;
  const inK = ease(seg(c, 0, 1.0));
  const outK = ease(seg(c, 2.7, 3.7));
  let px = 0.17 - (0.17 - 0.074) * inK;
  const bounce = Math.sin(seg(c, 1.9, 2.25) * PI);
  px += bounce * 0.02 + outK * 0.12;
  P.reset();
  P.move.position.set(px, Math.abs(Math.sin(c * 9)) * 0.006 * (c < 1 || (c > 2.7 && c < 3.7) ? 1 : 0), 0);
  P.g.scale.setScalar(1 - seg(c, 3.4, 3.7));
  P.g.visible = c < 3.7;
  B.body.rotation.y = c < 2.7 ? 0.5 * ease(seg(c, 0.2, 0.6)) : 0.5 * (1 - ease(seg(c, 2.7, 3.2)));
  P.body.rotation.y = -0.4;
  const happy = c > 1.0 && c < 1.9;
  if (happy) {
    const j = Math.abs(Math.sin((c - 1.0) * PI * 2.2)) * 0.012;
    B.move.position.y = j; P.move.position.y = j;
    B.eye(1.4, 1.5); P.eye(1.4, 1.5);
    B.mouth.rotation.z = PI; P.mouth.rotation.z = PI;
  }
  if (c > 1.6 && c < 1.9) { // 꾹 맞대기
    const sq = Math.sin(seg(c, 1.6, 1.9) * PI);
    B.body.scale.set(1 - sq * 0.06, 1 + sq * 0.04, 1);
    P.body.scale.set(1 - sq * 0.06, 1 + sq * 0.04, 1);
  }
  if (c > 1.9 && c < 2.7) { // 띠용 튕겨 나가고, 상대가 도리도리
    B.move.position.x = -bounce * 0.01;
    B.body.rotation.z = Math.sin((c - 1.9) * 20) * 0.08 * (1 - seg(c, 1.9, 2.5));
    B.move.position.y = B.liftZ(B.body.rotation.z);
    P.body.rotation.y = -0.4 + Math.sin((c - 2.2) * 18) * 0.35 * (c > 2.2 ? 1 : 0);
    B.eye(1.2, 1.2);
  }
  if (c > 3.2) { // 시무룩
    const k = ease(seg(c, 3.2, 3.6)) * (1 - ease(seg(c, 5.0, 5.4)));
    B.body.rotation.z = 0.1 * k;
    B.move.position.y = B.liftZ(0.1 * k);
    B.eye(1, 1 - 0.55 * k);
  } else if (!happy && c < 1.0) blinkAt(B, t);
}, (B) => {
  B.partner = makeBanjjok('#ffc4cf', { sleeve: false, broken: '-x', seed: 9 });
  B.g.add(B.partner.g);
});

// ── 반쪽이 눈 시안 (monsters.html?set=banjjokEyes): 같은 몸에 눈만 바꿔 끼워 비교 ──
const banjjokEyes = Object.entries(EYE_STYLES).map(([key, st]) => () => {
  const B = makeBanjjok(undefined, { eyes: key });
  return {
    g: B.g, name: st.name, desc: st.desc,
    update(t) {
      B.reset();
      B.body.rotation.y = Math.sin(t * 0.8 + key.length) * 0.3;
      B.move.position.y = Math.abs(Math.sin(t * 2.5)) * 0.003;
      blinkAt(B, t + key.length * 0.3);
    },
  };
});

// ── 고양이 몬스터 (monsters.html?set=cat): 몬스터인데 하나같이 하찮은 고양이들 ──
const cat = [];

// 앉은 고양이 기본 몸: 동그란 몸 + 머리 + 앞발 + 꼬리
function sitCat(color, { belly = null, sleepy = false, tailColor = color } = {}) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  const fur = mat(color, 0.8);
  mesh(ball(0.045).scale(1, 1.1, 0.95).translate(0, 0.048, 0), fur, inner, '몸');
  if (belly) mesh(ball(0.028).scale(1, 1.25, 0.5).translate(0, 0.046, 0.031), mat(belly, 0.8), inner, '배');
  const head = new THREE.Group();
  head.position.set(0, 0.1, 0.012);
  inner.add(head);
  mesh(ball(0.038).scale(1.1, 0.95, 1), fur, head, '머리');
  const ears = catEars(head, color, { x: 0.024, y: 0.025 });
  const face = catFace(head, { R: 0.038, sx: 1.1, sleepy });
  const paws = [-1, 1].map((s) => {
    const pw = new THREE.Group();
    pw.position.set(s * 0.017, 0.009, 0.034);
    inner.add(pw);
    mesh(ball(0.011, 16).scale(1, 0.8, 1.4), mat(belly ?? color, 0.8), pw, '발');
    return pw;
  });
  const tail = catTail(inner, tailColor, [[0.03, 0.012, -0.03], [0.055, 0.008, 0], [0.05, 0.007, 0.03], [0.03, 0.007, 0.045]]);
  return { g, inner, head, ears, face, paws, tail };
}

// 1. 식빵냥: 식빵 자세로 굳어서 못 일어남
cat.push(() => {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const C = '#f4b26b';
  mesh(new RoundedBoxGeometry(0.12, 0.07, 0.1, 4, 0.03).translate(0, 0.035, 0), mat(C, 0.8), body, '몸');
  for (const x of [-0.028, 0, 0.028]) { // 등 줄무늬
    mesh(new RoundedBoxGeometry(0.011, 0.006, 0.06, 2, 0.003).translate(x, 0.0695, -0.012), mat('#d9853c', 0.85), body, '무늬');
  }
  const ears = catEars(body, C, { x: 0.03, y: 0.064, z: 0.022, h: 0.026, r: 0.015, tilt: 0.3 });
  const face = catFace(body, { front: 0.05, x: 0.017, y: 0.044, r: 0.0065 });
  for (const s of [-1, 1]) mesh(ball(0.01, 14).scale(1, 0.7, 1), mat('#fde7c8', 0.8), body, '발').position.set(s * 0.016, 0.005, 0.05);
  catTail(body, C, [[0.058, 0.008, -0.03], [0.07, 0.008, 0.01], [0.056, 0.008, 0.045], [0.03, 0.008, 0.056]]);
  return {
    g, name: '식빵냥', desc: '식빵 자세로 굳어서 못 일어남',
    update(t) {
      const c = t % 4;
      const tryUp = bump(c, 2.2, 3.1); // 일어나려고 낑낑…하다 포기
      body.position.y = tryUp * 0.006 + Math.sin(t * 40) * 0.0008 * tryUp;
      body.rotation.x = -tryUp * 0.06;
      body.scale.y = 1 + Math.sin(t * 2) * 0.015 - bump(c, 3.1, 3.35) * 0.08; // 숨쉬기, 포기하고 철퍼덕
      ears.forEach(([e, s]) => (e.rotation.z = -s * (0.3 + tryUp * 0.5)));
      face.blink(bump(c, 3.6, 3.8));
    },
  };
});

// 2. 하악냥: 하악질하는데 너무 작아서 하나도 안 무서움
cat.push(() => {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  const C = '#cfc8c0';
  const fur = mat(C, 0.85);
  const body = mesh(ball(0.028).scale(1, 0.85, 1.3).translate(0, 0, 0), fur, inner, '몸');
  body.position.y = 0.032;
  const legs = [];
  for (const [x, z] of [[-0.014, 0.022], [0.014, 0.022], [-0.014, -0.022], [0.014, -0.022]]) {
    const l = mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.022, 10).translate(0, 0.011, 0), fur, inner, '다리');
    l.position.set(x, 0, z);
    legs.push(l);
  }
  const head = new THREE.Group();
  head.position.set(0, 0.058, 0.03);
  inner.add(head);
  mesh(ball(0.03).scale(1.1, 0.95, 1), fur, head, '머리');
  const ears = catEars(head, C, { x: 0.019, y: 0.02, h: 0.024, r: 0.013 });
  const face = catFace(head, { R: 0.03, sx: 1.1, x: 0.012, y: 0.004, r: 0.0058 });
  const roar = mesh(ball(0.007, 14).scale(1, 1, 0.4), mat('#b8384f', 0.6), face.mouth, '입');
  roar.position.set(0, -0.004, 0.001);
  const tail = catTail(inner, C, [[0, 0.035, -0.035], [0, 0.05, -0.045], [0.004, 0.07, -0.045], [0.01, 0.08, -0.04]], 0.005);
  return {
    g, name: '하악냥', desc: '하악질하는데 소리가 "냐…"',
    update(t) {
      const c = t % 3;
      const h = bump(c, 1.3, 2.6);
      const k = Math.min(1, h * 1.6);
      body.scale.y = 1 + k * 0.35; // 등 둥글게 세우고 털 부풀리기
      body.position.y = 0.032 + k * 0.008;
      inner.scale.setScalar(1 + k * 0.1);
      inner.position.x = Math.sin(t * 70) * 0.0012 * k; // 바들바들
      inner.position.z = -k * 0.008;
      tail.scale.set(1 + k * 0.6, 1 + k * 0.2, 1 + k * 0.6);
      legs.forEach((l) => (l.scale.y = 1 + k * 0.4));
      roar.scale.set(1, Math.max(0.01, k), 1);
      face.mouth.scale.setScalar(1 + k * 0.3);
      ears.forEach(([e, s]) => (e.rotation.z = -s * (0.35 + k * 0.9)));
      head.rotation.x = -k * 0.15;
      face.blink(bump(c, 2.75, 2.9));
    },
  };
});

// 3. 녹은냥: 너무 편해서 녹아 버림, 일어나려다 다시 녹음
cat.push(() => {
  const g = new THREE.Group();
  const C = '#a9a4a0';
  const fur = mat(C, 0.7);
  const puddle = mesh(ball(1, 40), fur, g, '몸');
  puddle.position.y = 0.006;
  const head = new THREE.Group();
  g.add(head);
  mesh(ball(0.034), fur, head, '머리');
  const ears = catEars(head, C, { x: 0.02, y: 0.022, h: 0.026, r: 0.014, tilt: 0.55 });
  const face = catFace(head, { R: 0.034, x: 0.013, y: 0.002, r: 0.006, sleepy: true });
  catTail(g, C, [[0.05, 0.005, -0.04], [0.08, 0.005, -0.05], [0.1, 0.005, -0.03], [0.105, 0.006, -0.005]], 0.006);
  return {
    g, name: '녹은냥', desc: '편해서 녹음, 일어나려다 또 녹음',
    update(t) {
      const c = t % 4.5;
      const up = bump(c, 2.3, 3.6) ** 0.7;
      const wob = Math.sin(t * 2.2) * 0.004;
      puddle.scale.set(0.09 - up * 0.035 + wob, 0.02 + up * 0.035, 0.08 - up * 0.03 - wob);
      head.position.set(0, 0.032 + up * 0.032, 0.022 - up * 0.01);
      head.scale.set(1 + (1 - up) * 0.15, 0.72 + up * 0.28, 1);
      ears.forEach(([e, s]) => (e.rotation.z = -s * (0.55 - up * 0.25)));
      face.sleep(up < 0.5);
    },
  };
});

// 4. 빙글냥: 자기 꼬리 쫓다가 어지러워 벌러덩
cat.push(() => {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  g.add(spin);
  const fall = new THREE.Group();
  spin.add(fall);
  const C = '#fbf3e6', O = '#f4a259';
  const fur = mat(C, 0.8);
  mesh(ball(0.038).scale(1, 0.85, 1.3).translate(0, 0.04, 0), fur, fall, '몸');
  mesh(ball(0.02).scale(1.3, 0.5, 1.2).translate(0.012, 0.07, -0.01), mat(O, 0.8), fall, '무늬');
  for (const [x, z] of [[-0.016, 0.03], [0.016, 0.03], [-0.016, -0.03], [0.016, -0.03]]) {
    mesh(ball(0.01, 12).scale(1, 0.8, 1.2), fur, fall, '발').position.set(x, 0.007, z);
  }
  const head = new THREE.Group();
  head.position.set(0, 0.07, 0.04);
  fall.add(head);
  mesh(ball(0.033).scale(1.1, 0.95, 1), fur, head, '머리');
  catEars(head, O, { x: 0.021, y: 0.021, h: 0.025, r: 0.014 });
  const face = catFace(head, { R: 0.033, sx: 1.1, x: 0.013, y: 0.003, r: 0.006 });
  const tail = catTail(fall, O, [[0, 0.045, -0.048], [0.02, 0.05, -0.065], [0.045, 0.055, -0.06], [0.055, 0.06, -0.035]], 0.0065);
  return {
    g, name: '빙글냥', desc: '꼬리 쫓다 어지러워서 벌러덩',
    update(t) {
      const c = t % 4.2;
      const r = Math.min(1, c / 2.2);
      spin.rotation.y = -(r * r) * PI * 2 * 3; // 점점 빨라지며 세 바퀴
      tail.rotation.y = Math.sin(t * 9) * 0.25;
      const down = csm(c, 2.2, 2.45) * (1 - csm(c, 3.7, 4.0));
      fall.rotation.z = down * 1.25 + Math.sin(t * 7) * 0.06 * down; // 옆으로 벌러덩, 휘청휘청
      fall.position.x = -down * 0.03;
      head.rotation.z = Math.sin(t * 5) * 0.25 * down; // 머리 빙빙
      face.sleep(down > 0.5);
    },
  };
});

// 5. 상자냥: 작은 상자에 꼈는데 상자째 콩콩 뜀
cat.push(() => {
  const g = new THREE.Group();
  const hop = new THREE.Group();
  g.add(hop);
  const box = mat('#c9a06a', 0.95);
  const W = 0.09, H = 0.06, D = 0.08, T = 0.004;
  const wall = (w, h, d, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), box, hop, '상자').position.set(x, y, z);
  wall(W, H, T, 0, H / 2, D / 2);
  wall(W, H, T, 0, H / 2, -D / 2);
  wall(T, H, D, W / 2, H / 2, 0);
  wall(T, H, D, -W / 2, H / 2, 0);
  wall(W, T, D, 0, T / 2, 0);
  mesh(new THREE.BoxGeometry(0.03, 0.012, 0.001), mat('#a37945', 1), hop, '눈').position.set(0, 0.03, D / 2 + T / 2 + 0.0005); // 테이프
  const flaps = [];
  for (const [w, d, x, z, ax, sgn] of [[W, 0.03, 0, D / 2, 'x', 1], [W, 0.03, 0, -D / 2, 'x', -1], [0.03, D, W / 2, 0, 'z', -1], [0.03, D, -W / 2, 0, 'z', 1]]) {
    const piv = new THREE.Group();
    piv.position.set(x, H, z);
    hop.add(piv);
    const f = mesh(new THREE.BoxGeometry(ax === 'x' ? w : 0.03, T, ax === 'x' ? 0.03 : d), box, piv, '상자');
    if (ax === 'x') f.position.z = sgn * 0.015; else f.position.x = -sgn * 0.015;
    flaps.push([piv, ax, sgn]);
  }
  const C = '#3f3a39';
  const head = new THREE.Group();
  head.position.set(0, 0.066, 0.004);
  hop.add(head);
  mesh(ball(0.043).scale(1, 0.82, 0.95), mat(C, 0.8), head, '머리');
  const ears = catEars(head, C, { x: 0.026, y: 0.024, h: 0.026, r: 0.015 });
  // 까만 고양이라 눈은 노랗게
  const face = catFace(head, { R: 0.04, x: 0.016, y: 0.004, r: 0.0075 });
  face.eyes.forEach((e) => { e.children[0].material = mat('#ffd84a', 0.3); e.children[0].scale.set(1, 1.25, 0.6); });
  for (const e of face.eyes) {
    const pu = mesh(ball(0.0035, 10).scale(0.6, 1.6, 0.6), BLACK, e, '눈');
    pu.position.z = 0.004;
  }
  for (const s of [-1, 1]) mesh(ball(0.01, 14).scale(1, 0.75, 1.3), mat(C, 0.8), hop, '발').position.set(s * 0.018, 0.062, 0.042);
  return {
    g, name: '상자냥', desc: '상자에 꼈는데 상자째 콩콩',
    update(t) {
      const c = t % 1.4;
      const j = bump(c, 0.35, 0.85);
      const land = bump(c, 0.85, 1.05);
      hop.position.y = j * 0.03;
      hop.scale.set(1 + land * 0.08, 1 - land * 0.12 + j * 0.05, 1 + land * 0.08);
      head.position.y = 0.066 + land * 0.008 - j * 0.004;
      flaps.forEach(([p, ax, s]) => (p.rotation[ax] = s * (ax === 'x' ? 1 : 1) * (0.9 + j * 0.5 - land * 0.3)));
      ears.forEach(([e, s]) => (e.rotation.z = -s * (0.35 + land * 0.4)));
      face.blink(bump(t % 3.1, 2.9, 3.05));
    },
  };
});

// 6. 꾸벅냥: 싸우다가도 졸아서 코풍선
cat.push(() => {
  const C = sitCat('#b7aca2', { belly: '#ece6df', sleepy: true });
  const bubble = mesh(ball(1, 24), new THREE.MeshStandardMaterial({ color: '#bfe6ff', roughness: 0.1, transparent: true, opacity: 0.55 }), C.head, '코풍선');
  bubble.position.set(0.006, -0.004, 0.044);
  for (const x of [-0.012, 0.012]) mesh(new RoundedBoxGeometry(0.006, 0.003, 0.03, 2, 0.0015).translate(x, 0.034, -0.008), mat('#8f8378', 0.85), C.head, '무늬');
  return {
    g: C.g, name: '꾸벅냥', desc: '싸우다가도 졸아서 코풍선',
    update(t) {
      const c = t % 4.5;
      const nod = c < 3.2 ? csm(c, 0, 3.2) : 0;
      const jolt = bump(c, 3.2, 3.6);
      C.head.rotation.x = nod * 0.55 - jolt * 0.2;
      C.head.rotation.z = nod * 0.15;
      C.inner.rotation.x = nod * 0.08;
      C.face.sleep(!(c > 3.2 && c < 3.9));
      const b = c < 3.2 ? 0.004 + 0.016 * nod + Math.sin(t * 3) * 0.002 : 0;
      bubble.scale.setScalar(Math.max(0.0001, b));
      bubble.position.x = 0.006 + b * 0.6;
      C.ears.forEach(([e, s]) => (e.rotation.z = -s * (0.35 + nod * 0.25 - jolt * 0.2)));
    },
  };
});

// 7. 털뭉치냥: 털이 너무 많아서 재채기하면 굴러감
cat.push(() => {
  const g = new THREE.Group();
  const roll = new THREE.Group();
  g.add(roll);
  const C = '#f6f1ea';
  const fur = mat(C, 1);
  const core = new THREE.Group();
  core.position.y = 0.05;
  roll.add(core);
  mesh(ball(0.048), fur, core, '몸');
  const tufts = [];
  const N = 60;
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) / N) * 2, rr = Math.sqrt(1 - y * y), ph = i * 2.39996;
    const d = new THREE.Vector3(Math.cos(ph) * rr, y, Math.sin(ph) * rr);
    if (d.z > 0.55 && Math.abs(d.y) < 0.55 && Math.abs(d.x) < 0.6) continue; // 얼굴 자리
    if (d.y < -0.7) continue;
    const m = mesh(ball(0.016, 12), fur, core, '털');
    m.position.copy(d).multiplyScalar(0.046);
    tufts.push([m, d, Math.random() * 6]);
  }
  const ears = catEars(core, C, { x: 0.024, y: 0.042, h: 0.02, r: 0.011, tilt: 0.4 });
  const face = catFace(core, { R: 0.048, x: 0.012, y: 0.004, r: 0.0055 });
  for (const s of [-1, 1]) mesh(ball(0.008, 12).scale(1, 0.7, 1.2), PINK, roll, '발').position.set(s * 0.018, 0.004, 0.03);
  return {
    g, name: '털뭉치냥', desc: '털이 많아 재채기하면 굴러감',
    update(t) {
      const c = t % 3.4;
      const inhale = csm(c, 1.6, 2.3) * (1 - csm(c, 2.3, 2.35));
      const ach = c > 2.3 ? 1 - csm(c, 2.3, 3.3) : 0; // 에취! 하고 뒤로 데굴
      roll.rotation.x = -ach * 1.6 * (c < 2.6 ? csm(c, 2.3, 2.6) : 1) + inhale * 0.25;
      roll.position.z = -ach * 0.05 * (c < 2.6 ? csm(c, 2.3, 2.6) : 1);
      roll.position.y = 0;
      core.scale.setScalar(1 + inhale * 0.08);
      tufts.forEach(([m, d, ph]) => {
        const out = 0.046 + ach * 0.012 * (c < 2.6 ? csm(c, 2.3, 2.45) : 1) + Math.sin(t * 3 + ph) * 0.0015;
        m.position.copy(d).multiplyScalar(out);
      });
      face.mouth.scale.setScalar(1 + bump(c, 2.25, 2.6) * 0.8);
      face.blink(Math.max(inhale * 0.8, bump(c, 2.3, 2.9)));
      ears.forEach(([e, s]) => (e.rotation.z = -s * (0.4 + ach * 0.5)));
    },
  };
});

// 8. 꾹꾹냥: 공격 대신 땅에 꾹꾹이만 함
cat.push(() => {
  const C = sitCat('#f4b26b', { belly: '#fde7c8', sleepy: true });
  for (const x of [-0.013, 0, 0.013]) mesh(new RoundedBoxGeometry(0.006, 0.003, 0.03, 2, 0.0015).translate(x, 0.034, -0.008), mat('#d9853c', 0.85), C.head, '무늬');
  const hearts = [];
  const heartGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.6);
    s.bezierCurveTo(-0.2, -0.35, -1, 0, -0.6, 0.55);
    s.bezierCurveTo(-0.35, 0.85, 0, 0.6, 0, 0.35);
    s.bezierCurveTo(0, 0.6, 0.35, 0.85, 0.6, 0.55);
    s.bezierCurveTo(1, 0, 0.2, -0.35, 0, -0.6);
    return new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false }).center();
  })();
  for (let i = 0; i < 3; i++) {
    const h = mesh(heartGeo, mat('#ff7fa3', 0.6), C.g, '하트');
    hearts.push([h, i]);
  }
  return {
    g: C.g, name: '꾹꾹냥', desc: '공격 대신 꾹꾹이만 함',
    update(t) {
      const k = t * 5;
      C.paws.forEach((p, i) => {
        const press = Math.max(0, Math.sin(k + i * PI));
        p.position.y = 0.009 + (1 - press) * 0.012;
        p.position.z = 0.034 + (1 - press) * 0.004;
        p.scale.set(1 + press * 0.15, 1 - press * 0.25, 1);
      });
      C.inner.rotation.z = Math.sin(k) * 0.05;
      C.inner.position.x = Math.sin(t * 60) * 0.0005; // 골골골
      C.head.rotation.z = -Math.sin(k) * 0.08;
      C.tail.rotation.y = Math.sin(t * 1.5) * 0.2;
      hearts.forEach(([h, i]) => {
        const r = ((t * 0.5 + i / 3) % 1);
        h.position.set(Math.sin(r * 8 + i) * 0.015 + (i - 1) * 0.02, 0.13 + r * 0.08, 0.02);
        h.scale.setScalar(0.012 * Math.sin(r * PI));
      });
    },
  };
});

// ── 하악냥 모션 시안 (monsters.html?set=haak): 게임과 같은 하악냥(monsters/haaknyang.js)으로 동작을 하나씩 반복 ──
const haak = HAAK_MOTIONS.map((m) => () => {
  const H = makeHaak();
  m.extra?.(H);
  return { g: H.g, name: m.name, desc: m.desc, update(t) { H.reset(); m.fn(t % m.period, H, t); H.ground(); H.whiskers(t); } };
});

// ── 하악냥 눈 시안 (monsters.html?set=haakEyes): 같은 하악냥에 눈만 바꿔 끼우고, 가끔 하악질 ──
const haakEyes = Object.entries(HAAK_EYES).map(([key, st], i) => () => {
  const H = makeHaak({ eye: st.build });
  return {
    g: H.g, name: st.name, desc: st.desc,
    update(t) {
      H.reset();
      const c = (t + i * 0.35) % 4;
      const k = Math.pow(bump(c, 2.2, 3.6), 0.5); // 가끔 하악
      H.fluff(k);
      H.hiss(k);
      H.body.position.x = Math.sin(t * 70) * 0.0008 * k;
      H.head.rotation.y = Math.sin(t * 0.8 + i) * 0.3 * (1 - k);
      H.tail.rotation.z = Math.sin(t * 2 + i) * 0.4;
      if (k < 0.05) hBlink(H, t + i * 0.3);
      H.ground();
      H.whiskers(t);
    },
  };
});

// ── 비둘기 몬스터 (monsters.html?set=pigeon): 날아다니는데 하나같이 하찮은 비둘기들 ──
const pigeon = [];

const tmpV = new THREE.Vector3();


// 1. 구구: 엄청 열심히 파닥이는데 제자리
pigeon.push(() => {
  const P = makePigeon();
  return {
    g: P.g, name: '구구', desc: '죽어라 파닥이는데 제자리',
    update(t) {
      const a = P.flap(t, 22, 1.0);
      P.fly.position.y = 0.13 + a * 0.004;
      P.body.rotation.x = -0.15;
      P.head.rotation.x = 0.15 + Math.sin(t * 3) * 0.05;
      P.feet.forEach((f, i) => (f.rotation.x = 0.5 + Math.sin(t * 22 + i) * 0.3));
      P.blink(bump(t % 3, 2.6, 2.8));
    },
  };
});

// 2. 까딱이: 날면서도 고개를 앞뒤로 까딱까딱
pigeon.push(() => {
  const P = makePigeon({ grey: '#b7bcc6', neck: '#8b6fb0' });
  return {
    g: P.g, name: '까딱이', desc: '날면서도 고개 까딱은 못 참음',
    update(t) {
      P.flap(t, 12, 0.8);
      const k = (t * 2.4) % 1;
      P.head.position.z = 0.04 + (k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75) * 0.016;
      P.body.position.z = Math.sin(t * 2.4 * PI * 2) * 0.003;
      P.fly.position.y = 0.13 + Math.sin(t * 2) * 0.008;
      P.blink(bump(t % 4, 3.5, 3.7));
    },
  };
});

// 3. 통통이: 너무 뚱뚱해서 날개가 손톱만 함. 가끔 툭 떨어졌다 낑낑 올라감
pigeon.push(() => {
  const P = makePigeon({ grey: '#9aa2b0', fat: 1.35, wing: 0.55 });
  return {
    g: P.g, name: '통통이', desc: '날개보다 몸이 세 배',
    update(t) {
      const drop = bump(t % 4, 2.5, 3.6);
      P.flap(t, 34, 1.1, 0.4);
      P.fly.position.y = 0.11 - Math.pow(drop, 0.6) * 0.07 + Math.sin(t * 34) * 0.002;
      P.body.rotation.x = -0.3 + drop * 0.35;
      P.body.position.x = Math.sin(t * 50) * 0.001; // 힘들어서 덜덜
      P.blink(drop > 0.3 ? 1 : 0); // 떨어질 땐 눈 질끈
    },
  };
});

// 4. 꾸벅이: 날다가 졸아서 뚝 떨어지고 깜짝 깨서 다시 올라감
pigeon.push(() => {
  const P = makePigeon({ grey: '#c1c4cb', wingC: '#a3a8b3', neck: '#7aa6a0' });
  return {
    g: P.g, name: '꾸벅이', desc: '날면서 졸다가 추락',
    update(t) {
      const c = t % 5;
      const doze = c < 3.2 ? THREE.MathUtils.clamp((c - 1) / 1.5, 0, 1) : 0; // 점점 졸림
      const wake = bump(c, 3.2, 4.2); // 화들짝
      const fall = c > 2.5 && c < 3.2 ? (c - 2.5) / 0.7 : c >= 3.2 ? Math.max(0, 1 - (c - 3.2) / 1.5) : 0;
      P.flap(t, 12 - doze * 9 + wake * 16, 0.9 - doze * 0.6, 0.2 + doze * 0.5);
      P.fly.position.y = 0.13 - fall * fall * 0.08;
      P.head.rotation.x = doze * 0.7 - wake * 0.3;
      P.body.rotation.x = doze * 0.25;
      P.eyes.forEach((e) => e.scale.setScalar(1 + wake * 0.6)); // 깜짝 눈 커짐
      P.blink(doze);
    },
  };
});

// 5. 빵둘기: 빵 부스러기 물고 자랑하며 빙빙
pigeon.push(() => {
  const P = makePigeon({ grey: '#a6a7b3' });
  const bread = mesh(new RoundedBoxGeometry(0.018, 0.01, 0.012, 2, 0.004), mat('#e8b86a', 0.9), P.head, '빵');
  bread.position.set(0.006, -0.006, 0.034);
  bread.rotation.z = 0.3;
  return {
    g: P.g, name: '빵둘기', desc: '빵 부스러기 하나로 세상 다 가짐',
    update(t) {
      P.flap(t, 10, 0.7);
      P.fly.rotation.y = t * 1.2;
      P.fly.position.set(Math.sin(t * 1.2) * 0.03, 0.14 + Math.sin(t * 2.4) * 0.01, Math.cos(t * 1.2) * 0.03);
      P.body.rotation.z = -0.3; // 기울여 선회
      P.head.rotation.z = 0.25 + Math.sin(t * 4) * 0.1; // 우쭐
      P.blink(0.55); // 거만한 반쯤 뜬 눈
    },
  };
});

// 6. 뱅글이: 한쪽 날개만 파닥여서 제자리에서 뱅글뱅글
pigeon.push(() => {
  const P = makePigeon({ grey: '#b0a8a2', wingC: '#978e88', neck: '#9b7aa8' });
  return {
    g: P.g, name: '뱅글이', desc: '한쪽 날개만 써서 계속 돎',
    update(t) {
      P.wings[1][0].rotation.z = Math.sin(t * 18) * 1.0 + 0.3; // 오른쪽만 열심
      P.wings[0][0].rotation.z = 0.1; // 왼쪽은 접어 둠
      P.body.rotation.y = t * 3;
      P.body.rotation.z = 0.35;
      P.fly.position.y = 0.12 + Math.sin(t * 18) * 0.003;
      P.head.rotation.z = -0.35; // 어지러워 고개 갸웃
      P.eyes.forEach((e, i) => (e.rotation.z = t * 8 * (i ? 1 : -1))); // 눈 핑글
    },
  };
});

// 7. 털빠짐이: 파닥일 때마다 깃털이 빠져서 떨어짐
pigeon.push(() => {
  const P = makePigeon({ grey: '#9fa6b4', wingC: '#8a91a0' });
  const fs = [];
  for (let i = 0; i < 5; i++) fs.push(mesh(ball(0.008, 10).scale(0.45, 0.12, 1.2), mat('#c9ced8', 0.9), P.g, '깃털'));
  return {
    g: P.g, name: '털빠짐이', desc: '날 때마다 깃털이 숭숭 빠짐',
    update(t) {
      P.flap(t, 15, 0.9);
      P.fly.position.y = 0.13 + Math.sin(t * 1.7) * 0.006;
      P.head.rotation.x = 0.2; // 시무룩
      fs.forEach((f, i) => {
        const r = (t * 0.35 + i / fs.length) % 1;
        const side = i % 2 ? 1 : -1;
        f.position.set(side * (0.06 + Math.sin(r * 9 + i) * 0.015), 0.14 - r * 0.14, Math.cos(r * 7 + i) * 0.02);
        f.rotation.set(Math.sin(r * 6 + i) * 0.6, r * 4, Math.sin(r * 8) * 0.8);
        f.visible = r < 0.97;
      });
      P.blink(bump(t % 3.5, 3, 3.2));
    },
  };
});

// 8. 뒷걸음이: 앞으로 가려는데 자꾸 뒤로 날아감
pigeon.push(() => {
  const P = makePigeon({ grey: '#ece9e4', wingC: '#d7d2cb', neck: '#cfc8bf', eye: 'dot' }); // 흰 비둘기인데 하찮음
  return {
    g: P.g, name: '뒷걸음이', desc: '흰 비둘기인데 후진만 됨',
    update(t) {
      const c = t % 3;
      P.flap(t, 16, 0.9, -0.1);
      P.fly.position.z = 0.03 - (c / 3) * 0.08; // 슬금슬금 뒤로, 그리고 다시 처음
      P.body.rotation.x = 0.35; // 몸이 뒤로 젖혀짐
      P.head.rotation.x = -0.25; // 당황해서 앞을 봄
      P.tail.rotation.x = -0.3;
      P.blink(bump(c, 1.5, 1.7));
    },
  };
});

// ── 까치 몬스터 (monsters.html?set=magpie): 비둘기처럼 날아다니는 공격형. 검은 몸에 흰 배·흰 어깨, 긴 꽁지 ──
// 구구와 같은 makePigeon 뼈대에 색·부리·꽁지만 까치로 바꿔 끼운다 (게임에 넣을 때 구구 동작·keepAbove 를 그대로 쓸 수 있게)
const magpie = [];
// 몸(makeMagpie)은 monsters/kkakkak.js 에 (게임과 함께 씀)

// 1. 깍깍이: 위에서 맴돌다 날개 접고 급강하해 콕콕 쪼고 다시 올라감
magpie.push(() => {
  const P = makeMagpie();
  return {
    g: P.g, name: '내리꽂이', desc: '머리 위에서 내리꽂아 쪼기',
    update(t) {
      const c = t % 3.2;
      const dive = gease(gseg(c, 1.1, 1.5)), up = gease(gseg(c, 2.2, 3.2));
      const k = dive * (1 - up);
      P.flap(t, 11 + up * 14, 0.9 * (1 - k) + 0.1, 0.2);
      P.sweep(k);
      P.fly.position.set(0, 0.2 - k * 0.15, -0.03 + k * 0.07);
      P.body.rotation.x = 0.6 * dive * (1 - gseg(c, 1.5, 1.7)) - 0.25 * up;
      const peck = c > 1.5 && c < 2.2 ? Math.max(0, Math.sin((c - 1.5) * 28)) : 0;
      P.head.rotation.x = 0.3 * k + peck * 0.5;
      P.head.position.z = 0.042 + peck * 0.008;
      P.jaw.rotation.x = c < 1 ? bump(c, 0.2, 0.5) * 0.5 : 0;
      P.angry(t, k > 0.1 ? 1 : 0);
    },
  };
});

// 2. 반짝도둑: 금화를 발에 꼭 쥐고 지그재그로 약 올리며 날아다님
magpie.push(() => {
  const P = makeMagpie({ sheen: '#2a7a6a' });
  const coin = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.003, 20).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: '#ffd24a', metalness: 0.7, roughness: 0.25 }), P.body, '금화');
  coin.position.set(0, -0.034, 0.002);
  return {
    g: P.g, name: '반짝도둑', desc: '반짝이는 건 다 내 거',
    update(t) {
      P.flap(t, 15, 0.85);
      P.fly.position.set(Math.sin(t * 2.2) * 0.05, 0.15 + Math.abs(Math.sin(t * 4.4)) * 0.015, 0);
      P.body.rotation.z = -Math.cos(t * 2.2) * 0.35;
      P.feet.forEach((f) => (f.rotation.x = 0.4)); // 금화 쥐느라 발을 앞으로
      coin.rotation.y = Math.sin(t * 3) * 0.4;
      P.head.rotation.y = Math.sin(t * 1.1) * 0.6; // 놀리듯 두리번
      P.head.rotation.x = 0;
      caw(P, t, 2.2);
      P.blink(0.45); // 얄미운 반쯤 뜬 눈
      P.angry(t, 0);
    },
  };
});

// 3. 텃세대장: 자기 구역 위를 빙빙 돌며 쉬지 않고 깍! 깍! 경고
magpie.push(() => {
  const P = makeMagpie();
  return {
    g: P.g, name: '텃세대장', desc: '여긴 내 구역이다 깍깍',
    update(t) {
      P.flap(t, 12, 0.8);
      P.fly.rotation.y = -t * 1.4;
      P.fly.position.set(-Math.sin(t * 1.4) * 0.04, 0.17 + Math.sin(t * 2.8) * 0.01, -Math.cos(t * 1.4) * 0.04);
      P.body.rotation.z = 0.35;
      P.head.rotation.z = -0.2;
      P.head.rotation.x = 0;
      caw(P, t, 0.7);
      P.angry(t, 1);
    },
  };
});

// 4. 꽁지칼: 칼처럼 긴 꽁지로 제자리 회전 베기
magpie.push(() => {
  const P = makeMagpie({ tail: 3.4, sheen: '#2d4f9a' });
  return {
    g: P.g, name: '꽁지칼', desc: '꽁지 한 바퀴 휘둘러 베기',
    update(t) {
      const c = t % 2.6;
      const spin = gease(gseg(c, 1.4, 1.9));
      P.flap(t, 14 + spin * 10, 0.85);
      P.fly.position.y = 0.13 + Math.sin(t * 2) * 0.006;
      P.body.rotation.y = spin * PI * 2;
      P.body.rotation.z = Math.sin(spin * PI) * 0.4;
      P.tail.rotation.y = Math.sin(spin * PI) * 0.5 - bump(c, 0.6, 1.4) * 0.3; // 휘두르기 전에 뒤로 당김
      P.tail.rotation.x = -0.15;
      P.head.rotation.x = -bump(c, 0.6, 1.4) * 0.2;
      P.angry(t, c > 0.6 && c < 2 ? 1 : 0);
    },
  };
});

// 5. 돌떨굼이: 높이 떠서 조약돌을 떨어뜨리고 깍깍 웃음
magpie.push(() => {
  const P = makeMagpie();
  const rock = mesh(new THREE.DodecahedronGeometry(0.008, 0).scale(1, 0.8, 1), mat('#8d8a85', 0.95), P.g, '돌');
  return {
    g: P.g, name: '돌떨굼이', desc: '위에서 돌 떨구고 깔깔',
    update(t) {
      const c = t % 2.4;
      P.flap(t, 12, 0.8);
      P.fly.position.y = 0.24 + Math.sin(t * 2) * 0.006;
      P.feet.forEach((f) => (f.rotation.x = c < 0.8 ? 0.4 : 1.3));
      P.head.rotation.x = 0.5; // 아래를 내려다봄
      const fall = Math.max(0, c - 0.8);
      rock.position.set(0, c < 0.8 ? P.fly.position.y - 0.04 : Math.max(0.0065, P.fly.position.y - 0.04 - 4 * fall * fall), 0.004);
      rock.rotation.set(Math.min(fall, 0.45) * 12, Math.min(fall, 0.45) * 8, 0);
      const laugh = c > 1.2;
      P.jaw.rotation.x = laugh ? Math.abs(Math.sin(c * 18)) * 0.45 : 0; // 깍깍깍
      P.body.rotation.x = laugh ? Math.sin(c * 18) * 0.06 : 0;
      P.angry(t, 0);
      P.blink(laugh ? 0.5 : 0);
    },
  };
});

// 6. 깃세움이: 날개 활짝·꽁지 치켜들고 목털 부풀려 위협
magpie.push(() => {
  const P = makeMagpie({ wing: 1.25 });
  return {
    g: P.g, name: '깃세움이', desc: '날개 쫙 펴고 몸 부풀려 위협',
    update(t) {
      const c = t % 3;
      const puff = gease(gseg(c, 0.3, 0.7)) * (1 - gease(gseg(c, 2.4, 2.9)));
      P.flap(t, 9, 0.6 * (1 - puff) + 0.05, 0.2 + puff * 0.2);
      P.fly.position.set(Math.sin(t * 40) * 0.0012 * puff, 0.14, 0); // 부르르
      P.neck.scale.setScalar(1 + puff * 0.35);
      P.tail.rotation.x = puff * 0.6;
      P.tail.scale.x = 1 + puff * 0.8;
      P.body.rotation.x = -puff * 0.25;
      P.jaw.rotation.x = puff * 0.5;
      P.angry(t, puff > 0.3 ? 1 : 0);
    },
  };
});

// 7. 가지창: 나뭇가지를 창처럼 물고 앞으로 돌진, 콕 찌르고 물러남
magpie.push(() => {
  const P = makeMagpie({ sheen: '#3b6f8f' });
  const twig = mesh(new THREE.CylinderGeometry(0.0013, 0.002, 0.07, 6).rotateX(PI / 2), mat('#7a5634', 0.9), P.head, '가지');
  twig.position.set(0.004, -0.004, 0.045);
  return {
    g: P.g, name: '가지창', desc: '가지 물고 돌격',
    update(t) {
      const c = t % 2.2;
      const charge = gease(gseg(c, 0.8, 1.1)) * (1 - gease(gseg(c, 1.5, 2.2)));
      P.flap(t, 13 + charge * 12, 0.9 - charge * 0.6);
      P.sweep(charge * 0.8);
      P.fly.position.set(0, 0.13, -0.04 + charge * 0.09);
      P.body.rotation.x = charge * 0.3 - bump(c, 0.2, 0.8) * 0.15;
      P.head.rotation.x = -bump(c, 0.2, 0.8) * 0.15; // 겨누기
      P.angry(t, charge > 0.2 ? 1 : 0);
    },
  };
});

// 8. 왕까치: 덩치 큰 우두머리. 무겁게 날갯짓하며 빨간 눈으로 노려보고 고개를 휙 돌림
magpie.push(() => {
  const P = makeMagpie({ fat: 1.25, wing: 1.3, tail: 2.8, iris: '#e23b2e', sheen: '#4a2f7a' });
  return {
    g: P.g, name: '왕까치', desc: '까치들의 우두머리, 노려보기',
    update(t) {
      const c = t % 3.6;
      P.flap(t, 7, 1.0, 0.25);
      P.fly.position.y = 0.14 + Math.sin(t * 7) * 0.008;
      const snap = gease(gseg(c, 1.8, 1.95)) * (1 - gease(gseg(c, 3, 3.3)));
      P.head.rotation.y = snap * 0.9 - 0.15;
      P.head.rotation.x = -0.12 - snap * 0.1;
      P.jaw.rotation.x = 0;
      if (c > 2 && c < 2.5) caw(P, c - 2, 10);
      P.blink(0.25); // 가늘게 뜬 눈
      P.angry(t, snap > 0.5 ? 1 : 0);
    },
  };
});

// ── 깍깍이 시안 (monsters.html?set=kkakkak): 텃세대장을 다듬은 공격형 까치. 날씬한 몸, 깡패 같은 성격 ──
// 늘 반쯤 감은 눈으로 째려보고, 동작마다 '내 구역에서 꺼져' 하는 태도
const kkakkak = [];
// 몸·동작은 monsters/kkakkak.js 에 (게임과 함께 씀). 매 프레임 처음 자세로 되돌린 뒤 동작을 얹는다
const KM = {}; // 이름 → 동작 (체형 시안에서 다시 씀)
const kFrame = (P, t, X, m) => { kReset(P, t); m.update(P, t, X); };
KKAK_MOTIONS.forEach((m) => {
  KM[m.name] = m;
  kkakkak.push(() => {
    const P = makeKkakkak();
    const X = m.extra?.(P) ?? {};
    return { g: P.g, name: m.name, desc: m.desc, update: (t) => kFrame(P, t, X, m) };
  });
});

// ── 깍깍이 체형 시안 (monsters.html?set=kkakkakLook): 몸 비율만 바꿔 나란히. 4초씩 서서 깍깍 ↔ 날기 번갈아 ──
const kkakkakLook = [
  ['지금', '꼬마 체형 (현재)', {}],
  ['예전', '짧고 살짝 통통', { fat: 0.85, len: 0.62, size: 0.85 }],
  ['더 통통', '몸통 더 굵고 짧게', { fat: 1.0, len: 0.56 }],
  ['땅딸', '굵고 아주 짧게, 목 더 짧게', { fat: 0.95, len: 0.5, neckH: 0.6, tail: 2.6 }],
  ['균형', '몸통 조금 길게, 목 조금 길게', { fat: 0.85, len: 0.75, neckH: 0.82 }],
  ['꽁지 길게', '꽁지가 몸의 두 배', { tail: 3.6 }],
  ['날개 크게', '날개를 더 크게', { wing: 1.6 }],

  ['덩치', '크고 다부지게', { fat: 0.95, len: 0.7, size: 1.0 }],
].map(([name, desc, look]) => () => {
  const P = makeKkakkak(look);
  return { g: P.g, name, desc, update: (t) => kFrame(P, t, {}, KM[Math.floor(t / 4) % 2 ? '대기' : '서서 깍깍']) };
});

// ── 짹짹이 시안 (monsters.html?set=jjaek): 들판 입구의 하찮은 참새. 몸·동작은 monsters/jjaek.js 에 ──
const jjaek = JJAEK_MOTIONS.map((m) => () => {
  const P = makeJjaek();
  const X = m.extra?.(P) ?? {};
  return { g: P.g, name: m.name, desc: m.desc, update: (t) => { jReset(P, t); m.update(P, t, X); } };
});
// ── 짹짹이 체형 시안 (monsters.html?set=jjaekLook): 몸 비율만 바꿔 가만히 선 옆모습으로 나란히 ──
const jjaekLook = [
  ['지금', '사진에 맞춘 체형 (머리 크게, 몸 조금 길게)', {}],
  ['머리 작게', '머리를 덜 키움', { head: 1.2 }],
  ['더 동글', '몸통 짧고 통통 (처음 시안)', { fat: 1.18, len: 0.55, head: 1.25 }],
  ['더 길쭉', '몸통 더 길게', { fat: 1.0, len: 0.95 }],
].map(([name, desc, look]) => () => {
  const P = makeJjaek(look);
  const M = JJAEK_MOTIONS.find((m) => m.name === '서 있기');
  return { g: P.g, name, desc, update: (t) => { jReset(P, t); M.update(P, t, {}); } };
});

jjaek.push(() => { // 크기 비교: 구구 옆에 선 짹짹이
  const g = new THREE.Group();
  const J = makeJjaek();
  J.g.position.x = 0.07;
  const G = makePigeon();
  G.g.position.x = -0.07;
  g.add(J.g, G.g);
  const M = JJAEK_MOTIONS.find((m) => m.name === '대기');
  return {
    g, name: '구구랑 크기', desc: '구구 옆에 서면 이만큼',
    update(t) {
      jReset(J, t); M.update(J, t, {});
      G.reset(); foldWings(G, 1); G.fly.position.y = STAND_Y; G.body.rotation.x = -0.12; G.feet.forEach((f) => (f.rotation.x = 0)); G.plant(0);
    },
  };
});

// ── 구구 모션 시안 (monsters.html?set=gugu): 같은 구구로 게임에 쓸 동작을 하나씩 반복 ──
const gugu = GUGU_MOTIONS.map((m) => () => {
  const P = makePigeon();
  const X = m.extra?.(P) ?? {};
  return { g: P.g, name: m.name, desc: m.desc, update(t) { P.reset(); m.fn(t % m.period, P, t, X); P.keepAbove(0); } };
});

// ── 구구 어울림 시안 (monsters.html?set=guguWith): 날개콩·나무·주민 같은 다른 것과 함께하는 동작 ──
const guguWith = [];

// 합동: 구구가 날아와 날개콩 머리에 턱 앉음 → 날개콩이 물음표 띄우고 "뭐지?" 갸웃갸웃 → 깜짝 눈치채고(!)
// → 위를 째려보며 화내고 방방 뜀 → 구구는 화들짝 날아가고, 날개콩은 하늘을 보며 한 번 더 씩씩
// (구구는 중립형: 먼저 공격하지 않고 그냥 앉을 데를 찾았을 뿐)
const questionMark = () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    transparent: true, depthWrite: false, depthTest: false, // 머리 위 구구에 가려지지 않게
    map: canvasTexture('monsterQuestion', 128, 128, (g, w, h) => {
      g.font = `900 ${h * 0.9}px 'Pretendard', 'Malgun Gothic', sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 16;
      g.strokeStyle = '#4a3525';
      g.strokeText('?', w / 2, h * 0.54);
      g.fillStyle = '#ffffff';
      g.fillText('?', w / 2, h * 0.54);
    }),
  }));
  s.renderOrder = 2;
  return s;
};
guguWith.push(() => {
  const g = new THREE.Group();
  const N = createNalgaekong();
  N.root.userData.smoothPose = true; // 날개콩 동작이 바뀔 때도 부드럽게
  g.add(N.root);
  const P = makePigeon();
  g.add(P.g);
  const q = questionMark();
  N.root.add(q);
  const START = new THREE.Vector3(-0.35, 0.3, -0.12); // 왼쪽 뒤 하늘에서 옴
  const END = new THREE.Vector3(0.38, 0.36, -0.2); // 오른쪽 하늘로 도망
  const AT = new THREE.Vector3(0, 0, -0.004);
  const nBody = N.root.getObjectByName('몸');
  const core = nBody.parent;
  // 날개콩 정수리 높이 (구구 좌표로): 몸 공 가운데 + 반지름(찌부·부풀기까지 따라감)
  const sc = new THREE.Vector3();
  const headTop = () => {
    g.updateMatrixWorld(true);
    nBody.getWorldPosition(tmpV);
    tmpV.y += 0.0618 * sc.setFromMatrixScale(nBody.matrixWorld).y;
    return P.g.worldToLocal(tmpV).y;
  };
  let last = 0;
  const T = 9;
  return {
    g, name: '날개콩이랑', desc: '머리에 앉자 "뭐지?" → 눈치채고 방방, 구구는 도망',
    update(t) {
      const c = t % T, pc = last % T;
      const dt = Math.min(0.1, Math.max(0, t - last));
      const at = (x) => (pc < x && c >= x) || (c < pc && x <= c); // 이번 프레임에 x 초를 지났나
      last = t;
      // ── 날개콩 ──
      if (at(0.05)) { N.play('idle'); N.setMood(null); }
      if (at(3.6)) N.play('notice'); // 깜짝! (느낌표)
      if (at(4.0)) { N.play('angry'); N.setMood('angry'); }
      if (at(5.0)) N.play('angry');
      if (at(6.3)) N.play('angry'); // 날아간 하늘에 대고 한 번 더
      if (at(8.2)) N.setMood(null);
      N.update(dt);
      // 뭐지?: 물음표가 뿅 뜨고, 고개를 이쪽저쪽 갸웃하며 눈을 위로 굴림
      const huh = gease(gseg(c, 2.3, 2.5)) * (1 - gease(gseg(c, 3.45, 3.6)));
      q.visible = huh > 0.01;
      q.scale.setScalar(0.06 * huh * (1 + 0.1 * Math.sin(c * 8)));
      q.position.set(-0.085, 0.135 + Math.sin(c * 4) * 0.004, 0.02); // 머리 옆 (위는 구구 자리)
      core.rotation.z += Math.sin((c - 2.3) * 3.2) * 0.22 * huh;
      // 화남: 고개(몸 전체)를 뒤로 젖혀 머리 위 구구를 째려봄 (원래 화남은 고개를 숙임) → 구구가 날아가면 그쪽 하늘을 봄
      const lookUp = Math.max(huh * 0.35, gease(gseg(c, 3.6, 3.9)) * (1 - gease(gseg(c, 7.6, 8.2))));
      core.rotation.x = THREE.MathUtils.lerp(core.rotation.x, -0.45, lookUp);
      core.rotation.y = gease(gseg(c, 5.5, 6.2)) * 0.5 * lookUp; // 도망가는 쪽(오른쪽)으로 고개 돌림
      const hops = (c - 4.1) * 2.6; // 방방 횟수 (정수일 때 발이 땅에 닿음)
      const hopping = hops > 0 && hops < 5; // 땅에 닿는 순간에만 시작·끝·높이 바꿈
      N.root.position.y = hopping ? Math.abs(Math.sin(hops * PI)) * (hops > 2 ? 0.045 : 0.03) : 0; // 방방
      N.root.rotation.y = hopping ? Math.sin(c * 9) * 0.15 : 0;
      const top = headTop();

      // ── 구구: 날아와 앉아 쉬다가, 날개콩이 깜짝 뛰자 휘청휘청 → 화들짝 도망 ──
      P.reset();
      perchCycle(P, c, t, AT, top, {
        from: START, to: END, leaveAt: 5.3,
        sit: (s) => {
          const shake = c > 3.6 ? 1 : 0;
          if (!shake) return;
          P.body.rotation.z = Math.sin(c * 16) * 0.18; // 휘청
          P.body.rotation.x = -0.1 + Math.sin(c * 11) * 0.1;
          P.head.rotation.y = -0.7; // 밑을 내려다봄
          P.head.rotation.x = 0.35;
          P.eyes.forEach((e) => e.scale.setScalar(1.4));
          if (c > 4.6) P.wings.forEach(([w, ws]) => (w.rotation.z += ws * Math.abs(Math.sin(c * 20)) * 0.4)); // 날개 들썩, 버티기
        },
      });
      if (c > 5.3) P.eyes.forEach((e) => e.scale.setScalar(1.4 - 0.4 * gseg(c, 5.5, 6.5)));
      P.keepAbove(0);
    },
  };
});

// 날아와 어딘가(나뭇가지·캐릭터 머리)에 앉았다가 다시 날아가는 한 바퀴 (T 초)
// top: 앉을 자리 윗면 (구구 좌표), at: 앉을 자리 x·z. 0~1.8 날아옴 → 2.1 착지 → leaveAt 까지 앉아 쉼 → 날아감 → 안 보임
// fold·eyes: 날개 접기·눈 (깍깍이는 자기 접기·째려보는 눈)
function perchCycle(P, c, t, at, top, { from, to, leaveAt = 4.6, sit = null, fold = foldWings, eyes = gBlink }) {
  const spot = new THREE.Vector3(at.x, top + 0.04, at.z);
  P.g.visible = c < leaveAt + 1.8;
  const ph = kPhase(c, 1e3, (x) => 20 + 8 * gseg(x, 1.6, 1.9)); // 내려앉을 때 날갯짓이 빨라져도 위상은 이어지게
  if (c < 1.8) { // 날아옴
    const k = gease(gseg(c, 0, 1.8));
    P.fly.position.lerpVectors(from, spot, k);
    P.fly.position.y += Math.sin(k * PI) * 0.06 + 0.02 * (1 - k);
    P.fly.rotation.y = THREE.MathUtils.lerp(Math.atan2(spot.x - from.x, spot.z - from.z), 0, gease(gseg(c, 1.2, 1.8)));
    P.flap(ph, 1, 1.0, 0.2 + 0.1 * gseg(c, 1.5, 1.8));
    P.body.rotation.x = 0.15;
  } else if (c < 2.1) { // 내려앉기: 몸 세우고 발 내밀며 파닥파닥 브레이크
    const k = gease(gseg(c, 1.8, 2.1));
    P.fly.position.copy(spot);
    P.flap(ph, 1, 1.1, 0.3);
    P.body.rotation.x = -0.5;
    P.tail.scale.x = 1.6;
    P.tail.rotation.x = -0.4;
    P.feet.forEach((f) => (f.rotation.x = -0.2));
    P.plant(top, k);
  } else if (c < leaveAt) { // 앉아 쉼: 날개 접고 까딱·두리번, 한 번 구구구 (목 부풀리고 꾸벅)
    const s = c - 2.1;
    P.fly.position.copy(spot);
    const f = gease(gseg(c, 2.1, 2.35)); // 브레이크 날갯짓이 잦아들며 접힘
    if (f < 1) P.flap(ph, 1, 1.1 * (1 - f), 0.3 * (1 - f));
    fold(P, f);
    P.feet.forEach((fo) => (fo.rotation.x = -0.2 * (1 - f)));
    P.bob(t, 1.6, 0.006);
    P.head.rotation.y = Math.sin(s * 2.2) * 0.6;
    const coo = bump(c, 2.8, 3.8);
    P.neck.scale.setScalar(1 + coo * 0.3);
    P.body.rotation.x = -0.1 + Math.max(0, Math.sin(s * 9)) * coo * 0.3;
    P.tail.scale.x = 1 + coo * 0.4;
    sit?.(s, coo);
    // 브레이크 자세(몸 세우고 꽁지 쫙)에서 앉은 자세로 스르르
    P.body.rotation.x = THREE.MathUtils.lerp(-0.5, P.body.rotation.x, f);
    P.tail.scale.x = THREE.MathUtils.lerp(1.6, P.tail.scale.x, f);
    P.tail.rotation.x = THREE.MathUtils.lerp(-0.4, P.tail.rotation.x, f);
    P.plant(top);
  } else { // 짝! 날아감
    const clap = bump(c, leaveAt, leaveAt + 0.2);
    const k = gease(gseg(c, leaveAt + 0.15, leaveAt + 1.8));
    P.fly.position.lerpVectors(spot, to, k);
    P.fly.position.y += clap * 0.02;
    P.fly.rotation.y = THREE.MathUtils.lerp(0, Math.atan2(to.x - spot.x, to.z - spot.z), gease(gseg(c, leaveAt + 0.1, leaveAt + 0.6)));
    if (c < leaveAt + 0.2) {
      P.wings.forEach(([w, s, h]) => { w.rotation.z = s * clap * 1.5; h.rotation.z = s * clap * 0.4; });
      fold(P, 1 - gease(gseg(c, leaveAt, leaveAt + 0.12))); // 접은 날개를 펴면서 짝!
    }
    else { const r = gease(gseg(c, leaveAt + 0.2, leaveAt + 0.35)); P.flap(t, 24, r, 0.25 * r); } // 짝 뒤로 날갯짓이 스르르 시작
    P.body.rotation.x = 0.2 * k;
    P.feet.forEach((f) => (f.rotation.x = THREE.MathUtils.lerp(0, 1.3, k)));
    if (c < leaveAt + 0.15) P.plant(top);
  }
  eyes(P, t);
}


// 나무에 앉기: 따로 가지를 만들지 않고, 마을에 있는 둥근 나무 그대로 잎 덩어리 위 평평한 곳에 사뿐
// K: 누가 앉나 (구구·깍깍이) — 만들기·처음 자세·앉는 버릇
const treePerch = (K) => () => {
  const g = new THREE.Group();
  const tree = new THREE.Group();
  g.add(tree);
  mesh(trunkGeometry(), mat('#c0905c', 0.9), tree, '줄기');
  mesh(roundCanopy(), seasonLeaves(swayToon('#8fcf6a', { vertexColors: true })), tree, '잎');
  // 화면 앞쪽(+z)으로 보이고 덜 기울어진 자리 하나를 고름
  const score = (c) => c.p.z + c.p.x * 0.3 - c.slope * 0.6;
  const spot = canopyPerches().sort((a, b) => score(b) - score(a))[0].p;
  const P = K.make();
  g.add(P.g);
  const TREE_S = 0.8; // 마을 나무 크기 (주민 키와 견줘 보기 좋게)
  const at = new THREE.Vector3();
  return {
    g, name: '나무에 앉기', desc: K.treeDesc,
    update(t) {
      tree.scale.setScalar(TREE_S / g.scale.x); // 시안 화면은 몬스터만 크게 키우므로 나무는 원래 크기로 되돌림
      tree.position.set(-0.3 / g.scale.x, 0, -0.7 / g.scale.x); // 다른 시안 뒤쪽에
      g.updateMatrixWorld(true);
      at.copy(spot);
      P.g.worldToLocal(tree.localToWorld(at));
      K.reset(P, t);
      perchCycle(P, t % 7, t, at, at.y, {
        from: new THREE.Vector3(at.x + 0.45, at.y + 0.1, at.z + 0.2), to: new THREE.Vector3(at.x + 0.5 * K.far, at.y + 0.25 + K.up, at.z - 0.3), leaveAt: 4.9, ...K.opts(P, t),
      });
      P.keepAbove(0);
    },
  };
};

// 캐릭터 머리에 앉기: 주민이 가만히 서 있으면 머리 위로 와서 앉음 (주민이 움직이면 놀라 날아가는 건 게임에서)
const headPerch = (K) => () => {
  const g = new THREE.Group();
  const V = createVillager(PRESETS.boy);
  g.add(V.root);
  const P = K.make();
  g.add(P.g);
  const head = V.rig.head;
  // 정수리 자리 (머리 기준): 머리 묶음 전체의 가장 높은 곳
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(head);
  const crown = head.worldToLocal(new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y - 0.01, (box.min.z + box.max.z) / 2 - 0.02));
  const at = new THREE.Vector3();
  return {
    g, name: '머리에 앉기', desc: K.headDesc,
    update(t) {
      V.root.scale.setScalar(1 / g.scale.x); // 시안 화면은 몬스터만 크게 키우므로 주민은 원래 크기로 되돌림
      g.updateMatrixWorld(true);
      at.copy(crown);
      P.g.worldToLocal(head.localToWorld(at));
      K.reset(P, t);
      const top = at.y;
      perchCycle(P, t % 7.5, t, at, top, {
        from: new THREE.Vector3(at.x - 0.4, top + 0.15, at.z + 0.15), to: new THREE.Vector3(at.x + 0.4 * K.far, top + 0.25 + K.up, at.z - 0.2), leaveAt: 5.4, ...K.opts(P, t, (s) => { if (s > 2.2) P.head.rotation.x = 0.4; }), // 나중엔 머리카락 사이를 콕콕 들여다봄
      });
      P.keepAbove(0);
    },
  };
};
const PIGEON_K = {
  make: makePigeon, reset: (P) => P.reset(), opts: (P, t, sit = null) => ({ sit }), far: 1, up: 0, // far·up: 떠날 때 얼마나 멀리·높이
  treeDesc: '마을 나무 잎 덩어리 위 평평한 곳에 사뿐, 구구구 쉬다 날아감', headDesc: '가만히 있는 캐릭터 머리에 와서 털썩',
};
guguWith.push(treePerch(PIGEON_K), headPerch(PIGEON_K));

// 하악냥이랑: 하악냥이 잡으려 해도 구구는 가볍게 피함 (하악냥은 게임과 같은 monsters/haaknyang.js 동작을 이어 붙임)
const haakFn = (name) => HAAK_MOTIONS.find((m) => m.name === name).fn;
const guguHaak = []; // 마을 나무가 없으니 따로 가까이서 봄
const haakDuo = (name, desc, T, fn) => guguHaak.push(() => {
  const g = new THREE.Group();
  const H = makeHaak();
  H.g.name = '하악냥'; // 하악냥은 원래 외곽선 그대로
  H.g.userData.haak = H;
  H.g.scale.setScalar(1.6); // 비둘기보다 고양이가 커 보이게
  g.add(H.g);
  const P = makePigeon();
  g.add(P.g);
  return {
    g, name, desc,
    update(t) {
      H.reset();
      P.reset();
      fn(t % T, H, P, t);
      H.ground();
      H.whiskers(t);
      P.keepAbove(0);
    },
  };
});

// ① 날 때: 머리 위에서 파닥이는 구구를 올려다보다 웅크렸다 폴짝! 앞발 툭툭 → 구구는 살짝 옆으로 비켜 올라감 → 하악냥 실망, 구구는 유유히 날아감
const JUMP = haakFn('점프 툭'), SAD = haakFn('실망');
const HOVER = new THREE.Vector3(0, 0.25, 0.06), DODGE = new THREE.Vector3(0.12, 0.32, 0.03);
haakDuo('하악냥 점프', '날고 있으면 폴짝 뛰어 툭툭 → 구구는 살짝 비켜 유유히', 6.2, (c, H, P, t) => {
  // 하악냥
  if (c < 1.4) { // 고개 들고 구구를 따라 봄, 꼬리 살랑
    H.head.rotation.x = -0.45;
    H.head.rotation.y = Math.sin(c * 3) * 0.15;
    H.eyeSize(1.2);
    hBlink(H, t);
  } else if (c < 2.9) JUMP(c - 1.4, H, t); // 앞발이 닿는 순간: 2.0, 2.08 초
  else SAD(c - 2.9, H, t);
  // 구구
  P.g.visible = c < 5.4;
  const inK = gease(gseg(c, 0, 1.0));
  const dodge = gease(gseg(c, 1.72, 1.98)); // 앞발이 닿기 직전에 사뿐
  const away = gease(gseg(c, 3.6, 5.4));
  P.fly.position.set(-0.45, 0.38, -0.1).lerp(HOVER, inK).lerp(DODGE, dodge);
  P.fly.position.lerp(new THREE.Vector3(0.5, 0.48, -0.3), away);
  P.fly.position.y += Math.sin(t * 7) * 0.004 * (1 - away); // 제자리 파닥이며 둥실
  P.fly.rotation.y = THREE.MathUtils.lerp(1.3, 0.5, inK) + away * 0.8;
  const quick = bump(c, 1.72, 2.05);
  P.flap(t, 18 + quick * 12, 1.0 + quick * 0.2, 0.25);
  P.body.rotation.z = -quick * 0.4; // 옆으로 몸을 기울여 비킴
  P.body.rotation.x = 0.05 + 0.15 * away;
  P.feet.forEach((f) => (f.rotation.x = 1.3));
  const look = c > 1.0 && c < 3.6 ? 1 : 0; // 밑의 하악냥을 내려다봄
  P.head.rotation.x = 0.4 * look;
  P.head.rotation.y = -0.4 * look;
  P.eyes.forEach((e) => e.scale.setScalar(1 + 0.3 * bump(c, 1.6, 2.6)));
  gBlink(P, t);
});

// ② 걸을 때: 구구가 아장아장 콕콕 → 하악냥이 납작 웅크려 엉덩이 씰룩 → 덮쳐! → 구구는 짝! 가볍게 날아올라 피함
// → 하악냥 코 박고 부르르, 구구는 옆에 사뿐 내려앉아 아무 일 없다는 듯 다시 아장아장
const POUNCE = haakFn('공격 ② 덮치기');
const PZ = 0.16; // 구구가 걷는 줄 (하악냥이 덮치면 코가 닿는 곳)
haakDuo('하악냥 덮치기', '걷고 있으면 웅크렸다 덮쳐! → 구구는 짝! 날아 피함', 7, (c, H, P, t) => {
  // 하악냥: 0.4 초부터 덮치기 (웅크림 0.4~1.6, 덮침 1.6~2.0, 코 박음 2.0~3.2, 부르르, 제자리 ~4.2)
  if (c < 0.4 || c > 4.2) { H.head.rotation.y = -0.4; hBlink(H, t); }
  else POUNCE(c - 0.4, H, t);
  // 구구
  const up = gseg(c, 1.5, 1.85), down = gseg(c, 3.7, 4.3);
  const air = gease(up) * (1 - gease(down));
  let x;
  if (c < 1.5) x = THREE.MathUtils.lerp(-0.2, 0, gease(gseg(c, 0, 1.0))); // 아장아장 와서 콕콕
  else if (c < 4.3) x = THREE.MathUtils.lerp(0, 0.15, gease(gseg(c, 1.55, 4.3))); // 날아서 옆으로 비킴
  else x = THREE.MathUtils.lerp(0.15, 0.3, gseg(c, 4.6, 7)); // 다시 아장아장 지나감
  P.fly.position.set(x, 0, PZ);
  P.fly.rotation.y = PI / 2;
  P.g.visible = c < 6.9;
  if (c < 1.5 || c > 4.3) { // 땅
    foldWings(P, 1);
    P.body.rotation.x = -0.12;
    const walking = c < 1.0 || c > 4.5;
    if (walking) waddle(P, t * PI * 2.6, c > 4.3 ? gease(gseg(c, 4.5, 4.8)) : 1); // 내려앉은 뒤엔 천천히 다시 걸음
    else if (c < 1.5) { // 콕콕
      const peck = Math.max(0, Math.sin((c - 1.0) * PI * 4));
      P.body.rotation.x = -0.12 + peck * 0.6;
      P.head.rotation.x = peck * 0.6;
      P.tail.rotation.x = peck * 0.3;
    }
    if (c > 4.3) P.head.rotation.y = -0.5 * (1 - gease(gseg(c, 4.6, 5.0))); // 내려앉아 하악냥 쪽을 힐끔 보다가 앞으로
    P.fly.position.y = STAND_Y;
    P.plant(0);
  } else if (c < 1.65) { // 짝! 날개 위로 (하악냥이 박차기 직전, 엉덩이 씰룩할 때 눈치챔)
    const clap = bump(c, 1.5, 1.65);
    P.wings.forEach(([w, s, h]) => { w.rotation.z = s * clap * 1.5; h.rotation.z = s * clap * 0.4; });
    foldWings(P, 1 - gease(gseg(c, 1.5, 1.6))); // 접은 날개를 펴면서 짝!
    P.feet.forEach((f) => (f.rotation.x = -0.2));
    P.fly.position.y = STAND_Y + clap * 0.012;
    P.eyes.forEach((e) => e.scale.setScalar(1.4));
  } else { // 둥실 떠서 코 박은 하악냥을 내려다봄 → 브레이크하며 내려앉음
    const brake = bump(c, 3.8, 4.3);
    P.flap(t, 20 + brake * 8, 1.0, 0.25 + brake * 0.1);
    P.body.rotation.x = 0.05 - brake * 0.6;
    P.tail.scale.x = 1 + brake * 0.7;
    P.tail.rotation.x = -brake * 0.4;
    P.feet.forEach((f) => (f.rotation.x = brake > 0.1 ? 1.3 - brake * 1.6 : THREE.MathUtils.lerp(0, 1.3, air)));
    P.head.rotation.x = 0.45 * (1 - brake);
    P.head.rotation.y = -0.6;
    P.eyes.forEach((e) => e.scale.setScalar(1.4 - 0.4 * gseg(c, 2.2, 3.0)));
    P.fly.position.y = THREE.MathUtils.lerp(STAND_Y, 0.2, air) + Math.sin(t * 20) * 0.003 * air;
    if (c > 4.1) P.plant(0, gseg(c, 4.1, 4.3));
  }
  gBlink(P, t);
});

// ── 깍깍이 어울림 시안 (monsters.html?set=kkakkakWith): 날개콩 괴롭히기, 먼 거리 날기, 나무·머리에 앉기 ──
const kkakkakWith = [];
const kLerp = THREE.MathUtils.lerp;

// 괴롭히기: 날아와 날개콩 옆에 내려앉음 → 날개콩 깜짝(!) 돌아봄 → 깍깍 시비 → 콕콕콕 쪼기
// (날개콩은 맞을 때마다 번쩍·찌부·깃털, 조금씩 밀려남) → 울상으로 버둥버둥 도망 → 깍깍이는 깡총깡총 쫓다가 가슴 펴고 깍깍 비웃고 날아감
kkakkakWith.push(() => {
  const g = new THREE.Group();
  const N = createNalgaekong();
  N.root.userData.smoothPose = true;
  g.add(N.root);
  const nMove = N.root.getObjectByName('몸').parent.parent; // 날개콩 동작이 움직이는 몸 묶음
  const P = makeKkakkak();
  g.add(P.g);
  const T = 10;
  const PK = [3.1, 3.55, 4.0, 4.4, 4.75]; // 부리가 닿는 순간
  const FROM = new THREE.Vector3(-0.42, 0.28, -0.2), AWAY = new THREE.Vector3(0.6, 0.42, -0.4);
  const MX = -0.117; // 날개콩 왼쪽 옆, 깍깍이가 설 자리
  const pushed = (c) => PK.reduce((s, p) => s + 0.016 * gease(gseg(c, p, p + 0.25)), 0); // 맞을 때마다 쓱 밀려난 거리
  const ground = new THREE.Vector3();
  let last = 0;
  return {
    g, name: '날개콩 괴롭히기', desc: '옆에 내려앉아 깍깍 시비 → 콕콕콕 → 날개콩은 울상으로 도망, 깍깍 비웃음',
    update(t) {
      const c = t % T, pc = last % T;
      const dt = Math.min(0.1, Math.max(0, t - last));
      const at = (x) => (pc < x && c >= x) || (c < pc && x <= c);
      last = t;
      // ── 날개콩 ──
      if (at(0.02)) N.play('idle');
      if (at(2.3)) N.play('notice'); // 깜짝! 옆에 누가?
      PK.forEach((p) => { if (at(p)) N.play('hit'); });
      if (at(5.15)) N.play('flutter'); // 울상(질끈 눈·땀)으로 버둥버둥 도망
      if (at(7.35)) N.play('walk');
      if (at(9.2)) N.play('spawn');
      N.update(dt);
      nMove.position.z *= 0.3; // 맞고 뒤로 밀리는 건 아래 pushed 로 쌓음 (맞을 때마다 제자리로 툭 돌아오지 않게)
      const back = c >= 9.2; // 다시 처음 자리에서 뿅
      const flee = gseg(c, 5.15, 8.3);
      N.root.position.set(back ? 0 : pushed(c) + 0.7 * flee ** 1.4, 0, 0);
      N.root.rotation.y = back ? 0 : -PI / 2 * gease(gseg(c, 2.5, 2.9)) + PI * gease(gseg(c, 5.0, 5.35)); // 깍깍이 쪽을 봤다가 반대로 휙
      N.root.visible = !(c > 8.3 && c < 9.2);
      N.root.scale.setScalar(back ? 1 : 1 - gease(gseg(c, 7.9, 8.3)));

      // ── 깍깍이 ──
      kReset(P, t);
      P.g.visible = c < 9.3;
      const chase = gease(gseg(c, 5.2, 5.9));
      ground.set(MX + pushed(c - 0.12) + 0.09 * chase, STAND_Y, 0);
      if (c < 1.5) { // 날아옴
        const k = gease(gseg(c, 0, 1.5));
        P.fly.position.lerpVectors(FROM, ground, k);
        P.fly.position.y += Math.sin(k * PI) * 0.05 + (1 - k) * 0.03;
        P.fly.rotation.y = kLerp(Math.atan2(ground.x - FROM.x, ground.z - FROM.z), PI / 2, gease(gseg(c, 0.9, 1.5)));
        P.fly.scale.setScalar(gease(gseg(c, 0, 0.2)));
        P.flap(t, 20, 1.0, 0.2 + 0.1 * gseg(c, 1.1, 1.5));
        P.body.rotation.x = kLerp(0.15, -0.6, gease(gseg(c, 1.1, 1.5))); // 몸 세워 브레이크
        P.tailFan = gease(gseg(c, 1.1, 1.5));
        P.feet.forEach((f) => (f.rotation.x = kLerp(1.3, -0.3, gseg(c, 1.0, 1.5))));
      } else if (c < 1.9) { // 파닥파닥 브레이크하며 내려앉음
        const k = gease(gseg(c, 1.5, 1.9));
        P.fly.position.copy(ground);
        P.fly.position.y += (1 - k) * 0.012;
        P.fly.rotation.y = PI / 2;
        P.flap(t, 20, 1.0 + 0.1 * k, 0.3);
        P.body.rotation.x = -0.6;
        P.tailFan = 1;
        P.feet.forEach((f) => (f.rotation.x = -0.3));
        P.plant(0, k);
      } else if (c < 7.4) { // 땅
        const f = gease(gseg(c, 1.9, 2.2)); // 날개 착 접음
        if (f < 1) P.flap(t, 20, 1.1 * (1 - f), 0.3 * (1 - f));
        kStand(P, f);
        P.fly.position.x = ground.x;
        P.fly.rotation.y = PI / 2;
        P.body.rotation.x = kLerp(-0.6, 0.05, f);
        P.tailFan = 1 - gease(gseg(c, 1.9, 2.4));
        P.feet.forEach((fo) => (fo.rotation.x = -0.3 * (1 - f)));
        // 깍깍 시비: 고개 들이밀며 깍깍, 꽁지 까딱
        const ch = Math.abs(Math.sin(c * 14)) * gease(gseg(c, 2.35, 2.45)) * (1 - gease(gseg(c, 2.7, 2.85)));
        P.jaw.rotation.x = ch * 0.5;
        P.head.position.z += gease(gseg(c, 2.2, 2.4)) * (1 - gease(gseg(c, 2.75, 2.95))) * 0.006;
        P.tail.rotation.x = ch * 0.3;
        // 콕콕콕: 고개 젖혀 힘 모았다가 몸째 콕!
        let wind = 0, hit = 0;
        for (const p of PK) {
          const s = c - p;
          wind = Math.max(wind, gease(gseg(s, -0.3, -0.12)) * (1 - gease(gseg(s, -0.1, -0.03))));
          hit = Math.max(hit, gease(gseg(s, -0.08, 0)) * (1 - gease(gseg(s, 0.05, 0.25))));
        }
        P.body.rotation.x += hit * 0.2 - wind * 0.15; // 땅이 아니라 날개콩 옆구리를 향해 앞으로 콕
        P.head.rotation.x += hit * 0.15 - wind * 0.3;
        P.head.position.z += hit * 0.012;
        P.fly.position.x += hit * 0.008 - wind * 0.004; // 몸째 들이받듯
        P.tail.rotation.x += hit * 0.35;
        P.wings.forEach(([w, s]) => (w.rotation.z += s * hit * 0.12));
        // 밀려난 날개콩 따라 한 발짝, 도망가면 깡총깡총 쫓아감
        const step = PK.reduce((m, p) => Math.max(m, bump(c, p + 0.12, p + 0.4)), 0);
        const hop = c > 5.2 && c < 5.9 ? Math.abs(Math.sin(((c - 5.2) / 0.35) * PI)) : 0;
        P.fly.position.y += step * 0.006 + hop * 0.018;
        P.feet.forEach((fo) => (fo.rotation.x += hop * 0.7));
        // 깍깍 비웃음: 가슴 쭉, 고개 쳐들고 깍깍깍, 꽁지 까딱
        const mock = gease(gseg(c, 6.0, 6.25)) * (1 - gease(gseg(c, 7.0, 7.3)));
        const ha = Math.abs(Math.sin(c * 13)) * mock;
        P.body.rotation.x -= mock * 0.3 + ha * 0.08;
        P.head.rotation.x -= mock * 0.25;
        P.jaw.rotation.x += ha * 0.55;
        P.tail.rotation.x += ha * 0.3 + mock * Math.max(0, Math.sin(c * 7)) * 0.2;
        P.plant(0);
      } else { // 짝! 날아감
        const open = gease(gseg(c, 7.4, 7.6));
        const k = gease(gseg(c, 7.45, 9.3));
        P.fly.position.lerpVectors(ground, AWAY, k);
        P.fly.position.y = kLerp(STAND_Y, AWAY.y, k) + bump(c, 7.4, 7.65) * 0.015;
        P.fly.rotation.y = kLerp(PI / 2, Math.atan2(AWAY.x - ground.x, AWAY.z - ground.z), gease(gseg(c, 7.5, 8.1)));
        P.flap(t, 20, 1.0 * open, 0.25 * open);
        P.foldWings(1 - open);
        P.body.rotation.x = kLerp(0.05, 0.15, k);
        P.feet.forEach((f) => (f.rotation.x = kLerp(0, 1.3, gseg(c, 7.5, 8.0))));
        P.fly.scale.setScalar(1 - gease(gseg(c, 9.0, 9.3)));
        if (c < 7.6) P.plant(0);
      }
      P.glare(c > 2.9 && c < 4.9 ? 0.6 : 0.45);
      P.angry(t, c > 2.3 && c < 7.4 ? 1 : 0);
    },
  };
});

// 공중에서 머리 쪼기: 날개콩 머리 위에 떠서 정수리를 콕콕 → 날개콩이 버둥버둥 도망가도 위에 붙어 따라가며 콕콕
// → 위로 솟아 깍깍 비웃고 날아감
kkakkakWith.push(() => {
  const g = new THREE.Group();
  const N = createNalgaekong();
  N.root.userData.smoothPose = true;
  g.add(N.root);
  const nBall = N.root.getObjectByName('몸');
  const nMove = nBall.parent.parent;
  const P = makeKkakkak();
  g.add(P.g);
  const T = 9;
  const PK = [2.2, 2.6, 3.0, 3.4, 4.75, 5.15]; // 부리가 정수리에 닿는 순간 (뒤의 둘은 도망가는 걸 따라가며)
  const FROM = new THREE.Vector3(-0.42, 0.3, -0.2), AWAY = new THREE.Vector3(0.65, 0.45, -0.4);
  const sc = new THREE.Vector3(), head = new THREE.Vector3(), hover = new THREE.Vector3(), from2 = new THREE.Vector3();
  // 날개콩 정수리 (깍깍이 좌표로)
  const headTop = () => {
    g.updateMatrixWorld(true);
    nBall.getWorldPosition(head);
    head.y += 0.0618 * sc.setFromMatrixScale(nBall.matrixWorld).y;
    return P.g.worldToLocal(head);
  };
  let last = 0;
  return {
    g, name: '날개콩 머리 쪼기', desc: '머리 위에 떠서 정수리 콕콕, 도망가도 따라가며 콕콕',
    update(t) {
      const c = t % T, pc = last % T;
      const dt = Math.min(0.1, Math.max(0, t - last));
      const at = (x) => (pc < x && c >= x) || (c < pc && x <= c);
      last = t;
      // ── 날개콩 ──
      if (at(0.02)) N.play('idle');
      if (at(1.5)) N.play('notice'); // 머리 위에 뭐야?!
      PK.forEach((p) => { if (at(p)) N.play('hit'); });
      if (at(3.85)) N.play('flutter'); // 버둥버둥 도망
      if (at(6.05)) N.play('walk');
      if (at(8.3)) N.play('spawn');
      N.update(dt);
      nMove.position.z *= 0.3;
      const back = c >= 8.3;
      const flee = gseg(c, 3.85, 7.0);
      N.root.position.set(back ? 0 : 0.6 * flee ** 1.3, 0, 0);
      N.root.rotation.y = back ? 0 : PI / 2 * gease(gseg(c, 3.7, 4.0)); // 도망가는 쪽으로 휙
      const lookUp = gease(gseg(c, 1.5, 1.8)) * (1 - gease(gseg(c, 3.6, 3.9))); // 머리 위를 올려다봄
      nBall.parent.rotation.x = THREE.MathUtils.lerp(nBall.parent.rotation.x, -0.35, lookUp);
      N.root.visible = !(c > 7.0 && c < 8.3);
      N.root.scale.setScalar(back ? 1 : 1 - gease(gseg(c, 6.6, 7.0)));
      const top = headTop();

      // ── 깍깍이 ──
      kReset(P, t);
      P.g.visible = c < 8.3;
      P.fly.rotation.y = PI / 2;
      hover.set(top.x - 0.034, 0.1263 + nMove.position.y + 0.006, top.z); // 높이는 찌부되기 전 정수리 (맞고 찌부될 때 같이 내려가지 않게) // 정수리 왼쪽 위에 떠서
      let wind = 0, hit = 0;
      for (const p of PK) {
        const s = c - p;
        wind = Math.max(wind, gease(gseg(s, -0.25, -0.1)) * (1 - gease(gseg(s, -0.09, -0.03))));
        hit = Math.max(hit, gease(gseg(s, -0.07, 0)) * (1 - gease(gseg(s, 0.05, 0.22))));
      }
      P.flap(kPhase(t, T, (x) => 14 + 8 * gseg(x, 3.8, 4.2) * (1 - gseg(x, 5.5, 5.9))), 1, 0.85, 0.3); // 쫓아갈 땐 다급하게
      if (c < 1.4) { // 날아와 머리 위에 멈춤
        const k = gease(gseg(c, 0, 1.4));
        P.fly.position.lerpVectors(FROM, hover, k);
        P.fly.position.y += Math.sin(k * PI) * 0.04;
        P.fly.rotation.y = THREE.MathUtils.lerp(Math.atan2(hover.x - FROM.x, hover.z - FROM.z), PI / 2, gease(gseg(c, 0.8, 1.4)));
        P.fly.scale.setScalar(gease(gseg(c, 0, 0.2)));
        P.body.rotation.x = 0.15 * (1 - k);
      } else if (c < 5.6) { // 떠서 콕콕 (도망가면 따라붙음)
        P.fly.position.copy(hover);
        P.fly.position.y += Math.sin(t * 9) * 0.003 + wind * 0.008 - hit * 0.008;
        P.body.rotation.x = -0.25 + hit * 0.75 - wind * 0.2; // 몸 세워 떠 있다가 앞으로 숙여 내리찍기
        P.head.rotation.x = hit * 0.5 - wind * 0.3;
        P.head.position.z += hit * 0.006;
        P.tailFan = 0.6;
        P.tail.rotation.x = -0.3 + hit * 0.5;
        P.feet.forEach((f) => (f.rotation.x = -0.2 + hit * 0.3)); // 발톱 앞으로
      } else { // 휙 솟아 깍깍 비웃고 날아감
        const rise = gease(gseg(c, 5.6, 6.1));
        const k = gease(gseg(c, 6.6, 8.3));
        from2.copy(hover); from2.y += 0.06 * rise;
        P.fly.position.lerpVectors(from2, AWAY, k);
        P.fly.rotation.y = THREE.MathUtils.lerp(PI / 2, Math.atan2(AWAY.x - from2.x, AWAY.z - from2.z), gease(gseg(c, 6.6, 7.1)));
        const ha = Math.abs(Math.sin(c * 13)) * gease(gseg(c, 5.9, 6.05)) * (1 - gease(gseg(c, 6.4, 6.6)));
        P.jaw.rotation.x = ha * 0.55;
        P.head.rotation.x = -0.2 * (1 - k) - ha * 0.2;
        P.body.rotation.x = THREE.MathUtils.lerp(-0.25, 0.15, gease(gseg(c, 6.4, 7.0)));
        P.tailFan = 0.6 * (1 - k);
        P.feet.forEach((f) => (f.rotation.x = THREE.MathUtils.lerp(-0.2, 1.3, k)));
        P.fly.scale.setScalar(1 - gease(gseg(c, 8.0, 8.3)));
      }
      P.glare(c > 2 && c < 5.6 ? 0.6 : 0.45);
      P.angry(t, c > 1.6 && c < 6.6 ? 1 : 0);
    },
  };
});

// 쪼기 세기: PK(부리가 닿는 순간들) 앞에 고개 젖혀 힘 모으기(wind) → 콕(hit)
const kPeck = (c, PK) => {
  let wind = 0, hit = 0;
  for (const p of PK) {
    const s = c - p;
    wind = Math.max(wind, gease(gseg(s, -0.25, -0.1)) * (1 - gease(gseg(s, -0.09, -0.03))));
    hit = Math.max(hit, gease(gseg(s, -0.07, 0)) * (1 - gease(gseg(s, 0.05, 0.22))));
  }
  return { wind, hit };
};

// 비둘기 쫓아내기: 구구가 종종 걸어와 근처에서 콕콕 → 깍깍이가 홱 돌아보고 성질(날개 반쯤 펴 부르르, 깍깍깍)
// → 짝! 날아올라 들이받듯 쫓아감 → 구구는 화들짝 날아 도망 → 깍깍이는 꽁지 쪼다 멈춰 깍깍, 제자리로 돌아와 가슴 쭉
kkakkakWith.push(() => {
  const g = new THREE.Group();
  const K = makeKkakkak();
  g.add(K.g);
  const G = makePigeon();
  g.add(G.g);
  const T = 8;
  const HOME = new THREE.Vector3(-0.05, STAND_Y, 0);
  const GO = new THREE.Vector3(0.85, 0.42, -0.35); // 구구가 도망가는 하늘
  const LEAVE = 3.35, GP0 = new THREE.Vector3(0.15, STAND_Y, 0.02);
  const away = new THREE.Vector3().subVectors(GO, GP0).normalize();
  // 도망가는 구구 자리: 처음에 확 튀어 나감
  const flee = (c, out) => out.lerpVectors(GP0, GO, 1 - (1 - gseg(c, LEAVE + 0.1, 5.4)) ** 2);
  const CHASE = flee(4.3, new THREE.Vector3()).addScaledVector(away, -0.16); // 깍깍이가 꽁지 뒤까지 쫓아가다 멈추는 곳
  CHASE.y -= 0.03;
  const gp = new THREE.Vector3(), kp = new THREE.Vector3();
  return {
    g, name: '비둘기 쫓아내기', desc: '구구가 근처에 오면 성질내며 깍깍 → 날아가 쫓아냄, 돌아와 으스댐',
    update(t) {
      const c = t % T;
      // ── 구구 ──
      G.reset();
      G.g.visible = c < 5.4;
      gp.set(kLerp(0.45, 0.15, gease(gseg(c, 0, 2.2))), STAND_Y, 0.02);
      if (c < LEAVE) { // 종종 걸어와 콕콕, 깍깍이가 성질내면 움찔
        foldWings(G, 1);
        G.fly.position.copy(gp);
        G.fly.rotation.y = -PI / 2;
        G.fly.scale.setScalar(gease(gseg(c, 0, 0.3)));
        G.body.rotation.x = -0.12;
        if (c < 2.2) waddle(G, t * PI * 2.6, 1 - gease(gseg(c, 2.0, 2.2)));
        else {
          const peck = Math.max(0, Math.sin((c - 2.2) * PI * 4)) * (1 - gease(gseg(c, 2.75, 2.9)));
          G.body.rotation.x = -0.12 + peck * 0.6;
          G.head.rotation.x = peck * 0.6;
          G.tail.rotation.x = peck * 0.3;
        }
        const scared = gease(gseg(c, 2.85, 3.0));
        G.head.rotation.y = 0.6 * scared; // 깍깍이 쪽을 돌아봄
        G.body.rotation.x -= 0.15 * scared;
        G.eyes.forEach((e) => e.scale.setScalar(1 + 0.4 * scared));
        G.plant(0);
      } else { // 짝! 화들짝 날아 도망
        const clap = bump(c, LEAVE, LEAVE + 0.2);
        const k = gease(gseg(c, LEAVE + 0.1, 5.4));
        flee(c, G.fly.position);
        G.fly.position.y += clap * 0.02;
        G.fly.rotation.y = kLerp(-PI / 2, Math.atan2(GO.x - GP0.x, GO.z - GP0.z), gease(gseg(c, LEAVE, LEAVE + 0.4)));
        if (c < LEAVE + 0.2) {
          G.wings.forEach(([w, s, h]) => { w.rotation.z = s * clap * 1.5; h.rotation.z = s * clap * 0.4; });
          foldWings(G, 1 - gease(gseg(c, LEAVE, LEAVE + 0.12)));
        } else G.flap(t, 28, 1.1, 0.25); // 다급하게
        G.body.rotation.x = 0.2 * k;
        G.feet.forEach((f) => (f.rotation.x = kLerp(0, 1.3, k)));
        G.eyes.forEach((e) => e.scale.setScalar(1.4));
        G.fly.scale.setScalar(1 - gease(gseg(c, 5.1, 5.4)));
        if (c < LEAVE + 0.15) G.plant(0);
      }
      gBlink(G, t);

      // ── 깍깍이 ──
      kReset(K, t);
      const notice = gease(gseg(c, 2.3, 2.45)); // 홱 돌아봄
      const rage = gease(gseg(c, 2.55, 2.75)) * (1 - gease(gseg(c, 3.15, 3.3)));
      if (c < 3.2 || c >= 6.4) { // 땅: 서서 꽁지 까딱 → 돌아보고 성질 / 돌아와 으스댐
        const back = c >= 6.4;
        const f = back ? gease(gseg(c, 6.4, 6.7)) : 1;
        if (f < 1) K.flap(t, 16, 1.0 * (1 - f), 0.35 * (1 - f)); // 내려앉던 날갯짓과 같은 빠르기로 잦아듦
        kStand(K, back ? f : 1 - rage * 0.6);
        K.fly.position.x = HOME.x;
        K.fly.rotation.y = back ? PI / 2 : kLerp(1.0, PI / 2, notice);
        K.tail.rotation.x = Math.max(0, Math.sin(t * 7)) * 0.3 * (1 - rage);
        K.head.rotation.y = back ? 0 : (c < 1.2 ? 0.5 : -0.5) * (1 - notice);
        // 성질: 날개 반쯤 펴 부르르, 꽁지 부채, 고개 낮춰 깍깍깍
        K.wings.forEach(([w, s]) => (w.rotation.z += s * rage * (0.3 + Math.sin(t * 40) * 0.06)));
        K.body.rotation.x += rage * 0.3;
        K.head.rotation.x = -rage * 0.25;
        K.tailFan = rage;
        K.tail.rotation.x += rage * 0.5;
        const ch = Math.abs(Math.sin(c * 15)) * rage;
        K.jaw.rotation.x = ch * 0.55;
        K.fly.position.x += Math.sin(t * 45) * 0.001 * rage;
        if (back) { // 돌아와 가슴 쭉, 깍깍 하고 꽁지 까딱
          K.body.rotation.x = kLerp(-0.6, 0.05, f);
          K.feet.forEach((fo) => (fo.rotation.x = -0.3 * (1 - f)));
          const brag = gease(gseg(c, 6.7, 6.9)) * (1 - gease(gseg(c, 7.6, 7.9)));
          const ha = Math.abs(Math.sin(c * 13)) * gease(gseg(c, 6.9, 7.0)) * (1 - gease(gseg(c, 7.3, 7.45)));
          K.body.rotation.x -= brag * 0.3 + ha * 0.08;
          K.head.rotation.x -= brag * 0.2;
          K.jaw.rotation.x = ha * 0.55;
          K.fly.rotation.y = kLerp(PI / 2, 1.0, gease(gseg(c, 7.5, 8.0))); // 처음 자세로
        }
        K.plant(0);
      } else if (c < 5.0) { // 짝! 날아올라 쫓아감 → 멈춰 깍깍
        const open = gease(gseg(c, 3.2, 3.35));
        const k = gease(gseg(c, 3.25, 4.3));
        flee(Math.min(c, 4.3), kp).addScaledVector(away, -0.16); // 구구 꽁지 바로 뒤를 따라붙음
        kp.y -= 0.03;
        K.fly.position.lerpVectors(HOME, kp, k);
        K.fly.rotation.y = kLerp(PI / 2, Math.atan2(away.x, away.z), gease(gseg(c, 3.25, 3.6)));
        K.flap(kPhase(t, T, (x) => 26 - 10 * gseg(x, 4.2, 4.6)), 1, open, 0.25 * open);
        K.foldWings(1 - open);
        K.body.rotation.x = 0.3 * k * (1 - gseg(c, 4.3, 4.6));
        const snap = c > 3.95 && c < 4.45 ? Math.max(0, Math.sin((c - 3.95) * 18)) : 0; // 따라잡아 꽁지 쪼듯 콕콕
        K.head.position.z += snap * 0.008;
        K.jaw.rotation.x = snap * 0.5 + Math.abs(Math.sin(c * 14)) * bump(c, 4.4, 5.0) * 0.55; // 멈춰서 깍깍
        K.feet.forEach((f) => (f.rotation.x = kLerp(0, 1.3, k)));
        if (c < 3.4) K.plant(0);
      } else { // 제자리로 돌아와 내려앉음
        const k = gease(gseg(c, 5.0, 6.1));
        K.fly.position.lerpVectors(CHASE, HOME, k);
        K.fly.position.y += Math.sin(k * PI) * 0.03;
        K.fly.rotation.y = kLerp(Math.atan2(away.x, away.z), -PI / 2 + 0.2, gease(gseg(c, 5.0, 5.3))); // 돌아서
        K.fly.rotation.y = kLerp(K.fly.rotation.y, PI / 2, gease(gseg(c, 5.9, 6.35))); // 내려앉으며 다시 그쪽을 봄
        K.flap(t, 16, 1.0, 0.25 + 0.1 * gseg(c, 5.9, 6.4));
        K.body.rotation.x = kLerp(0.15, -0.6, gease(gseg(c, 5.9, 6.3)));
        K.tailFan = gease(gseg(c, 5.9, 6.3));
        K.feet.forEach((f) => (f.rotation.x = kLerp(1.3, -0.3, gseg(c, 5.7, 6.2))));
        if (c > 6.1) K.plant(0, gseg(c, 6.1, 6.4));
      }
      K.glare(rage > 0.3 ? 0.6 : 0.45);
      K.angry(t, c > 2.5 && c < 5.0 ? 1 : 0);
    },
  };
});

// 하악냥에게 시비: 앞에 내려앉아 깡총깡총 깍깍 시비 → 날아올라 얼굴을 콕콕콕 → 하악냥 냥냥펀치로 반격하지만
// 깍깍이는 요리조리 다 피하며 깍깍 비웃음 → 다시 콕콕 → 하악냥은 시무룩 한숨, 깍깍이는 의기양양 날아감
kkakkakWith.push(() => {
  const g = new THREE.Group();
  const H = makeHaak();
  H.g.name = '하악냥';
  H.g.userData.haak = H;
  H.g.scale.setScalar(1.6);
  const CAT_Y = -1.2; // 왼쪽을 보며 몸은 살짝 이쪽으로
  H.g.rotation.y = CAT_Y;
  g.add(H.g);
  const K = makeKkakkak();
  g.add(K.g);
  const T = 13.2;
  const fwd = new THREE.Vector3(Math.sin(CAT_Y), 0, Math.cos(CAT_Y)); // 하악냥이 보는 쪽
  const side = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const FACE_Y = CAT_Y + PI; // 깍깍이는 하악냥을 마주 봄
  const PK1 = [3.75, 4.15, 4.55], PK2 = [8.6, 9.0];
  // 맞음은 한 번씩만 (콕마다 다시 틀면 꼬리·털이 툭 튐) — 뒤의 콕은 아래에서 움찔만 얹음. 펀치는 맞음이 다 끝난 뒤
  const SEQ = [[0, '대기'], [1.5, '발견'], [3.55, '맞음'], [5.75, '공격 ① 냥냥펀치'], [8.4, '맞음'], [10.6, '실망']];
  const FROM = new THREE.Vector3(-0.6, 0.3, 0.1), AWAY = new THREE.Vector3(-0.7, 0.5, -0.4);
  const face = new THREE.Vector3(), ground = new THREE.Vector3(), hover = new THREE.Vector3(), tmp = new THREE.Vector3();
  let faceAt = null; // 하악냥 얼굴 앞 (처음 자세에서 한 번 재어 둠)
  return {
    g, name: '하악냥에게 시비', desc: '깡총 깍깍 시비 → 얼굴 콕콕, 냥냥펀치는 다 피함 → 하악냥 시무룩',
    update(t) {
      const c = t % T;
      // ── 하악냥 ──
      H.reset();
      if (!faceAt) { // 머리 공 앞쪽 끝 (깍깍이 좌표로)
        g.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(H.head);
        box.getCenter(face);
        faceAt = K.g.worldToLocal(face.clone()).addScaledVector(fwd, 0.5 * (box.max.y - box.min.y) / g.scale.x);
      }
      let i = SEQ.length - 1;
      while (SEQ[i][0] > c) i--;
      const [s0, name] = SEQ[i];
      haakFn(name)(name === '대기' ? (c - s0) % 4.4 : c - s0, H, t);
      const flinch = [...PK1.slice(1), ...PK2.slice(1)].reduce((m, p) => Math.max(m, bump(c, p, p + 0.25)), 0); // 또 콕! 움찔
      H.body.scale.multiply(tmp.set(1 + flinch * 0.12, 1 - flinch * 0.18, 1 + flinch * 0.12));
      H.head.rotation.x -= flinch * 0.25;
      H.ground();
      H.whiskers(t);

      // ── 깍깍이 ──
      kReset(K, t);
      K.g.visible = c < 11.65;
      ground.copy(faceAt).setY(STAND_Y).addScaledVector(fwd, 0.07); // 하악냥 코앞 땅
      const hop = c > 2.0 && c < 2.9 ? Math.abs(Math.sin(((c - 2.0) / 0.3) * PI)) : 0;
      ground.addScaledVector(fwd, -0.025 * gease(gseg(c, 2.0, 2.9))); // 깡총깡총 다가감
      const p1 = kPeck(c, PK1), p2 = kPeck(c, PK2);
      const hit = Math.max(p1.hit, p2.hit), wind = Math.max(p1.wind, p2.wind);
      // 냥냥펀치 피하기: 펀치가 오는 순간마다 옆·위로 휙 (6.1 ~ 7.35 사이 여섯 번)
      const pc = gseg(c, 5.75 + 0.35, 5.75 + 1.6) * 6;
      const dodgeOn = gease(gseg(c, 5.95, 6.15)) * (1 - gease(gseg(c, 7.45, 7.75)));
      const dodge = Math.sin(pc * PI) * dodgeOn; // 번갈아 좌우
      hover.copy(faceAt).addScaledVector(fwd, 0.035 + 0.03 * dodgeOn + wind * 0.01 - hit * 0.012);
      hover.y += 0.01 + Math.abs(dodge) * 0.02;
      hover.addScaledVector(side, dodge * 0.03);
      if (c < 1.4) { // 날아옴
        const k = gease(gseg(c, 0, 1.4));
        K.fly.position.lerpVectors(FROM, ground, k);
        K.fly.position.y += Math.sin(k * PI) * 0.05 + (1 - k) * 0.03;
        K.fly.rotation.y = kLerp(Math.atan2(ground.x - FROM.x, ground.z - FROM.z), FACE_Y, gease(gseg(c, 0.8, 1.4)));
        K.fly.scale.setScalar(gease(gseg(c, 0, 0.2)));
        K.flap(t, 20, 1.0, 0.2 + 0.1 * gseg(c, 1.0, 1.4));
        K.body.rotation.x = kLerp(0.15, -0.6, gease(gseg(c, 1.0, 1.4)));
        K.tailFan = gease(gseg(c, 1.0, 1.4));
        K.feet.forEach((f) => (f.rotation.x = kLerp(1.3, -0.3, gseg(c, 0.9, 1.4))));
      } else if (c < 3.25) { // 땅: 내려앉아 깡총깡총 다가가며 깍깍 시비
        const f = gease(gseg(c, 1.4, 1.8));
        if (f < 1) K.flap(t, 20, 1.1 * (1 - f), 0.3 * (1 - f));
        kStand(K, f);
        K.fly.position.x = ground.x;
        K.fly.position.z = ground.z;
        K.fly.position.y += (1 - f) * 0.012 + hop * 0.015;
        K.fly.rotation.y = FACE_Y;
        K.body.rotation.x = kLerp(-0.6, 0.05, f) - hop * 0.1;
        K.tailFan = 1 - gease(gseg(c, 1.4, 1.9));
        K.feet.forEach((fo) => (fo.rotation.x = -0.3 * (1 - f) + hop * 0.7));
        const ch = Math.abs(Math.sin(c * 14)) * gease(gseg(c, 2.85, 2.95)) * (1 - gease(gseg(c, 3.1, 3.2)));
        K.jaw.rotation.x = ch * 0.55;
        K.head.rotation.x = -0.35 * gease(gseg(c, 2.9, 3.05)); // 큰 고양이를 올려다보며 깍깍
        K.tail.rotation.x = ch * 0.3 + bump(c, 2.2, 2.5) * 0.3;
        K.plant(0);
      } else if (c < 9.85) { // 공중: 얼굴 앞에 떠서 콕콕 → 펀치 다 피함 → 다시 콕콕
        const k = gease(gseg(c, 3.25, 3.6));
        tmp.copy(ground);
        K.fly.position.lerpVectors(tmp, hover, k);
        K.fly.position.y += Math.sin(t * 9) * 0.003 * k;
        K.fly.rotation.y = FACE_Y;
        const open = gease(gseg(c, 3.25, 3.35));
        K.flap(kPhase(t, T, (x) => 16 + 8 * bump(x, 5.95, 7.65)), 1, 0.9 * open, 0.3 * open);
        K.foldWings(1 - open);
        K.body.rotation.x = kLerp(0.05, -0.25, k) + hit * 0.45 - wind * 0.2; // 서 있던 자세에서 이어서
        K.head.rotation.x = kLerp(-0.35, 0, k) + hit * 0.2 - wind * 0.3;
        K.head.position.z += hit * 0.008;
        K.tailFan = 0.6 * k;
        K.body.rotation.z = dodge * 0.4; // 피할 때 몸을 기울임
        K.feet.forEach((f) => (f.rotation.x = kLerp(0, -0.2, k)));
        const ha = Math.abs(Math.sin(c * 13)) * gease(gseg(c, 6.65, 6.85)) * (1 - gease(gseg(c, 7.85, 8.05))); // 피하며 깍깍 비웃음
        K.jaw.rotation.x = ha * 0.55;
      } else { // 위로 솟아 의기양양 깍깍, 날아감
        const k = gease(gseg(c, 10.25, 11.65));
        tmp.copy(hover); tmp.y += 0.08 * gease(gseg(c, 9.85, 10.25));
        K.fly.position.lerpVectors(tmp, AWAY, k);
        K.fly.rotation.y = kLerp(FACE_Y, Math.atan2(AWAY.x - tmp.x, AWAY.z - tmp.z), gease(gseg(c, 10.25, 10.75)));
        K.flap(kPhase(t, T, (x) => 16 + 8 * bump(x, 5.95, 7.65)), 1, 0.9, 0.3);
        const ha = Math.abs(Math.sin(c * 13)) * gease(gseg(c, 9.95, 10.05)) * (1 - gease(gseg(c, 10.4, 10.55)));
        K.jaw.rotation.x = ha * 0.55;
        K.body.rotation.x = kLerp(-0.25, 0.15, k);
        K.tailFan = 0.6 * (1 - k);
        K.feet.forEach((f) => (f.rotation.x = kLerp(-0.2, 1.3, k)));
        K.fly.scale.setScalar(1 - gease(gseg(c, 11.35, 11.65)));
      }
      K.glare(c > 3.4 && c < 9.6 ? 0.6 : 0.45);
      K.angry(t, c > 2.8 && c < 10.25 ? 1 : 0);
    },
  };
});

// 먼 거리 날기: 비둘기보다 훨씬 높이·멀리. 파닥파닥 몇 번 치며 오르고, 날개 접고 쑥 내려가는 물결 비행으로
// 나무·주민 머리 위로 쭉 솟아올라 화면 끝에서 끝까지 가로지름
kkakkakWith.push(() => {
  const P = makeKkakkak();
  const T = 9;
  return {
    g: P.g, name: '먼 거리 날기', desc: '나무보다 훨씬 높이 솟아 물결치듯 멀리 가로지름',
    update(t) {
      const c = t % T;
      kReset(P, t);
      const b = c % 1.1; // 한 물결: 0~0.7 파닥이며 오름, 0.7~1.1 접고 쑥
      const shut = bump(b, 0.7, 1.08);
      const climb = gseg(c, 0, 4.5); // 처음 절반은 계속 오름
      P.flap(t, 20 + 4 * (1 - climb), 1.0 * (1 - shut), 0.15);
      P.sweep(shut * 0.9);
      P.open *= 1 - shut;
      const wave = b < 0.7 ? b / 0.7 : 1 - (b - 0.7) / 0.4;
      P.fly.position.set(-2.0 + 4.0 * (c / T), 0.35 + 0.65 * gease(climb) + wave * 0.035, -0.4);
      P.fly.rotation.y = PI / 2;
      P.body.rotation.x = 0.1 + shut * 0.1 - 0.25 * (1 - climb); // 오를 땐 고개 들고
      P.head.rotation.y = Math.sin(t * 0.9) > 0.7 ? 0.4 : 0; // 가끔 밑을 휙 훑어봄
      P.fly.scale.setScalar(gease(gseg(c, 0, 0.3)) * (1 - gease(gseg(c, 8.7, 9)))); // 끝에서 스르르
      P.glare();
    },
  };
});

// 나무·머리에 앉기: 구구와 같은 한 바퀴. 앉아서는 구구구 대신 꽁지 까딱하며 깍깍깍
const KKAK_K = {
  make: makeKkakkak, reset: kReset, far: 1.8, up: 0.35, // 비둘기보다 높이 멀리 날아감
  opts: (P, t, sit2 = null) => ({
    fold: (Q, k) => Q.foldWings(k), eyes: (Q) => Q.glare(),
    sit: (s, coo) => {
      P.neck.scale.setScalar(1);
      P.tail.scale.x = 1;
      P.body.rotation.x = 0.05;
      const ch = Math.abs(Math.sin(s * 14)) * coo;
      P.jaw.rotation.x = ch * 0.5;
      P.body.rotation.x -= ch * 0.08;
      P.tail.rotation.x = Math.max(0, Math.sin(s * 7)) * 0.3 + ch * 0.2;
      sit2?.(s, coo);
    },
  }),
  treeDesc: '마을 나무 꼭대기에 턱, 꽁지 까딱 깍깍깍 하고 날아감', headDesc: '가만히 있는 캐릭터 머리에 털썩, 깍깍 하고 콕콕',
};
kkakkakWith.push(treePerch(KKAK_K), headPerch(KKAK_K));

// ── 게임용 깍깍이 점검 (monsters.html?set=kkakkakGame): 게임과 같은 createKkakkak 로 동작 하나씩 되풀이 (끝나면 대기로 갔다가 다시) ──
const kkakkakGame = Object.entries(KKAK_STATES).map(([name, { label, dur }]) => () => {
  const K = createKkakkak();
  const T = (dur ?? 3) + 1;
  let last = 0;
  return {
    g: K.root, name, desc: label,
    update(t) {
      const dt = Math.min(0.1, Math.max(0, t - last));
      if (Math.floor(t / T) !== Math.floor(last / T) || !last) K.play(name);
      last = t;
      const c = t % T;
      if (name === 'air') K.setAir(0.12 + 0.02 * Math.sin(c), 1, 0); // 앞으로 날아가는 중
      if (name === 'perch') K.setAir(0.05, 0, 0, c > 2.5 ? 1 : 0); // 앉은 자리가 들썩이면 휘청
      K.update(dt);
    },
  };
});

// ── 깊은 숲 어귀 몬스터 (monsters.html?set=forest): 게임과 같은 만드는 함수로 동작 하나씩 되풀이. 한 줄에 한 종류 ──
const forestRow = (create, motions, special, names = ['idle', 'walk', special, 'notice', 'angry', 'attack', ...(motions.skill ? ['skill'] : []), 'hit', 'die']) => names.map((name) => () => {
  const M = { ...COMMON_MOTIONS, ...motions }[name];
  const K = create();
  const T = (M.dur ?? 2.5) + 0.8;
  let last = 0;
  return {
    g: K.root, name, desc: M.label,
    reset() { last = 0; }, // 장면 모음(strip)이 0초부터 다시 돌릴 때
    update(t) {
      const dt = Math.min(0.1, Math.max(0, t - last));
      if (Math.floor(t / T) !== Math.floor(last / T) || !last) K.play(name);
      last = t;
      K.update(dt);
    },
  };
});
const forest = [
  ...forestRow(createDotori, DOTORI_MOTIONS, 'nibble'),
  ...forestRow(createGosum, GOSUM_MOTIONS, 'curl'),
  ...forestRow(createBeoseot, BEOSEOT_MOTIONS, 'spore'),
];
const forestMoss = [
  ...forestRow(createIkki, IKKI_MOTIONS, 'measure'),
  ...forestRow(createGaeguri, GAEGURI_MOTIONS, 'croak'),
  ...forestRow(createBueong, BUEONG_MOTIONS, 'hoot', ['idle', 'walk', 'hoot', 'notice', 'angry', 'attack', 'soar', 'hit', 'die']), // 스킬 칸은 날아올라 빙빙
];
const forestGlow = [
  ...forestRow(createBandi, BANDI_MOTIONS, 'glow'),
  ...forestRow(createSaseum, SASEUM_MOTIONS, 'clack'),
  ...forestRow(createNeukdae, NEUKDAE_MOTIONS, 'howl'),
];
// 안개 늪 갈대 어귀 몬스터 (monsters.html?set=swamp): 소금쟁이 · 우렁이 · 물풀이
const swamp = [
  ...forestRow(createSomgeum, SOMGEUM_MOTIONS, 'skate'),
  ...forestRow(createUreong, UREONG_MOTIONS, 'hide'),
  ...forestRow(createMulpul, MULPUL_MOTIONS, 'squeeze'),
];
// 테이프 거미 스킬 효과 (monsters.html?set=geomiSkill): 게임 크기 거미가 3.5초마다 '칭칭 테이프' → 1.6m 앞 허수아비(학생 자리)가 칭칭 감김
// 게임처럼 예고 0.8초에 맞춰 동작을 빠르게 틀고(monskill.js setRate), 효과는 tapefx.js 그대로 (게임 m 를 시안 단위로 k 배)
const geomiSkillRow = [() => {
  const K = createGeomi();
  const g = new THREE.Group();
  g.add(K.root);
  let fx = null, last = 0, cyc = -1, hit = false, k = 1;
  return {
    g, name: 'skill', desc: '칭칭 테이프 (게임 효과)',
    update(t) {
      const dt = Math.min(0.1, Math.max(0, t - last));
      last = t;
      if (!fx) {
        k = 1 / (1.7 * g.scale.x); // 게임 m → 몬스터 묶음 안 단위
        fx = createTapeFx(g, { k });
        const DUMMY = new THREE.MeshStandardMaterial({ color: '#cdbfe6', roughness: 0.7 });
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2 * k, 0.6 * k, 6, 16), DUMMY);
        body.position.set(0, 0.5 * k, 1.6 * k);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.22 * k, 16, 12), DUMMY);
        head.position.set(0, 1.08 * k, 1.6 * k);
        g.add(body, head);
      }
      const c = Math.floor(t / 3.5), u = t - c * 3.5;
      if (c !== cyc) { cyc = c; hit = false; K.play('skill'); }
      K.update(dt * (u < 0.8 ? 1.25 : 1)); // 닿는 순간(동작 1.0초)이 예고 0.8초 끝에 오게
      if (!hit && u >= 0.8) { hit = true; fx.shoot(0, 0, 0, 0.7, 3.0); fx.wrapOn(0, 1.6 * k, 1.0); }
      fx.update(dt);
    },
  };
}];
// 사막 잠든 유적 (monsters.html?set=ruins): 돋보기 코브라 · 지우개 쇠똥구리 · 석상 자칼 · 두루마리 미라냥
const ruins = [
  ...forestRow(createKobeura, KOBEURA_MOTIONS, 'peer'),
  ...forestRow(createSoettong, SOETTONG_MOTIONS, 'polish'),
  ...forestRow(createJakal, JAKAL_MOTIONS, 'dust'),
  ...forestRow(createMira, MIRA_MOTIONS, 'wrap'),
];
// 사막 붉은 바위 골짜기 (monsters.html?set=canyon): 색종이 도마뱀 · 사포 가오리 · 빙빙 독수리 · 각도기 산양
const canyon = [
  ...forestRow(createDomabaem, DOMABAEM_MOTIONS, 'fan'),
  ...forestRow(createSapo, SAPO_MOTIONS, 'peek'),
  ...forestRow(createDoksuri, DOKSURI_MOTIONS, 'stretch'),
  ...forestRow(createSanyang, SANYANG_MOTIONS, 'chew'),
];
// 사막 모래 언덕 어귀 (monsters.html?set=desert): 사막여우 · 컴퍼스 전갈 · 선인장 연필꽂이 · 스포이트 땃쥐
const desert = [
  ...forestRow(createYeou, YEOU_MOTIONS, 'dig'),
  ...forestRow(createJeongal, JEONGAL_MOTIONS, 'draw'),
  ...forestRow(createSeonin, SEONIN_MOTIONS, 'bloom'),
  ...forestRow(createTtat, TTAT_MOTIONS, 'sip'),
];
// 버들 웅덩이 · 안개 수렁 (monsters.html?set=swampDeep): 가물치 · 왜가리 · 먹물 벼루 · 찌릿 장어 · 바위 거북 · 테이프 거미
const swampDeep = [
  ...forestRow(createGamul, GAMUL_MOTIONS, 'dive'),
  ...forestRow(createWaegari, WAEGARI_MOTIONS, 'fish'),
  ...forestRow(createMeok, MEOK_MOTIONS, 'grind'),
  ...forestRow(createJangeo, JANGEO_MOTIONS, 'zap'),
  ...forestRow(createGeobuk, GEOBUK_MOTIONS, 'rock'),
  ...forestRow(createGeomi, GEOMI_MOTIONS, 'spin'),
];
// 안개 늪 필드보스 늪지기 만년필 (monsters.html?set=swampBoss): 게임에서는 forestboss.js 가 키운다
const TOAD_ROW = ['sleep', 'wake', 'idle', 'walk', 'hop', 'bite', 'tongue', 'tongueRage', 'flop', 'ooze', 'howl', 'phase', 'hit', 'die'];
const swampBoss = [
  ...forestRow(createManyeon, MANYEON_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'dash', 'splat', 'howl', 'tail', 'phase', 'hit', 'die']),
  ...forestRow(createAkeo, AKEO_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'dash', 'dive', 'tail', 'phase', 'hit', 'die']), // 늪 던전 보스 왕악어
  ...forestRow(createDukkeobi, DUKKEOBI_MOTIONS, null, TOAD_ROW), // 늪 필드보스 왕두꺼비
];
// 사냥꾼 사냥개 (monsters.html?set=dog): 털색 셋 × 동작 (맨 위 줄은 늑대와 크기 비교)
const dogRow = (coat) => forestRow((o) => createDog({ ...o, coat }), DOG_MOTIONS, null, ['idle', 'walk', 'run', 'sit', 'bite', 'hit', 'down', 'up']);
const dogTricks = forestRow((o) => createDog({ ...o, coat: 1 }), DOG_MOTIONS, null, Object.keys(TRICKS)); // 강아지 몸짓·공격 (monsters.html?set=dogTricks)
const dogs = [...COATS.flatMap((_, i) => dogRow(i))];
// 깊은 숲 필드보스 둘 · 숲 던전 보스 둘 (monsters.html?set=forestBoss): 게임에서는 forestboss.js 가 키운다
const forestBoss = [
  ...forestRow(createMulgam, MULGAM_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'back', 'swing', 'spray', 'splat', 'stroke', 'strokeRage', 'spill', 'phase', 'hit', 'die']),
  ...forestRow(createUdu, UDU_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'dash', 'howl', 'tail', 'phase', 'hit', 'die']),
  ...forestRow(createDaram, DARAM_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'splat', 'volley', 'volleyRage', 'dash', 'burrow', 'pop', 'dizzy', 'phase']), // 숲 던전 보스: 도토리 굴 대왕 다람쥐
  ...forestRow(createEomgom, EOMGOM_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'spray', 'quake', 'roar', 'splat', 'call', 'phase', 'die']), // 숲 던전 보스: 엄마곰의 굴 엄마곰
];

// 비둘기는 부품 크기와 상관없이 외곽선 두께를 하나로 (날개·꼬리 판도, 깃털·빵도 같은 두께)
const FOOT = new Set(['발', '발가락', '발톱']);
const pigeonLine = (make) => () => {
  const m = make();
  const villager = new Set(); // 합동 시안에 같이 선 주민은 원래 외곽선 그대로
  for (const k of ['주민', '하악냥']) m.g.getObjectByName(k)?.traverse((o) => villager.add(o));
  m.g.traverse((o) => { if (o.isMesh && !villager.has(o)) o.userData.outlineWidth = FOOT.has(o.name) ? 0.0012 : 0.002; }); // 가는 발은 선도 가늘게
  const pigeons = [], haaks = [];
  const others = [];
  m.g.traverse((o) => { if (o.userData.pigeon) pigeons.push(o.userData.pigeon); if (o.userData.haak) haaks.push(o.userData.haak); if (o.userData.smoothPose) others.push(o); });
  const smooth = poseSmoother([...pigeons.map((P) => P.g), ...haaks.map((H) => H.g), ...others]);
  const up = m.update;
  m.update = (t) => { // 자세를 부드럽게 이은 뒤에도 땅에 안 파묻히게 (비둘기 시안 8종 포함)
    up(t);
    smooth(t);
    pigeons.forEach((P) => P.keepAbove(0));
    haaks.forEach((H) => H.ground());
  };
  return m;
};

// ── 끄레용 어울림 시안: 다른 몬스터와 합동 모션 ──
const jooljoolWith = [];
// make(g): 같이 나오는 몬스터를 g 에 넣고 돌려줌 · fn(c, P, O, t, S): 한 바퀴 c 초 · setup(g, O): 바닥 그림 같은 소품
const joolDuo = (name, desc, T, make, fn, setup) => jooljoolWith.push(() => {
  const g = new THREE.Group();
  const P = makeJooljool();
  g.add(P.g);
  const O = make(g);
  const S = setup?.(g, O);
  return {
    g, name, desc,
    update(t) {
      P.reset();
      if (O.prep) O.prep(t); else O.reset?.(t);
      fn(t % T, P, O, t, S);
      P.fit();
      O.after?.(t);
    },
  };
});
const clamp01 = (x) => Math.min(1, Math.max(0, x));
// 끄레용 몸통을 at 자리에 세우고 rotY 쪽을 보게 (몸·종이옷이 함께 움직임)
const joolAt = (P, at, rotY = 0) => { P.root.position.x = at.x; P.root.position.z = at.z; P.root.rotation.y = rotY; };
const hopTo = (P, from, to, k, h = 0.02) => { // from → to 로 폴짝 (k: 0~1)
  P.root.position.lerpVectors(from, to, ease(clamp01(k)));
  P.root.position.y = Math.sin(clamp01(k) * PI) * h;
};
// 물구나무 그리기 한 바퀴: t0 부터 0.4 초 폴짝 → 0.4 초 뒤집기 → dur 초 동안 path 를 따라 그음 → 0.4 초 바로 서기
// R: { root, tilt, tip(끝까지 높이), rad(반지름) } · 돌려주는 값: 그은 정도 u (그 전 0, 다 그린 뒤 1), 거꾸로 선 정도 down
function drawFlip(R, c, t, path, from, t0, dur) {
  const a = t0 + 0.4, b = a + 0.4, d = b + dur, e = d + 0.4;
  if (c < t0) return { u: 0, down: 0 };
  if (c >= e) return { u: 1, down: 0 };
  if (c < a) { R.root.position.lerpVectors(from, path(0), ease((c - t0) / 0.4)); R.root.position.y = Math.sin(((c - t0) / 0.4) * PI) * 0.02; return { u: 0, down: 0 }; }
  let th, u;
  if (c < b) { th = ease((c - a) / 0.4) * PI; u = 0; } // 앞으로 데굴 물구나무
  else if (c < d) { th = PI + Math.sin(t * 9) * 0.06; u = (c - b) / dur; } // 박박 그리느라 흔들흔들
  else { th = PI + ease((c - d) / 0.4) * PI; u = 1; } // 다시 앞으로 데굴 바로 서기
  R.root.position.copy(path(u));
  R.root.rotation.y = 0;
  R.root.position.y = Math.max((R.tip * (1 - Math.cos(th))) / 2, Math.abs(Math.sin(th)) * R.rad); // 뒤집는 동안 땅에 안 묻히게
  R.tilt.rotation.x = th;
  return { u, down: c < d ? clamp01((c - a - 0.3) / 0.5) : 1 - clamp01((c - d - 0.2) / 0.2) };
}
// 끄레용 물구나무 그리기: 거꾸로 서면 종이옷이 얼굴 쪽으로 흘러내려 눈을 가림
const joolDraw = (P, c, t, path, from, t0, dur) => {
  const r = drawFlip({ root: P.root, tilt: P.tilt, tip: P.TIP, rad: 0.024 }, c, t, path, from, t0, dur);
  P.wrapper.position.y = P.UP + 0.03 * ease(r.down);
  if (r.down > 0) P.shy(0.5, false);
  return r.u;
};
// 선 하나를 그은 만큼(u)만 보이게 (from: 지워진 데까지)
const reveal = (L, u, from = 0) => { const s = Math.floor(from * L.N) * 6; L.line.geometry.setDrawRange(s, Math.max(0, Math.floor(u * L.N) * 6 - s)); };
const loop = (cx, cz, rx, rz, a0 = 0, turns = 1) => (u) => new THREE.Vector3(cx + Math.cos(a0 + u * PI * 2 * turns) * rx, 0, cz + Math.sin(a0 + u * PI * 2 * turns) * rz);
// 하트 (좋아할 때 퐁퐁)
function heart(parent) {
  // 하트 모양 판을 도톰하게 뽑아 둥글린 것 (위 가운데가 쏙 들어가고 아래가 뾰족)
  const s = new THREE.Shape();
  s.moveTo(0, -0.011);
  s.bezierCurveTo(-0.004, -0.007, -0.012, -0.002, -0.012, 0.004);
  s.bezierCurveTo(-0.012, 0.0095, -0.0045, 0.0115, 0, 0.0055);
  s.bezierCurveTo(0.0045, 0.0115, 0.012, 0.0095, 0.012, 0.004);
  s.bezierCurveTo(0.012, -0.002, 0.004, -0.007, 0, -0.011);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0015, bevelSegments: 4, curveSegments: 16 }).center();
  const h = new THREE.Group();
  mesh(geo, mat('#ff6f91', 0.5), h, '하트');
  parent.add(h);
  return h;
}

// ① 날개콩: 끄레용이 바닥에 날개콩을 그려 줌 (콩 몸 + 양 날개) → 날개콩이 와서 보고 깜짝 → 신나서 파닥파닥, 하트 퐁퐁
{
  const C = new THREE.Vector3(-0.06, 0, 0.03);
  const RX = 0.055, RZ = 0.04, WR = 0.016; // 날개콩이 커서 그림도 크게
  const bodyPath = (u) => u < 0.72 ? loop(C.x, C.z, RX, RZ, PI)(u / 0.72) // 콩 몸 한 바퀴 (왼쪽 끝에서 시작)
    : loop(C.x - RX - WR, C.z - 0.006, WR, WR * 1.3, 0)((u - 0.72) / 0.28); // 이어서 왼쪽 날개 동그라미
  const wingR = loop(C.x + RX + WR, C.z - 0.006, WR, WR * 1.3, PI); // 오른쪽 날개
  const eyeL = loop(C.x - 0.018, C.z - 0.006, 0.006, 0.006), eyeR = loop(C.x + 0.018, C.z - 0.006, 0.006, 0.006);
  const START = new THREE.Vector3(-0.22, 0, 0.06), SIDE = new THREE.Vector3(-0.2, 0, 0.13);
  const NSTOP = new THREE.Vector3(0.17, 0, -0.04);
  joolDuo('날개콩 그려 주기', '바닥에 날개콩을 그려 주면 날개콩이 와서 보고 신나서 파닥파닥', 12, (g) => {
    const N = createNalgaekong();
    g.add(N.root);
    N.prep = () => {}; // 날개콩은 play·update 로 움직임 (reset 을 부르지 않음)
    return N;
  }, (c, P, N, t, S) => {
    // 끄레용: 몸+왼날개 → 오른날개 → 눈 두 개 (사이는 거꾸로 선 채로 콩콩 옮겨 감)
    const u1 = joolDraw(P, c, t, bodyPath, START, 0, 3.0);
    const u2 = joolDraw(P, c, t, wingR, bodyPath(1), 4.2, 0.7);
    const u3 = joolDraw(P, c, t, eyeL, wingR(1), 6.1, 0.3);
    const u4 = joolDraw(P, c, t, eyeR, eyeL(1), 7.6, 0.3);
    if (c >= 9.0) { // 비켜서서 날개콩 쪽을 봄, 좋아하니 뿌듯 배시시
      if (c < 9.4) hopTo(P, eyeR(1), SIDE, (c - 9.0) / 0.4);
      else joolAt(P, SIDE, 0.6 * ease(clamp01((c - 9.4) / 0.3)));
      P.shy(clamp01((c - 9.6) / 0.4) * 0.8, false);
      if (c > 10.2 && c < 10.8) P.hop(Math.abs(Math.sin((c - 10.2) * PI * 3.3)));
    }
    [u1, u2, u3, u4].forEach((u, i) => reveal(S.lines[i], c < 0.8 ? 0 : u));
    // 날개콩: 6.4 초부터 걸어 들어옴 → 8.6 그림 앞에서 깜짝! → 9.6 신나서 파닥파닥 → 하트
    const dt = Math.min(0.1, Math.max(0, t - S.last)), at = (x) => (S.pc < x && c >= x) || (c < S.pc && x <= c);
    S.pc = c; S.last = t;
    if (at(0.02)) N.play('idle');
    if (at(7.0)) N.play('walk');
    if (at(9.0)) N.play('idle');
    if (at(9.2)) N.play('notice');
    if (at(10.0)) N.play('flutter');
    N.update(dt);
    const k = clamp01((c - 7.0) / 2.0);
    N.root.visible = c > 6.9;
    N.root.position.lerpVectors(new THREE.Vector3(0.5, 0, -0.05), NSTOP, k);
    N.root.rotation.y = c < 9.0 ? -PI / 2 : -PI / 2 - 0.5 * ease(clamp01((c - 9.0) / 0.3)); // 걸어오다 그림 쪽으로 고개
    S.hearts.forEach((h, i) => {
      const hk = clamp01((c - 10.1 - i * 0.3) / 1.0);
      h.visible = hk > 0 && hk < 1;
      h.position.set(NSTOP.x + (i - 1) * 0.03, 0.17 + hk * 0.07, NSTOP.z); // 날개콩 머리 위로 퐁퐁
      h.scale.setScalar(Math.sin(hk * PI) * 1.2);
    });
  }, (g) => ({
    lines: [bodyPath, wingR, eyeL, eyeR].map((p, i) => crayonLine(g, p, { N: i > 1 ? 40 : 240 })),
    hearts: [0, 1, 2].map(() => heart(g)), last: 0, pc: 0,
  }));
}

// ② 하악냥: 호기심에 앞발로 종이옷을 툭툭 → 툭 할 때마다 종이옷이 쑥쑥 흘러내림 → 끄레용 부끄러워 바들바들
//    → 폴짝 끌어올리자 하악냥이 깜짝 폴짝
{
  const HERE = new THREE.Vector3(0, 0, 0.095); // 툭툭 앞발 끝(z 0.069, 높이 0.05)이 종이옷 겉면에 닿는 자리
  const SWAT = haakFn('툭툭'), NOTICE = haakFn('발견');
  const BONK = [1.0, 2.5, 4.0].flatMap((s) => [s + 0.52, s + 0.92]); // 왼발·오른발이 종이옷을 치는 순간
  joolDuo('하악냥이 건드림', '호기심에 종이옷을 툭툭 → 툭 할 때마다 종이옷이 쑥쑥 흘러내림', 9.4, (g) => {
    const H = makeHaak();
    H.g.name = '하악냥'; // 하악냥은 원래 외곽선 그대로
    H.g.userData.haak = H;
    H.g.scale.setScalar(1.6);
    g.add(H.g);
    H.after = (t) => { H.ground(); H.whiskers(t); };
    return H;
  }, (c, P, H, t) => {
    if (c < 1.0 || (c >= 5.5 && c < 6.3) || c >= 8.9) { H.head.rotation.x = 0.25; H.head.rotation.z = Math.sin(t * 2) * 0.2; hBlink(H, t); } // 갸웃갸웃
    else if (c < 5.5) { SWAT((c - 1.0) % 1.5, H, t); H.head.rotation.x -= 0.3; } // 고개는 살짝 들어 끄레용 머리에 안 닿게
    else NOTICE(c - 6.3, H, t); // 끄레용이 갑자기 폴짝 하자 깜짝
    joolAt(P, HERE);
    const s = c < 6.3 ? BONK.reduce((a, b) => a + 0.17 * ease(clamp01((c - b) / 0.15)), 0) : pullUp(c, 6.3).s;
    P.slip(Math.min(1, s));
    const bonk = BONK.reduce((a, b) => a + bump(c, b, b + 0.2), 0);
    P.body.scale.set(1 + bonk * 0.04, 1 - bonk * 0.08, 1 + bonk * 0.04); // 툭 맞을 때마다 움찔
    if (c > 1.8 && c < 6.3) { P.shy(Math.min(1, s + 0.3), s > 0.6); if (s > 0.6) { P.tilt.rotation.z = Math.sin(t * 22) * 0.03; P.drip(t); } }
    P.hop(pullUp(c, 6.3).h);
  });
}

// ③ 몽당이: 몽당이이 물구나무 서서 동그라미를 그리면 → 끄레용이 그 안을 빙글빙글 색칠 → 둘이 뿌듯
function makeStub() { // 몽당이(몽당연필) (필기도구 시안과 같은 생김새, 물구나무 서게 root·tilt 로 나눔)
  const g = new THREE.Group(), root = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group();
  g.add(root); root.add(tilt); tilt.add(body);
  const part = (r1, r2, h, y, m, name, n = 6) =>
    mesh(new THREE.CylinderGeometry(r1, r2, h, n).rotateY(n === 6 ? PI / 6 : 0).translate(0, y + h / 2, 0), m, body, name);
  part(0.036, 0.036, 0.02, 0, mat('#ff9fb0', 0.95), '지우개', 24);
  part(0.04, 0.04, 0.014, 0.02, mat('#c9ccd3', 0.35), '쇠테', 24);
  part(0.04, 0.04, 0.06, 0.034, mat('#ffd23f', 0.6), '몸');
  part(0.008, 0.04, 0.035, 0.094, mat('#f3d2a2', 0.9), '나무');
  part(0.003, 0.008, 0.007, 0.129, mat('#4a4a52', 0.5), '심', 12);
  dotEyes(body, { x: 0.013, y: 0.07, z: 0.035, r: 0.007 });
  blush(body, { x: 0.021, y: 0.058, z: 0.033, r: 0.006 });
  smallMouth(body, { y: 0.057, z: 0.036, r: 0.004 });
  return {
    g, root, tilt, body, tip: 0.136, rad: 0.04,
    reset() { for (const o of [root, tilt, body]) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); } },
  };
}
{
  const C = new THREE.Vector3(0, 0, 0.03), R = 0.045;
  // 한 바퀴마다 다른 그림: 테두리 o(u) → [x, y] (반지름 1 안팎, y 는 화면 위쪽)
  const SHAPES = [
    (u) => [Math.cos(u * PI * 2), Math.sin(u * PI * 2)], // 동그라미
    (u) => { const a = u * PI * 2; return [Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 + 0.2]; }, // 하트
    (u) => { // 별: 뾰족 다섯 개 (꼭짓점 사이를 곧게)
      const k = u * 10, i = Math.floor(k) % 10, f = k - Math.floor(k);
      const v = (j) => { const a = PI / 2 + (j * PI) / 5, r = j % 2 ? 0.45 : 1.05; return [Math.cos(a) * r, Math.sin(a) * r]; };
      const [x0, y0] = v(i), [x1, y1] = v(i + 1);
      return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
    },
    (u) => { const a = u * PI * 2, r = 0.62 + 0.38 * Math.abs(Math.cos(2.5 * a)); return [Math.cos(a) * r, Math.sin(a) * r]; }, // 꽃잎 다섯 장
  ];
  const toGround = ([x, y]) => new THREE.Vector3(C.x + x * R, 0, C.z - y * R);
  // 색칠: 가운데에서 본 테두리까지 거리(각도별)를 표로 만들어, 바깥에서 안으로 빙글빙글 줄여 가며 칠함
  const fillOf = (o) => {
    const tab = new Float32Array(72);
    for (let i = 0; i < 720; i++) {
      const [x, y] = o(i / 720), b = Math.round(((Math.atan2(y, x) + PI * 2) % (PI * 2)) / (PI * 2) * 72) % 72;
      tab[b] = Math.max(tab[b], Math.hypot(x, y));
    }
    return (u) => {
      const a = u * PI * 2 * 5, b = ((a % (PI * 2)) / (PI * 2)) * 72, i = Math.floor(b) % 72, f = b - Math.floor(b);
      const r = (tab[i] * (1 - f) + tab[(i + 1) % 72] * f) * (0.82 * (1 - u) + 0.08);
      return toGround([Math.cos(a) * r, Math.sin(a) * r]);
    };
  };
  const rings = SHAPES.map((o) => (u) => toGround(o(u)));
  const fills = SHAPES.map(fillOf);
  const PS = new THREE.Vector3(-0.15, 0, 0.0), CS = new THREE.Vector3(0.14, 0, 0.02);
  joolDuo('몽당이와 그림', '몽당이가 그림(동그라미·하트·별·꽃)을 그리면 끄레용이 안을 빙글빙글 색칠', 11, (g) => {
    const M = makeStub();
    g.add(M.g);
    return M;
  }, (c, P, M, t, S) => {
    const n = Math.floor(t / 11) % SHAPES.length, ring = rings[n], fill = fills[n]; // 바퀴마다 다음 그림
    S.rings.forEach((L, i) => (L.line.visible = i === n));
    S.fills.forEach((L, i) => (L.line.visible = i === n));
    // 몽당이: 0~3.8 그림 그리고 제자리로
    const um = drawFlip(M, c, t, ring, PS, 0, 2.2).u;
    if (c < 0 || c >= 3.4) {
      if (c < 3.8) { const k = (c - 3.4) / 0.4; M.root.position.lerpVectors(ring(1), PS, ease(k)); M.root.position.y = Math.sin(k * PI) * 0.02; }
      else { M.root.position.copy(PS); M.root.rotation.y = 0.5; } // 끄레용이 칠하는 걸 지켜봄
    }
    // 끄레용: 지켜보다가 3.8~ 색칠, 다 칠하고 제자리로
    if (c < 3.8) joolAt(P, CS, -0.5);
    const uc = joolDraw(P, c, t, fill, CS, 3.8, 3.6);
    if (c >= 8.6) {
      if (c < 9.0) hopTo(P, fill(1), CS, (c - 8.6) / 0.4);
      else joolAt(P, CS, -0.5);
    }
    // 다 그리고 둘이 뿌듯하게 폴짝폴짝
    if (c > 9.1 && c < 10.4) {
      const h = Math.abs(Math.sin((c - 9.1) * PI * 2.3));
      P.hop(h);
      M.root.position.y = h * 0.012;
      P.shy(0.7, false);
    }
    reveal(S.rings[n], c < 0.8 ? 0 : um);
    reveal(S.fills[n], c < 4.6 ? 0 : uc);
  }, (g) => ({
    rings: rings.map((p) => crayonLine(g, p, { N: 160, W: 0.0022, color: '#5c5c66' })), // 연필 선: 가늘고 회색
    fills: fills.map((p) => crayonLine(g, p, { N: 500, W: 0.0048, opacity: 0.9 })),
  }));
}

// ④ 쓱쓱이: 끄레용이 낙서하면 쓱쓱이가 지우려고 박박 → 크레파스라 안 지워지고 파랗게 번짐
//    → 쓱쓱이 당황해서 더 박박 → 더 번지고 자기 몸까지 파래짐 → 시무룩 퇴장 / 끄레용은 키득키득
{
  const path = (u) => new THREE.Vector3(-0.1 + u * 0.18, 0, Math.sin(u * PI * 3) * 0.008); // 꼬불꼬불 가로줄
  const SIDE = new THREE.Vector3(0.13, 0, -0.06);
  const RUBBER_C = new THREE.Color('#f6f3ec'), SMUDGE_C = new THREE.Color('#b8cdf2');
  joolDuo('쓱쓱이가 지움', '낙서를 지우려고 박박 → 크레파스라 번지기만 함 → 쓱쓱이 당황, 자기까지 파래짐', 11, (g) => {
    const B = makeBanjjok();
    g.add(B.g);
    B.rubber = B.body.getObjectByName('몸');
    B.sweat = [-1, 1].map((s) => { const d = mesh(ball(0.004, 10).scale(0.8, 1.3, 0.8), mat('#bfe8ff', 0.2), B.body, '땀'); d.userData.side = s; return d; });
    return B;
  }, (c, P, B, t, S) => {
    B.sweat.forEach((d) => (d.visible = false));
    // 끄레용: 0~3.8 낙서 → 비켜서서 구경 → 번지는 걸 보고 키득키득
    const u = joolDraw(P, c, t, path, path(0), 0, 2.6);
    if (c >= 3.8) {
      if (c < 4.2) hopTo(P, path(1), SIDE, (c - 3.8) / 0.4);
      else joolAt(P, SIDE, -1.0 * ease(clamp01((c - 4.2) / 0.4)));
      if (c > 6.0 && c < 10.2) { // 키득키득: 몸을 들썩
        P.body.position.y = Math.abs(Math.sin(t * 14)) * 0.004;
        P.shy(0.6, false);
      }
    }
    // 쓱쓱이: 2.6~5.8 지우며 따라감 → 깜짝 → 6.0~7.2 더 박박 → 시무룩, 7.6~ 퇴장
    let eu = 0, smear2 = 0, tint = 0;
    B.g.visible = c > 1.8 && c < 10.8;
    B.body.rotation.y = PI / 2;
    if (c < 2.6) {
      const k = clamp01((c - 1.8) / 0.8);
      B.move.position.set(THREE.MathUtils.lerp(-0.26, path(0).x, k), Math.abs(Math.sin(t * 16)) * 0.008, path(0).z);
      blinkAt(B, t);
    } else if (c < 5.8) {
      eu = (c - 2.6) / 3.2;
      const p = path(eu), rub = Math.sin(t * 30);
      B.move.position.set(p.x + rub * 0.006, B.liftZ(rub * 0.1), p.z);
      B.body.rotation.z = rub * 0.1;
      B.eye(1.1, 0.35); // 끙차끙차
      tint = eu * 0.4;
    } else if (c < 6.1) { // 돌아보니 번져 있음: 깜짝
      eu = 1;
      B.move.position.set(path(1).x, Math.sin(((c - 5.8) / 0.3) * PI) * 0.016, path(1).z);
      B.body.rotation.y = PI / 2 - ease((c - 5.8) / 0.3) * PI; // 뒤를 돌아봄
      B.eye(1.5, 1.6);
      B.mouth.rotation.z = PI;
      tint = 0.4;
    } else if (c < 7.3) { // 어떡해 어떡해: 앞을 보고 제자리 동동, 두리번두리번, 땀 뻘뻘
      eu = 1;
      tint = 0.4;
      const k = c - 6.1;
      B.move.position.set(path(1).x, Math.abs(Math.sin(t * 17)) * 0.014, path(1).z + 0.02 * ease(clamp01(k / 0.2)));
      B.body.rotation.set(0, Math.sin(t * 11) * 0.55, Math.sin(t * 8.5) * 0.12);
      B.eye(1.5, 1.6);
      B.mouth.rotation.z = PI;
      B.mouth.scale.setScalar(1.4 + Math.sin(t * 20) * 0.2);
      B.sweat.forEach((d, i) => { // 양옆으로 땀방울이 톡톡 튐
        const f = (k * 2.2 + i * 0.5) % 1, s = d.userData.side;
        d.visible = true;
        d.position.set(s * (0.03 + f * 0.02), 0.045 + Math.sin(f * PI) * 0.012, 0.01);
        d.scale.setScalar(1 - f * 0.5);
      });
    } else if (c < 8.5) { // 정신없이 되돌아가며 더 박박 → 더 번짐
      eu = 1;
      const k = (c - 7.3) / 1.2, p = path(1 - k), rub = Math.sin(t * 40);
      B.move.position.set(p.x + rub * 0.008, B.liftZ(rub * 0.14), p.z);
      B.body.rotation.set(0, -PI / 2, rub * 0.14);
      B.eye(1.3, 0.3);
      smear2 = k;
      tint = 0.4 + k * 0.6;
    } else { // 시무룩 퇴장 (파래진 채)
      eu = 1; smear2 = 1; tint = 1;
      const k = clamp01((c - 8.9) / 1.8);
      B.move.position.set(THREE.MathUtils.lerp(path(0).x, -0.32, k), Math.abs(Math.sin(t * 10)) * 0.005 * (k > 0), path(0).z + 0.04);
      B.body.rotation.y = -PI / 2;
      B.body.rotation.x = 0.15; // 고개 푹
      B.eye(1, 0.5);
    }
    B.rubber.material.color.lerpColors(RUBBER_C, SMUDGE_C, tint); // 지금 쓰는 툰 재질에 바로
    reveal(S.line, c < 0.8 ? 0 : u, eu); // 지운 데는 선이 사라지고
    reveal(S.smear, eu); // 대신 넓게 번진 자국이 남음
    reveal(S.smear2, smear2 > 0 ? 1 : 0, 1 - smear2); // 되돌아가며 더 넓게
  }, (g) => ({
    line: crayonLine(g, path),
    smear: crayonLine(g, path, { W: 0.009, color: '#7fa6ee', opacity: 0.6 }),
    smear2: crayonLine(g, path, { W: 0.015, color: '#9dbaf0', opacity: 0.4 }),
  }));
}

// ⑤ 구구: 땅을 콕콕 쪼는 구구한테 끄레용이 살금살금 다가가 옆구리에 낙서 → 구구는 무신경해서 한 번 멍하니 보고 다시 콕콕
//    → 낙서 묻은 채로 아장아장 가 버림 / 끄레용은 키득키득
{
  const G0 = new THREE.Vector3(0.06, 0, 0);
  const A = 1.0, L = 0.098; // 끄레용이 기울 각도와 끝까지 길이
  const LEAN_AT = new THREE.Vector3(G0.x - 0.034 - L * Math.sin(A), 0, 0); // 기울이면 끝이 구구 옆구리에 닿는 자리
  const FROM = new THREE.Vector3(-0.22, 0, 0.04);
  joolDuo('구구한테 낙서', '콕콕 쪼는 구구 배 한쪽을 몰래 파랗게 칠함 → 구구는 무신경해서 눈치 못 챔', 9.6, (g) => {
    const G = makePigeon();
    G.g.userData.pigeon = G;
    g.add(G.g);
    G.after = () => G.keepAbove(0);
    return G;
  }, (c, P, G, t, S) => {
    // 구구: 줄곧 콕콕 (3.3 초쯤 한 번 멍하니 돌아봄) → 6.2~ 아장아장 오른쪽으로
    G.g.visible = c < 9.4;
    foldWings(G, 1);
    G.fly.position.set(G0.x, STAND_Y, G0.z);
    G.fly.rotation.y = 0;
    G.body.rotation.x = -0.12;
    if (c < 6.2) {
      const glance = bump(c, 3.2, 4.0);
      const peck = Math.max(0, Math.sin(t * 8)) * (1 - glance);
      G.body.rotation.x = -0.12 + peck * 0.55;
      G.head.rotation.y = -0.7 * glance; // 끄레용 쪽을 멍하니
      G.head.rotation.x = -0.1 * glance;
    } else {
      const k = (c - 6.2) / 3.2;
      G.fly.position.x = G0.x + k * 0.3;
      G.fly.rotation.y = PI / 2;
      waddle(G, t * PI * 2.6, 1);
    }
    gBlink(G, t);
    // 배 한쪽 색칠: 칠한 만큼 위에서부터 한 줄씩 파래짐 (구구 몸에 붙어 같이 움직임)
    const prog = clamp01((c - 1.6) / 3.0);
    S.paint.geometry.setDrawRange(0, Math.floor(prog * S.rows) * S.perRow);
    // 끄레용: 살금살금 → 기울여 끝으로 박박 → 다시 서서 키득키득
    if (c < 1.2) {
      const k = c / 1.2, n = Math.min(2, Math.floor(k * 3)), f = k * 3 - n; // 세 번 살금 폴짝
      const a = FROM.clone().lerp(LEAN_AT, n / 3), b = FROM.clone().lerp(LEAN_AT, (n + 1) / 3);
      hopTo(P, a, b, f, 0.01);
      P.root.rotation.y = PI / 2 * 0.5;
    } else {
      joolAt(P, LEAN_AT);
      let lean = 0;
      if (c < 1.6) lean = ease((c - 1.2) / 0.4) * A;
      else if (c < 4.6) { lean = A + Math.sin(t * 20) * 0.05; P.root.position.z = Math.sin(t * 6) * 0.012; P.shy(0.4, false); }
      else if (c < 5.0) lean = (1 - ease((c - 4.6) / 0.4)) * A;
      P.tilt.rotation.z = -lean; // 오른쪽(구구 쪽)으로 기울임
      P.root.position.y = Math.abs(Math.sin(lean)) * 0.024;
      if (c > 3.2 && c < 4.0) { P.tilt.rotation.z = -lean * (1 - bump(c, 3.2, 4.0) * 0.6); P.shy(1, true); } // 구구가 돌아보자 뜨끔
      if (c > 5.0) { // 키득키득
        P.root.rotation.y = -0.4;
        P.body.position.y = Math.abs(Math.sin(t * 14)) * 0.004;
        P.shy(0.7, false);
      }
    }
  }, (g, G) => {
    // 구구 배 왼쪽(-x, 끄레용 쪽)에 씌운 크레파스 칠: 몸통 단면(옆 0.034·위아래 0.031, 앞뒤 0.042)보다 살짝 큰 타원 껍질 한 조각
    const tex = canvasTexture('pigeonPaint', 128, 128, (c, w, h) => {
      let s = 7;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      c.lineCap = 'round';
      for (let i = 0; i < 90; i++) { // 비스듬히 박박 칠한 결
        c.strokeStyle = `rgba(70,120,230,${0.65 + r() * 0.35})`;
        c.lineWidth = 5 + r() * 6;
        const x = r() * w * 1.4 - w * 0.2, y = r() * h;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 30 + r() * 20, y - 12 - r() * 10); c.stroke();
      }
      c.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.5})`; c.fillRect(r() * w, r() * h, 1 + r(), 1); }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const ink = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
    const COLS = 20, ROWS = 12;
    // phi -0.95~0.95: 몸 왼쪽 앞뒤, theta 1.35~2.55: 날개 바로 밑에서 배 아래까지
    const geo = new THREE.SphereGeometry(1, COLS, ROWS, -0.95, 1.9, 1.35, 1.2).scale(0.0352, 0.0322, 0.043).translate(0, 0, -0.005);
    const paint = mesh(geo, ink, G.body, '색칠');
    paint.castShadow = false;
    paint.userData.noOutline = true;
    return { paint, rows: ROWS, perRow: COLS * 6 }; // 한 줄 = 칸 COLS 개 × 삼각형 둘
  });
}

// ⑥ 깍깍이: 날아와 부리로 종이옷을 쏙 벗겨 물고 빙글빙글 날며 놀림 → 끄레용은 맨몸이라 부끄러워 동동
//    → 깍깍이가 머리 위에서 툭 던져 주면 종이옷이 쏙 씌워짐 → 깍깍 웃고 날아감
{
  const FROM = new THREE.Vector3(-0.45, 0.3, 0.3), AWAY = new THREE.Vector3(0.5, 0.45, -0.35);
  const GRAB = new THREE.Vector3(0, 0.05, 0.026), PULL = new THREE.Vector3(0, 0.17, 0.026), DROP = new THREE.Vector3(0, 0.22, 0.01);
  const circle = (a) => new THREE.Vector3(Math.sin(a) * 0.14, 0.18 + Math.sin(a * 2) * 0.012, Math.cos(a) * 0.14);
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  joolDuo('깍깍이가 벗겨 감', '종이옷을 쏙 벗겨 물고 날아다니며 놀림 → 머리 위에서 툭 던져 줌', 9.8, (g) => {
    const K = makeKkakkak();
    K.g.userData.pigeon = K; // 시안 화면의 땅 위로 올리기·자세 잇기를 같이 받음
    g.add(K.g);
    K.prep = (t) => kReset(K, t);
    return K;
  }, (c, P, K, t) => {
    // 끄레용: 벗겨지자 화들짝 당황(o 입, 땀, 바들바들), 맨몸이라 동동 (깍깍이를 따라 돌아봄)
    //    → 씌워지면 찌부 → 눈 감고 후유~ 안심 (부풀었다 푹 꺼짐)
    if (c > 1.8 && c < 6.4) {
      P.shy(1, true);
      P.face('gasp');
      if (c > 2.1) P.drip(t);
      P.tilt.rotation.z = Math.sin(t * 24) * 0.035; // 바들바들
      if (c > 2.5 && c < 5.4) {
        const a = ((c - 2.5) / 2.9) * PI * 2;
        P.root.rotation.y = a; // 깍깍이를 따라 빙글
        P.root.position.y = Math.abs(Math.sin(t * 9)) * 0.008; // 돌려 달라고 동동
      }
      if (c > 1.8 && c < 2.1) P.body.position.y = Math.sin(((c - 1.8) / 0.3) * PI) * 0.02;
    }
    if (c >= 6.4 && c < 6.7) { const s = Math.sin(((c - 6.4) / 0.3) * PI); P.body.scale.set(1 + s * 0.1, 1 - s * 0.15, 1 + s * 0.1); }
    if (c >= 6.7) {
      P.shy(0.6 * clamp01(1 - (c - 8.6) / 1.0), false);
      if (c < 8.8) P.face('calm');
      const inh = bump(c, 6.8, 7.3), exh = bump(c, 7.3, 8.1); // 숨을 들이켰다가 후유~
      P.body.scale.set(1 + inh * 0.05 - exh * 0.03, 1 + inh * 0.06 - exh * 0.08, 1 + inh * 0.05 - exh * 0.03);
      P.tilt.rotation.x = -0.12 * inh + 0.1 * exh; // 내쉴 때 살짝 앞으로 푹
    }
    // 부리 끝이 target(끄레용 자리 기준)에 오도록 깍깍이 몸을 옮김
    const beakTo = (target) => {
      K.g.updateMatrixWorld(true);
      K.beak.getWorldPosition(v);
      P.g.updateMatrixWorld(true);
      w.copy(target);
      P.g.localToWorld(w);
      K.g.worldToLocal(v);
      K.g.worldToLocal(w);
      K.fly.position.add(w.sub(v));
    };
    K.g.visible = c < 8.4;
    let target, yaw, carry = c >= 1.7 && c < 6.0;
    if (c < 1.5) { // 날아옴
      const k = ease(c / 1.5);
      target = FROM.clone().lerp(GRAB, k);
      target.y += Math.sin(k * PI) * 0.05;
      yaw = THREE.MathUtils.lerp(Math.atan2(-FROM.x, -FROM.z), PI, ease(clamp01((c - 0.9) / 0.6)));
    } else if (c < 1.8) { target = GRAB.clone(); yaw = PI; } // 부리로 종이옷 위 가장자리를 콱
    else if (c < 2.3) { target = GRAB.clone().lerp(PULL, ease((c - 1.8) / 0.5)); yaw = PI; } // 쭉 끌어올려 머리 위로 쏙
    else if (c < 2.5) { target = PULL.clone().lerp(circle(0), ease((c - 2.3) / 0.2)); yaw = PI; }
    else if (c < 5.4) { // 빙글빙글 놀림
      const a = ((c - 2.5) / 2.9) * PI * 2;
      target = circle(a);
      yaw = Math.atan2(Math.cos(a), -Math.sin(a));
    } else if (c < 5.9) { target = circle(PI * 2).lerp(DROP, ease((c - 5.4) / 0.5)); yaw = PI; }
    else if (c < 6.4) { target = DROP.clone(); yaw = PI; } // 머리 위에서 툭 → 깍깍
    else { // 날아감
      const k = ease(clamp01((c - 6.4) / 1.8));
      target = DROP.clone().lerp(AWAY, k);
      yaw = THREE.MathUtils.lerp(PI, Math.atan2(AWAY.x, AWAY.z), ease(clamp01((c - 6.4) / 0.4)));
    }
    K.fly.position.set(0, 0, 0);
    K.fly.rotation.y = yaw;
    const hover = (c > 1.5 && c < 2.3) || (c > 5.4 && c < 6.4);
    K.flap(t, hover ? 24 : 18, 1.0, hover ? 0.3 : 0.2);
    K.body.rotation.x = hover ? -0.5 : 0.15; // 제자리에서 파닥일 땐 몸을 세움
    K.feet.forEach((f) => (f.rotation.x = hover ? -0.2 : 1.3));
    beakTo(target);
    if (c > 5.9 && c < 6.4) caw(K, t, 0.25); // 깍깍깍
    K.glare();
    // 종이옷: 물려 있는 동안 부리 밑에 대롱대롱 (끄레용 몸을 다 빠져나가기 전엔 몸통 축을 따라 올라감)
    if (carry) {
      K.g.updateMatrixWorld(true);
      K.beak.getWorldPosition(v);
      P.tilt.updateMatrixWorld(true);
      P.tilt.worldToLocal(v);
      const y = Math.max(P.UP, v.y - 0.038);
      const free = clamp01((y - P.TIP) / 0.03); // 머리 끝을 넘어서야 부리 쪽으로 따라감
      P.wrapper.position.set(v.x * free, y, v.z * free);
      P.wrapper.rotation.z = Math.sin(t * 6) * 0.25 * free; // 대롱대롱
    } else if (c >= 6.0 && c < 6.4) { // 툭 떨어져 쏙 씌워짐
      const k = (c - 6.0) / 0.4;
      P.wrapper.position.y = THREE.MathUtils.lerp(DROP.y - 0.038, P.UP, k * k);
    }
  });
}

// ── 똑딱이 어울림 시안: 다른 몬스터와 합동 모션 ──
const ttokWith = [];
// make(g, P): 같이 나오는 몬스터를 g 에 넣고 돌려줌 · fn(c, P, O, t, S): 한 바퀴 c 초 · setup(g, O, P): 바닥 낙서 같은 소품
const ttokDuo = (name, desc, T, make, fn, setup) => ttokWith.push(() => {
  const g = new THREE.Group();
  const P = makeTtok();
  P.g.userData.smoothPose = true; // 자세가 갑자기 꺾이는 곳은 시안 화면이 스르르 이어 줌
  g.add(P.g);
  const O = make(g, P);
  const S = setup?.(g, O, P);
  return {
    g, name, desc,
    update(t) {
      P.reset();
      if (O.prep) O.prep(t); else O.reset?.(t);
      fn(t % T, P, O, t, S);
      O.after?.(t);
    },
  };
});
const penLine = (g, path, N = 240) => crayonLine(g, path, { N, W: 0.0018, color: '#2f4a7a' }); // 볼펜 선: 가늘고 남색
// 똑딱이 낙서 한 번: t0 부터 0.4초 폴짝 → 똑! 심 꺼냄 → dur 초 동안 path 를 따라 앞으로 숙여 끄적끄적 → 똑! 심 넣음
// 돌려주는 값: 그은 정도 u (시작 전 0, 다 그린 뒤 1). 시작 전·끝난 뒤(0.25초 지나서)의 자리는 부르는 쪽이 정함
function ttokDraw(P, c, t, path, from, t0, dur) {
  const a = t0 + 0.4, b = a + 0.15, d = b + dur;
  if (c < t0 || c >= d + 0.25) return c < t0 ? 0 : 1;
  if (c < a) { hopTo(P, from, path(0), (c - t0) / 0.4); return 0; }
  const u = clamp01((c - b) / dur);
  P.root.position.copy(path(u));
  const e = ease(clamp01((c - a) / 0.15)) * (1 - ease(clamp01((c - d) / 0.2))); // 숙였다가 다 그리면 스르르 바로 섬
  P.lean(e * (0.3 + Math.sin(t * 9) * 0.04), e * Math.sin(t * 7) * 0.05); // 앞으로 숙여 끄적끄적
  P.press(tap(c, a) + tap(c, d));
  P.nib(nibOut(c, a + 0.03, d + 0.03));
  return u;
}
// 화들짝: 꼭지가 튀어나오고 폴짝, 땀 (k: 0~1 놀란 정도)
const ttokStartle = (P, c, a, t) => {
  const j = bump(c, a, a + 0.35);
  P.root.position.y = Math.max(P.root.position.y, j * 0.04);
  P.body.scale.set(1 - j * 0.05, 1 + j * 0.1, 1 - j * 0.05);
  const pop = c < a ? 0 : c < a + 0.1 ? (c - a) / 0.1 : 1 - ease(clamp01((c - a - 1.0) / 0.4));
  P.knob.position.y += 2.2 * pop * 0.008; // 꼭지가 쑥 튀어나옴
  P.sad(true);
  P.drip(t);
};
// 별·하트 같은 테두리 o(u) → [x, y] 안을 바깥에서 안으로 빙글빙글 칠하는 길
const spiralFill = (o, toGround, turns = 5) => {
  const tab = new Float32Array(72);
  for (let i = 0; i < 720; i++) {
    const [x, y] = o(i / 720), b = Math.round(((Math.atan2(y, x) + PI * 2) % (PI * 2)) / (PI * 2) * 72) % 72;
    tab[b] = Math.max(tab[b], Math.hypot(x, y));
  }
  return (u) => {
    const a = u * PI * 2 * turns, b = ((a % (PI * 2)) / (PI * 2)) * 72, i = Math.floor(b) % 72, f = b - Math.floor(b);
    const r = (tab[i] * (1 - f) + tab[(i + 1) % 72] * f) * (0.82 * (1 - u) + 0.08);
    return toGround([Math.cos(a) * r, Math.sin(a) * r]);
  };
};

// ① 날개콩: 날개콩 등 뒤에서 몰래 바닥에 낙서 → 날개콩이 휙 돌아봄 → 딱 걸려 화들짝 → 화난 날개콩한테 쫓겨 콩콩 도망
{
  const NB = new THREE.Vector3(0.07, 0, 0); // 날개콩 자리 (오른쪽을 봄 → 등이 똑딱이 쪽)
  const doodle = (u) => { const a = u * PI * 8; return new THREE.Vector3(-0.16 + u * 0.09 - Math.sin(a) * 0.01, 0, 0.03 + Math.cos(a) * 0.012 - 0.012); };
  const FROM = new THREE.Vector3(-0.32, 0, 0.08), NEAR = new THREE.Vector3(-0.2, 0, 0.05), RUN = new THREE.Vector3(-0.42, 0, 0.1);
  const CAUGHT = 3.6, UC = (CAUGHT - 1.45) / 3.0; // 걸렸을 때 그은 정도
  const GLANCE = Math.sin((CAUGHT - 2.4) * 3) * 0.3; // 걸린 순간 힐끔 돌아본 각도
  ttokDuo('날개콩 몰래 낙서', '날개콩 등 뒤에서 몰래 낙서 → 휙 돌아봐서 딱 걸림 → 화들짝, 쫓겨 도망', 9.5, (g) => {
    const N = createNalgaekong();
    g.add(N.root);
    N.prep = () => {}; // 날개콩은 play·update 로 움직임
    return N;
  }, (c, P, N, t, S) => {
    let u = 0;
    if (c < 0.9) { // 살금살금 세 번 폴짝
      const k = c / 0.9, n = Math.min(2, Math.floor(k * 3)), f = k * 3 - n;
      hopTo(P, FROM.clone().lerp(NEAR, n / 3), FROM.clone().lerp(NEAR, (n + 1) / 3), f, 0.01);
    } else if (c < CAUGHT) {
      u = ttokDraw(P, c, t, doodle, NEAR, 0.9, 3.0);
      if (c > 2.4) P.root.rotation.y = Math.sin((c - 2.4) * 3) * 0.3 * clamp01((c - 2.4) / 0.2); // 힐끔힐끔
    } else if (c < 6.4) { // 딱 걸림: 그 자리에서 화들짝 → 바들바들
      u = UC;
      P.root.position.copy(doodle(UC));
      const k = ease(clamp01((c - CAUGHT) / 0.15));
      P.lean(0.3 * (1 - k)); // 숙였던 몸을 홱 세움
      P.nib(1 - clamp01((c - CAUGHT) / 0.06));
      ttokStartle(P, c, CAUGHT, t);
      if (c > 4.0) P.body.scale.x = P.body.scale.z = 1 + Math.sin(t * 40) * 0.02 * clamp01((c - 4.0) / 0.2);
      P.root.rotation.y = GLANCE * (1 - k) - 0.5 * ease(clamp01((c - 5.6) / 0.3)); // 슬금슬금 도망칠 쪽을 봄
    } else { // 콩콩콩 도망
      u = UC;
      const k = clamp01((c - 6.4) / 1.6), n = Math.min(4, Math.floor(k * 5)), f = k * 5 - n;
      hopTo(P, doodle(UC).lerp(RUN, n / 5), doodle(UC).lerp(RUN, (n + 1) / 5), f, 0.025);
      P.root.rotation.y = -0.5 - (PI / 2 - 0.5) * ease(clamp01((c - 6.4) / 0.2));
      P.sad(true);
      P.drip(t);
    }
    P.g.visible = c < 8.1;
    reveal(S.line, u);
    // 날개콩: 3.2 휙 돌아봄 → 3.6 깜짝 → 5.0 화남 → 6.4 쫓아감 → 8.4 멈춰서 씩씩
    const dt = Math.min(0.1, Math.max(0, t - S.last)), at = (x) => (S.pc < x && c >= x) || (c < S.pc && x <= c);
    S.pc = c; S.last = t;
    if (at(0.02)) N.play('idle');
    if (at(CAUGHT)) N.play('notice');
    if (at(5.0)) N.play('angry');
    if (at(6.4)) N.play('walk');
    if (at(8.4)) N.play('angry');
    N.update(dt);
    N.root.rotation.y = PI / 2 - PI * ease(clamp01((c - 3.2) / 0.4));
    N.root.position.lerpVectors(NB, new THREE.Vector3(-0.08, 0, 0.04), ease(clamp01((c - 6.4) / 2.0)));
  }, (g) => ({ line: penLine(g, doodle, 400), last: 0, pc: 0 }));
}

// ② 쓱쓱이: 바닥에 길게 낙서하면 쓱쓱이가 뒤따라 박박 지우지만 낙서가 더 빠름 → 쓱쓱이 헥헥 지쳐 퍼짐, 똑딱이는 똑딱똑딱 놀림
{
  const line = (u) => new THREE.Vector3(-0.2 + u * 0.4, 0, 0.02 + Math.sin(u * PI * 3) * 0.012);
  const END = new THREE.Vector3(0.25, 0, 0.05);
  ttokDuo('쓱쓱이랑 경주', '길게 낙서하면 쓱쓱이가 따라 지우지만 낙서가 더 빠름 → 쓱쓱이 헥헥', 9.5, (g) => {
    const B = makeBanjjok();
    g.add(B.g);
    B.sweat = [-1, 1].map((s) => { const d = mesh(ball(0.004, 10).scale(0.8, 1.3, 0.8), mat('#bfe8ff', 0.2), B.body, '땀'); d.userData.side = s; return d; });
    return B;
  }, (c, P, B, t, S) => {
    // 똑딱이: 0.2~5.6 쭉 낙서 → 끝에서 비켜서서 돌아보고 똑딱똑딱 놀림
    const START = line(0).add(new THREE.Vector3(-0.05, 0, 0));
    if (c < 0.2) P.root.position.copy(START);
    const u = ttokDraw(P, c, t, line, START, 0.2, 4.6);
    if (c >= 5.6) {
      if (c < 6.0) hopTo(P, line(1), END, (c - 5.6) / 0.4);
      else P.root.position.copy(END);
      P.root.rotation.y = -0.9 * ease(clamp01((c - 5.8) / 0.3));
      P.press(tap(c, 6.4) + tap(c, 6.8) + tap(c, 7.2) + tap(c, 7.6));
      if (c > 6.3 && c < 7.9) P.body.position.y = Math.abs(Math.sin(t * 14)) * 0.004; // 키득키득
    }
    // 쓱쓱이: 1.2~1.8 들어옴 → 7.0 까지 박박 지우며 따라감 (늘 낙서보다 느림) → 헥헥 퍼짐
    B.sweat.forEach((d) => (d.visible = false));
    B.body.rotation.y = PI / 2;
    let eu = 0;
    if (c < 1.8) {
      const k = clamp01((c - 1.2) / 0.6);
      B.move.position.set(THREE.MathUtils.lerp(-0.34, line(0).x, k), Math.abs(Math.sin(t * 16)) * 0.008, line(0).z);
      blinkAt(B, t);
    } else if (c < 7.0) {
      eu = ((c - 1.8) / 5.2) * 0.75;
      const p = line(eu), fast = c > 5.6, rub = Math.sin(c * (fast ? 44 : 30));
      B.move.position.set(p.x + rub * 0.006, B.liftZ(rub * 0.1), p.z);
      B.body.rotation.z = rub * 0.1;
      B.eye(1.1, fast ? 0.25 : 0.35);
      if (fast) B.sweat.forEach((d, i) => { // 따라잡으려 안간힘: 땀 톡톡
        const f = (c * 2.2 + i * 0.5) % 1, s = d.userData.side;
        d.visible = true;
        d.position.set(s * (0.03 + f * 0.02), 0.045 + Math.sin(f * PI) * 0.012, 0.01);
        d.scale.setScalar(1 - f * 0.5);
      });
    } else { // 헥헥: 납작 퍼져 숨 몰아쉼
      eu = 0.75;
      const p = line(eu), br = Math.sin(t * 9), f = ease(clamp01((c - 7.0) / 0.25)), last = Math.sin(7.0 * 44) * (1 - f); // 박박 하던 기울기에서 스르르
      B.move.position.set(p.x + last * 0.006, B.liftZ(last * 0.1), p.z);
      B.body.rotation.z = last * 0.1;
      B.body.scale.set(1 + f * (0.08 + br * 0.02), 1 - f * (0.16 + br * 0.04), 1 + f * (0.08 + br * 0.02));
      B.eye(1, 0.3);
      B.mouth.rotation.z = PI;
      B.mouth.scale.setScalar(1.3 + br * 0.2);
    }
    reveal(S.line, c < 0.7 ? 0 : u, eu); // 지운 데까지는 사라짐
  }, (g) => ({ line: penLine(g, line, 300) }));
}

// ③ 끄레용: 똑딱이가 볼펜으로 별을 그리면 끄레용이 물구나무 서서 안을 빙글빙글 색칠 → 둘이 뿌듯
{
  const C = new THREE.Vector3(0, 0, 0.03), R = 0.05;
  const star = (u) => {
    const k = u * 10, i = Math.floor(k) % 10, f = k - Math.floor(k);
    const v = (j) => { const a = PI / 2 + (j * PI) / 5, r = j % 2 ? 0.45 : 1.05; return [Math.cos(a) * r, Math.sin(a) * r]; };
    const [x0, y0] = v(i), [x1, y1] = v(i + 1);
    return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
  };
  const toGround = ([x, y]) => new THREE.Vector3(C.x + x * R, 0, C.z - y * R);
  const ring = (u) => toGround(star(u)), fill = spiralFill(star, toGround);
  const PS = new THREE.Vector3(-0.14, 0, 0.0), CS = new THREE.Vector3(0.14, 0, 0.02);
  ttokDuo('끄레용이 색칠', '볼펜으로 별을 그리면 끄레용이 안을 빙글빙글 색칠', 11, (g) => {
    const J = makeJooljool();
    g.add(J.g);
    J.prep = () => J.reset();
    J.after = () => J.fit();
    return J;
  }, (c, P, J, t, S) => {
    // 똑딱이: 0~3.2 별 그리기 → 옆으로 비켜 구경
    const ut = ttokDraw(P, c, t, ring, PS, 0, 2.6);
    if (c >= 3.4) {
      if (c < 3.8) hopTo(P, ring(1), PS, (c - 3.4) / 0.4);
      else { P.root.position.copy(PS); P.root.rotation.y = 0.5 * ease(clamp01((c - 3.8) / 0.3)) * (1 - ease(clamp01((c - 10.5) / 0.4))); }
    }
    // 끄레용: 구경하다가 3.8~ 색칠, 다 칠하고 제자리로
    if (c < 3.8) joolAt(J, CS, -0.5);
    const uc = joolDraw(J, c, t, fill, CS, 3.8, 3.6);
    if (c >= 8.6) {
      if (c < 9.0) hopTo(J, fill(1), CS, (c - 8.6) / 0.4);
      else joolAt(J, CS, -0.5);
    }
    if (c > 9.1 && c < 10.4) { // 둘이 뿌듯 폴짝폴짝, 똑딱이는 신나서 똑딱
      const h = Math.abs(Math.sin((c - 9.1) * PI * 2.3));
      J.hop(h);
      J.shy(0.7, false);
      P.root.position.y = h * 0.015;
      P.press(tap(c, 9.3) + tap(c, 9.75) + tap(c, 10.2));
    }
    reveal(S.ring, c < 0.5 ? 0 : ut);
    reveal(S.fill, c < 4.6 ? 0 : uc);
  }, (g) => ({ ring: penLine(g, ring, 200), fill: crayonLine(g, fill, { N: 500, W: 0.0048, opacity: 0.9 }) }));
}

// ④ 몽당이: 하트를 반쪽씩 나눠 동시에 그림 (똑딱이 왼쪽, 몽당이 오른쪽) → 똑딱이가 위아래 빈 데를 이어 마무리 → 둘이 폴짝, 하트 퐁퐁
{
  const C = new THREE.Vector3(0, 0, 0.02), R = 0.09;
  const hx = (a) => Math.sin(a) ** 3, hy = (a) => (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 + 0.2;
  const H = (a) => new THREE.Vector3(C.x + hx(a) * R, 0, C.z - hy(a) * R);
  const left = (u) => H(-PI * (0.25 + 0.5 * u)), right = (u) => H(PI * (0.25 + 0.5 * u));
  const top = (u) => H(PI * (-0.25 + 0.5 * u)), bottom = (u) => H(-PI * (0.75 + 0.5 * u)); // 위 오목한 데 · 아래 뾰족한 데
  const TS = new THREE.Vector3(-0.17, 0, -0.06), MS = new THREE.Vector3(0.18, 0, -0.06);
  const MEND = right(1).add(new THREE.Vector3(0.08, 0, 0.03)), TEND = bottom(1).add(new THREE.Vector3(-0.02, 0, 0.07));
  ttokDuo('몽당이랑 그림', '하트를 반쪽씩 같이 그리고, 똑딱이가 빈 데를 이어 마무리', 9.6, (g) => {
    const M = makeStub();
    g.add(M.g);
    return M;
  }, (c, P, M, t, S) => {
    // 몽당이: 물구나무로 오른쪽 반 (0.8~3.6) → 비켜서서 구경
    const um = drawFlip(M, c, t, right, MS, 0, 2.8).u;
    if (c >= 4.0) {
      if (c < 4.4) { const k = (c - 4.0) / 0.4; M.root.position.lerpVectors(right(1), MEND, ease(k)); M.root.position.y = Math.sin(k * PI) * 0.02; }
      else { M.root.position.copy(MEND); M.root.rotation.y = -0.6 * ease(clamp01((c - 4.4) / 0.3)); }
    }
    // 똑딱이: 왼쪽 반 (0.8~3.6) → 위 오목한 데 → 아래 뾰족한 데
    if (c < 0.25) P.root.position.copy(TS);
    const ul = ttokDraw(P, c, t, left, TS, 0.25, 2.8);
    const ut = ttokDraw(P, c, t, top, left(1), 3.85, 0.7);
    const ub = ttokDraw(P, c, t, bottom, top(1), 5.35, 0.7);
    if (c >= 6.85) {
      if (c < 7.25) hopTo(P, bottom(1), TEND, (c - 6.85) / 0.4);
      else P.root.position.copy(TEND);
    }
    if (c > 7.3 && c < 8.6) { // 다 그렸다! 둘이 폴짝폴짝
      const h = Math.abs(Math.sin((c - 7.3) * PI * 2.3));
      P.root.position.y = h * 0.016;
      M.root.position.y = h * 0.012;
      P.press(tap(c, 7.4) + tap(c, 7.85));
    }
    S.hearts.forEach((h, i) => {
      const hk = clamp01((c - 7.4 - i * 0.3) / 1.0);
      h.visible = hk > 0 && hk < 1;
      h.position.set(C.x + (i - 1) * 0.03, 0.06 + hk * 0.08, C.z);
      h.scale.setScalar(Math.sin(hk * PI) * 1.2);
    });
    reveal(S.left, c < 0.7 ? 0 : ul);
    reveal(S.right, c < 0.7 ? 0 : um);
    reveal(S.top, c < 0.7 ? 0 : ut);
    reveal(S.bottom, c < 0.7 ? 0 : ub);
  }, (g) => ({
    left: penLine(g, left, 160), top: penLine(g, top, 80), bottom: penLine(g, bottom, 80),
    right: crayonLine(g, right, { N: 160, W: 0.0022, color: '#5c5c66' }), // 연필 선: 회색
    hearts: [0, 1, 2].map(() => heart(g)),
  }));
}

// ⑤ 하악냥: 바닥에 길게 꼬불꼬불 줄을 그으면 하악냥이 코를 박고 줄을 따라 종종 → 끝에서 똑딱이랑 코 콩 → 둘 다 화들짝
{
  const path = (u) => new THREE.Vector3(-0.22 + u * 0.4, 0, 0.03 + Math.sin(u * PI * 2) * 0.05);
  const dir1 = path(1).sub(path(0.98)).normalize();
  const END = path(1).add(dir1.clone().multiplyScalar(0.16)), HSTART = path(0).add(new THREE.Vector3(-0.14, 0, 0));
  const WALK = haakFn('걷기'), IDLE = haakFn('대기'), NOTICE = haakFn('발견');
  const v = new THREE.Vector3();
  ttokDuo('하악냥이 따라옴', '길게 줄을 그으며 낙서하면 하악냥이 그 줄을 보며 졸졸 따라옴', 9.5, (g) => {
    const H = makeHaak();
    H.g.name = '하악냥'; // 하악냥은 원래 외곽선 그대로
    H.g.userData.haak = H;
    H.g.scale.setScalar(1.6);
    g.add(H.g);
    H.after = (t) => { H.ground(); H.whiskers(t); };
    return H;
  }, (c, P, H, t, S) => {
    // 똑딱이: 0~4.8 줄 긋기 → 끝에서 한 칸 비켜서서 뒤돌아봄 → 6.6 코 콩에 화들짝
    const u = ttokDraw(P, c, t, path, path(0).add(new THREE.Vector3(-0.05, 0, 0)), 0, 4.0);
    if (c >= 4.8) {
      if (c < 5.2) hopTo(P, path(1), END, (c - 4.8) / 0.4);
      else P.root.position.copy(END);
      P.root.rotation.y = Math.atan2(-dir1.x, -dir1.z) * ease(clamp01((c - 5.0) / 0.3));
      if (c > 6.6) ttokStartle(P, c, 6.6, t);
    }
    // 하악냥: 0.8~1.5 줄 앞으로 → 줄을 따라 코 박고 종종 (5.8 에 끝) → 킁킁 → 6.6 깜짝
    let at, yaw;
    if (c < 1.5) {
      at = HSTART.clone().lerp(path(0), ease(clamp01((c - 0.8) / 0.7)));
      yaw = PI / 2;
      if (c < 0.8) IDLE(c, H, t); else WALK(c, H, t);
    } else if (c < 5.8) {
      const hu = clamp01((c - 1.5) / 4.3);
      at = path(hu);
      v.copy(path(Math.min(1, hu + 0.01))).sub(path(Math.max(0, hu - 0.01)));
      const blend = ease(clamp01((c - 1.5) / 0.35));
      yaw = PI / 2 + (Math.atan2(v.x, v.z) - PI / 2) * blend; // 다가오던 방향에서 줄 방향으로 스르르
      WALK(c, H, t);
      H.head.rotation.x += 0.45 * blend; // 코를 줄에 박고
      H.head.rotation.y = Math.sin(t * 5) * 0.15; // 킁킁 좌우로
    } else {
      at = path(1);
      yaw = Math.atan2(dir1.x, dir1.z);
      if (c < 6.6) { IDLE(c - 5.8, H, t); H.head.rotation.x = 0.35 + Math.sin(t * 18) * 0.05; } // 똑딱이를 킁킁
      else NOTICE(c - 6.6, H, t);
    }
    hBlink(H, t);
    H.g.position.copy(at);
    H.g.rotation.y = yaw;
    reveal(S.line, c < 0.5 ? 0 : u);
  }, (g) => ({ line: penLine(g, path, 300) }));
}

// ⑥ 구구: 날아와 똑딱이 머리(꼭지) 위에 털썩 → 무게에 꼭지가 눌려 심이 툭 튀어나옴 → 똑딱이 당황 바들바들, 구구는 태평 → 구구 떠나면 똑 들어감, 휴
{
  const KNOB_TOP = 0.153;
  ttokDuo('구구가 꾹', '머리 위에 앉은 구구 무게에 꼭지가 눌려 심이 툭 → 당황', 8.6, (g) => {
    const G = makePigeon();
    G.g.userData.pigeon = G;
    g.add(G.g);
    G.prep = () => G.reset();
    return G;
  }, (c, P, G, t) => {
    const LEAVE = 6.0;
    const pr = c < 1.95 ? 0 : c < LEAVE ? ease(clamp01((c - 1.95) / 0.2)) : 1 - ease(clamp01((c - LEAVE - 0.1) / 0.12));
    P.press(pr);
    P.nib(nibOut(c, 2.1, LEAVE + 0.15));
    if (c > 1.95 && c < 2.35) { const s = bump(c, 1.95, 2.35); P.body.scale.set(1 + s * 0.06, 1 - s * 0.1, 1 + s * 0.06); } // 털썩 찌부
    if (c > 2.15 && c < LEAVE + 0.2) { // 심이 툭! 당황해서 바들바들 (꼭대기가 흔들리면 구구가 미끄러지니 옆으로만 떪)
      P.sad(true);
      P.drip(t);
      P.body.scale.x = P.body.scale.z = 1 + Math.sin(t * 40) * 0.025;
    }
    if (c > LEAVE + 0.4 && c < LEAVE + 1.6) { const k = Math.sin(((c - LEAVE - 0.4) / 1.2) * PI); P.body.scale.set(1 + k * 0.04, 1 - k * 0.06, 1 + k * 0.04); } // 휴~
    const top = KNOB_TOP - pr * 0.008 + P.body.position.y;
    const at = new THREE.Vector3(0, top, 0);
    perchCycle(G, c, t, at, top, { from: new THREE.Vector3(-0.4, top + 0.15, 0.15), to: new THREE.Vector3(0.4, top + 0.25, -0.2), leaveAt: LEAVE });
  });
}

// ⑦ 깍깍이: 심 갈아 끼우려고 꼭지를 열고 새 샤프심을 띄웠는데 → 깍깍이가 휙 낚아채 빙글빙글 놀리다 날아감 → 똑딱이 당황, 결국 똑 해도 안 나옴
{
  const LF = new THREE.Vector3(0, 0.215, 0); // 머리 위에 둥실 뜬 샤프심 가운데
  const FROM = new THREE.Vector3(-0.45, 0.32, 0.3), AWAY = new THREE.Vector3(0.5, 0.45, -0.35);
  const circle = (a) => new THREE.Vector3(Math.sin(a) * 0.13, 0.21 + Math.sin(a * 2) * 0.012, Math.cos(a) * 0.13);
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  ttokDuo('깍깍이가 샤프심 훔침', '심 갈아 끼우려고 띄운 샤프심을 깍깍이가 휙 낚아채 감 → 당황', 9.6, (g) => {
    const K = makeKkakkak();
    K.g.userData.pigeon = K;
    g.add(K.g);
    K.prep = (t) => kReset(K, t);
    return K;
  }, (c, P, K, t, S) => {
    // 똑딱이: 똑똑똑 안 나옴 → 꼭지 열고 심 띄움 → 낚아채이자 화들짝, 깍깍이 따라 빙글 동동 → 멍 → 꼭지 닫고 똑… 안 나옴, 한숨
    P.press(tap(c, 0.1) + tap(c, 0.35) + tap(c, 0.6) + tap(c, 7.0));
    const open = c < 0.8 ? 0 : c < 1.0 ? ease((c - 0.8) / 0.2) : c < 6.4 ? 1 : c < 6.7 ? 1 - ease((c - 6.4) / 0.3) : 0;
    P.knob.position.x += open * 0.016;
    P.knob.position.y += open * 0.012;
    P.knob.rotation.z = -open * 1.3;
    if (c > 0.6) P.sad(c < 1.0 || c > 2.0);
    P.lean(-0.12 * ease(clamp01((c - 1.0) / 0.3)) * (1 - ease(clamp01((c - 1.95) / 0.15)))); // 둥실 뜬 심을 올려다봄
    if (c > 2.0 && c < 2.35) P.root.position.y = bump(c, 2.0, 2.35) * 0.03; // 화들짝
    if (c > 2.0 && c < 6.2) { P.drip(t); P.body.scale.x = P.body.scale.z = 1 + Math.sin(t * 40) * 0.02; }
    if (c > 2.3 && c < 4.6) { P.root.rotation.y = ((c - 2.3) / 2.3) * PI * 2; P.root.position.y = Math.abs(Math.sin(t * 9)) * 0.008; } // 깍깍이 따라 빙글, 돌려 달라고 동동
    if (c >= 4.6) P.root.rotation.y = Math.atan2(AWAY.x, AWAY.z) * ease(clamp01((c - 4.6) / 0.4)) * (1 - ease(clamp01((c - 6.4) / 0.4))); // 날아가는 쪽을 멍하니 → 다시 앞으로
    if (c > 7.3 && c < 8.5) { const k = Math.sin(((c - 7.3) / 1.2) * PI); P.body.scale.set(1 + k * 0.05, 1 - k * 0.08, 1 + k * 0.05); P.lean(k * 0.12); } // 하아…
    // 깍깍이: 1.0~2.0 날아옴 → 부리로 콱 → 2.3~4.6 빙글빙글 놀림 (3.4 깍깍) → 날아감
    const beakTo = (target) => {
      K.g.updateMatrixWorld(true);
      K.beak.getWorldPosition(v);
      P.g.updateMatrixWorld(true);
      w.copy(target);
      P.g.localToWorld(w);
      K.g.worldToLocal(v);
      K.g.worldToLocal(w);
      K.fly.position.add(w.sub(v));
    };
    K.g.visible = c > 0.9 && c < 6.3;
    let target, yaw;
    if (c < 2.0) {
      const k = ease(clamp01((c - 1.0) / 1.0));
      target = FROM.clone().lerp(LF, k);
      target.y += Math.sin(k * PI) * 0.05;
      yaw = THREE.MathUtils.lerp(Math.atan2(-FROM.x, -FROM.z), PI, ease(clamp01((c - 1.5) / 0.5)));
    } else if (c < 2.3) { target = LF.clone(); yaw = PI; }
    else if (c < 4.6) { const a = ((c - 2.3) / 2.3) * PI * 2; target = circle(a); yaw = Math.atan2(Math.cos(a), -Math.sin(a)); }
    else {
      const k = ease(clamp01((c - 4.6) / 1.6));
      target = circle(PI * 2).lerp(AWAY, k);
      yaw = THREE.MathUtils.lerp(PI, Math.atan2(AWAY.x, AWAY.z), ease(clamp01((c - 4.6) / 0.4)));
    }
    K.fly.position.set(0, 0, 0);
    K.fly.rotation.y = yaw;
    const hover = c > 1.8 && c < 2.3;
    K.flap(t, hover ? 24 : 18, 1.0, hover ? 0.3 : 0.2);
    K.body.rotation.x = hover ? -0.5 : 0.15;
    K.feet.forEach((f) => (f.rotation.x = hover ? -0.2 : 1.3));
    beakTo(target);
    if (c > 3.4 && c < 3.9) caw(K, t, 0.25); // 깍깍깍
    K.glare();
    // 샤프심: 1.0 머리 위에 둥실 → 2.0 부리에 물림 (가로로 물고 감)
    S.lead.visible = c > 1.0 && c < 6.3;
    if (c < 2.0) {
      const s = clamp01((c - 1.0) / 0.15);
      S.lead.scale.setScalar(s);
      S.lead.position.copy(LF).y += Math.sin(t * 6) * 0.003;
      S.lead.rotation.set(0, 0, 0);
    } else {
      S.lead.scale.setScalar(1);
      K.g.updateMatrixWorld(true);
      K.beak.getWorldPosition(v);
      S.g.worldToLocal(v);
      S.lead.position.copy(v);
      S.lead.rotation.set(0, yaw, (PI / 2) * ease(clamp01((c - 2.05) / 0.25)));
    }
  }, (g) => {
    const lead = mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 0.07, 8), mat('#4a4a52', 0.5), g, '샤프심');
    return { lead, g };
  });
}

// ── 크레파스 한 자루 몬스터 시안 ──
const crayon = [];
const waxStreak = canvasTexture('waxStreak', 128, 128, (c, w, h) => { // 크레파스 겉면의 세로 결 (색에 곱해짐)
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    c.fillStyle = r() < 0.7 ? `rgba(0,0,0,${0.04 + r() * 0.1})` : `rgba(255,255,255,${0.3 + r() * 0.4})`;
    c.fillRect(r() * w, 0, 0.6 + r() * 2.4, h);
  }
});
const wrapTex = (color, dark) => canvasTexture(`crayonWrap${color}`, 256, 64, (c, w, h) => { // 종이옷: 위아래 색 띠 + 물결 줄
  c.fillStyle = '#fff4dc';
  c.fillRect(0, 0, w, h);
  c.fillStyle = color;
  c.fillRect(0, 0, w, 9);
  c.fillRect(0, h - 9, w, 9);
  c.strokeStyle = dark;
  c.lineWidth = 2.5;
  for (const y of [20, 44]) {
    c.beginPath();
    for (let x = 0; x <= w; x += 4) c.lineTo(x, y + Math.sin(x / 8) * 3);
    c.stroke();
  }
});
const LEG = 0.016;
// 크레파스 한 자루: tip 은 cone(새것) · worn(비스듬히 닳음) · broken(부러진 단면) · none
function makeCrayon(color, dark, { len = 0.068, tip = 'cone', r = 0.022, wrap = [0.01, 0.052], legs = true } = {}) {
  const who = new THREE.Group(), body = new THREE.Group();
  who.add(body);
  body.position.y = legs ? LEG : 0;
  const wax = new THREE.MeshStandardMaterial({ color, roughness: 0.8, map: waxStreak, bumpMap: waxStreak, bumpScale: 0.4 });
  const stick = new THREE.CylinderGeometry(r, r, len, 28).translate(0, len / 2, 0);
  if (tip === 'broken') jagged(stick, len);
  mesh(stick, wax, body, '몸');
  if (tip === 'cone' || tip === 'worn') {
    const geo = new THREE.CylinderGeometry(r * 0.3, r, 0.024, 28, 6).translate(0, len + 0.012, 0);
    if (tip === 'worn') { // 한쪽으로만 칠해서 비스듬히 닳은 끝
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, Math.min(p.getY(i), len + 0.009 + p.getX(i) * 0.5));
      geo.computeVertexNormals();
    }
    mesh(geo, wax, body, '몸');
  }
  const wr = r * 1.08;
  const paper = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, side: THREE.DoubleSide, map: wrapTex(color, dark) });
  mesh(new THREE.CylinderGeometry(wr, wr, wrap[1] - wrap[0], 28, 1, true).translate(0, (wrap[0] + wrap[1]) / 2, 0), paper, body, '종이옷');
  const fy = (wrap[0] + wrap[1]) / 2 + 0.004;
  dotEyes(body, { x: 0.009, y: fy, z: wr + 0.001, r: 0.0062 });
  blush(body, { x: 0.016, y: fy - 0.009, z: wr - 0.003, r: 0.0055 });
  const mouth = smallMouth(body, { y: fy - 0.009, z: wr + 0.001, r: 0.0034 });
  const feet = [];
  if (legs) for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(s * 0.009, LEG, 0);
    who.add(hip);
    const lm = mat(dark, 0.7);
    mesh(new THREE.CylinderGeometry(0.0032, 0.0032, LEG, 8).translate(0, -LEG / 2, 0), lm, hip, '다리');
    mesh(ball(0.0055, 12).scale(1, 0.6, 1.4).translate(0, -LEG + 0.003, 0.003), lm, hip, '발');
    feet.push(hip);
  }
  return { who, body, feet, wax, paper, mouth, wr };
}
// 부러진 단면: 높이 y 에 있는 점들을 각도에 따라 들쭉날쭉 (위·아래 토막에 같은 값을 써서 서로 맞물림)
function jagged(geo, y) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getY(i) - y) > 1e-6) continue;
    const a = Math.atan2(p.getZ(i), p.getX(i));
    p.setY(i, y + (Math.sin(a * 5) * 0.5 + 0.5) * 0.006 + Math.sin(a * 13) * 0.0015);
  }
  geo.computeVertexNormals();
}
const walkLegs = (feet, t, sp = 10, amp = 0.5) => feet.forEach((f, i) => (f.rotation.x = Math.sin(t * sp + i * PI) * amp));

// 1. 새크레파스: 아직 한 번도 안 써서 끝이 뾰족. 자랑하려고 쭉 늘어나며 콩콩
crayon.push(() => {
  const g = new THREE.Group();
  const C = makeCrayon('#e8443a', '#9e2a22');
  g.add(C.who);
  return {
    g, name: '새크레파스', desc: '한 번도 안 써서 뾰족, 그게 자랑',
    update(t) {
      const hop = Math.max(0, Math.sin(t * PI * 2));
      C.who.position.y = hop * 0.014;
      C.body.scale.set(1 - hop * 0.05, 1 + hop * 0.1, 1 - hop * 0.05);
      C.who.rotation.x = -0.12 - hop * 0.08; // 거만하게 뒤로 젖힘
      C.feet.forEach((f, i) => (f.rotation.x = hop * 0.5 * (i ? 1 : -1)));
    },
  };
});

// 2. 갸웃크레파스: 한쪽으로만 칠해서 끝이 비스듬히 닳음. 그 바람에 늘 고개가 갸웃
crayon.push(() => {
  const g = new THREE.Group();
  const C = makeCrayon('#ff8a3d', '#b5561a', { tip: 'worn', len: 0.058, wrap: [0.008, 0.046] });
  g.add(C.who);
  return {
    g, name: '갸웃크레파스', desc: '끝이 비스듬히 닳아 늘 갸웃',
    update(t) {
      const c = t % 3;
      const peck = c > 2.2 ? Math.sin((c - 2.2) / 0.8 * PI * 2) : 0; // 바닥을 콕콕 (칠해 보려는 것)
      C.who.rotation.z = 0.18 + Math.sin(t * 1.5) * 0.06;
      C.who.rotation.x = Math.max(0, peck) * 0.45;
      C.who.position.y = 0;
    },
  };
});

// 3. 몽당크레파스: 너무 써서 손톱만 해짐. 벗겨진 종이 한 자락이 걸을 때마다 펄럭
crayon.push(() => {
  const g = new THREE.Group();
  const C = makeCrayon('#f5c623', '#b8860b', { tip: 'worn', len: 0.03, wrap: [0.003, 0.03] });
  g.add(C.who);
  const flap = new THREE.Group();
  flap.position.set(C.wr, LEG + 0.03, -0.004);
  C.who.add(flap);
  const strip = mesh(new THREE.PlaneGeometry(0.014, 0.022).translate(0.006, -0.011, 0), C.paper, flap, '종이옷');
  strip.rotation.y = -0.5;
  return {
    g, name: '몽당크레파스', desc: '손톱만 해짐, 종이가 벗겨져 펄럭',
    update(t) {
      C.who.rotation.z = Math.sin(t * 9) * 0.14; // 짧은 다리로 뒤뚱
      C.who.position.y = Math.abs(Math.sin(t * 9)) * 0.004;
      walkLegs(C.feet, t, 9, 0.6);
      flap.rotation.z = 0.5 + Math.sin(t * 18) * 0.35;
    },
  };
});

// 4. 두동강크레파스: 부러진 윗토막을 머리에 얹고 다니는데 자꾸 떨어뜨림
crayon.push(() => {
  const g = new THREE.Group();
  const len = 0.046;
  const C = makeCrayon('#3f7be0', '#244f9e', { tip: 'broken', len, wrap: [0.006, 0.04] });
  g.add(C.who);
  const top = new THREE.Group();
  g.add(top);
  const piece = new THREE.CylinderGeometry(0.022, 0.022, 0.02, 28).translate(0, 0.01, 0);
  jagged(piece, 0);
  mesh(piece, C.wax, top, '몸');
  mesh(new THREE.CylinderGeometry(0.0066, 0.022, 0.024, 28).translate(0, 0.032, 0), C.wax, top, '몸');
  const ON = new THREE.Vector3(0, LEG + len + 0.004, 0), OFF = new THREE.Vector3(0.05, 0.022, 0.01);
  return {
    g, name: '두동강크레파스', desc: '부러진 윗토막을 자꾸 떨어뜨림',
    update(t) {
      const c = t % 4.2;
      let k = 0; // 0 = 머리 위, 1 = 바닥
      if (c > 2 && c < 2.5) k = ease((c - 2) / 0.5);
      else if (c >= 2.5 && c < 3.7) k = 1;
      else if (c >= 3.7) k = 1 - ease((c - 3.7) / 0.5);
      top.position.lerpVectors(ON, OFF, k);
      top.position.y += Math.sin(k * PI) * 0.02; // 떨어질 때 포물선
      top.rotation.z = -k * PI / 2 + (k === 0 ? Math.sin(t * 5) * 0.08 : 0);
      top.position.x += k === 0 ? Math.sin(t * 5) * 0.002 : 0;
      C.who.rotation.z = -Math.min(1, k * 2) * 0.28; // 떨어진 토막을 내려다봄
      C.who.rotation.x = k === 1 ? 0.12 : 0;
      C.mouth.rotation.z = k > 0.5 ? 0 : PI; // 시무룩
    },
  };
});

// 5. 데굴크레파스: 서 있질 못하고 데굴데굴. 동그래서 멈추고 싶어도 못 멈춤
crayon.push(() => {
  const g = new THREE.Group();
  const C = makeCrayon('#3fae55', '#23733a', { legs: false });
  const roller = new THREE.Group(), spin = new THREE.Group();
  roller.rotation.z = PI / 2;
  roller.position.y = C.wr;
  g.add(roller);
  roller.add(spin);
  spin.add(C.who);
  C.who.position.y = -0.046; // 크레파스 가운데가 굴대
  return {
    g, name: '데굴크레파스', desc: '동그래서 서지도 멈추지도 못함',
    update(t) {
      const a = Math.sin(t * 1.3) * 3.4 + PI / 2; // 왔다 갔다 구름 (얼굴이 앞을 볼 때 쉬어 감)
      spin.rotation.y = a;
      roller.position.z = -(a - PI / 2) * C.wr;
    },
  };
});

// 6. 낙서크레파스: 할 줄 아는 건 땅바닥에 낙서뿐. 끝으로 그리려면 물구나무를 서야 해서 얼굴이 빨개짐
crayon.push(() => {
  const g = new THREE.Group();
  const C = makeCrayon('#8a52cc', '#5a2f91');
  const hold = new THREE.Group();
  g.add(hold);
  hold.add(C.who);
  C.who.rotation.z = PI;
  C.who.position.y = LEG + 0.068 + 0.024; // 뾰족한 끝이 hold 자리(땅)에 닿게
  const path = (u) => new THREE.Vector3(-0.06 + u * 0.12, 0.0012, Math.sin(u * PI * 4) * 0.014);
  const dots = [];
  for (let i = 0; i < 70; i++) {
    const d = mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.002, 10), C.wax, g, '낙서');
    d.position.copy(path(i / 69));
    d.userData.noOutline = true;
    dots.push(d);
  }
  return {
    g, name: '낙서크레파스', desc: '물구나무 서서 땅에 낙서, 얼굴 빨개짐',
    update(t) {
      const u = Math.min(1, (t % 5) / 4); // 4초 동안 긋고 1초 쉼 (다음 바퀴엔 지워짐)
      hold.position.copy(path(u)).setY(0);
      hold.rotation.z = Math.sin(t * 3) * 0.12;
      hold.rotation.x = Math.cos(u * PI * 4) * 0.25; // 구불구불 따라 몸이 기울어짐
      dots.forEach((d, i) => (d.visible = i / 69 <= u));
      walkLegs(C.feet, t, 7, 0.7); // 허공에서 버둥
    },
  };
});

// ── 필통대장 시안 (monsters.html?set=pilbox): 들판 필드보스 후보. 몽당연필·똑딱이·끄레용이 굴러 나온 집 ──
const pilbox = [];
const pbSmooth = (x) => x * x * (3 - 2 * x);
const pbWob = (u, k = 7, w = 24) => (u < 0 ? 0 : Math.exp(-k * u) * Math.cos(w * u));
// 뚜껑이 입처럼 열리는 철필통 몸. 경첩(hinge)은 뒤쪽 위 모서리, hinge.rotation.x 를 음수로 하면 뚜껑이 열림
function makeTin({ w = 0.3, h = 0.085, d = 0.13, lidH = 0.028, color = '#3d8fe0', lidColor = color, legs = true, legLen = 0.032, inside = '#3a2f2a', teeth = true } = {}) {
  const g = new THREE.Group(), root = new THREE.Group(), body = new THREE.Group();
  g.add(root); root.add(body);
  body.position.y = legs ? legLen : 0;
  const tin = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.32, metalness: 0.2 });
  const base = mesh(new RoundedBoxGeometry(w, h, d, 4, 0.014).translate(0, h / 2, 0), tin(color), body, '몸');
  mesh(new RoundedBoxGeometry(w - 0.018, 0.004, d - 0.018, 1, 0.002).translate(0, h + 0.0005, 0), mat(inside, 0.95), body, '속');
  const hinge = new THREE.Group();
  hinge.position.set(0, h, -d / 2);
  body.add(hinge);
  const lid = mesh(new RoundedBoxGeometry(w + 0.006, lidH, d + 0.006, 4, 0.012).translate(0, lidH / 2, d / 2), tin(lidColor), hinge, '뚜껑');
  mesh(new THREE.CylinderGeometry(0.0055, 0.0055, w * 0.7, 12).rotateZ(PI / 2), mat('#c9ccd3', 0.3), hinge, '경첩');
  const fangs = [];
  if (teeth) for (let i = 0; i < 7; i++) { // 앞 테두리에 줄 선 색연필 끝 = 이빨
    const x = (i / 6 - 0.5) * (w - 0.05);
    const c = ['#e8443a', '#ff8a3d', '#f5c623', '#5cc65a', '#3d8fe0', '#8c5be0', '#e8443a'][i];
    const t = new THREE.Group();
    t.position.set(x, h, d / 2 - 0.012);
    body.add(t);
    mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 6).translate(0, 0.004, 0), mat('#f3d2a2', 0.9), t, '이빨');
    mesh(new THREE.ConeGeometry(0.0055, 0.012, 6).translate(0, 0.014, 0), mat(c, 0.6), t, '이빨');
    fangs.push(t);
  }
  const feet = [];
  if (legs) for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(s * w * 0.27, legLen, 0);
    root.add(hip);
    const lm = mat('#59606b', 0.5);
    mesh(new THREE.CylinderGeometry(0.008, 0.008, legLen, 10).translate(0, -legLen / 2, 0), lm, hip, '다리');
    mesh(ball(0.014, 14).scale(1, 0.55, 1.5).translate(0, -legLen + 0.006, 0.006), lm, hip, '발');
    feet.push(hip);
  }
  return { g, root, body, base, hinge, lid, fangs, feet, w, h, d, lidH, tin };
}
// 화난 눈썹 두 개 (안쪽이 내려감)
function brows(parent, { x, y, z, len = 0.03, tilt = 0.35, thick = 0.006 }) {
  return [-1, 1].map((s) => {
    const b = mesh(new RoundedBoxGeometry(len, thick, thick, 2, thick * 0.45), BLACK, parent, '눈');
    b.position.set(s * x, y, z);
    b.rotation.z = s * tilt;
    return b;
  });
}
// 평평한 그림 딱지. face: 'up'(위를 봄) · 'down'(아래를 봄) · 'front'(앞을 봄)
function decal(parent, tex, wd, ht, { x = 0, y, z = 0, face = 'up' }) {
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6 });
  const p = mesh(new THREE.PlaneGeometry(wd, ht), m, parent, '무늬');
  p.rotation.x = face === 'up' ? -PI / 2 : face === 'down' ? PI / 2 : 0;
  p.position.set(x, y, z);
  p.castShadow = false;
  return p;
}
const timesTable = canvasTexture('pilboxTimes', 512, 256, (c, w, h) => { // 뚜껑 안쪽 구구단표
  c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#e8443a'; c.font = 'bold 30px sans-serif'; c.fillText('구구단', 16, 36);
  c.fillStyle = '#2b1d14'; c.font = '19px sans-serif';
  for (let a = 2; a <= 9; a++) for (let b = 1; b <= 9; b += 2) c.fillText(`${a}×${b}=${a * b}`, 10 + (a - 2) * 62, 72 + ((b - 1) / 2) * 40);
});
const starSticker = canvasTexture('pilboxStars', 256, 128, (c) => { // 뚜껑 위 별 딱지
  const star = (x, y, r, col) => {
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.fill();
  };
  star(48, 54, 30, '#ffd23f'); star(204, 80, 22, '#ff9fb0'); star(130, 38, 14, '#ffffff');
  c.fillStyle = '#ffffff'; c.font = 'bold 26px sans-serif'; c.fillText('3-2', 100, 112);
});
const nameTag = canvasTexture('pilboxName', 256, 64, (c, w, h) => { // 앞면 이름표
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#2b1d14'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
  c.fillStyle = '#2b1d14'; c.font = 'bold 34px sans-serif'; c.fillText('이름: 대장', 40, 45);
});
const CRAYON_COL = { red: ['#e8443a', '#9e2a22'], yel: ['#f5c623', '#b8860b'], grn: ['#5cc65a', '#2f7d33'] };
// 필통 안에서 고개 내미는 졸개들 (몽당연필·똑딱이·끄레용 몸을 작게)
function minions(T, kinds, scale = 0.42) {
  return kinds.map((k, i) => {
    const holder = new THREE.Group();
    holder.position.set((i / Math.max(1, kinds.length - 1) - 0.5) * (T.w - 0.09), T.h - 0.05, -0.012 + (i % 2) * 0.02);
    holder.scale.setScalar(scale);
    T.body.add(holder);
    const who = k === 'stub' ? makeStub().g : k === 'ttok' ? makeTtok().g : makeCrayon(...CRAYON_COL[k], { legs: false }).who;
    holder.add(who);
    return holder;
  });
}
// 뚜껑 여닫기: a 초에 열기 시작해 b 초에 쾅 닫힘 (닫힌 뒤 덜컥)
const chomp = (c, a, b, open = 0.9) => {
  if (c < a || c > b + 0.4) return 0;
  if (c < b) return open * pbSmooth(clamp01((c - a) / 0.35));
  return open * (1 - clamp01((c - b) / 0.08)) + Math.abs(pbWob(c - b, 9, 40)) * 0.05 * clamp01((c - b) / 0.08);
};

// 1. 철필통대장: 파란 철필통. 뚜껑을 쩍 벌렸다 덜컥! 앞 테두리엔 색연필 이빨, 뚜껑 안엔 구구단표
pilbox.push(() => {
  const T = makeTin();
  decal(T.lid, starSticker, 0.2, 0.1, { y: T.lidH + 0.0008, z: T.d / 2 });
  decal(T.lid, timesTable, T.w - 0.03, T.d - 0.03, { y: -0.0006, z: T.d / 2, face: 'down' });
  dotEyes(T.body, { x: 0.045, y: T.h * 0.58, z: T.d / 2 + 0.002, r: 0.011 });
  const br = brows(T.body, { x: 0.045, y: T.h * 0.58 + 0.022, z: T.d / 2 + 0.003 });
  decal(T.body, nameTag, 0.07, 0.0175, { y: 0.02, z: T.d / 2 + 0.0015, face: 'front' });
  const mins = minions(T, ['stub', 'ttok', 'stub']);
  return {
    g: T.g, name: '철필통대장', desc: '뚜껑을 쩍 벌렸다 덜컥! 물기',
    update(t) {
      const c = t % 3.2;
      const o = chomp(c, 0.6, 1.6, 1.0);
      T.hinge.rotation.x = -o;
      const lunge = c > 1.4 && c < 2.0 ? Math.sin(((c - 1.4) / 0.6) * PI) : 0; // 닫힐 때 앞으로 와락
      T.root.position.z = lunge * 0.04;
      T.root.rotation.x = lunge * 0.12 - o * 0.08;
      T.body.scale.set(1 + lunge * 0.03, 1 - lunge * 0.05, 1);
      br.forEach((b, i) => (b.rotation.z = (i ? 1 : -1) * (0.35 + o * 0.2)));
      mins.forEach((m, i) => (m.position.y = T.h - 0.05 + o * (0.03 + i * 0.004))); // 열리면 고개 쏙
      T.feet.forEach((f, i) => (f.rotation.x = c < 0.6 ? Math.sin(t * 10 + i * PI) * 0.4 : 0));
    },
  };
});

// 2. 지퍼필통: 말랑한 천 필통. 지퍼 입이 쩍 벌어지며 똑딱이들이 똑딱똑딱 튀어나옴. 통통 튐
pilbox.push(() => {
  const g = new THREE.Group(), root = new THREE.Group();
  g.add(root);
  const cloth = mat('#ff8fb0', 0.95);
  const L = 0.3, R = 0.065, Y = R + 0.012;
  const upper = new THREE.Group(), lower = new THREE.Group(); // 위·아래 턱 (뒤쪽 모서리를 축으로 벌어짐)
  upper.position.set(0, Y, -R);
  lower.position.set(0, Y, -R);
  root.add(upper, lower);
  const half = (top) => new THREE.SphereGeometry(R, 36, 14, 0, PI * 2, top ? 0 : PI / 2, PI / 2).scale(L / (2 * R), 1, 1).translate(0, 0, R);
  mesh(half(true), cloth, upper, '몸');
  mesh(half(false), cloth, lower, '몸');
  const inner = mat('#5a2f3a', 0.95);
  mesh(new THREE.CircleGeometry(R * 0.97, 36).rotateX(PI / 2).scale(L / (2 * R), 1, 1).translate(0, -0.001, R), inner, upper, '속');
  mesh(new THREE.CircleGeometry(R * 0.97, 36).rotateX(-PI / 2).scale(L / (2 * R), 1, 1).translate(0, 0.001, R), inner, lower, '속');
  const zipM = mat('#c9ccd3', 0.3);
  for (let i = 0; i < 40; i++) { // 지퍼 이빨 (위·아래 턱 테두리)
    const a = (i / 40) * PI * 2;
    for (const [part, s] of [[upper, 1], [lower, -1]]) {
      const zt = mesh(new THREE.BoxGeometry(0.007, 0.004, 0.004), zipM, part, '지퍼');
      zt.position.set(Math.cos(a) * (L / 2) * 0.995, s * 0.002, R + Math.sin(a) * R * 0.995);
      zt.rotation.y = -a;
    }
  }
  const pull = mesh(new RoundedBoxGeometry(0.012, 0.004, 0.026, 2, 0.002).translate(0, 0, 0.013), zipM, upper, '지퍼고리');
  pull.position.set(L / 2 - 0.02, 0, 2 * R - 0.004);
  dotEyes(upper, { x: 0.05, y: R * 0.5, z: R + R * 0.86, r: 0.011 });
  blush(upper, { x: 0.078, y: R * 0.3, z: R + R * 0.9, r: 0.01 });
  const mins = [-0.07, 0, 0.07].map((x) => {
    const h = new THREE.Group();
    h.position.set(x, -0.04, R);
    h.scale.setScalar(0.42);
    lower.add(h);
    const P = makeTtok();
    h.add(P.g);
    return { h, P };
  });
  for (const s of [-1, 1]) { // 짧고 통통한 발
    const f = mesh(ball(0.02, 14).scale(1.1, 0.55, 1.4), mat('#e06a8e', 0.9), root, '발');
    f.position.set(s * 0.08, 0.008, 0.01);
  }
  return {
    g, name: '지퍼필통', desc: '지퍼 입이 쩍, 똑딱이가 우르르',
    update(t) {
      const c = t % 3;
      const hop = c < 1.2 ? Math.abs(Math.sin((c / 1.2) * PI * 3)) : 0;
      root.position.y = hop * 0.03;
      const sq = c < 1.2 ? 1 - hop : 0;
      root.scale.set(1 + sq * 0.05, 1 - sq * 0.06, 1 + sq * 0.05);
      const o = c > 1.4 ? pbSmooth(clamp01((c - 1.4) / 0.4)) * (1 - pbSmooth(clamp01((c - 2.6) / 0.25))) : 0;
      upper.rotation.x = -o * 0.75;
      lower.rotation.x = o * 0.12;
      pull.position.x = L / 2 - 0.02 - o * 0.08;
      mins.forEach(({ h, P }, i) => {
        h.position.y = -0.04 + o * (0.04 + Math.max(0, Math.sin((c - 1.6 - i * 0.12) * 12)) * 0.01);
        P.reset?.();
        P.press?.(o > 0.5 ? Math.max(0, Math.sin(t * 20 + i * 2)) : 0);
      });
    },
  };
});

// 3. 2단자석필통: 키 큰 로봇 필통. 앞 단추를 누르면 칸이 열리고, 옆 서랍이 주먹처럼 퉁 튀어나옴
pilbox.push(() => {
  const T = makeTin({ w: 0.22, h: 0.16, d: 0.12, lidH: 0.03, color: '#5cc65a', lidColor: '#3c9e3f', teeth: false, legLen: 0.04 });
  const btn = (x, y, col) => {
    const b = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 16).rotateX(PI / 2), mat(col, 0.4), T.body, '단추');
    b.position.set(x, y, T.d / 2 + 0.003);
    return b;
  };
  const bs = [btn(-0.06, 0.03, '#e8443a'), btn(-0.035, 0.03, '#f5c623'), btn(-0.01, 0.03, '#3d8fe0')];
  const sharpener = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.004, 20).rotateX(PI / 2), mat('#2b1d14', 0.5), T.body, '연필깎이');
  sharpener.position.set(0.06, 0.03, T.d / 2 + 0.002);
  dotEyes(T.body, { x: 0.04, y: 0.11, z: T.d / 2 + 0.002, r: 0.012 });
  brows(T.body, { x: 0.04, y: 0.135, z: T.d / 2 + 0.003, tilt: 0.25 });
  const fists = [-1, 1].map((s) => { // 양옆 서랍 = 주먹
    const p = new THREE.Group();
    p.position.set((s * T.w) / 2, 0.075, 0);
    T.body.add(p);
    mesh(new RoundedBoxGeometry(0.05, 0.04, 0.08, 3, 0.01).translate(s * 0.012, 0, 0), T.tin('#3c9e3f'), p, '서랍');
    mesh(new THREE.TorusGeometry(0.008, 0.0025, 6, 12, PI).rotateY((s * PI) / 2).translate(s * 0.037, 0, 0), mat('#c9ccd3', 0.3), p, '손잡이');
    return p;
  });
  const mins = minions(T, ['stub', 'stub', 'stub'], 0.38);
  return {
    g: T.g, name: '2단자석필통', desc: '단추 누르면 칸이 열리고 서랍 주먹 퉁',
    update(t) {
      const c = t % 3.6;
      bs.forEach((b, i) => (b.position.z = T.d / 2 + 0.003 - (Math.abs(c - 0.3 - i * 0.15) < 0.07 ? 0.004 : 0)));
      const o = chomp(c, 0.8, 2.4, 0.9);
      T.hinge.rotation.x = -o;
      mins.forEach((m, i) => (m.position.y = T.h - 0.05 + o * 0.04 * (1 + Math.sin(t * 8 + i) * 0.15)));
      fists.forEach((f, i) => {
        const k = Math.max(0, Math.sin(clamp01((c - 2.6 - i * 0.3) / 0.35) * PI));
        f.position.x = (i ? 1 : -1) * (T.w / 2 + k * 0.06);
      });
      T.root.rotation.y = Math.sin(t * 1.4) * 0.12;
    },
  };
});

// 4. 필통장군: 빨간 철필통이 30cm 자를 칼처럼 들고 각도기 투구를 씀. 자를 들었다가 빙글 한 바퀴 베기
pilbox.push(() => {
  const T = makeTin({ color: '#e8443a', lidColor: '#c53328' });
  dotEyes(T.body, { x: 0.045, y: T.h * 0.58, z: T.d / 2 + 0.002, r: 0.011 });
  brows(T.body, { x: 0.045, y: T.h * 0.58 + 0.022, z: T.d / 2 + 0.003, tilt: 0.5 });
  const helm = mesh(new THREE.CircleGeometry(0.075, 32, 0, PI), new THREE.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.75, roughness: 0.2, side: THREE.DoubleSide }), T.lid, '각도기');
  helm.position.set(0, T.lidH, T.d / 2);
  for (let i = 1; i < 18; i++) { // 각도기 눈금
    const a = (i / 18) * PI;
    const tick = mesh(new THREE.BoxGeometry(0.0016, i % 3 ? 0.008 : 0.016, 0.0016), BLACK, helm, '눈금');
    tick.position.set(Math.cos(a) * 0.066, Math.sin(a) * 0.066, 0);
    tick.rotation.z = a - PI / 2;
  }
  const arm = new THREE.Group(); // 오른쪽 옆구리에 붙은 팔과 자
  arm.position.set(T.w / 2 + 0.004, T.h * 0.5, 0.01);
  T.body.add(arm);
  mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.03, 10).rotateZ(PI / 2).translate(0.015, 0, 0), mat('#59606b', 0.5), arm, '팔');
  mesh(ball(0.012, 12).translate(0.032, 0, 0), mat('#59606b', 0.5), arm, '팔');
  const ruler = new THREE.Group();
  ruler.position.x = 0.032;
  arm.add(ruler);
  const rulerTex = canvasTexture('pilboxRuler', 48, 512, (c, w, h) => {
    c.fillStyle = '#ffe680'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b1d14';
    for (let i = 0; i <= 30; i++) c.fillRect(0, 8 + i * 16, i % 5 ? 12 : 22, 2);
  });
  mesh(new THREE.BoxGeometry(0.004, 0.32, 0.03).translate(0, 0.15, 0), new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.5 }), ruler, '자');
  const mins = minions(T, ['red', 'yel', 'grn'], 0.5);
  return {
    g: T.g, name: '필통장군', desc: '30cm 자 칼 · 각도기 투구 · 빙글 베기',
    update(t) {
      const c = t % 3.4;
      const wind = pbSmooth(clamp01((c - 0.4) / 0.5)); // 자를 머리 위로
      const spin = pbSmooth(clamp01((c - 1.1) / 0.6)); // 한 바퀴 빙글 베기
      const back = pbSmooth(clamp01((c - 2.4) / 0.6));
      ruler.rotation.z = 0.3 + wind * 0.2 - spin * 1.75 + back * 1.25; // 위로 들었다가 옆으로 눕혀 휘두름
      ruler.rotation.x = -0.3 + wind * 0.3;
      T.root.rotation.y = spin * PI * 2;
      T.root.position.y = Math.sin(spin * PI) * 0.025;
      T.hinge.rotation.x = -0.12 - Math.sin(t * 6) * 0.05;
      mins.forEach((m, i) => (m.position.y = T.h - 0.05 + 0.02 + Math.sin(t * 5 + i) * 0.005)); // 끄레용들이 응원
      T.feet.forEach((f, i) => (f.rotation.x = Math.sin(t * 8 + i * PI) * 0.3 * clamp01(1 - spin + back)));
    },
  };
});

// 5. 찌그러진필통 (화난 단계): 체력이 줄면 이렇게. 경첩 한쪽이 빠져 뚜껑이 덜렁, 몸 찌그러짐·반창고, 연필을 사방으로 퉤퉤
pilbox.push(() => {
  const T = makeTin({ color: '#6f7d96', lidColor: '#5d6a80' });
  { // 찌그러뜨리기: 앞면 오른쪽을 움푹
    const p = T.base.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (z > 0) p.setZ(i, z - Math.max(0, 1 - Math.hypot(x - 0.09, y - 0.045) / 0.06) * 0.02);
    }
    T.base.geometry.computeVertexNormals();
  }
  const tape = mat('#f2c9a0', 0.9);
  for (const r of [0.5, -0.5]) {
    const b = mesh(new RoundedBoxGeometry(0.05, 0.016, 0.002, 2, 0.001), tape, T.body, '반창고');
    b.position.set(-0.09, 0.05, T.d / 2 + 0.002 + (r < 0 ? 0.0006 : 0));
    b.rotation.z = r;
  }
  dotEyes(T.body, { x: 0.035, y: T.h * 0.58, z: T.d / 2 + 0.002, r: 0.012 });
  const br = brows(T.body, { x: 0.038, y: T.h * 0.58 + 0.024, z: T.d / 2 + 0.003, tilt: 0.6, len: 0.034 });
  const mark = angerMark();
  mark.position.set(0.1, T.h + 0.06, 0.02);
  T.body.add(mark);
  mark.visible = true;
  T.hinge.position.x = -T.w * 0.42; // 경첩이 왼쪽 끝만 남아 오른쪽이 덜렁
  T.lid.position.x = T.w * 0.42;
  const shots = [0, 1, 2, 3].map(() => {
    const h = new THREE.Group();
    T.body.add(h);
    h.scale.setScalar(0.38);
    h.add(makeStub().g);
    return h;
  });
  return {
    g: T.g, name: '찌그러진필통', desc: '화난 단계: 뚜껑 덜렁, 연필을 퉤퉤',
    update(t) {
      T.hinge.rotation.z = 0.3 + Math.sin(t * 7) * 0.1; // 덜렁덜렁 (오른쪽이 들림)
      T.hinge.rotation.x = -0.2 - Math.max(0, Math.sin(t * 5)) * 0.35;
      T.root.position.x = Math.sin(t * 40) * 0.0025; // 부들부들
      br.forEach((b) => (b.position.y = T.h * 0.58 + 0.024 + Math.sin(t * 9) * 0.002));
      mark.scale.setScalar(0.05 * angerPulse(t % 2, t));
      shots.forEach((h, i) => { // 하나씩 퉤! 포물선으로 날아감
        const u = (t * 0.9 + i * 0.25) % 1;
        const a = i * 1.6 + 0.4;
        h.position.set(Math.cos(a) * u * 0.25, T.h + u * 0.22 - u * u * 0.26, 0.02 + Math.sin(a) * u * 0.25);
        h.rotation.set(u * 9, 0, u * 7);
        h.visible = u < 0.95;
      });
    },
  };
});

// 6. 깡통필통: 둥근 통 필통. 연필이 머리카락처럼 삐죽, 뚜껑 모자가 퐁 뜨고 옆으로 누워 데굴데굴 돌진
pilbox.push(() => {
  const g = new THREE.Group(), root = new THREE.Group(), tip = new THREE.Group();
  g.add(root); root.add(tip);
  const Rr = 0.07, H = 0.17;
  const can = new THREE.Group();
  tip.add(can);
  const canTex = canvasTexture('pilboxCan', 512, 128, (c, w, h) => {
    c.fillStyle = '#f5c623'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#ff8a3d' : '#fff4dc'; c.beginPath(); c.arc(16 + i * 32, 64, 9, 0, PI * 2); c.fill(); }
  });
  mesh(new THREE.CylinderGeometry(Rr, Rr, H, 36).translate(0, H / 2, 0), new THREE.MeshStandardMaterial({ map: canTex, roughness: 0.35, metalness: 0.2 }), can, '몸');
  mesh(new THREE.TorusGeometry(Rr, 0.004, 8, 36).rotateX(PI / 2).translate(0, H, 0), mat('#c9ccd3', 0.3), can, '테');
  mesh(new THREE.CircleGeometry(Rr - 0.004, 32).rotateX(-PI / 2).translate(0, H - 0.002, 0), mat('#3a2f2a', 0.95), can, '속');
  const cap = new THREE.Group();
  cap.position.y = H;
  can.add(cap);
  mesh(new THREE.CylinderGeometry(Rr + 0.006, Rr + 0.006, 0.026, 36).translate(0, 0.013, 0), mat('#3d8fe0', 0.35), cap, '뚜껑');
  mesh(ball(0.012, 14).translate(0, 0.03, 0), mat('#e8443a', 0.5), cap, '꼭지');
  const hair = new THREE.Group(); // 뚜껑이 뜨면 드러나는 삐죽삐죽 연필 머리
  hair.position.y = H - 0.05;
  can.add(hair);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2, rr = i ? Rr * 0.55 : 0;
    const p = new THREE.Group();
    p.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr);
    if (i) p.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    hair.add(p);
    const col = ['#e8443a', '#ffd23f', '#5cc65a', '#3d8fe0', '#8c5be0', '#ff8a3d'][i % 6];
    mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 6).translate(0, 0.035, 0), mat(col, 0.6), p, '연필');
    mesh(new THREE.ConeGeometry(0.006, 0.014, 6).translate(0, 0.077, 0), mat('#f3d2a2', 0.9), p, '연필');
  }
  dotEyes(can, { x: 0.025, y: H * 0.6, z: Rr - 0.003, r: 0.011 });
  brows(can, { x: 0.026, y: H * 0.6 + 0.022, z: Rr - 0.001, tilt: 0.3, len: 0.026 });
  smallMouth(can, { y: H * 0.45, z: Rr - 0.001, r: 0.008, frown: true });
  return {
    g, name: '깡통필통', desc: '뚜껑 모자 퐁 · 데굴데굴 굴러 돌진',
    update(t) {
      const c = t % 4.2;
      const pop = Math.max(0, Math.sin(clamp01((c - 0.2) / 0.9) * PI)); // 모자 퐁 → 연필 머리 삐죽
      cap.position.y = H + pop * 0.07;
      cap.rotation.y = pop * 3;
      hair.position.y = H - 0.05 + pop * 0.035;
      const lie = pbSmooth(clamp01((c - 1.4) / 0.3)) * (1 - pbSmooth(clamp01((c - 3.5) / 0.4))); // 옆으로 눕기
      const rollU = clamp01((c - 1.7) / 1.7);
      tip.rotation.z = lie * PI / 2; // 바닥에서 옆으로 쓰러짐
      tip.position.y = lie * Rr;
      tip.position.x = lie * H / 2;
      can.rotation.y = lie > 0.99 ? -pbSmooth(rollU) * PI * 4 : 0; // 통째로 데굴데굴
      root.position.z = Math.sin(rollU * PI) * 0.18; // 앞으로 굴러갔다 돌아옴
    },
  };
});

// ── 철필통대장 모션 시안 (monsters.html?set=chul): 게임과 같은 몸·동작(monsters/chul.js)을 하나씩 반복 ──
const chul = CHUL_MOTIONS.map((m) => () => {
  const P = makeChulBody();
  return { g: P.g, name: m.name, desc: m.desc, update(t) { P.reset(); m.fn(P, m.loop ? t : t % m.period); P.drawFace(); } };
});

// ── 애기곰 모션 시안 (monsters.html?set=aegom): 들판 던전 보스. 게임에 쓸 몸·동작(monsters/aegom.js)을 하나씩 반복 ──
const aegom = AEGOM_MOTIONS.map((m) => () => {
  const P = makeAegomBody({ line: AEGOM_LINE / AEGOM_BABY }); // 애기곰 크기로 줄여도 윤곽선 굵기는 그대로
  return { g: P.g, name: m.name, desc: m.desc, update(t) { P.reset(); m.fn(P, m.loop ? t : t % m.period); P.drawFace(); } };
});

// ── 애기곰 꿀단지 시안 (monsters.html?set=aegomPot): 꿀단지 모양 고르기. 곰이 서 있고 옆 땅에 꿀단지 ──
const aegomPot = POT_STYLES.map((st) => () => {
  const P = makeAegomBody({ line: AEGOM_LINE / AEGOM_BABY, potStyle: st.key });
  return { g: P.g, name: st.name, desc: st.desc, update(t) { P.reset(); P.potGround(0.06, 0.2); P.pot.rotation.y = -0.4; P.blink(t % 3.2 > 3.05 ? 1 : 0); P.drawFace(); } };
});
// ── 짹짹이 어울림 시안 (monsters.html?set=jjaekWith): 들판 입구의 하찮은 참새가 다른 몬스터들과 어울리는 합동 모션 ──
// 날개콩 귀찮게 하기 · 하악냥 따돌리기 · 반쪽이 파먹기 · 깍깍이에게 쫓겨나기 · 끄레용이 갈색 칠해 주기 · 구구 타고 날기 · 똑딱이 꼭지 쿡쿡
const jjaekWith = [];
const jwLerp = THREE.MathUtils.lerp;
const jwYaw = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
// 짹짹이 땅에 서기 (자리·방향만, 발 딛기는 자세를 다 얹은 뒤 P.plant)
const jwStand = (P, x, z, yaw) => { jStand(P); P.fly.position.x = x; P.fly.position.z = z; P.fly.rotation.y = yaw; };
// 포르르 날기: 빠른 날갯짓, 발은 접음
const jwFly = (P, t, pos, yaw, speed = 32, amp = 1) => {
  P.flap(t, speed, amp, 0.15);
  P.fly.position.copy(pos);
  P.fly.rotation.y = yaw;
  P.body.rotation.x = 0.1;
  P.feet.forEach((f) => (f.rotation.x = 1.3));
};
// 짹! 부리 벌림 (rate 초마다 한 번)
const jwChirp = (P, c, rate = 0.22) => { const k = bump(((c % rate) + rate) % rate, 0, rate * 0.8); P.jaw.rotation.x = k * 0.6; P.head.rotation.x -= k * 0.25; return k; };
// 콕: k(0~1) 만큼 몸을 숙여 부리로 쪼기
const jwPeck = (P, k) => { P.body.rotation.x += k * 0.75; P.head.rotation.x += k * 0.5; P.tail.rotation.x += k * 0.4; };
// 콕콕 시각 목록에서 지금 쪼는 정도 (각 콕 0.18 초)
const jwPecks = (c, list) => list.reduce((m, p) => Math.max(m, bump(c, p - 0.08, p + 0.1)), 0);
// 짹짹이 크기 (선 자세): 높이·몸 반폭
const JW = (() => {
  const P = makeJjaek();
  jReset(P, 0); jStand(P); P.plant(0);
  P.g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(P.g);
  return { h: b.max.y, half: (b.max.x - b.min.x) / 2, front: b.max.z }; // front: 몸 가운데에서 부리 끝까지
})();
// 짹짹이 + 다른 몬스터 한 장면 틀: make(g) 가 상대를 만들어 돌려주고, fn(c, P, O, t, dt) 가 둘을 움직임
const jwDuo = (name, desc, T, make, fn) => jjaekWith.push(() => {
  const g = new THREE.Group();
  const O = make(g);
  const P = makeJjaek();
  g.add(P.g);
  let last = 0;
  return {
    g, name, desc,
    update(t) {
      const dt = Math.min(0.1, Math.max(0, t - last));
      last = t;
      jReset(P, t);
      fn(t % T, P, O, t, dt, g);
    },
  };
});

// ① 날개콩: 머리 위를 포르르 빙빙 돌며 정수리를 콕, 눈앞에서 짹짹 약 올림 → 날개콩이 쪼려 하면 휙 피하고 또 빙빙 → 날아감
jwDuo('날개콩 귀찮게 하기', '머리 위를 빙빙 돌며 정수리 콕, 눈앞에서 짹짹 → 날개콩이 쪼려 하면 휙 피하고 또 빙빙', 10, (g) => {
  const N = createNalgaekong();
  N.root.userData.smoothPose = true;
  g.add(N.root);
  N.play('idle');
  N.update(0.016);
  N.root.updateMatrixWorld(true);
  const b = new THREE.Box3(); // 보이는 몸만 잼 (숨어 있는 효과 부품까지 재면 키가 엉뚱하게 커짐)
  N.root.traverse((o) => { if (o.isMesh && o.visible && !o.userData.isOutline) { let v = true; o.traverseAncestors((a) => { if (!a.visible) v = false; }); if (v) b.expandByObject(o); } });
  return { N, top: b.max.y, yaw: 0, last: 0 };
}, (c, P, O, t, dt) => {
  const { N } = O, pc = O.last;
  O.last = c;
  const at = (x) => (pc < x && c >= x) || (c < pc && x <= c);
  // 날개콩
  if (at(0.02)) N.play('idle');
  if (at(1.4)) N.play('notice');
  if (at(2.65) || at(3.75)) N.play('hit'); // 정수리를 콕 맞음
  if (at(4.4)) N.play('angry');
  if (at(5.3)) N.play('attack'); // 쪼려다 허탕
  if (at(6.4)) N.play('flutter'); // 잡으려고 파닥파닥 (1cm 밖에 못 뜸)
  if (at(7.8)) N.play('angry');
  if (at(9.0)) N.play('idle');
  N.update(dt);
  // 짹짹이 자리
  const R = 0.075, Y = O.top + 0.016, W = 2.3; // 빙빙 도는 반지름·높이·빠르기
  const orbit = (a, y = Y) => new THREE.Vector3(Math.sin(a) * R, y + Math.sin(a * 2.5) * 0.006, Math.cos(a) * R);
  const FROM = new THREE.Vector3(-0.45, 0.28, 0.2), AWAY = new THREE.Vector3(0.5, 0.34, -0.3);
  const FRONT = new THREE.Vector3(0, O.top - 0.01, 0.075); // 날개콩 눈앞
  let pos, yaw, speed = 32, peck = 0;
  const a1 = W * (c - 1.2), a2 = W * 1.3 * (c - 6.0) + 2.2; // 첫 바퀴, 피한 뒤 더 빠른 바퀴
  if (c < 1.2) { const k = gease(gseg(c, 0, 1.2)); pos = FROM.clone().lerp(orbit(0), k); yaw = jwYaw(FROM, orbit(0)); P.fly.scale.setScalar(gease(gseg(c, 0, 0.2))); }
  else if (c < 4.2) { // 빙빙 + 정수리 콕 두 번
    const dive = bump(c, 2.45, 2.85) + bump(c, 3.55, 3.95);
    pos = orbit(a1, jwLerp(Y, O.top + 0.004, dive));
    pos.x *= 1 - dive * 0.7; pos.z *= 1 - dive * 0.7; // 콕 할 땐 머리 가운데로
    yaw = a1 + PI / 2;
    peck = jwPecks(c, [2.65, 3.75]);
  } else if (c < 5.4) { // 눈앞에서 둥실 짹짹
    const k = gease(gseg(c, 4.2, 4.6));
    pos = orbit(W * 3).lerp(FRONT, k);
    yaw = jwLerp(W * 3 + PI / 2, PI, k);
    speed = 26;
  } else if (c < 6.0) { // 쪼려는 순간 휙 위로 피함
    const k = gease(gseg(c, 5.35, 5.6));
    pos = FRONT.clone().lerp(orbit(2.2, Y + 0.05), gease(gseg(c, 5.35, 6.0)));
    pos.y += k * 0.02 * (1 - gseg(c, 5.6, 6.0));
    yaw = PI + gease(gseg(c, 5.6, 6.0)) * (2.2 + PI / 2 - PI);
    speed = 40;
  } else if (c < 8.3) { pos = orbit(a2); yaw = a2 + PI / 2; }
  else { const k = gease(gseg(c, 8.3, 9.6)); const s = orbit(W * 1.3 * 2.3 + 2.2); pos = s.lerp(AWAY, k); yaw = jwYaw(s, AWAY); P.fly.scale.setScalar(1 - gease(gseg(c, 9.4, 9.7))); }
  jwFly(P, t, pos, yaw, speed);
  P.g.visible = c < 9.7;
  if (c >= 4.4 && c < 5.35) jwChirp(P, c, 0.2); // 짹짹 약 올림
  if (c >= 6.6 && c < 8.3) jwChirp(P, c, 0.35);
  P.body.rotation.x += peck * 0.9; P.head.rotation.x += peck * 0.6;
  // 날개콩은 짹짹이 쪽을 따라 고개(몸)를 돌림
  const want = Math.atan2(P.fly.position.x, P.fly.position.z);
  let d = want - O.yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  O.yaw += d * Math.min(1, dt * 5);
  N.root.rotation.y = O.yaw;
});

// ② 하악냥: 발견! → 다다닥 쫓아오지만, 짹짹이는 잡히기 직전마다 포르르 저만치 → 하악냥은 지쳐 실망, 짹짹이는 돌아보며 짹짹
{
  const RUN = haakFn('달리기'), RUN_P = HAAK_MOTIONS.find((m) => m.name === '달리기').period;
  const FOUND = haakFn('발견'), IDLE = haakFn('대기'), TIRED = haakFn('실망');
  const R = 0.34, A0 = -1.0, WH = 1.9; // 원을 따라 쫓음: 반지름, 처음 자리(각), 하악냥 빠르기(각/초)
  const DASH = [1.9, 3.3, 4.7, 6.1, 7.5], DA = 2.6; // 짹짹이가 포르르 내빼는 시각과 거리(각)
  const ring = (a, y = 0) => new THREE.Vector3(Math.sin(a) * R, y, Math.cos(a) * R);
  const tangent = (a) => Math.atan2(Math.cos(a), -Math.sin(a));
  jwDuo('하악냥 따돌리기', '다다닥 쫓아오지만 잡히기 직전마다 포르르 저만치 → 하악냥은 지쳐 실망', 12, (g) => {
    const H = makeHaak();
    H.g.name = '하악냥';
    H.g.userData.haak = H;
    H.g.scale.setScalar(1.6);
    g.add(H.g);
    return H;
  }, (c, P, H, t) => {
    // 하악냥
    H.reset();
    const run = gseg(c, 1.8, 8.5) > 0 && c < 8.5;
    const ah = A0 + WH * (Math.min(Math.max(c, 1.8), 8.5) - 1.8);
    H.g.position.copy(ring(ah));
    H.g.rotation.y = tangent(ah);
    if (c < 0.6) IDLE(c, H, t);
    else if (c < 1.8) { H.g.rotation.y = tangent(ah) + 0.6 * (1 - gseg(c, 1.4, 1.8)); FOUND(c - 0.6, H, t); }
    else if (run) RUN((c - 1.8) % RUN_P, H, t);
    else TIRED(c - 8.5, H, t);
    H.ground();
    H.whiskers(t);
    // 짹짹이: 쉬는 동안엔 돌아보며 꽁지 까딱, 하악냥이 코앞이면 포르르 내뺌
    const as = A0 + 0.5 + DASH.reduce((s, d) => s + DA * gease(gseg(c, d, d + 0.38)), 0);
    const dash = DASH.reduce((m, d) => Math.max(m, bump(c, d - 0.02, d + 0.4)), 0);
    const p = ring(as);
    if (dash > 0.01) { // 낮게 포르르 (다리 접고 쌩)
      p.y = STAND_Y + dash * 0.03;
      jwFly(P, t, p, tangent(as), 40);
      P.body.rotation.x = 0.25;
    } else {
      jwStand(P, p.x, p.z, tangent(as));
      const back = gease(gseg(c % 1.4, 0.2, 0.5)); // 쉴 때마다 하악냥 쪽을 휙 돌아봄
      P.head.rotation.y = (c > 1.0 ? 1.2 : 0) * back;
      P.tail.rotation.x += Math.max(0, Math.sin(t * 9)) * 0.35;
      if (c < 1.8) jwPeck(P, Math.max(0, Math.sin(c * PI * 3.2)) * (1 - gseg(c, 0.9, 1.2))); // 처음엔 모이 콕콕
      if (c > 8.6) { P.fly.rotation.y = tangent(as) + PI * gease(gseg(c, 8.6, 9.0)); P.head.rotation.y = 0; jwChirp(P, c, 0.24); } // 돌아서서 짹짹 약 올림
      P.plant(0);
    }
  });
}

// ③ 반쪽이: 지우개 맨살 쪽 귀퉁이를 콕콕 파먹음(가루 폴폴) → 반쪽이가 간질간질하다 알아채고 화들짝! → 허둥지둥 도망
//    → 짹짹이는 몇 발짝 쫓다가 떨어진 지우개 가루를 콕콕 주워 먹음
{
  const PK = [1.35, 1.65, 1.95, 2.35, 2.65];
  jwDuo('반쪽이 파먹기', '지우개 귀퉁이를 콕콕 파먹음 → 반쪽이 화들짝! 허둥지둥 도망 → 떨어진 가루 콕콕', 9, (g) => {
    const B = makeBanjjok();
    g.add(B.g);
    // 지우개 가루: 콕 할 때마다 하나씩 톡 떨어져 바닥에 남았다가, 짹짹이가 하나씩 주워 먹음
    const crumbs = PK.map((_, i) => {
      const m = mesh(new RoundedBoxGeometry(0.006, 0.0045, 0.0055, 1, 0.0015), RUBBER('#f4f1ea'), g, '가루');
      m.userData.land = new THREE.Vector3(0.05 + (i % 3) * 0.008 - 0.004, 0.00225, (i - 2) * 0.007);
      return m;
    });
    return { B, crumbs };
  }, (c, P, O, t) => {
    const { B, crumbs } = O;
    B.reset();
    const END = B.W / 2; // 맨살 쪽 귀퉁이 x
    // 반쪽이: 간질간질(눈 가늘게) → 알아챔(눈 동그랗게, 돌아봄) → 화들짝 폴짝 → 허둥지둥 도망 → 사라졌다 다시
    const tickle = gseg(c, 1.3, 2.3) * (1 - gseg(c, 2.3, 2.5));
    const look = gease(gseg(c, 2.5, 2.75));
    const jump = bump(c, 2.95, 3.4), squash = bump(c, 2.8, 2.98);
    const flee = gseg(c, 3.45, 6.2);
    B.eye(1 + look * 0.4 + jump * 0.2, (1 - tickle * 0.55) * (1 + look * 0.4 + jump * 0.2));
    B.body.rotation.z = Math.sin(t * 30) * 0.03 * tickle; // 간질간질 부르르
    B.move.rotation.y = look * 0.5 * (1 - gease(gseg(c, 3.35, 3.6))) - gease(gseg(c, 3.35, 3.6)) * PI / 2; // 짹짹이 쪽 → 반대로 휙
    B.body.scale.set(1 + squash * 0.12, 1 - squash * 0.2 + jump * 0.08, 1 + squash * 0.12);
    B.move.position.y = jump * 0.045;
    B.mouth.scale.setScalar(1 + (look + jump) * 0.4);
    if (flee > 0) { // 허둥지둥: 콩콩 뛰며 기우뚱
      const hop = Math.abs(Math.sin(t * 16));
      B.move.position.x = -flee * 0.42;
      B.move.position.y += hop * 0.01;
      B.body.rotation.x = Math.sin(t * 16) * 0.12;
      B.body.rotation.z = Math.sin(t * 8) * 0.1;
    }
    const gone = c > 6.2 && c < 8.6;
    B.g.visible = !gone;
    B.g.scale.setScalar(c >= 8.6 ? gease(gseg(c, 8.6, 8.9)) : 1 - gease(gseg(c, 5.9, 6.2)));
    // 지우개 가루
    crumbs.forEach((m, i) => {
      const born = PK[i] + 0.05, eaten = 5.9 + i * 0.45;
      const k = gseg(c, born, born + 0.35);
      m.visible = c > born && c < eaten;
      m.position.set(jwLerp(END, m.userData.land.x, k), jwLerp(0.03, m.userData.land.y, k * k) + Math.sin(k * PI) * 0.012, jwLerp(0, m.userData.land.z, k));
      m.rotation.set(k * 5 + i, k * 3, 0);
    });
    // 짹짹이
    const SPOT = new THREE.Vector3(END + JW.front + 0.001, 0, 0); // 부리 끝이 귀퉁이에 닿는 자리
    if (c < 1.1) { // 콩콩 다가옴
      const k = gseg(c, 0, 1.1), hop = Math.sin(((k * 4) % 1) * PI);
      jwStand(P, jwLerp(0.22, SPOT.x, k), jwLerp(0.04, 0, k), -PI / 2);
      P.feet.forEach((f) => (f.rotation.x = hop * 0.8));
      P.plant(0);
      P.fly.position.y += hop * 0.014;
      P.fly.scale.setScalar(gease(gseg(c, 0, 0.2)));
    } else if (c < 3.5) { // 콕콕 파먹기 → 반쪽이가 뛰자 움찔
      jwStand(P, SPOT.x, 0, -PI / 2);
      jwPeck(P, jwPecks(c, PK));
      P.head.position.z += jwPecks(c, PK) * 0.004;
      const flinch = bump(c, 2.95, 3.4);
      P.fly.position.x += flinch * 0.012;
      P.body.rotation.x -= flinch * 0.3;
      P.plant(0);
      P.fly.position.y += flinch * 0.01;
    } else if (c < 5.6) { // 몇 발짝 쫓다가 멈춰서 갸웃, 짹
      const k = gseg(c, 3.6, 4.6), hop = c < 4.6 ? Math.sin(((k * 4) % 1) * PI) : 0;
      jwStand(P, jwLerp(SPOT.x, SPOT.x - 0.11, gease(k)), 0, -PI / 2);
      P.feet.forEach((f) => (f.rotation.x = hop * 0.8));
      P.head.rotation.z = bump(c, 4.7, 5.3) * 0.35;
      if (c > 5.1) jwChirp(P, c, 0.25);
      P.plant(0);
      P.fly.position.y += hop * 0.012;
    } else { // 돌아와서 떨어진 가루를 하나씩 콕콕 주워 먹음
      const k = gease(gseg(c, 5.6, 5.95));
      jwStand(P, jwLerp(SPOT.x - 0.11, SPOT.x + 0.02, k), 0.0, jwLerp(-PI / 2, PI / 2, k));
      const eat = crumbs.reduce((m, _, i) => Math.max(m, bump(c, 5.75 + i * 0.45, 5.95 + i * 0.45)), 0);
      jwPeck(P, eat);
      P.tail.rotation.x += Math.max(0, Math.sin(t * 9)) * 0.3;
      P.plant(0);
      P.fly.scale.setScalar(1 - gease(gseg(c, 8.6, 8.95)));
    }
  });
}

// ④ 깍깍이: 깍깍이 구역에 콩콩 들어와 모이 콕콕 → 깍깍이가 홱 돌아보고 성질 → 날아와 쫓아냄 (짹짹이는 화들짝 포르르)
//    → 꽁지 뒤까지 쫓아가 깍깍 → 돌아와 가슴 쭉 으스댐
{
  const T = 8;
  const HOME = new THREE.Vector3(-0.05, STAND_Y, 0);
  const GO = new THREE.Vector3(0.8, 0.35, -0.32); // 짹짹이가 도망가는 하늘
  const LEAVE = 3.35, GP0 = new THREE.Vector3(0.12, 0, 0.02);
  const away = new THREE.Vector3().subVectors(GO, GP0).normalize();
  const flee = (c, out) => out.lerpVectors(GP0, GO, 1 - (1 - gseg(c, LEAVE + 0.08, 5.2)) ** 2);
  const CHASE = flee(4.3, new THREE.Vector3()).addScaledVector(away, -0.14);
  CHASE.y -= 0.02;
  const kp = new THREE.Vector3(), sp = new THREE.Vector3();
  jwDuo('깍깍이에게 쫓겨나기', '깍깍이 구역에서 모이 콕콕 → 깍깍이가 성질내며 날아와 쫓아냄 → 돌아와 으스댐', T, (g) => {
    const K = makeKkakkak();
    g.add(K.g);
    return K;
  }, (c, P, K, t) => {
    // 짹짹이
    P.g.visible = c < 5.2;
    if (c < LEAVE) {
      const walk = gseg(c, 0, 1.6);
      const x = jwLerp(0.4, GP0.x, gease(walk)), hop = c < 1.6 ? Math.sin(((walk * 6) % 1) * PI) : 0;
      jwStand(P, x, GP0.z, -PI / 2);
      P.fly.scale.setScalar(gease(gseg(c, 0, 0.25)));
      P.feet.forEach((f) => (f.rotation.x = hop * 0.8));
      if (c > 1.7) jwPeck(P, Math.max(0, Math.sin((c - 1.7) * PI * 4)) * (1 - gease(gseg(c, 2.75, 2.9))));
      const scared = gease(gseg(c, 2.85, 3.0));
      P.head.rotation.y = -0.7 * scared; // 깍깍이 쪽을 돌아봄
      P.body.rotation.x -= 0.2 * scared;
      P.body.scale.multiplyScalar(1 - 0.08 * scared); // 움츠림
      P.plant(0);
      P.fly.position.y += hop * 0.012;
    } else { // 화들짝 포르르 도망
      flee(c, sp);
      jwFly(P, t, sp, jwYaw(GP0, GO), 44);
      P.fly.position.y += bump(c, LEAVE, LEAVE + 0.2) * 0.015;
      P.fly.scale.setScalar(1 - gease(gseg(c, 4.9, 5.2)));
      P.body.rotation.x = 0.25;
    }
    // 깍깍이 (구구 쫓아내기와 같은 흐름)
    kReset(K, t);
    const notice = gease(gseg(c, 2.3, 2.45));
    const rage = gease(gseg(c, 2.55, 2.75)) * (1 - gease(gseg(c, 3.15, 3.3)));
    if (c < 3.2 || c >= 6.4) {
      const back = c >= 6.4;
      const f = back ? gease(gseg(c, 6.4, 6.7)) : 1;
      if (f < 1) K.flap(t, 16, 1.0 * (1 - f), 0.35 * (1 - f));
      kStand(K, back ? f : 1 - rage * 0.6);
      K.fly.position.x = HOME.x;
      K.fly.rotation.y = back ? PI / 2 : jwLerp(1.0, PI / 2, notice);
      K.tail.rotation.x = Math.max(0, Math.sin(t * 7)) * 0.3 * (1 - rage);
      K.head.rotation.y = back ? 0 : (c < 1.2 ? 0.5 : -0.5) * (1 - notice);
      K.wings.forEach(([w, s]) => (w.rotation.z += s * rage * (0.3 + Math.sin(t * 40) * 0.06)));
      K.body.rotation.x += rage * 0.3;
      K.head.rotation.x = -rage * 0.25;
      K.tailFan = rage;
      K.tail.rotation.x += rage * 0.5;
      K.jaw.rotation.x = Math.abs(Math.sin(c * 15)) * rage * 0.55;
      K.fly.position.x += Math.sin(t * 45) * 0.001 * rage;
      if (back) {
        K.body.rotation.x = jwLerp(-0.6, 0.05, f);
        K.feet.forEach((fo) => (fo.rotation.x = -0.3 * (1 - f)));
        const brag = gease(gseg(c, 6.7, 6.9)) * (1 - gease(gseg(c, 7.6, 7.9)));
        const ha = Math.abs(Math.sin(c * 13)) * gease(gseg(c, 6.9, 7.0)) * (1 - gease(gseg(c, 7.3, 7.45)));
        K.body.rotation.x -= brag * 0.3 + ha * 0.08;
        K.head.rotation.x -= brag * 0.2;
        K.jaw.rotation.x = ha * 0.55;
        K.fly.rotation.y = jwLerp(PI / 2, 1.0, gease(gseg(c, 7.5, 8.0)));
      }
      K.plant(0);
    } else if (c < 5.0) {
      const open = gease(gseg(c, 3.2, 3.35));
      const k = gease(gseg(c, 3.25, 4.3));
      flee(Math.min(c, 4.3), kp).addScaledVector(away, -0.14);
      kp.y -= 0.02;
      K.fly.position.lerpVectors(HOME, kp, k);
      K.fly.rotation.y = jwLerp(PI / 2, Math.atan2(away.x, away.z), gease(gseg(c, 3.25, 3.6)));
      K.flap(kPhase(t, T, (x) => 26 - 10 * gseg(x, 4.2, 4.6)), 1, open, 0.25 * open);
      K.foldWings(1 - open);
      K.body.rotation.x = 0.3 * k * (1 - gseg(c, 4.3, 4.6));
      K.jaw.rotation.x = Math.abs(Math.sin(c * 14)) * bump(c, 4.3, 5.0) * 0.55; // 멈춰서 깍깍
      K.feet.forEach((f) => (f.rotation.x = jwLerp(0, 1.3, k)));
      if (c < 3.4) K.plant(0);
    } else {
      const k = gease(gseg(c, 5.0, 6.1));
      K.fly.position.lerpVectors(CHASE, HOME, k);
      K.fly.position.y += Math.sin(k * PI) * 0.03;
      K.fly.rotation.y = jwLerp(Math.atan2(away.x, away.z), -PI / 2 + 0.2, gease(gseg(c, 5.0, 5.3)));
      K.fly.rotation.y = jwLerp(K.fly.rotation.y, PI / 2, gease(gseg(c, 5.9, 6.35)));
      K.flap(t, 16, 1.0, 0.25 + 0.1 * gseg(c, 5.9, 6.4));
      K.body.rotation.x = jwLerp(0.15, -0.6, gease(gseg(c, 5.9, 6.3)));
      K.tailFan = gease(gseg(c, 5.9, 6.3));
      K.feet.forEach((f) => (f.rotation.x = jwLerp(1.3, -0.3, gseg(c, 5.7, 6.2))));
      if (c > 6.1) K.plant(0, gseg(c, 6.1, 6.4));
    }
    K.glare(rage > 0.3 ? 0.6 : 0.45);
    K.angry(t, c > 2.5 && c < 5.0 ? 1 : 0);
  });
}

// ⑤ 끄레용: 살금살금 다가와 기울여서 짹짹이 흰 배를 갈색으로 박박 칠해 줌 → 짹짹이는 처음엔 갸웃, 칠할수록 좋아서 몸 부풀리고
//    다 칠하면 콩콩 뛰며 짹짹, 제 배를 내려다보며 뿌듯 / 끄레용도 뿌듯해서 볼 빨개짐
{
  const S0 = new THREE.Vector3(0.05, 0, 0); // 짹짹이 자리
  const A = 1.32, L = 0.098; // 끄레용이 기울 각도(크게 눕혀야 작은 짹짹이 배에 닿음)와 끝까지 길이
  const LEAN_AT = new THREE.Vector3(S0.x - JW.half * 0.8 - L * Math.sin(A), 0, 0);
  const FROM = new THREE.Vector3(-0.26, 0, 0.05);
  jwDuo('끄레용이 갈색 칠해 주기', '흰 배를 갈색으로 박박 칠해 줌 → 짹짹이는 좋아서 몸 부풀리고 콩콩 짹짹', 9.5, (g) => {
    const J = makeJooljool();
    g.add(J.g);
    return { J, paint: null };
  }, (c, P, O, t) => {
    const { J } = O;
    // 칠: 짹짹이 몸에 씌운 갈색 껍질을 칠한 만큼 위에서부터 한 줄씩 드러냄 (처음 한 번 만듦)
    if (!O.paint) {
      const tex = canvasTexture('jjaekPaint', 128, 128, (g2, w, h) => {
        let s = 11;
        const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
        g2.lineCap = 'round';
        for (let i = 0; i < 110; i++) { // 비스듬히 박박 칠한 결
          g2.strokeStyle = `rgba(${120 + r() * 30 | 0},${72 + r() * 20 | 0},${38 + r() * 14 | 0},${0.7 + r() * 0.3})`;
          g2.lineWidth = 5 + r() * 7;
          const x = r() * w * 1.4 - w * 0.2, y = r() * h;
          g2.beginPath(); g2.moveTo(x, y); g2.lineTo(x + 30 + r() * 20, y - 12 - r() * 10); g2.stroke();
        }
        g2.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 700; i++) { g2.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.4})`; g2.fillRect(r() * w, r() * h, 1 + r(), 1); }
      });
      const ink = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
      const COLS = 24, ROWS = 12;
      // 짹짹이 몸 겉면에 딱 붙는 칠 껍질: 몸 가운데에서 바깥으로 쏜 빛이 겉면에 닿는 자리마다 점을 찍음 (목을 넓힌 몸이라 공 조각은 몸속에 묻힘)
      // 끄레용 쪽 옆구리(-x)에서 앞가슴·배를 지나 반대쪽 앞까지, 가슴 아래에서 배 밑까지. 위 줄부터 차례로 드러나게 줄마다 묶음
      const skin = P.g.getObjectByName('몸');
      let top = P.g;
      while (top.parent) top = top.parent;
      top.updateMatrixWorld(true); // 장면 전체 자리·크기를 먼저 맞춤 (안 그러면 빛이 엉뚱한 데로 감)
      skin.skeleton.update();
      skin.computeBoundingSphere(); // 머리·목을 키운 뒤의 몸 크기로 (예전 크기면 빛이 몸을 빗나감)
      const side0 = skin.material.side;
      skin.material.side = THREE.DoubleSide;
      const ray = new THREE.Raycaster(), cW = P.body.localToWorld(new THREE.Vector3(0, 0.004, 0)), dW = new THREE.Vector3(), lift = new THREE.Vector3();
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= COLS; j++) {
        const th = 1.25 + (i / ROWS) * 1.4, ph = -0.35 + (j / COLS) * 2.75;
        dW.set(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)).transformDirection(P.body.matrixWorld);
        ray.set(cW, dW);
        const hit = ray.intersectObject(skin, false)[0];
        const p = hit ? hit.point.clone() : cW.clone().addScaledVector(dW, 0.02);
        p.add(lift.copy(dW).multiplyScalar(0.0006 * P.body.getWorldScale(new THREE.Vector3()).x)); // 겉면에서 살짝 띄움
        P.body.worldToLocal(p);
        pos.push(p.x, p.y, p.z);
        uv.push(j / COLS, 1 - i / ROWS);
      }
      skin.material.side = side0;
      for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
        const a = i * (COLS + 1) + j, b = a + COLS + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      ink.side = THREE.DoubleSide;
      const m = mesh(geo, ink, P.body, '색칠');
      m.castShadow = false;
      m.userData.noOutline = true;
      O.paint = { m, rows: ROWS, perRow: COLS * 6 };
    }
    const prog = clamp01((c - 1.7) / 3.0);
    O.paint.m.geometry.setDrawRange(0, Math.floor(prog * O.paint.rows) * O.paint.perRow);
    // 짹짹이: 끄레용 쪽을 보고 서 있음 → 칠할수록 좋아서 깃 부풀림 → 다 칠하면 콩콩 짹짹, 배를 내려다봄
    jwStand(P, S0.x, S0.z, 0.35);
    const like = clamp01((c - 2.2) / 1.5) * (1 - gseg(c, 8.6, 9.2));
    P.body.scale.multiplyScalar(1 + like * 0.08 + Math.sin(t * 12) * 0.01 * like);
    P.head.rotation.z = bump(c, 1.0, 1.9) * 0.4; // 처음엔 갸웃
    P.head.rotation.y = -0.5 * gseg(c, 1.6, 2.0) * (1 - gseg(c, 4.8, 5.1)); // 끄레용 쪽을 봄
    P.tail.rotation.x += Math.max(0, Math.sin(t * 10)) * 0.3 * like;
    let hop = 0;
    if (c > 5.2 && c < 7.2) { hop = Math.abs(Math.sin((c - 5.2) * PI * 2.5)); P.feet.forEach((f) => (f.rotation.x = hop * 0.8)); jwChirp(P, c, 0.2); }
    if (c > 7.3) { const look = bump(c, 7.3, 8.7); P.head.rotation.x += look * 0.7; P.body.rotation.x += look * 0.25; P.head.rotation.y = -0.4 * look; } // 제 배를 내려다보며 뿌듯
    P.plant(0);
    P.fly.position.y += hop * 0.016;
    // 끄레용: 살금살금 → 기울여 끝으로 박박 → 다시 서서 뿌듯
    J.reset();
    if (c < 1.3) {
      const k = c / 1.3, n = Math.min(2, Math.floor(k * 3)), f = k * 3 - n;
      const a = FROM.clone().lerp(LEAN_AT, n / 3), b = FROM.clone().lerp(LEAN_AT, (n + 1) / 3);
      hopTo(J, a, b, f, 0.01);
      J.root.rotation.y = PI / 4;
    } else {
      joolAt(J, LEAN_AT);
      let lean = 0;
      if (c < 1.7) lean = ease((c - 1.3) / 0.4) * A;
      else if (c < 4.7) { lean = A + Math.sin(t * 20) * 0.04; J.root.position.z = Math.sin(t * 6) * 0.01; }
      else if (c < 5.1) lean = (1 - ease((c - 4.7) / 0.4)) * A;
      J.tilt.rotation.z = -lean; // 짹짹이 쪽으로 눕힘
      J.root.position.y = Math.abs(Math.sin(lean)) * 0.024;
      if (c > 5.1) { J.root.rotation.y = -0.3; J.body.position.y = Math.abs(Math.sin(t * 10)) * 0.003; J.shy(0.8, false); } // 뿌듯
    }
    J.fit();
    J.g.visible = c < 9.3;
    P.g.visible = c < 9.3;
  });
}

// ⑥ 구구: 콩콩 다가가 구구 등에 폴짝 올라탐 → 구구가 돌아보더니 짝! 날아오름 → 짹짹이를 등에 태우고 한 바퀴 (짹짹이는 신나서 짹짹)
//    → 내려앉으면 폴짝 내려와 짹짹 고맙다
{
  const R = 0.24, HY = 0.2; // 한 바퀴 반지름·높이
  const loop = (th) => new THREE.Vector3(Math.sin(th) * R, 0, -R * (1 - Math.cos(th))); // 처음 자리에서 +x 쪽으로 출발해 한 바퀴
  const loopYaw = (th) => Math.atan2(Math.cos(th), -Math.sin(th)); // 원을 따라 앞으로
  const SEAT = new THREE.Vector3(0, 0.03, -0.008); // 구구 몸(body) 기준 등 위 앉는 자리
  const seatW = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler();
  jwDuo('구구 타고 날기', '구구 등에 폴짝 올라타면 구구가 태우고 한 바퀴 날아 줌 → 짹짹이는 신나서 짹짹', 11, (g) => {
    const G = makePigeon();
    G.g.userData.pigeon = G;
    g.add(G.g);
    return G;
  }, (c, P, G, t, dt, g) => {
    // 구구: 섰다가 → 돌아봄 → 짝! 날아올라 한 바퀴 → 내려앉음
    G.reset();
    const up = gease(gseg(c, 3.0, 3.6)), down = gease(gseg(c, 7.8, 8.5));
    const air = up * (1 - down);
    const th = PI * 2 * gease(gseg(c, 3.1, 8.3));
    const p = loop(th);
    G.fly.position.set(p.x, jwLerp(STAND_Y, HY, air) + Math.sin(t * 20) * 0.003 * air, p.z);
    G.fly.rotation.y = loopYaw(th);
    if (air < 0.02 && (c < 3.0 || c > 8.3)) {
      foldWings(G, 1);
      G.body.rotation.x = -0.12;
      const look = bump(c, 2.2, 3.0); // 등에 탄 짹짹이를 돌아봄
      G.head.rotation.y = 1.4 * look;
      if (c < 1.6) { const peck = Math.max(0, Math.sin(t * 8)); G.body.rotation.x += peck * 0.5; G.head.rotation.x = peck * 0.5; }
      G.plant(0);
    } else {
      const brake = bump(c, 7.9, 8.5);
      G.flap(t, 18 + brake * 8, 1.0, 0.22 + brake * 0.1);
      G.body.rotation.x = 0.08 - brake * 0.5;
      G.tail.scale.x = 1 + brake * 0.7;
      G.feet.forEach((f) => (f.rotation.x = brake > 0.1 ? 1.3 - brake * 1.6 : 1.3));
      G.body.rotation.z = -0.25 * Math.sin(gseg(c, 3.6, 7.8) * PI); // 원을 돌며 안쪽으로 기울임
      if (c > 8.2) G.plant(0, gseg(c, 8.2, 8.5));
    }
    gBlink(G, t);
    G.keepAbove(0);
    // 등 위 자리 (구구 몸 기울기 그대로)
    g.updateMatrixWorld(true);
    G.body.localToWorld(seatW.copy(SEAT));
    g.worldToLocal(seatW);
    G.body.getWorldQuaternion(q);
    g.getWorldQuaternion(q2);
    q.premultiply(q2.invert());
    // 짹짹이
    const ON0 = 1.45, ON1 = 1.9, OFF0 = 8.9, OFF1 = 9.4;
    const ground0 = new THREE.Vector3(-0.2, 0, 0.03), ground1 = new THREE.Vector3(0.0, 0, 0.1); // 내릴 땐 구구 옆으로 (머리 위로 넘지 않게)
    if (c < ON0 || c > OFF1) { // 땅: 콩콩 다가옴 / 내려와 짹짹
      const before = c < ON0;
      const k = before ? gseg(c, 0, 1.3) : 0, hop = before && c < 1.3 ? Math.sin(((k * 4) % 1) * PI) : 0;
      const at = before ? ground0.clone().lerp(new THREE.Vector3(-0.06, 0, 0.0), gease(k)) : ground1;
      jwStand(P, at.x, at.z, before ? PI / 2 : -0.6); // 내려와선 구구 쪽을 보며 짹짹
      P.feet.forEach((f) => (f.rotation.x = hop * 0.8));
      if (!before) { jwChirp(P, c, 0.24); P.tail.rotation.x += Math.max(0, Math.sin(t * 9)) * 0.3; }
      P.fly.scale.setScalar(before ? gease(gseg(c, 0, 0.25)) : 1 - gease(gseg(c, 10.6, 10.95)));
      P.plant(0);
      P.fly.position.y += hop * 0.012;
    } else if (c < ON1 || c > OFF0) { // 폴짝 올라탐 / 폴짝 내려옴
      const on = c < ON1;
      const k = on ? gease(gseg(c, ON0, ON1)) : gease(gseg(c, OFF0, OFF1));
      const a = on ? new THREE.Vector3(-0.06, STAND_Y, 0) : seatW.clone(), b = on ? seatW.clone() : ground1.clone().setY(STAND_Y);
      const pos = a.lerp(b, k);
      pos.y += Math.sin(k * PI) * 0.035;
      jwFly(P, t, pos, on ? PI / 2 : 0.3, 34, 0.9);
    } else { // 등 위: 발로 꼭 붙잡고, 날 땐 신나서 짹짹, 날개 살짝 펴 균형
      e.setFromQuaternion(q, 'YXZ');
      jStand(P);
      P.fly.position.copy(seatW);
      P.fly.rotation.set(e.x * 0.6, e.y, e.z * 0.6, 'YXZ');
      const flying = air > 0.3;
      if (flying) {
        jwChirp(P, c, 0.3);
        P.wings.forEach(([w]) => (w.visible = true));
        P.shells.forEach((m) => (m.visible = false));
        P.flap(t, 14, 0.35, 0.35); // 날개를 살짝 펴 파닥파닥 균형
        P.head.rotation.x -= 0.15;
        P.tail.rotation.x += Math.sin(t * 6) * 0.1;
      } else P.head.rotation.y = -0.5 * bump(c, 2.2, 3.0); // 돌아본 구구와 눈 맞춤
      P.plant(seatW.y);
    }
  });
}

// ⑦ 똑딱이: 포르르 날아와 똑딱이 머리 꼭지 위에 앉음 → 발밑의 꼭지를 쿡쿡 → 누를 때마다 똑! 딱! 심이 나왔다 들어갔다
//    → 똑딱이는 당황해서 땀 삐질, 휘청휘청 → 몸을 흔들자 짹짹이는 포르르 날아갔다 다시 앉아 쿡 → 결국 날아감
{
  const PK = [1.5, 1.95, 2.4, 2.75, 3.05, 3.3, 5.9, 6.3]; // 꼭지를 누르는 순간
  jwDuo('똑딱이 꼭지 쿡쿡', '머리 꼭지에 앉아 쿡쿡 → 누를 때마다 심이 똑! 딱! → 똑딱이 당황해서 땀 삐질', 8.5, (g) => {
    const D = makeTtok();
    g.add(D.g);
    return D;
  }, (c, P, D, t, dt, g) => {
    D.reset();
    // 똑딱이: 누를 때마다 꼭지가 눌리고 심이 번갈아 나왔다 들어감 → 당황: 땀, 울상, 휘청 → 흔들어 털어냄
    const press = PK.reduce((m, p) => Math.max(m, tap(c, p)), 0);
    const done = PK.filter((p) => c >= p), n = done.length; // 지금까지 누른 횟수 (홀수면 심이 나와 있음)
    const sw = n ? clamp01((c - done[n - 1]) / 0.06) : 1; // 마지막 똑! 뒤로 0.06초 만에 툭
    D.press(press);
    D.nib(n === 0 ? 0 : n % 2 ? sw : 1 - sw);
    const flustered = gseg(c, 2.3, 2.6) * (1 - gseg(c, 7.4, 7.8));
    if (flustered > 0) { D.sad(true); D.drip(t); }
    const shake = bump(c, 4.0, 4.9);
    D.lean(Math.sin(t * 7) * 0.05 * flustered + shake * Math.sin(t * 30) * 0.12, Math.sin(t * 5) * 0.06 * flustered + shake * Math.sin(t * 26) * 0.18);
    D.root.position.y = Math.max(D.root.position.y, press * 0.002 + bump(c, 1.5, 1.8) * 0.01); // 처음 똑! 에 화들짝
    // 꼭지 위 자리
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(D.knob);
    const top = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2);
    g.worldToLocal(top);
    const FROM = new THREE.Vector3(-0.4, 0.3, 0.2), AWAY = new THREE.Vector3(0.45, 0.35, -0.3);
    const perchedA = c >= 1.2 && c < 4.05, perchedB = c >= 5.6 && c < 6.8;
    if (perchedA || perchedB) { // 꼭지 위에 앉아 발밑을 쿡쿡
      jStand(P);
      P.fly.position.set(top.x, 0, top.z);
      P.fly.rotation.y = 0.3;
      const k = jwPecks(c, PK);
      P.body.rotation.x += k * 1.0; // 발밑이라 깊이 숙임
      P.head.rotation.x += k * 0.8;
      P.tail.rotation.x += k * 0.5;
      P.wings.forEach(([w]) => (w.visible = shake > 0.05));
      if (shake > 0.05) { P.shells.forEach((m) => (m.visible = false)); P.flap(t, 30, 0.6 * shake, 0.3); } // 흔들리면 날개로 버팀
      if (c > 3.5 && c < 4.0) jwChirp(P, c, 0.22);
      P.plant(top.y);
    } else {
      let pos, yaw;
      if (c < 1.2) { const k = gease(gseg(c, 0, 1.2)); pos = FROM.clone().lerp(top.clone().setY(top.y + STAND_Y + 0.004), k); yaw = jwYaw(FROM, top); P.fly.scale.setScalar(gease(gseg(c, 0, 0.2))); }
      else if (c < 5.6) { const k = bump(c, 4.05, 5.6); pos = top.clone().setY(top.y + STAND_Y + 0.004 + k * 0.06); pos.x += k * 0.03; yaw = 0.3; jwChirp(P, c, 0.3); } // 포르르 떴다가 다시 앉음
      else { const k = gease(gseg(c, 6.8, 8.2)); pos = top.clone().setY(top.y + STAND_Y + 0.004).lerp(AWAY, k); yaw = jwYaw(top, AWAY); P.fly.scale.setScalar(1 - gease(gseg(c, 8.0, 8.35))); }
      jwFly(P, t, pos, yaw, 34);
    }
  });
}

// ── 배치 ──
const SET =new URLSearchParams(location.search).get('set');
// 티라노 머리만 보기 (monsters.html?set=tyrannoHead): 몸통·팔다리·꼬리와 얼굴 부품(SHOW_FACE 빼고)을 숨기고 머리 덩어리(뒤통수·주둥이·아래턱)만 본다
const SHOW_FACE = ['eye', true]; // 머리만 보기에서도 붙여 보는 얼굴 부품 ('eye': 눈, true: 나머지 얼굴 부품 모두)
const tyrannoHeadRow = [() => {
  const g = new THREE.Group();
  const B = createRaidBoss(g, {});
  B.setState(0, 0, 0, 1, 1);
  B.update(0, null);
  const { neck } = B.body;
  const inHead = (o) => { for (let p = o; p; p = p.parent) if (p === neck) return true; return false; };
  B.root.traverse((o) => { if (o.isMesh && (!inHead(o) || (o.userData.face && !SHOW_FACE.includes(o.userData.face)))) o.visible = false; });
  return { g, name: '티라노 머리', desc: '형태만', update() {} };
}];
// 레이드 보스 티라노 (monsters.html?set=tyranno): 게임 속 크기 그대로 · 바닥 예고까지 (몸·동작은 monsters/raidboss.js)
// 패턴은 서버가 'raidAct' 로 알려 주는 것을 흉내 낸다: 쿵쿵 발구르기는 앞 10m 를 노리고, 깨물기·돌진은 보스 자리에서
const tyrannoRow = [['idle', '대기'], ['slam', RAID_PATTERNS.slam.name, 0, 10], ['sweep', RAID_PATTERNS.sweep.name, 0, 0], ['charge', RAID_PATTERNS.charge.name, 0, 0], ['tailspin', RAID_PATTERNS.tailspin.name, 0, 0], ['roar', RAID_PATTERNS.roar.name, 0, 0], ['rocks', RAID_PATTERNS.rocks.name, 0, 10], ['die', '쓰러짐']].map(([k, label, ax, az]) => () => {
  const g = new THREE.Group();
  const B = createRaidBoss(g, {});
  B.setState(0, 0, 0, 1, 1);
  const T = (RAID_PATTERNS[k]?.end ?? 2.4) + 1.2;
  let last = 0;
  return {
    g, name: '티라노', desc: label,
    update(t) {
      const dt = Math.min(0.1, Math.max(0, t - last));
      if (Math.floor(t / T) !== Math.floor(last / T) || !last) {
        if (RAID_PATTERNS[k]) B.act(k, ax, az, 0);
        else if (k === 'die') { B.setState(0, 0, 0, 1, 1); B.kill(); }
      }
      last = t;
      B.update(dt, null);
    },
  };
});

const SETS = {
  basic: { list: monsters, title: '쪼렙 몬스터 시안', link: '?' },
  stationery: { list: stationery, title: '필기도구 몬스터 시안', link: '?set=stationery' },
  field: { list: field, title: '들판 몬스터 시안', link: '?set=field' },
  school: { list: school, title: '학용품 몬스터 시안', link: '?set=school' },
  eraser: { list: eraser, title: '지우개 조각 몬스터 시안', link: '?set=eraser' },
  banjjok: { list: banjjok, title: '반쪽이 모션 시안', link: '?set=banjjok', cols: 4 }, // 동작이 잘 보이게 크게, 4마리씩 두 줄
  banjjokEyes: { list: banjjokEyes, title: '반쪽이 눈 시안', link: '?set=banjjokEyes', cols: 4 },
  cat: { list: cat, title: '고양이 몬스터 시안', link: '?set=cat', cols: 4 },
  haak: { list: haak, title: '하악냥 모션 시안', link: '?set=haak', cols: 4 },
  haakEyes: { list: haakEyes, title: '하악냥 눈 시안', link: '?set=haakEyes', cols: 4 },
  pigeon: { list: pigeon.map(pigeonLine), title: '비둘기 몬스터 시안', link: '?set=pigeon', cols: 4 },
  gugu: { list: gugu.map(pigeonLine), title: '구구 모션 시안', link: '?set=gugu', cols: 4 },
  guguWith: { list: guguWith.map(pigeonLine), title: '구구 어울림 시안', link: '?set=guguWith', dist: 6.5, lookY: 1.2 }, // 마을 나무가 실제 크기라 멀리서 올려다봄
  magpie: { list: magpie.map(pigeonLine), title: '까치 몬스터 시안', link: '?set=magpie', cols: 4 },
  kkakkak: { list: kkakkak.map(pigeonLine), title: '깍깍이 시안', link: '?set=kkakkak', cols: 5 },
  kkakkakLook: { list: kkakkakLook.map(pigeonLine), title: '깍깍이 체형 시안', link: '?set=kkakkakLook', cols: 4, spacing: 0.62, side: true, dist: 3.4 }, // 몸 비율이 잘 보이게 옆모습, 두 줄을 앞에서
  kkakkakWith: { list: kkakkakWith.map(pigeonLine), title: '깍깍이 어울림 시안', link: '?set=kkakkakWith', spacing: 1.3, dist: 7, lookY: 0.5 }, // 날개콩·구구가 멀리 도망가고 나무도 있어 넓게 (하나씩 크게 보려면 &only=이름)
  kkakkakGame: { list: kkakkakGame, title: '게임용 깍깍이 점검', link: '?set=kkakkakGame', cols: 6, side: true, dist: 3.4 },
  ttokWith: { list: ttokWith.map(pigeonLine), title: '똑딱이 어울림 시안', link: '?set=ttokWith', spacing: 0.8 },
  jooljoolWith: { list: jooljoolWith.map(pigeonLine), title: '끄레용 어울림 시안', link: '?set=jooljoolWith', spacing: 0.75 },
  jooljool: { list: jooljool, title: '끄레용 모션 시안', link: '?set=jooljool', cols: 4 },
  ttok: { list: ttok, title: '똑딱이 모션 시안', link: '?set=ttok', cols: 4 },
  crayon: { list: crayon, title: '크레파스 몬스터 시안', link: '?set=crayon', dist: 2.6 }, // 한 줄로 앞에서 봐야 얼굴·자세가 보임
  pilbox: { list: pilbox, title: '필통대장 시안', link: '?set=pilbox', cols: 3, scale: 2.4, spacing: 1.4, rowGap: 1.5, dist: 5 }, // 들판 필드보스 후보: 크게 두 줄
  chul: { list: chul, title: '철필통대장 모션 시안', link: '?set=chul', cols: 4, spacing: 1.0, rowGap: 1.25, dist: 5.2 }, // 보스라 크게 세 줄
  aegomPot: { list: aegomPot, title: '애기곰 꿀단지 시안', link: '?set=aegomPot', sizeK: AEGOM_BABY, cols: 3, spacing: 1.3, rowGap: 1.6, dist: 5 },
  aegom: { list: aegom, title: '애기곰 모션 시안', link: '?set=aegom', sizeK: AEGOM_BABY, cols: 5, spacing: 1.3, rowGap: 1.6, dist: 8, onlyFront: true, onlySpacing: 2.2 }, // &only 때는 앞모습으로 나란히 (몸 모양 보기) // 던전 보스: 키가 학생의 약 1.8배 (구르기·던지기가 앞으로 나가 넓게)
  guguHaak: { list: guguHaak.map(pigeonLine), title: '구구·하악냥 어울림 시안', link: '?set=guguHaak', spacing: 0.9 }, // 둘이 같이 뛰노는 자리가 넓어 띄워 놓음
  jjaek: { list: jjaek.map(pigeonLine), title: '짹짹이 시안', link: '?set=jjaek', cols: 5 },
  jjaekWith: { list: jjaekWith.map(pigeonLine), title: '짹짹이 어울림 시안', link: '?set=jjaekWith', cols: 4, scale: 1.3, spacing: 1.15, rowGap: 1.25, dist: 5.2 }, // 상대가 달리고 날아다녀 작게·넓게 두 줄 (하악냥이 쫓는 원이 옆 장면에 안 들어가게) (하나씩 크게 보려면 &only=이름)
  dotori: { list: forestRow(createDotori, DOTORI_MOTIONS, 'nibble'), title: '도토리 다람쥐 점검 시안', link: '?set=dotori', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 깊은 숲 몬스터 하나씩 점검: Lv20 도토리 다람쥐 동작 8개를 두 줄로 크게
  beoseot: { list: forestRow(createBeoseot, BEOSEOT_MOTIONS, 'spore'), title: '버섯 지우개 점검 시안', link: '?set=beoseot', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // Lv22 버섯 지우개
  gosum: { list: forestRow(createGosum, GOSUM_MOTIONS, 'curl'), title: '가시 고슴도치 점검 시안', link: '?set=gosum', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 깊은 숲 몬스터 하나씩 점검: Lv21 가시 고슴도치
  ikki: { list: forestRow(createIkki, IKKI_MOTIONS, 'measure'), title: '이끼 나무자 점검 시안', link: '?set=ikki', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // Lv26 이끼 나무자 (이끼 골짜기)
  gaeguri: { list: forestRow(createGaeguri, GAEGURI_MOTIONS, 'croak'), title: '개굴이 점검 시안', link: '?set=gaeguri', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // Lv27 개굴이 (이끼 골짜기)
  bueong: { list: forestRow(createBueong, BUEONG_MOTIONS, 'hoot', ['idle', 'walk', 'hoot', 'notice', 'angry', 'attack', 'soar', 'air', 'perch', 'hit', 'die']), title: '부엉이 점검 시안', link: '?set=bueong', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // Lv28 부엉이 (이끼 골짜기)
  bandi: { list: forestRow(createBandi, BANDI_MOTIONS, 'glow', ['idle', 'walk', 'glow', 'notice', 'angry', 'attack', 'skill', 'air', 'perch', 'hit', 'die']), title: '반딧불이 점검 시안', link: '?set=bandi', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // Lv33 반딧불이 (반딧불 숲속)
  saseum: { list: forestRow(createSaseum, SASEUM_MOTIONS, 'clack'), title: '큰 사슴벌레 점검 시안', link: '?set=saseum', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // Lv34 큰 사슴벌레 (반딧불 숲속)
  neukdae: { list: forestRow(createNeukdae, NEUKDAE_MOTIONS, 'howl'), title: '숲 늑대 점검 시안', link: '?set=neukdae', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // Lv35 숲 늑대 (반딧불 숲속)
  forest: { list: forest, title: '숲 어귀 몬스터 시안', link: '?set=forest', cols: 9, spacing: 0.5, rowGap: 0.9, dist: 4.4, onlyFront: true, onlySpacing: 0.6 }, // 도토리 다람쥐 · 가시 고슴도치 · 버섯 지우개 (한 줄에 한 종류)
  forestMoss: { list: forestMoss, title: '이끼 골짜기 몬스터 시안', link: '?set=forestMoss', cols: 9, spacing: 0.5, rowGap: 0.9, dist: 4.4, onlyFront: true, onlySpacing: 0.6 }, // 이끼 나무자 · 개굴이 · 부엉이
  mulgam: { list: forestRow(createMulgam, MULGAM_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'back', 'swing', 'spray', 'splat', 'stroke', 'strokeRage', 'spill', 'phase', 'hit', 'die']), title: '물감통 대장 점검 시안', link: '?set=mulgam', cols: 4, spacing: 1.6, rowGap: 1.9, dist: 6.5, onlyFront: true, onlySpacing: 2.0, real: 2.6 }, // 게임 속 실제 크기(forestboss.js size 2.6)로, 주민과 비교 // 깊은 숲 필드 보스
  udu: { list: forestRow(createUdu, UDU_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'dash', 'howl', 'tail', 'phase', 'hit', 'die']), title: '늑대 우두머리 점검 시안', link: '?set=udu', cols: 4, spacing: 1.6, rowGap: 1.9, dist: 6.5, onlyFront: true, onlySpacing: 2.0, real: 3.2 }, // 게임 속 실제 크기(forestboss.js size 3.2)로, 주민과 비교 // 깊은 숲 보스
  daram: { list: forestRow(createDaram, DARAM_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'splat', 'volley', 'volleyRage', 'dash', 'burrow', 'pop', 'dizzy', 'phase', 'hit', 'die']), title: '대왕 다람쥐 점검 시안', link: '?set=daram', cols: 4, spacing: 1.6, rowGap: 1.9, dist: 6.5, onlyFront: true, onlySpacing: 2.0, real: 2.4 }, // 게임 속 실제 크기(forestboss.js size 2.4)로, 주민과 비교 // 숲 던전 보스: 도토리 굴
  eomgom: { list: forestRow(createEomgom, EOMGOM_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'spray', 'quake', 'roar', 'splat', 'call', 'phase', 'hit', 'die']), title: '엄마곰 점검 시안', link: '?set=eomgom', cols: 4, spacing: 1.9, rowGap: 2.2, dist: 7.5, onlyFront: true, onlySpacing: 2.3, real: 2.8 }, // 게임 속 실제 크기(forestboss.js size 2.8)로, 주민과 비교 // 숲 던전 보스: 엄마곰의 굴
  forestBoss: { list: forestBoss, title: '깊은 숲 보스 시안', link: '?set=forestBoss', cols: 11, spacing: 0.5, rowGap: 0.9, dist: 5.2, onlyFront: true, onlySpacing: 0.6 }, // 물감통 대장 · 늑대 우두머리
  dogTricks: { list: dogTricks, title: '사냥개 몸짓·공격 시안', link: '?set=dogTricks', cols: 7, spacing: 0.5, rowGap: 0.9, dist: 4.4, onlyFront: true, onlySpacing: 0.6 },
  dog: { list: dogs, title: '사냥개 시안 (사냥꾼)', link: '?set=dog', cols: 8, spacing: 0.5, rowGap: 0.9, dist: 4.4, onlyFront: true, onlySpacing: 0.6 },
  somgeum: { list: forestRow(createSomgeum, SOMGEUM_MOTIONS, 'skate'), title: '소금쟁이 점검 시안', link: '?set=somgeum', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 갈대 어귀 Lv20
  ureong: { list: forestRow(createUreong, UREONG_MOTIONS, 'hide'), title: '우렁이 점검 시안', link: '?set=ureong', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 갈대 어귀 Lv21
  mulpul: { list: forestRow(createMulpul, MULPUL_MOTIONS, 'squeeze'), title: '물풀이 점검 시안', link: '?set=mulpul', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 갈대 어귀 Lv22
  gamul: { list: forestRow(createGamul, GAMUL_MOTIONS, 'dive'), title: '가물치 점검 시안', link: '?set=gamul', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 버들 웅덩이 Lv26
  waegari: { list: forestRow(createWaegari, WAEGARI_MOTIONS, 'fish', ['idle', 'walk', 'fish', 'notice', 'angry', 'attack', 'skill', 'air', 'perch', 'hit', 'die']), title: '왜가리 점검 시안', link: '?set=waegari', cols: 4, spacing: 0.8, rowGap: 1.2, dist: 3.8, onlyFront: true, onlySpacing: 0.7 }, // 버들 웅덩이 Lv27
  meok: { list: forestRow(createMeok, MEOK_MOTIONS, 'grind'), title: '먹물 벼루 점검 시안', link: '?set=meok', cols: 4, spacing: 0.6, rowGap: 0.8, dist: 2.6, onlyFront: true, onlySpacing: 0.6 }, // 버들 웅덩이 Lv28
  jangeo: { list: forestRow(createJangeo, JANGEO_MOTIONS, 'zap'), title: '찌릿 장어 점검 시안', link: '?set=jangeo', cols: 4, spacing: 0.6, rowGap: 0.8, dist: 2.6, onlyFront: true, onlySpacing: 0.6 }, // 안개 수렁 Lv33
  geobuk: { list: forestRow(createGeobuk, GEOBUK_MOTIONS, 'rock'), title: '바위 거북 점검 시안', link: '?set=geobuk', cols: 4, spacing: 0.6, rowGap: 0.8, dist: 2.6, onlyFront: true, onlySpacing: 0.6 }, // 안개 수렁
  geomiSkill: { list: geomiSkillRow, title: '테이프 거미 스킬 효과 시안', link: '?set=geomiSkill', real: 1.25, spacing: 0, dist: 3.2, onlyFront: true }, // 게임 속 크기
  geomi: { list: forestRow(createGeomi, GEOMI_MOTIONS, 'spin'), title: '테이프 거미 점검 시안', link: '?set=geomi', cols: 4, spacing: 0.6, rowGap: 0.8, dist: 2.6, onlyFront: true, onlySpacing: 0.6 }, // 안개 수렁 Lv35
  manyeon: { list: forestRow(createManyeon, MANYEON_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'dash', 'splat', 'howl', 'tail', 'phase', 'hit', 'die']), title: '늪지기 만년필 점검 시안', link: '?set=manyeon', cols: 4, spacing: 0.7, rowGap: 0.9, dist: 3.4, onlyFront: true, onlySpacing: 0.7 }, // 늪 필드보스 Lv40
  dukkeobi: { list: forestRow(createDukkeobi, DUKKEOBI_MOTIONS, null, TOAD_ROW), title: '왕두꺼비 점검 시안', link: '?set=dukkeobi', cols: 4, spacing: 0.9, rowGap: 0.9, dist: 3.6, onlyFront: true, onlySpacing: 0.9 }, // 늪 필드보스 Lv30
  akeo: { list: forestRow(createAkeo, AKEO_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'dash', 'dive', 'tail', 'phase', 'hit', 'die']), title: '왕악어 점검 시안', link: '?set=akeo', cols: 4, spacing: 0.9, rowGap: 0.9, dist: 3.6, onlyFront: true, onlySpacing: 0.9 }, // 늪 던전 보스
  swamp: { list: swamp, title: '갈대 어귀 몬스터 시안', link: '?set=swamp', cols: 9, spacing: 0.5, rowGap: 0.9, dist: 4.4, onlyFront: true, onlySpacing: 0.6 }, // 소금쟁이 · 우렁이 · 물풀이
  swampDeep: { list: swampDeep, title: '버들·수렁 몬스터 시안', link: '?set=swampDeep', cols: 9, spacing: 0.5, rowGap: 0.9, dist: 6.2, onlyFront: true, onlySpacing: 0.6 }, // 가물치 · 왜가리 · 먹물 벼루 · 찌릿 장어 · 바위 거북 · 테이프 거미
  yeou: { list: forestRow(createYeou, YEOU_MOTIONS, 'dig'), title: '사막여우 점검 시안', link: '?set=yeou', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 사막 어귀 Lv40
  jeongal: { list: forestRow(createJeongal, JEONGAL_MOTIONS, 'draw'), title: '컴퍼스 전갈 점검 시안', link: '?set=jeongal', cols: 4, spacing: 0.8, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 사막 어귀 Lv41
  seonin: { list: forestRow(createSeonin, SEONIN_MOTIONS, 'bloom'), title: '선인장 연필꽂이 점검 시안', link: '?set=seonin', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 사막 어귀 Lv42
  ttat: { list: forestRow(createTtat, TTAT_MOTIONS, 'sip'), title: '스포이트 땃쥐 점검 시안', link: '?set=ttat', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 사막 어귀 끝 Lv43
  sphinx: { list: forestRow(createSphinx, SPHINX_MOTIONS, null, ['idle', 'sleep', 'wake', 'walk', 'bite', 'spray', 'roar', 'splat', 'quake', 'phase', 'shell', 'burst', 'down', 'hit', 'die']), title: '수수께끼 스핑크스 점검 시안', link: '?set=sphinx', cols: 5, spacing: 1.0, rowGap: 1.2, dist: 4.4, onlyFront: true, onlySpacing: 0.9 }, // 사막 필드보스 Lv50
  julja: { list: forestRow(createJulja, JULJA_MOTIONS, null, ['idle', 'sleep', 'wake', 'walk', 'bite', 'dive', 'stretch', 'howl', 'phase', 'shell', 'burst', 'down', 'hit', 'die']), title: '줄자 모래지렁이 점검 시안', link: '?set=julja', cols: 5, spacing: 1.1, rowGap: 1.6, dist: 5.2, onlyFront: true, onlySpacing: 0.9 }, // 사막 필드보스 Lv45
  domabaem: { list: forestRow(createDomabaem, DOMABAEM_MOTIONS, 'fan'), title: '색종이 도마뱀 점검 시안', link: '?set=domabaem', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 사막 골짜기 Lv44
  sapo: { list: forestRow(createSapo, SAPO_MOTIONS, 'peek'), title: '사포 가오리 점검 시안', link: '?set=sapo', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 사막 골짜기 Lv45
  doksuri: { list: forestRow(createDoksuri, DOKSURI_MOTIONS, 'stretch', ['idle', 'walk', 'stretch', 'notice', 'angry', 'attack', 'soar', 'dizzy', 'hit', 'die']), title: '빙빙 독수리 점검 시안', link: '?set=doksuri', cols: 4, spacing: 0.8, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 사막 골짜기 Lv46
  sanyang: { list: forestRow(createSanyang, SANYANG_MOTIONS, 'chew'), title: '각도기 산양 점검 시안', link: '?set=sanyang', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 사막 골짜기 끝 Lv47
  kobeura: { list: forestRow(createKobeura, KOBEURA_MOTIONS, 'peer'), title: '돋보기 코브라 점검 시안', link: '?set=kobeura', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 사막 유적 Lv47
  soettong: { list: forestRow(createSoettong, SOETTONG_MOTIONS, 'polish'), title: '지우개 쇠똥구리 점검 시안', link: '?set=soettong', cols: 4, spacing: 0.8, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 사막 유적 Lv48
  jakal: { list: forestRow(createJakal, JAKAL_MOTIONS, 'dust'), title: '석상 자칼 점검 시안', link: '?set=jakal', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 사막 유적 Lv49
  tokki: { list: forestRow(createTokki, TOKKI_MOTIONS, 'sniff'), title: '수정테이프 눈토끼 점검 시안', link: '?set=tokki', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 설산 자작나무 눈밭
  bunpil: { list: forestRow(createBunpil, BUNPIL_MOTIONS, 'peck'), title: '분필 딱따구리 점검 시안', link: '?set=bunpil', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 설산 자작나무 눈밭
  alpaka: { list: forestRow(createAlpaka, ALPAKA_MOTIONS, 'chew'), title: '털실 알파카 점검 시안', link: '?set=alpaka', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 설산 자작나무 눈밭
  penggwin: { list: forestRow(createPenggwin, PENGGWIN_MOTIONS, 'flap'), title: '실내화 펭귄 점검 시안', link: '?set=penggwin', cols: 4, spacing: 0.8, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.7 }, // 설산 거울 얼음 호수
  bada: { list: forestRow(createBada, BADA_MOTIONS, 'yawn'), title: '말굽자석 바다코끼리 점검 시안', link: '?set=bada', cols: 4, spacing: 0.8, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.7 }, // 설산 거울 얼음 호수
  wonsung: { list: forestRow(createWonsung, WONSUNG_MOTIONS, 'soak'), title: '알코올램프 원숭이 점검 시안', link: '?set=wonsung', cols: 4, spacing: 0.8, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.7 }, // 설산 거울 얼음 호수
  yakeu: { list: forestRow(createYakeu, YAKEU_MOTIONS, 'mop'), title: '대걸레 야크 점검 시안', link: '?set=yakeu', cols: 4, spacing: 0.9, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.8 }, // 설산 눈보라 봉우리
  pyobeom: { list: forestRow(createPyobeom, PYOBEOM_MOTIONS, 'stretch'), title: '형광펜 눈표범 점검 시안', link: '?set=pyobeom', cols: 4, spacing: 0.9, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.8 },
  agiyong: { list: forestRow(createAgiyong, AGIYONG_MOTIONS, 'flutter', ['idle', 'walk', 'flutter', 'notice', 'angry', 'attack', 'skill', 'breath', 'hit', 'die']), title: '종이접기 새끼용 점검 시안', link: '?set=agiyong', cols: 4, spacing: 0.9, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.8 },
  seorin: { list: forestRow(createSeorin, SEORIN_MOTIONS, 'pat'), title: '눈덩이 설인 점검 시안', link: '?set=seorin', cols: 4, spacing: 0.9, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.8 },
  durumi: { list: forestRow(createDurumi, DURUMI_MOTIONS, 'preen'), title: '트라이앵글 두루미 점검 시안', link: '?set=durumi', cols: 4, spacing: 0.8, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.7 }, // 설산 거울 얼음 호수
  dambi: { list: forestRow(createDambi, DAMBI_MOTIONS, 'stand'), title: '온도계 담비 점검 시안', link: '?set=dambi', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 설산 자작나무 눈밭
  mira: { list: forestRow(createMira, MIRA_MOTIONS, 'wrap'), title: '두루마리 미라냥 점검 시안', link: '?set=mira', cols: 4, spacing: 0.7, rowGap: 1.0, dist: 3.6, onlyFront: true, onlySpacing: 0.6 }, // 사막 유적 끝 Lv50
  ruins: { list: ruins, title: '잠든 유적 몬스터 시안', link: '?set=ruins', cols: 9, spacing: 0.5, rowGap: 0.9, dist: 4.4, onlyFront: true, onlySpacing: 0.6 },
  canyon: { list: canyon, title: '붉은 바위 골짜기 몬스터 시안', link: '?set=canyon', cols: 9, spacing: 0.5, rowGap: 0.9, dist: 4.4, onlyFront: true, onlySpacing: 0.6 },
  desert: { list: desert, title: '사막 어귀 몬스터 시안', link: '?set=desert', cols: 9, spacing: 0.5, rowGap: 0.9, dist: 4.4, onlyFront: true, onlySpacing: 0.6 },
  yeonyong: { list: forestRow(createYeonyong, YEONYONG_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'stroke', 'tail', 'tide', 'howl', 'phase', 'soar', 'burst', 'down', 'last', 'hit', 'die']), title: '연 꼬리 용 점검 시안', link: '?set=yeonyong', cols: 4, spacing: 1.3, rowGap: 1.4, dist: 5, onlyFront: true, onlySpacing: 1.0 }, // 바람 끝 둥지 보스 Lv59
  oncheon: { list: forestRow(createOncheon, ONCHEON_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'splat', 'spray', 'quake', 'howl', 'phase', 'burst', 'down', 'last', 'hit', 'die']), title: '온천지기 원숭이 점검 시안', link: '?set=oncheon', cols: 4, spacing: 1.0, rowGap: 1.0, dist: 3.8, onlyFront: true, onlySpacing: 0.9 }, // 김 서린 온천 굴 보스
  maemeo: { list: forestRow(createMaemeo, MAEMEO_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'spray', 'stroke', 'roar', 'tide', 'quake', 'phase', 'shell', 'burst', 'down']), title: '눈꽃 매머드 점검 시안', link: '?set=maemeo', cols: 4, spacing: 1.1, rowGap: 1.2, dist: 4.4, onlyFront: true, onlySpacing: 0.9 }, // 설산 꼭대기 눈밭 필드보스 Lv60
  ilgak: { list: forestRow(createIlgak, ILGAK_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'dive', 'splat', 'howl', 'phase', 'burst', 'down', 'hit', 'die']), title: '압정 일각고래 점검 시안', link: '?set=ilgak', cols: 4, spacing: 1.0, rowGap: 1.0, dist: 3.8, onlyFront: true, onlySpacing: 0.9 }, // 설산 얼음 호수 필드보스 Lv56
  silo: { list: forestRow(createSilo, SILO_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'dash', 'quake', 'phase', 'shell', 'burst', 'down', 'hit', 'die']), title: '실로폰 큰사슴 점검 시안', link: '?set=silo', cols: 4, spacing: 1.0, rowGap: 1.0, dist: 3.8, onlyFront: true, onlySpacing: 0.9 }, // 설산 자작나무 빈터 필드보스 Lv52
  sorage: { list: forestRow(createSorage, SORAGE_MOTIONS, null, ['sleep', 'wake', 'idle', 'walk', 'bite', 'dash', 'splat', 'tide', 'howl', 'phase', 'shell', 'burst', 'down', 'hit', 'die']), title: '나침반 소라게 점검 시안', link: '?set=sorage', cols: 4, spacing: 1.0, rowGap: 1.0, dist: 3.8, onlyFront: true, onlySpacing: 0.9 }, // 사막 어귀 필드보스 Lv42
  gaemi: { list: forestRow(createGaemi, GAEMI_MOTIONS, null, ['idle', 'sleep', 'wake', 'bite', 'splat', 'flip', 'howl', 'phase', 'down', 'hit', 'die']), title: '모래시계 개미귀신 점검 시안', link: '?set=gaemi', cols: 4, spacing: 0.9, rowGap: 0.9, dist: 3.6, onlyFront: true, onlySpacing: 0.9 }, // 모래시계 굴 보스
  parao: { list: forestRow(createParao, PARAO_MOTIONS, null, ['idle', 'sleep', 'wake', 'walk', 'bite', 'stroke', 'strokeRage', 'ball', 'sun', 'tap', 'howl', 'phase', 'down', 'hit', 'die']), title: '파라오 고양이 점검 시안', link: '?set=parao', cols: 5, spacing: 0.9, rowGap: 1.0, dist: 4.0, onlyFront: true, onlySpacing: 0.9 }, // 모래 피라미드 보스
  swampBoss: { list: swampBoss, title: '늪 보스 시안', link: '?set=swampBoss', cols: 11, spacing: 0.6, rowGap: 1.0, dist: 5.2, onlyFront: true, onlySpacing: 0.7 }, // 늪지기 만년필 · 왕악어
  forestGlow: { list: forestGlow, title: '반딧불 숲속 몬스터 시안', link: '?set=forestGlow', cols: 9, spacing: 0.5, rowGap: 0.9, dist: 4.4, onlyFront: true, onlySpacing: 0.6 }, // 반딧불이 · 큰 사슴벌레 · 숲 늑대
  tyrannoHead: { list: tyrannoHeadRow, title: '티라노 머리 형태 시안', link: '?set=tyrannoHead', real: 1 / (1.7 * 3), spacing: 0, dist: 9, lookY: 5.4, onlyFront: true }, // 머리를 화면 가운데에 (spacing 0) · 새 몸에서 머리 가운데 높이
  tyranno: { list: tyrannoRow, title: '티라노 (레이드 보스) 시안', link: '?set=tyranno', real: 1 / (1.7 * 3), spacing: 11, dist: 75, lookY: 3.5, onlyFront: true, far: 400 }, // 대기 · 세 패턴 · 쓰러짐 // 게임 속 크기(m)를 시안 단위로: 캐릭터 배율 1.7 로 나누고 REAL_SCALE(3)을 되돌림 · 깨물기 부채꼴(14m)이 옆과 겹치지 않게 넓게
  jjaekLook: { list: jjaekLook.map(pigeonLine), title: '짹짹이 체형 시안', link: '?set=jjaekLook', cols: 2, spacing: 0.5, rowGap: 0.6, side: true, dist: 2 }, // 옆모습 크게 두 줄
};
const cur = SETS[SET] ? SET : 'basic';
// 시안 목록은 몬스터마다 한 줄씩 (새 세트를 만들면 그 몬스터 줄에 넣기). 처음 여러 마리를 그려 보던 아이디어 시안은 맨 아래 '후보' 줄에
// 시안 목록: 사냥터 → 몬스터 → 시안. 사냥터 이름을 누르면 그 사냥터 몬스터 목록이 펼쳐진다 (지금 보는 시안의 사냥터는 처음부터 펼침)
const HUNTS = [
  ['들판', [
    ['짹짹이', ['jjaek', 'jjaekLook', 'jjaekWith']],
    ['구구', ['gugu', 'guguWith', 'guguHaak']],
    ['똑딱이', ['ttok', 'ttokWith']],
    ['끄레용', ['jooljool', 'jooljoolWith']],
    ['반쪽이', ['banjjok', 'banjjokEyes']],
    ['하악냥', ['haak', 'haakEyes']],
    ['깍깍이', ['kkakkak', 'kkakkakLook', 'kkakkakWith', 'kkakkakGame']],
    ['철필통대장 (필드보스)', ['chul']],
    ['애기곰 (애기곰의 숲길 던전)', ['aegom', 'aegomPot']],
  ]],
  ['깊은 숲', [
    ['도토리 다람쥐', ['dotori']],
    ['가시 고슴도치', ['gosum']],
    ['버섯 지우개', ['beoseot']],
    ['이끼 나무자', ['ikki']],
    ['개굴이', ['gaeguri']],
    ['부엉이', ['bueong']],
    ['반딧불이', ['bandi']],
    ['큰 사슴벌레', ['saseum']],
    ['숲 늑대', ['neukdae']],
    ['늑대 우두머리', ['udu']],
    ['물감통 대장', ['mulgam']],
    ['대왕 다람쥐 (도토리 굴)', ['daram']],
    ['엄마곰 (엄마곰의 굴)', ['eomgom']],
    ['숲 몬스터 묶음', ['forest', 'forestMoss', 'forestGlow', 'forestBoss']],
  ]],
  ['안개 늪', [
    ['소금쟁이', ['somgeum']],
    ['우렁이', ['ureong']],
    ['물풀이', ['mulpul']],
    ['가물치', ['gamul']],
    ['왜가리', ['waegari']],
    ['먹물 벼루', ['meok']],
    ['찌릿 장어', ['jangeo']],
    ['바위 거북', ['geobuk']],
    ['테이프 거미', ['geomi', 'geomiSkill']],
    ['늪지기 만년필', ['manyeon']],
    ['왕두꺼비 (필드보스)', ['dukkeobi']],
    ['왕악어', ['akeo']],
    ['늪 몬스터 묶음', ['swamp', 'swampDeep', 'swampBoss']],
  ]],
  ['모래바람 사막', [
    ['사막여우', ['yeou']],
    ['컴퍼스 전갈', ['jeongal']],
    ['선인장 연필꽂이', ['seonin']],
    ['스포이트 땃쥐', ['ttat']],
    ['색종이 도마뱀', ['domabaem']],
    ['사포 가오리', ['sapo']],
    ['빙빙 독수리', ['doksuri']],
    ['각도기 산양', ['sanyang']],
    ['골짜기 몬스터 묶음', ['canyon']],
    ['돋보기 코브라', ['kobeura']],
    ['지우개 쇠똥구리', ['soettong']],
    ['석상 자칼', ['jakal']],
    ['두루마리 미라냥', ['mira']],
    ['유적 몬스터 묶음', ['ruins']],
    ['나침반 소라게 (필드보스)', ['sorage']],
    ['줄자 모래지렁이 (필드보스)', ['julja']],
    ['수수께끼 스핑크스 (필드보스)', ['sphinx']],
    ['모래시계 개미귀신 (모래시계 굴 보스)', ['gaemi']],
    ['파라오 고양이 (모래 피라미드 보스)', ['parao']],
    ['사막 몬스터 묶음', ['desert']],
  ]],
  ['눈꽃 설산', [
    ['수정테이프 눈토끼', ['tokki']],
    ['분필 딱따구리', ['bunpil']],
    ['털실 알파카', ['alpaka']],
    ['온도계 담비', ['dambi']],
    ['실내화 펭귄', ['penggwin']],
    ['말굽자석 바다코끼리', ['bada']],
    ['알코올램프 원숭이', ['wonsung']],
    ['트라이앵글 두루미', ['durumi']],
    ['대걸레 야크', ['yakeu']],
    ['형광펜 눈표범', ['pyobeom']],
    ['종이접기 새끼용', ['agiyong']],
    ['눈덩이 설인', ['seorin']],
    ['실로폰 큰사슴 (필드보스)', ['silo']],
    ['압정 일각고래 (필드보스)', ['ilgak']],
    ['눈꽃 매머드 (필드보스)', ['maemeo']],
    ['온천지기 원숭이 (던전 보스)', ['oncheon']],
    ['연 꼬리 용 (던전 보스)', ['yeonyong']],
  ]],
  ['후보', [
    ['옛 후보 모음', ['basic', 'field', 'stationery', 'school', 'eraser', 'crayon', 'cat', 'pigeon', 'magpie', 'pilbox']],
  ]],
];
const setLink = (k) => (k === cur ? `<b>${SETS[k].title.replace(' 시안', '')}</b>` : `<a href="${SETS[k].link}">${SETS[k].title.replace(' 시안', '')}</a>`);
document.getElementById('title').innerHTML = `${SETS[cur].title}<span>마우스로 돌려 보기 · 휠로 확대 · 맨 오른쪽은 크기 비교용 주민</span>${
  HUNTS.map(([hunt, mons]) => {
    return `<details class="hunt"><summary>${hunt}</summary>${ // 처음엔 모두 접어 둠 (펼치면 몬스터를 가림)
      mons.map(([name, keys]) => `<span>${name}: ${keys.map(setLink).join(' · ')}</span>`).join('')}</details>`;
  }).join('')}`;
// &only=툭툭,실망: 이름이 맞는 것만 골라 한 줄로 크게, 비스듬히 옆에서 보이게
const ONLY = new URLSearchParams(location.search).get('only')?.split(',').map((x) => x.trim()).filter(Boolean);
const built = SETS[cur].list.map((make) => make()).filter((m) => !ONLY || ONLY.includes(m.name));
const COLS = ONLY ? built.length : SETS[cur].cols ?? built.length; // 한 줄에 몇 마리
const ROWS = Math.ceil(built.length / COLS);
const GRID = ROWS > 1;
const SPACING = (ONLY && SETS[cur].onlySpacing) || (SETS[cur].spacing ?? (GRID ? 0.6 : 0.36));
const REAL_SCALE = 1.5 * 2; // 게임 몬스터 배율(plaza-monsters·forestboss SCALE = 1.5×1.7×2)에서 캐릭터 배율 1.7(character.js)을 뺀 값 → 시안 주민 옆 실제 크기
const MON_SCALE = SETS[cur].scale ?? (GRID ? 2.4 : 1.5); // 한 줄일 땐 주민 무릎 높이쯤
const ROW_GAP = SETS[cur].rowGap ?? 1.1;
const startX = -(COLS * SPACING) / 2;
if (SETS[cur].far) { camera.far = SETS[cur].far; camera.updateProjectionMatrix(); } // 큰 보스를 멀리서 볼 때
if (SETS[cur].lookY) { controls.target.y = SETS[cur].lookY; camera.position.y = SETS[cur].lookY + 0.4; }
if (GRID && SETS[cur].side) { // 옆모습 두 줄: 비스듬히 위에서 봐야 앞줄이 뒷줄을 가리지 않음
  camera.position.set(0, 1.4, 3.0);
  controls.target.set(0.15, 0.05, 0.1);
} else if (GRID) {
  camera.position.set(0, 2.0, 3.0); // 위에서 내려다봐야 앞뒤 줄이 화면에서 겹치지 않음
  controls.target.set(0.15, 0, 0.1);
}
built.forEach((m, i) => {
  const row = Math.floor(i / COLS), col = i % COLS;
  m.g.position.x = startX + col * SPACING + (GRID ? SPACING / 2 : 0);
  m.g.position.z = GRID ? (row - (ROWS - 1) / 2) * ROW_GAP : 0;
  m.g.scale.setScalar(SETS[cur].real ? REAL_SCALE * SETS[cur].real : (ONLY ? 3.2 : MON_SCALE) * (SETS[cur].sizeK ?? 1)); // sizeK: 세트마다 몸 크기 배율 (애기곰은 작게) · real: 게임 속 크기 배율 그대로 (주민과 실제 크기 비교)
  if ((ONLY && !SETS[cur].onlyFront) || SETS[cur].side) m.g.rotation.y = -1.35; // 다리 움직임·몸 비율이 잘 보이게 거의 옆모습으로
  m.g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(m.g);
});

if (built[0] && new URLSearchParams(location.search).has('top')) { // &top: 첫 몬스터를 위에서 내려다보기
  controls.target.set(built[0].g.position.x, 0.12, 0);
  camera.position.set(controls.target.x, 1.2, 0.05);
} else if (built[0] && new URLSearchParams(location.search).has('near')) { // &near: 첫 몬스터를 가운데 두고 옆에서
  const q = new URLSearchParams(location.search);
  const ty = Number(q.get('ty') ?? 0.1); // &ty=0.3: 바라볼 높이 (키 큰 몬스터의 머리를 가까이 볼 때)
  controls.target.set(built[0].g.position.x, ty, 0);
  camera.position.set(controls.target.x, ty + 0.04, 1);
  if (q.has('yaw')) { // &yaw=90&pitch=20: 몬스터 둘레 어느 쪽에서 볼지 (도). 0 앞 · 90 오른쪽 옆 · 180 뒤
    const yw = Number(q.get('yaw')) * PI / 180, pt = Number(q.get('pitch') ?? 8) * PI / 180, d = Number(q.get('dist')) || 1;
    camera.position.set(controls.target.x + Math.sin(yw) * Math.cos(pt) * d, ty + Math.sin(pt) * d, Math.cos(yw) * Math.cos(pt) * d);
  }
}

// 크기 비교용 주민 (맨 오른쪽)
const villager = createVillager(PRESETS.boy);
const vRoot = villager.root;
{
  vRoot.position.x = startX + COLS * SPACING + (GRID ? 0.25 : 0.05);
  vRoot.rotation.y = -0.5;
  vRoot.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(vRoot);
}

// 이름표
const tags = built.map((m) => {
  const el = document.createElement('div');
  el.className = 'tag';
  el.innerHTML = `<b>${m.name}</b><small>${m.desc}</small>`;
  document.body.appendChild(el);
  return el;
});

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // 좁은 화면에서도 모두 들어오게 뒤로 물러남
  const near = Number(new URLSearchParams(location.search).get('dist')) || (SETS[cur].dist ?? 3.6); // &dist=1 처럼 가까이서 보기
  const dist = Math.max(near, near * (1.7 / camera.aspect));
  controls.maxDistance = Math.max(14, dist * 2); // 마음껏 물러나 여러 마리를 한눈에 볼 수 있게
  camera.position.sub(controls.target).setLength(dist).add(controls.target);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
const tmp = new THREE.Vector3();
// 콘솔 점검용: 동작을 프레임마다 돌려 튀는 곳 찾기 · stop() 으로 멈추고 frame(t) 로 그 순간을 그림 (canvas 를 바로 복사하면 장면 모음을 만들 수 있다)
window.__sketch = { built, camera, controls, villager: vRoot, renderer, stop: () => renderer.setAnimationLoop(null), frame: (t) => drawFrame(t), strip };
// 장면 모음: 멈춘 뒤 1/30초씩 돌리며 every 장면마다 화면을 잘라(crop: 왼·위·너비·높이 비율) 4칸씩 한 장에 늘어놓아 화면 위에 띄움 · t0 초부터
function strip(N = 12, every = 3, crop = [0.05, 0.1, 0.9, 0.75], t0 = 0) {
  renderer.setAnimationLoop(null);
  vRoot.visible = false;
  const cv = renderer.domElement, cols = 4, cw = cv.width, ch = cv.height;
  const w = Math.round(cw * crop[2]), h = Math.round(ch * crop[3]), hh = Math.round(h * (300 / w));
  const out = document.createElement('canvas');
  out.width = cols * 300; out.height = Math.ceil(N / cols) * hh;
  const g = out.getContext('2d');
  g.font = 'bold 20px sans-serif';
  built.forEach((m) => m.reset?.());
  let t = 0.001, f = 0;
  while (f / 30 < t0) { t += 1 / 30; drawFrame(t); f++; }
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < every; k++) { t += 1 / 30; drawFrame(t); f++; }
    const x = (i % cols) * 300, y = Math.floor(i / cols) * hh;
    g.drawImage(cv, cw * crop[0], ch * crop[1], w, h, x, y, 300, hh);
    g.strokeStyle = '#888'; g.strokeRect(x, y, 300, hh);
    g.fillStyle = '#000'; g.fillText(`${(f / 30).toFixed(2)}s`, x + 6, y + 22);
  }
  let img = document.getElementById('stripView');
  if (!img) { img = document.createElement('img'); img.id = 'stripView'; img.style.cssText = 'position:fixed;left:0;top:0;width:100vw;z-index:99;background:#fff'; document.body.appendChild(img); }
  img.src = out.toDataURL();
}
renderer.setAnimationLoop(() => drawFrame(clock.getElapsedTime()));
function drawFrame(t) {
  built.forEach((m) => m.update(t));
  built.forEach((m) => syncToon(m.g, true));
  syncToon(vRoot, true);
  controls.update();
  camera.updateMatrixWorld();
  fillGlowLamps(camera); // 반딧불이 꽁무니 빛이 둘레를 밝힘 (materials.js GLOWS)
  renderer.render(scene, camera);
  built.forEach((m, i) => {
    tmp.set(m.g.position.x, -0.03, m.g.position.z + 0.16).project(camera);
    // 한 줄일 땐 이름표를 짝수·홀수로 위아래 엇갈려 겹치지 않게
    const y = (-tmp.y * 0.5 + 0.5) * innerHeight + 8 + (GRID ? 0 : (i % 2) * 44);
    tags[i].style.left = `${(tmp.x * 0.5 + 0.5) * innerWidth}px`;
    tags[i].style.top = `${y}px`;
  });
}
