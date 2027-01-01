// 햇빛 그림자: 나무·건물·캐릭터가 땅에 드리우는 진짜 그림자 (고화질에서만, 가벼운 모드는 만들지 않는다)
// 부하를 줄이는 법: 그림자 그림은 1장(1024칸)만 · 내 둘레 좁은 상자만 · 두 장면에 한 번만 다시 그린다
// · 땅처럼 넓은 것, 눈·발톱처럼 아주 작은 것, 투명한 것·빛을 안 받는 것은 그림자를 안 만든다
// 끄는 법: ?shadow=0 · 느리면 자동 화질이 가장 먼저 끈다 (main.js). 끌 때 셰이더를 다시 만들지 않게 빛의 castShadow 는 그대로 두고 짙기만 0 으로 한다
import * as THREE from 'three';

const MAP = 1024; // 그림자 그림 한 변 (칸)
const DIST = 60; // 빛을 상자 가운데에서 이만큼(m) 띄운다
const WIDE = 30; // 가로세로가 이보다(m) 넓은 도형은 땅·물·벽 같은 바탕으로 보고 그림자를 안 만든다 (받기만 한다)
const SEA_WIDE = 400; // 가로가 이보다(m) 넓은 도형(바다)은 그림자를 받지도 않는다
const MODEL_MAX = 40; // 자식이 이보다 많은 묶음은 모델 하나로 보지 않는다 (scan)
const LOW_TALL = 0.5; // 높이가 이보다(m) 낮은 것은 그림자를 안 만든다 (모델 조각은 빼고)
const FLAT = 0.03; // 높이가 이보다(m) 낮은 판은 그림자를 안 만든다
const TINY = 0.12; // 반지름이 이보다(m) 작은 조각은 그림자를 안 만든다 (그리기 횟수만 늘고 안 보인다)
const EVERY = 2; // 그림자 그림을 이 장면 수마다 다시 그린다 (사이 장면은 앞 그림을 그대로 쓴다)
const LOW_SUN = 0.38; // 해가 이보다 낮으면(방향의 높이) 그림자 방향만 이 높이로 (끝없이 길어지지 않게)
const SCAN_EVERY = 20; // 새로 생긴 도형을 이 장면 수마다 찾아 그림자를 켠다

