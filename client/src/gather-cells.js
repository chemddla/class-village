// 칸으로 나눠 심은 장식(나무·덤불·버섯)을 화면에 드는 칸만 모아 종류마다 한 번에 그린다.
// 칸이 작으면(10m) 가까운 나무만 곱게 그려 삼각형이 주는 대신 그리기 횟수가 는다: 깊은 숲은 한 장면 300번 가운데 230번이 칸이었고, 한 번에 평균 다섯 그루뿐이었다 (2027-01-02)
// 칸은 그대로 두고 그리는 층에서만 뺀다: 보이고 숨기, 거친 모양 고르기, 외곽선 빼기(materials.js cullCells · field.js treeSteps), 그림자 굽기(ground-shadow.js)는 전처럼 칸으로 한다
// 자리·색이 바뀌면(베는 나무·따는 꽃) 그 장면에 다시 모은다. 매 장면 바뀌는 것(물에 뜬 연잎)은 모으는 값이 더 드니 userData.loose 를 달아 뺀다
import * as THREE from 'three';

// group 바로 아래의 칸(화면 밖이면 빠지는 InstancedMesh)을 모은다. 나중에 더 심은 칸도 알아서 든다. group 은 옮기지 않은 묶음이어야 한다
export function gatherCells(scene, group) {
  const cells = new Set(), packs = new Map(); // packs: 모양·재질 → { mesh, room, n }
  const view = new THREE.Frustum(), vp = new THREE.Matrix4();
  let looked = 0, last = [], now = [];
  const find = () => {
    if (looked === group.children.length) return;
    for (const o of group.children) {
      if (!o.isInstancedMesh || !o.frustumCulled || !o.boundingSphere || o.userData.noShadow || o.userData.loose || o.material.transparent || cells.has(o)) continue; // 비치는 것은 먼 것부터 그려야 해서 섞지 않는다
      cells.add(o);
      o.layers.set(1); // 카메라는 0번 층만 그린다
      for (const c of o.children) c.layers.set(1);
    }
    looked = group.children.length;
  };
  const room = (o, n) => { // o 와 같은 모양·재질로 n 개를 담을 묶음
    const geo = o.geometry.userData.from ?? o.geometry; // from: 칸마다 따로 둔 껍데기의 본래 모양 (materials.js shell)
    const key = `${geo.id}:${o.material.id}`;
    let p = packs.get(key);
    if (p && p.room >= n) return p;
    if (p) { group.remove(p.mesh); p.mesh.dispose(); } // 모자라면 더 큰 것으로 바꾼다
    const size = Math.max(16, n * 2), mesh = new THREE.InstancedMesh(geo, o.material, size);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (o.instanceColor) (mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3), 3)).setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; // 화면 밖 칸은 이미 뺐다
    mesh.raycast = () => {};
    mesh.receiveShadow = o.receiveShadow;
    mesh.renderOrder = o.renderOrder;
    mesh.userData.noShadow = true; // 그림자는 칸이 만든다
    group.add(mesh);
    packs.set(key, (p = { mesh, room: size, n: 0 }));
    return p;
  };
  const fill = () => {
    const need = new Map(), draws = [];
    for (const o of now) for (const d of [o, ...o.children]) {
      if (d !== o && !d.visible) continue; // 먼 칸은 외곽선을 뺀다
      const key = `${(d.geometry.userData.from ?? d.geometry).id}:${d.material.id}`;
      need.set(key, (need.get(key) ?? 0) + o.count);
      draws.push([d, o, key]);
    }
    for (const p of packs.values()) p.n = 0;
    for (const [d, o, key] of draws) {
      const p = room(d, need.get(key)), { mesh } = p;
      mesh.instanceMatrix.array.set(o.instanceMatrix.array.subarray(0, o.count * 16), p.n * 16);
      if (mesh.instanceColor) mesh.instanceColor.array.set(d.instanceColor.array.subarray(0, o.count * 3), p.n * 3);
      p.n += o.count;
    }
    for (const { mesh, n } of packs.values()) {
      mesh.visible = n > 0;
      mesh.count = n;
      for (const a of [mesh.instanceMatrix, mesh.instanceColor]) if (a && n) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    }
  };
  // 그리기 직전, 카메라 자리가 정해진 뒤에 부른다
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, sc, camera, ...rest) {
    before.call(this, renderer, sc, camera, ...rest);
    if (!group.visible) return;
    find();
    view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    now.length = 0;
    const e = camera.matrixWorld.elements;
    for (const o of cells) if (o.visible && view.intersectsSphere(o.boundingSphere)) { const c = o.boundingSphere.center; o.userData.near = (c.x - e[12]) ** 2 + (c.z - e[14]) ** 2; now.push(o); }
    now.sort((a, b) => a.userData.near - b.userData.near); // 가까운 칸부터: 가려진 곳을 덜 칠한다
    // 드는 칸·모양·외곽선·자리·색이 지난번과 같으면 그대로 쓴다
    let k = 0, same = true;
    const put = (v) => { if (last[k] !== v) { last[k] = v; same = false; } k++; };
    for (const o of now) { put(o.id); put(o.geometry.id); put(o.count); put(o.children[0]?.visible ?? false); put(o.instanceMatrix.version); put(o.instanceColor?.version ?? 0); }
    if (last.length !== k) { last.length = k; same = false; }
    if (!same) fill();
  };
}
