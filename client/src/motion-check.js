// 몬스터 동작 재기 (_motion-check.html?m=yeou,parao): 모든 동작을 1초 60장면으로 돌리며 어색한 순간을 숫자로 찾는다. 결과는 window.OUT
//   튐: 한 장면 사이에 부품이 갑자기 옮겨 감 (앞뒤 장면보다 몇 배 빠름) · 깜빡: 큰 부품이 갑자기 나타나거나 사라짐
//   묻힘: 땅 밑으로 들어간 깊이 · 뜸: 땅에서 떨어진 높이 · 걸음: 발이 땅을 짚은 동안 뒤로 미는 빠르기 (실제 걷는 빠르기와 같아야 안 미끄러진다)
//   &v=0.045  이 빠르기로 걷는다고 알려 주고 잼 (게임 빠르기 m/초 ÷ (5.1 × 몬스터 크기))
// 길이는 모두 몸 도안 단위 (몬스터 키가 0.1~0.2)
import * as THREE from 'three';

const DT = 1 / 60, OUT = (window.OUT = {}), V = Number(new URLSearchParams(location.search).get('v') ?? 0);
const { COMMON_MOTIONS } = await import('./monsters/forestkit.js');
for (const id of new URLSearchParams(location.search).get('m').split(',')) {
  const mod = await import(`./monsters/${id}.js`), make = mod[`create${id[0].toUpperCase()}${id.slice(1)}`];
  const M = { ...COMMON_MOTIONS, ...mod[`${id.toUpperCase()}_MOTIONS`] };
  const rep = (OUT[id] = { jump: [], pop: [], sink: {}, walk: null });
  const names = Object.keys(M).filter((n) => n !== 'spawn');
  // 이어 붙일 차례: 저마다 대기 → 동작 → 대기, 그리고 동작 한가운데서 걷기·맞음으로 끊기는 때
  const runs = [];
  for (const n of names) {
    const L = M[n].loop ? 2.6 : M[n].dur;
    runs.push([['idle', 0.7], [n, L + (n === 'die' ? -0.05 : 0.02)], ...(n === 'die' ? [] : [['idle', 0.6]])]);
    if (!['idle', 'walk', 'hit', 'die'].includes(n)) runs.push([['idle', 0.7], [n, L * 0.5], ['hit', 0.92]], [['walk', 0.7], [n, L * 0.45], ['walk', 0.5]]);
  }
  for (const run of runs) {
    const fxP = new THREE.Group(), K = make({ fxParent: fxP }), v = new THREE.Vector3();
    K.update(DT);
    const parts = [];
    K.root.traverse((o) => {
      if (!o.isMesh || o.userData.isOutline || o.userData.glow || ['땀', '조각', '연기'].includes(o.name)) return;
      for (let p = o; p; p = p.parent) if (p.name === '화남' || p.isSprite) return;
      const g = o.geometry, P = g.attributes.position; g.computeBoundingBox();
      const c = g.boundingBox.getCenter(new THREE.Vector3()), size = g.boundingBox.getSize(new THREE.Vector3()).length();
      // 재는 점: 가운데와 가장 먼 꼭짓점 둘
      const pts = [c]; let far = null, best = 0;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const d = v.distanceTo(c); if (d > best) { best = d; far = v.clone(); } }
      if (far) { pts.push(far); let b2 = 0, f2 = null; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const d = v.distanceTo(far); if (d > b2) { b2 = d; f2 = v.clone(); } } pts.push(f2); }
      parts.push({ o, pts, size, hist: [], step: Math.max(1, Math.floor(P.count / 60)) });
    });
    const tag = [], title = run.map((r) => r[0]).join('→');
    let f = 0;
    for (const [n, len] of run) {
      K.play(n);
      for (let k = 0; k < Math.round(len / DT); k++, f++) {
        if (V) K.setSpeed?.(V);
        K.update(DT);
        K.root.updateMatrixWorld(true);
        tag.push(`${n}@${(k * DT).toFixed(2)}`);
        let low = 1e9, lowN = '';
        for (const p of parts) {
          let vis = true;
          for (let q = p.o; q; q = q.parent) if (!q.visible) { vis = false; break; }
          const sc = v.setFromMatrixScale(p.o.matrixWorld).length() / Math.sqrt(3);
          p.hist.push(vis ? { p: p.pts.map((q) => q.clone().applyMatrix4(p.o.matrixWorld)), sc } : null);
          if (vis && f % 3 === 0 && run.length === 3 && run[0][0] === 'idle' && run[2][0] === 'idle' || (vis && f % 3 === 0 && n === 'die')) {
            const P = p.o.geometry.attributes.position;
            for (let i = 0; i < P.count; i += p.step) { const y = v.fromBufferAttribute(P, i).applyMatrix4(p.o.matrixWorld).y; if (y < low) { low = y; lowN = p.o.name; } }
          }
        }
        if (n === 'die' && Math.abs(k * DT - 1.0) < 0.004) { // 쓰러져 누운 순간 땅에 묻힌 부품들
          rep.lie = {};
          for (const p of parts) { if (!p.hist.at(-1)) continue; const P = p.o.geometry.attributes.position; let y0 = 9; for (let i = 0; i < P.count; i++) y0 = Math.min(y0, v.fromBufferAttribute(P, i).applyMatrix4(p.o.matrixWorld).y); if (y0 < -0.004) rep.lie[p.o.name] = Math.min(rep.lie[p.o.name] ?? 0, +y0.toFixed(3)); }
        }
        if (low < 1e8) { const s = (rep.sink[n] ??= { lo: 9, hi: -9 }); if (low < s.lo) { s.lo = low; s.loAt = `${(k * DT).toFixed(2)} ${lowN}`; } if (low > s.hi) { s.hi = low; s.hiAt = `${(k * DT).toFixed(2)} ${lowN}`; } }
      }
    }
    const jumps = {};
    for (const p of parts) {
      const H = p.hist;
      const d = (i) => (H[i] && H[i - 1] ? Math.max(...H[i].p.map((q, j) => q.distanceTo(H[i - 1].p[j]))) : 0);
      for (let i = 3; i < H.length - 3; i++) {
        if (!!H[i] !== !!H[i - 1]) { const s = p.size * (H[i] ?? H[i - 1]).sc; if (s > 0.012) (rep.pop.some((x) => x.o === p.o.name && x.at === tag[i]) || rep.pop.push({ o: p.o.name, at: tag[i], run: title, s: +s.toFixed(3), on: !!H[i] })); continue; }
        const x = d(i), near = Math.max(d(i - 1), d(i - 2), d(i + 1), d(i + 2));
        if (x > 0.005 && x > near * 2.6) { const e = (jumps[i] ??= { at: tag[i], run: title, d: 0, o: '' }); if (x > e.d) { e.d = +x.toFixed(4); e.o = p.o.name; e.near = +near.toFixed(4); } }
      }
      // 걸음: 땅 가까이 있는 동안의 앞뒤 빠르기
      if (title === 'idle→walk→idle' && /발|다리|아랫/.test(p.o.name)) {
        const a = H.map((h, i) => ({ h, i })).filter(({ h, i }) => h && tag[i].startsWith('walk') && +tag[i].slice(5) > 0.4);
        const y = a.map(({ h }) => Math.min(...h.p.map((q) => q.y))), lo = Math.min(...y);
        const vs = a.map(({ i }, k) => (k && y[k] < lo + 0.0012 && H[i - 1] ? (H[i].p[0].z - H[i - 1].p[0].z) / DT : null)).filter((q) => q !== null);
        if (vs.length > 3) { const mean = vs.reduce((s, q) => s + q, 0) / vs.length; ((rep.walk ??= {})[p.o.name] ??= []).push(+(-mean).toFixed(3)); }
      }
    }
    rep.jump.push(...Object.values(jumps));
    K.dispose?.();
  }
}
document.title = '다 잼';