export function createSunShadow(renderer, scene, sun, { on = true } = {}) {
  if (!on) return { on: false, k: 0, setOn() {}, update() {}, skip() {} };
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // 그릴 장면에만 needsUpdate 를 켠다
  sun.castShadow = true;
  sun.shadow.mapSize.set(MAP, MAP);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  const sc = sun.shadow.camera;
  sc.near = 1;
  sc.far = DIST * 2;
  scene.add(sun.target);

  const dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), center = new THREE.Vector3(), look = new THREE.Vector3();
  const size = new THREE.Vector3(), wp = new THREE.Vector3(), held = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let want = true; // 켜 둔 상태 (자동 화질·?shadow=0 이 끈다)
  let k = 0; // 지금 짙기 0~1 (스르르)
  let half = 0;
  let tick = 0;

  // 그림자를 만들 도형인가: 빛을 받는 불투명한 것만 (외곽선·효과·바닥 둥근 그림자·물은 빠진다)
  // model: 만든 쪽에서 그림자를 정해 둔 모델의 조각 (낮아도 몸의 일부라 그대로 두고, 아주 작은 조각만 뺀다)
  const casts = (o, model = false) => {
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || m.isMeshBasicMaterial || m.transparent || m.depthWrite === false || !m.isMaterial || m.isShaderMaterial) return false;
    const g = o.geometry;
    if (!g) return false;
    if (!g.boundingBox) g.computeBoundingBox();
    g.boundingBox.getSize(size);
    o.getWorldScale(wp);
    if (size.x * Math.abs(wp.x) > WIDE || size.z * Math.abs(wp.z) > WIDE) return false;
    if (size.y * Math.abs(wp.y) < FLAT) return false; // 바닷물·연잎·바닥 무늬 같은 납작한 판: 드리울 그림자가 없고, 양면 재질이면 제 그림자에 덮여 통째로 어두워진다
    // 낮은 것(바닥 돌·떨어진 재료·작은 꾸밈): 그림자가 거의 안 보이는데 그리기 횟수의 절반을 차지했다 (광장 2027-01-01: 그림자 170회 중 89회)
    if (!model && !o.isSkinnedMesh && size.y * Math.abs(wp.y) < LOW_TALL) return false;
    if (!o.isInstancedMesh && !o.isSkinnedMesh && size.length() * 0.5 * Math.max(Math.abs(wp.x), Math.abs(wp.y), Math.abs(wp.z)) < TINY) return false;
    return true;
  };
  // 보이는 것만 훑어 새 도형에 그림자를 켠다. userData.noShadow 가 붙은 것과 그 아래는 그림자를 안 만든다
  // 만든 쪽에서 그림자를 정해 둔 모델(몬스터·주민·고양이: 몸은 castShadow, 눈·꼬리·코는 끔)은 그 설정을 그대로 따른다 (managed):
  // 한 묶음의 도형 가운데 하나라도 castShadow·receiveShadow 가 켜져 있으면 그 묶음과 아래는 손대지 않는다 (shSet 2)
  const own = (c) => c.isMesh && (c.userData.shSet === 2 || (!c.userData.shSet && (c.castShadow || c.receiveShadow)));
  const scan = (o, skip, managed) => {
    if (!o.visible) return;
    if (o.userData.noShadow) skip = true;
    const ch = o.children;
    // 큰 묶음(마을·장면: 자식 수십~수백)은 한 모델이 아니므로 자식 하나를 보고 통째로 넘기지 않는다
    if (!managed) { if (own(o)) managed = true; else if (ch.length <= MODEL_MAX) for (let i = 0; i < ch.length; i++) if (own(ch[i])) { managed = true; break; } }
    if (o.isMesh && !o.userData.shSet) {
      o.userData.shSet = managed ? 2 : 1;
      if (skip || (managed && o.castShadow && !casts(o, true))) o.castShadow = false; // 모델에서 켜 둔 것도 아주 작은 조각(눈·발톱)은 끈다
      if (!managed) {
        // 바다(섬 둘레 700m 고리)는 그림자를 받지 않는다: 받게 하면 그림자를 만드는 것이 없어도 조각 하나가 통째로 어두워졌다 (까닭은 아직 못 찾음, 2027-01-01)
        const g = o.geometry;
        if (g && !g.boundingBox) g.computeBoundingBox();
        o.receiveShadow = !g || g.boundingBox.max.x - g.boundingBox.min.x < SEA_WIDE;
        if (!skip && casts(o)) o.castShadow = true;
      }
    }
    for (let i = 0; i < ch.length; i++) scan(ch[i], skip, managed);
  };

  return {
    get on() { return want; },
    get k() { return k; }, // 지금 짙기 0~1 (발밑 둥근 그림자를 그만큼 옅게: materials.js setFootShadow)
    setOn(v) { want = !!v; },
    // focus: 내 자리 {x, y, z} · reach: 그림자를 드리울 반경(m, 카메라가 멀수록 크게) · show: 이 장면에 그림자를 보일지 (건물 안은 끈다)
    // weather.update 가 햇빛 자리를 정한 뒤, 자리 계산(updateMatrixWorld) 앞에서 부른다
    update(dt, camera, focus, reach, show = true) {
      const goal = want && show ? 1 : 0;
      k += Math.max(-dt * 3, Math.min(dt * 3, goal - k));
      sun.shadow.intensity = k;
      if (k <= 0) { // 꺼져 있으면 그림자 그림을 그리지 않는다 (빛은 weather 가 둔 자리에서 원점을 본다)
        if (half) { half = 0; sun.target.position.set(0, 0, 0); }
        return;
      }
      if (tick % SCAN_EVERY === 0) scan(scene, false, false);
      // 사이 장면: 그림자 그림을 그대로 쓰므로 빛도 그 그림을 그린 자리에 둔다 (weather 가 장면마다 자리를 되돌려 놓는다)
      if (tick++ % EVERY !== 0 && half === reach) { sun.position.copy(held); return; }
      // 빛 방향: weather 가 둔 자리(원점을 보는 방향) 그대로, 너무 낮으면 높이만 받친다
      dir.copy(sun.position).normalize();
      if (dir.y < LOW_SUN) { dir.y = LOW_SUN; dir.normalize(); }
      // 상자 가운데: 내 자리에서 카메라가 보는 쪽으로 조금 앞 (화면 위쪽 먼 곳까지 덮게)
      camera.getWorldDirection(look);
      look.y = 0;
      if (look.lengthSq() > 1e-6) look.normalize();
      center.set(focus.x, focus.y ?? 0, focus.z).addScaledVector(look, reach * 0.3);
      if (reach !== half) {
        half = reach;
        sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half;
        sc.updateProjectionMatrix();
      }
      // 상자를 그림자 칸에 맞춰 옮긴다: 걸을 때 그림자 가장자리가 자글거리지 않게
      right.crossVectors(UP, dir).normalize();
      up.crossVectors(dir, right);
      const texel = half * 2 / MAP;
      const dx = center.dot(right), dy = center.dot(up);
      center.addScaledVector(right, Math.round(dx / texel) * texel - dx).addScaledVector(up, Math.round(dy / texel) * texel - dy);
      sun.target.position.copy(center);
      sun.position.copy(center).addScaledVector(dir, DIST);
      held.copy(sun.position);
      renderer.shadowMap.needsUpdate = true;
    },
    // 그림자를 안 만들 묶음 표시 (구름처럼 높이 뜬 것)
    skip(obj) { if (obj) obj.userData.noShadow = true; },
  };
}
