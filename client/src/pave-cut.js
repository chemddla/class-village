// 바닥 돌을 경계선에 맞춰 자르는 계산 (놓기는 decor.js paveParts, 검사는 pave-cut.check.js). ring: 볼록 다각형 [[x, z]…] (마을 좌표)
// 볼록한 돌 ring 을 직선으로 자른다: (px, pz) 를 지나고 (nx, nz) 쪽만 남긴다 (다 잘리면 빈 배열)
export function clipRing(ring, px, pz, nx, nz) {
  const D = ring.map(([x, z]) => (x - px) * nx + (z - pz) * nz);
  if (D.every((d) => d >= 0)) return ring;
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length, a = ring[i], b = ring[j];
    if (D[i] >= 0) out.push(a);
    if ((D[i] >= 0) !== (D[j] >= 0)) { const t = D[i] / (D[i] - D[j]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
export const ringArea = (ring) => Math.abs(ring.reduce((a, [x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]; return a + x * v - u * z; }, 0)) / 2;
// 돌에서 바닥 o 안에 든 쪽을 잘라 낸다: 네모·길 토막은 돌이 가장 덜 들어간 변에서, 둥근 광장은 돌 쪽 접선에서 곧게
export function cutOut(ring, o, x, z, R) {
  const a = o.area;
  if (a.r) {
    const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
    return d > a.r + R ? ring : clipRing(ring, o.x + (dx / d) * a.r, o.z + (dz / d) * a.r, dx / d, dz / d);
  }
  const box = (cx, cz, ux, uz, h, t1, ends) => { // 가운데 선이 (cx, cz) 에서 (ux, uz) 로 t1 만큼 · 반 너비 h
    const t = (x - cx) * ux + (z - cz) * uz, q = (z - cz) * ux - (x - cx) * uz, sd = q < 0 ? -1 : 1;
    if (t < -R || t > t1 + R || Math.abs(q) > h + R) return;
    const side = Math.abs(q) - h, back = ends[0] ? -t : -Infinity, front = ends[1] ? t - t1 : -Infinity; // 클수록 덜 들어갔다
    if ((!ends[0] && t < 0) || (!ends[1] && t > t1)) return; // 이어지는 토막 몫
    if (side >= back && side >= front) ring = clipRing(ring, cx - uz * h * sd, cz + ux * h * sd, -uz * sd, ux * sd);
    else if (back >= front) ring = clipRing(ring, cx, cz, -ux, -uz);
    else ring = clipRing(ring, cx + ux * t1, cz + uz * t1, ux, uz);
  };
  for (const [x0, x1, z0, z1] of a.rects ?? []) box(x0, (z0 + z1) / 2, 1, 0, (z1 - z0) / 2, x1 - x0, [1, 1]);
  if (a.path) for (let i = 1; i < a.path.length; i++) {
    const [ax, az] = a.path[i - 1], [bx, bz] = a.path[i], L = Math.hypot(bx - ax, bz - az) || 1;
    box(ax, az, (bx - ax) / L, (bz - az) / L, a.w / 2, L, [i === 1, i === a.path.length - 1]);
  }
  return ring;
}
