// 땅에 지는 햇빛 그림자: 가만히 있는 것(나무·건물·소품)의 그림자를 그림 한 장에 미리 구워 두고, 땅은 그 그림을 한 번 읽기만 한다
// (앞서 만든 진짜 그림자는 나무·건물을 두 장면마다 또 그려 무거웠다, 커밋 3520f66 · 81a3ccb)
// 다시 굽는 때: 멀리 걸어갔을 때 · 해가 꽤 움직였을 때 · 나무를 베거나 건물을 지어 모습이 바뀌었을 때. 한 장면에 몇 개씩 나눠 그려 멈칫하지 않는다
// 땅에 입히는 셰이더와 발밑 동그라미 늘이기(footShadow)는 materials.js 에 있다. 끄는 법: ?sunshade=0
// shortcut: 그림자는 땅(높이 0.6m 아래)에만 진다, 벽·캐릭터 몸에도 지게 하려면 높이까지 구워야 한다
import * as THREE from 'three';
import { SUN_SHADE, farHidden, FOOT, footStand } from './materials.js';
import { grainOf, leafKind } from './trees.js';

const HALF = 48; // 그림 한 장이 덮는 땅: 내 둘레 ±이만큼(m)
const MAP = 2048; // 그림 한 변 (칸 하나가 약 5cm)
const MOVE = 12; // 구운 자리에서 이만큼(m) 벗어나면 다시 굽는다
const TURN = Math.cos(3 * Math.PI / 180); // 해가 이만큼 돌면 다시 굽는다
const PER_FRAME = 10; // 한 장면에 그림자 그림에 그리는 묶음 수
const SCAN = 1; // 이 시간(초)마다 새로 생기거나 바뀐 것이 있는지 본다
const NEAR = HALF - 4; // 가운데에서 이 안에 드는 것만 굽는다(m). 그림 가장자리는 어차피 옅어진다
const TALL = 0.5; // 이보다(m) 낮은 것은 그림자를 안 만든다
const LOW_SUN = 0.45; // 해가 이보다 낮으면 이 높이로 친다 (그림자가 끝없이 길어지지 않게)
const SLICE = 0.3; // 둘레를 훑는 데 한 장면에 쓰는 시간(ms). 사막·숲은 한 번에 다 훑으면 2ms 넘게 걸려 느린 태블릿에서 1초마다 멈칫할 만했다
const STRIPS = 4; // 부드럽게 하는 마무리를 몇 띠로 나눠 그리나 (한 장면에 한 띠)
const FAINT = [0.2, 0.3]; // 그림자가 이보다 옅을 때(아주 흐린 날·초승달 밤)는 아예 없앤다: 희미한 그림자와 발밑 동그라미가 함께 보였다
const FADE = 0.8; // 새 그림으로 스르르 바뀌는 시간(초)

const VERT = `
uniform vec3 uL;
uniform vec3 uBox;
varying vec2 vUv;
varying float vLeaf;
void main() {
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  vec4 w = m * vec4(position, 1.0);
  vUv = uv;
  vLeaf = 0.0;
#ifdef LEAF
  if (uv.x > 19.5) { // 잎가지 판: 해를 보게 편다 (trees.js CARD_GLSL 이 카메라를 보게 펴는 것과 같은 꼴)
    vLeaf = 1.0;
    float t = floor(uv.x - 20.0) * 0.3927;
    vec2 c = (fract(uv) - 0.5) * floor(uv.y) * 0.05 * length(m[0].xyz);
    c = vec2(cos(t) * c.x - sin(t) * c.y, sin(t) * c.x + cos(t) * c.y);
    vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), uL));
    w.xyz += r * c.x + cross(uL, r) * c.y;
  }
#endif
  vec2 p = w.xz - uL.xz / uL.y * max(w.y, 0.0); // 해 반대쪽 땅으로 떨어뜨린 자리
  gl_Position = vec4((p - uBox.xy) / uBox.z, 0.0, 1.0);
}`;
const FRAG = `
varying vec2 vUv;
varying float vLeaf;
#ifdef LEAF
uniform sampler2D uGrain;
#endif
void main() {
#ifdef LEAF
  if (vLeaf > 0.5 && texture2D(uGrain, vUv).a < 0.5) discard;
#endif
  gl_FragColor = vec4(1.0);
}`;
// 가장자리를 부드럽게: 둘레 9곳의 평균
const SOFT = `
uniform sampler2D uSrc;
varying vec2 vUv;
void main() {
  float s = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture2D(uSrc, vUv + vec2(float(x), float(y)) * ${(1.5 / MAP).toFixed(7)}).r;
  gl_FragColor = vec4(s / 9.0);
}`;

export function createGroundShadow(renderer, scene) {
  const target = (mip) => new THREE.WebGLRenderTarget(MAP, MAP, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false,
    generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter });
  let raw = null, front = null, back = null; // 굽는 그림 · 지금 쓰는 그림 · 다음 그림 (처음 켤 때 만든다)
  const uL = { value: new THREE.Vector3(0, 1, 0) }, uBox = { value: new THREE.Vector3() };
  const mats = {};
  const matFor = (kind) => (mats[kind ?? ''] ??= new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: kind ? { LEAF: 1 } : {},
    uniforms: kind ? { uL, uBox, uGrain: grainOf(kind) } : { uL, uBox }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending }));
  const bake = new THREE.Scene(), cam = new THREE.Camera();
  bake.matrixWorldAutoUpdate = false;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uSrc: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: SOFT }));
  quad.frustumCulled = false;
  const stand = new WeakMap(); // 메시 → 그림자용 대역 (도형·자리는 함께 쓴다)
  const box = new THREE.Box3(), one = new THREE.Box3(), at3 = new THREE.Matrix4(), boxes = new WeakMap(); // boxes: 꼭짓점 묶음 → 상자
  const dir = new THREE.Vector3(), bakedDir = new THREE.Vector3();
  const leanOld = new THREE.Vector2(), leanNow = new THREE.Vector2(); // 앞 그림·지금 그림의 그림자 방향과 길이 (높이 1m 마다)
  const seen = new WeakMap(); // 메시 → { sig, rest } 방금 본 자리 번호와 멎었을 때의 번호 (0 이면 아직 안 멎음)
  let list = [], job = null, queue = null, at = 0, strip = 0, warm = false; // job: 훑는 중인 일 { todo 남은 것, x, z, near, fresh, at0, ms }
  let cx = 0, cz = 0, sum = NaN, bakedSum = NaN, scanT = 0, has = false, rise = 0; // rise: 처음 구운 그림이 스르르 나타난 정도
  const stats = { bakes: 0, calls: 0, scanMs: 0, drawMs: 0, casters: 0 };

  // 그림자를 만들 것인가: 빛을 받는 불투명한 것 가운데 키가 있는 것 (외곽선·효과·물·땅은 빠진다)
  const casts = (o) => { // 끝나면 box 에 그것이 차지하는 넓이가 들어 있다
    const m = Array.isArray(o.material) ? o.material[0] : o.material, g = o.geometry;
    if (!m?.isMaterial || !g?.attributes.position || m.isMeshBasicMaterial || m.isShaderMaterial || m.transparent || m.depthWrite === false || o.isSkinnedMesh) return false;
    // 도형의 상자는 꼭짓점 묶음마다 한 번만 잰다: 멀리·가까이 모양을 갈아 끼우는 껍데기(materials.js shell)는 새 도형이어도 꼭짓점이 같다
    const p = g.attributes.position;
    let b = boxes.get(p);
    if (!b) { if (!g.boundingBox) g.computeBoundingBox(); boxes.set(p, (b = g.boundingBox)); }
    return (o.isInstancedMesh ? spread(o) : box.copy(b).applyMatrix4(o.matrixWorld)).max.y > TALL;
  };
  // 여럿 한꺼번에 그리는 묶음이 퍼진 넓이를 box 에 (둘레 공은 cullCells 가 장면마다 늘였다 줄였다 해서 못 쓴다)
  // 자리나 수가 바뀌었을 때만 다시 잰다: 처음에 비어 있다가 나중에 채워지는 묶음도 있다
  const wide = new WeakMap(); // 메시 → { b, v, c } 넓이와 그때의 자리 번호·개수
  const spread = (o) => {
    const v = o.instanceMatrix.version;
    let w = wide.get(o);
    if (!w) wide.set(o, (w = { b: new THREE.Box3(), v: -1, c: -1 }));
    if (w.v !== v || w.c !== o.count) {
      w.v = v; w.c = o.count;
      w.b.makeEmpty();
      const g = boxes.get(o.geometry.attributes.position);
      for (let i = 0; i < o.count; i++) w.b.union(one.copy(g).applyMatrix4(at3.fromArray(o.instanceMatrix.array, i * 16)));
    }
    return box.copy(w.b).applyMatrix4(o.matrixWorld);
  };
  // 멎은 모습의 번호: 잇따라 두 번 같아야 새 모습으로 친다. 늘 움직이는 그네·깃발, 흔들리다 제자리로 온 나무는 바뀐 것이 아니다 (안 그러면 끝없이 다시 굽는다)
  // fresh: 새 자리에 통째로 굽는 때라 처음 본 것도 지금 모습으로 친다
  const sigOf = (o, fresh) => {
    const e = o.matrixWorld.elements;
    let s = seen.get(o);
    let sig = 0;
    if (o.isInstancedMesh) {
      const a = o.instanceMatrix.array, v = o.instanceMatrix.version;
      if (s && s.v === v && s.c === o.count) sig = s.sig;
      else for (let i = 0; i < o.count * 16; i += 16) sig += (i + 7) * (a[i + 12] * 7 + a[i + 13] * 131 + a[i + 14] * 17 + a[i] * 313 + a[i + 1] * 59 + a[i + 2] * 71 + a[i + 5] * 37 + a[i + 9] * 23);
      if (s) { s.v = v; s.c = o.count; }
    } else sig = e[12] * 7 + e[13] * 131 + e[14] * 17 + e[0] * 313 + e[2] * 71 + e[5] * 37;
    if (!s) seen.set(o, (s = { sig, rest: fresh ? sig + o.id : 0, v: -1, c: -1 }));
    else if (s.sig === sig) s.rest = sig + o.id;
    s.sig = sig;
    return s.rest;
  };
  // near 가 아니면 거리를 안 따진다 (로딩 때 한 번: 도형의 키를 미리 재 둔다. 큰 도형은 꼭짓점을 다 훑느라 걷는 중에 처음 재면 멈칫한다)
  function startScan(x, z, near = true, fresh = false, at0 = false) {
    list = [];
    sum = 0;
    job = { todo: scene.children.filter((o) => o.visible && (o.userData.map || o.userData.shade)), x, z, near, fresh, at0, ms: 0 }; // shade: 맵 묶음 밖에 따로 선 것 (창고 상자·모금함)
  }
  // 훑기를 ms 만큼 이어서 한다. 다 훑었으면 true (훑는 차례가 늘 같아야 sum 을 견줄 수 있다)
  function stepScan(ms) {
    const { todo, x, z, near, fresh } = job, t0 = performance.now();
    for (let n = 1; todo.length; n++) {
      const o = todo.pop();
      if (o.userData.noShadow) continue;
      if (near && !o.visible) { if (!farHidden.has(o)) continue; o.updateWorldMatrix(false, false); } // 멀어서 안 그리는 것도 굽는다: 걸을 때마다 숨었다 나타나 바뀐 것으로 쳤다
      if (o.isMesh && casts(o)) {
        if (near && Math.hypot(Math.max(box.min.x - x, 0, x - box.max.x), Math.max(box.min.z - z, 0, z - box.max.z)) < NEAR) { list.push(o); sum += sigOf(o, fresh); }
      }
      const kids = o.children;
      for (let i = 0; i < kids.length; i++) todo.push(kids[i]);
      if (n % 16 === 0 && performance.now() - t0 > ms) break;
    }
    job.ms += performance.now() - t0;
    if (todo.length) return false;
    stats.scanMs = job.ms;
    stats.casters = list.length;
    return true;
  }
  function standIn(o) {
    let p = stand.get(o);
    if (!p) {
      p = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, null, 0) : new THREE.Mesh(o.geometry, null);
      p.frustumCulled = false;
      p.matrixAutoUpdate = p.matrixWorldAutoUpdate = false;
      stand.set(o, p);
    }
    if (o.isInstancedMesh) { p.instanceMatrix = o.instanceMatrix; p.count = o.count; }
    p.geometry = o.geometry;
    p.material = matFor(leafKind(o.geometry));
    p.matrixWorld.copy(o.matrixWorld);
    return p;
  }
  function draw(to, objs, clear, eye = cam) {
    const was = renderer.getRenderTarget(), auto = renderer.autoClear;
    bake.children = objs; // 부모를 바꾸지 않고 그릴 것만 바꿔 끼운다
    renderer.autoClear = false;
    renderer.setRenderTarget(to);
    if (clear) { const a = renderer.getClearAlpha(); renderer.getClearColor(tint); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false); renderer.setClearColor(tint, a); }
    renderer.render(bake, eye);
    if (eye === cam) stats.calls += renderer.info.render.calls;
    renderer.setRenderTarget(was);
    renderer.autoClear = auto;
  }
  const tint = new THREE.Color();

  // 발밑 그림자 모으기 (materials.js footShadow): 지난 장면에 그려진 판들의 모양을 화면 절반 크기 그림에 그린다. 겹치면 진한 쪽만 남는다
  let foot = null, feetOld = [];
  const size = new THREE.Vector2();
  FOOT.renderer = renderer;
  function feet(camera) { // 그리기 바로 앞에서
    const list = FOOT.seen;
    FOOT.seen = feetOld; feetOld = list;
    FOOT.seen.length = 0;
    if (!raw) return; // 햇빛 그림자를 쓴 적이 없다 (가벼운 모드)
    const first = !foot;
    if (first) foot = new THREE.WebGLRenderTarget(1, 1, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false });
    else if (SUN_SHADE.k.value <= 0) return;
    renderer.getDrawingBufferSize(size);
    FOOT.px.value.set(1 / size.x, 1 / size.y);
    const half = size.x > 900 ? 0.5 : 1; // 해상도를 낮춘 화면에서는 그대로 (반으로 줄이면 뭉개진다)
    foot.setSize(Math.ceil(size.x * half), Math.ceil(size.y * half));
    FOOT.map.value = foot.texture;
    draw(foot, first ? [footStand(true), footStand(false)] : list.filter((p) => !p.userData.of.userData.gone), true, camera); // 처음: 셰이더를 로딩 화면 뒤에서 미리 준비한다
  }

  return {
    stats, feet,
    get baking() { return !!queue; },
    // 가벼운 모드로 바뀔 때: 그림 세 장(그래픽 메모리 약 15MB)을 내려놓는다. 다시 켜면 update 가 새로 만든다
    free() {
      for (const t of [raw, front, back, foot]) t?.dispose();
      raw = front = back = foot = queue = job = null;
      FOOT.map.value = SUN_SHADE.none;
      has = false;
      rise = 0;
      SUN_SHADE.k.value = 0;
      SUN_SHADE.lean.value.set(0, 0);
      SUN_SHADE.map.value = SUN_SHADE.old.value = SUN_SHADE.none;
    },
    // 장면마다, 자리 계산이 끝난 뒤 그리기 직전에. sun: 햇빛 (weather 가 자리를 정한 뒤) · me: 내 자리 · k: 그림자 짙기 0~1 (0 이면 아무 일도 안 한다)
    update(dt, sun, x, z, k) {
      dir.copy(sun.position).normalize();
      if (dir.y < LOW_SUN) { dir.y = LOW_SUN; dir.normalize(); }
      if (!warm) { warm = true; startScan(0, 0, false); stepScan(Infinity); job = null; }
      k *= THREE.MathUtils.smoothstep(k, ...FAINT);
      if (k <= 0.01) { SUN_SHADE.k.value = 0; SUN_SHADE.lean.value.set(0, 0); queue = job = null; has = false; rise = 0; return; }
      if (!raw) { raw = target(false); front = target(true); back = target(true); front.texture.anisotropy = back.texture.anisotropy = 4; quad.material.uniforms.uSrc.value = raw.texture; }
      const S = SUN_SHADE;
      if (S.mix.value < 1) S.mix.value = Math.min(1, S.mix.value + dt / FADE);
      if (has && rise < 1) rise = Math.min(1, rise + dt / FADE);
      S.k.value = k * rise;
      // 발밑 그림자도 지금 보이는 구운 그림과 같은 쪽·같은 길이로 (해를 바로 따르게 하면 다시 굽기까지 나무 그림자와 방향이 어긋난다)
      S.lean.value.lerpVectors(leanOld, leanNow, S.mix.value);
      if (!queue) {
        scanT -= dt;
        const far = has && Math.max(Math.abs(x - cx), Math.abs(z - cz)) > MOVE;
        if (job && Math.max(Math.abs(x - job.x), Math.abs(z - job.z)) > MOVE) job = null; // 훑는 사이 다른 맵으로 갔으면 새로
        if (!job) {
          if (S.mix.value < 1 || (scanT > 0 && !far && has)) return;
          scanT = SCAN;
          // 멀리 안 갔으면 구운 자리에서 훑고 그 자리에 다시 굽는다: 내 자리로 훑으면 몇 걸음만 옮겨도 둘레 목록이 달라져 바뀐 것으로 쳤다 (12초에 3번)
          const at0 = has && !far;
          startScan(at0 ? cx : Math.round(x), at0 ? cz : Math.round(z), true, !at0, at0);
        }
        if (!stepScan(job.at0 ? SLICE : SLICE * 3)) return; // 새 자리에 굽는 때는 조금 더 빨리
        const { at0, x: jx, z: jz } = job;
        job = null;
        if (at0 && sum === bakedSum && dir.dot(bakedDir) > TURN) return;
        cx = jx; cz = jz;
        bakedSum = sum;
        bakedDir.copy(dir);
        uL.value.copy(dir);
        uBox.value.set(cx, cz, HALF);
        queue = list;
        at = strip = 0;
        stats.calls = 0;
        stats.drawMs = 0;
        return;
      }
      const t0 = performance.now();
      if (at < queue.length || at === 0) {
        draw(raw, queue.slice(at, at + PER_FRAME).map(standIn), at === 0);
        at += PER_FRAME;
      } else {
        // 부드럽게 해서 옮겨 담기: 4백만 점이라 띠로 나눠 그린다. 작게 줄인 그림들(밉맵)은 띠를 다 그린 다음 장면에 한 번만 (아무것도 안 그리고 줄이기만 한다)
        const mips = ++strip > STRIPS;
        back.texture.generateMipmaps = mips;
        back.scissorTest = true;
        back.scissor.set(0, (strip - 1) * MAP / STRIPS, MAP, MAP / STRIPS);
        draw(back, mips ? [] : [quad], false);
        if (!mips) return;
        [front, back] = [back, front];
        S.old.value = back.texture; S.oldBox.value.copy(S.box.value);
        S.map.value = front.texture; S.box.value.set(cx, cz, 0.5 / HALF);
        S.mix.value = has ? 0 : 1;
        leanOld.copy(leanNow);
        leanNow.set(-bakedDir.x / bakedDir.y, -bakedDir.z / bakedDir.y);
        has = true;
        queue = null;
        stats.bakes++;
      }
      stats.drawMs = Math.max(stats.drawMs, performance.now() - t0);
    },
  };
}
