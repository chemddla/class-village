// 활쏘기 대결: 화살이 캐릭터 몸 어디에 맞았는지 (그린 모습 그대로의 관절 자리로 머리·몸통·팔·다리 둘레를 세운다)
// 엄폐물 밖으로 조금이라도 나온 부분에 맞으면 맞음. 머리면 head, 아니면 몸통 가운데 축에서 얼마나 가까운지 k (1 가까움 ~ 0 멂)
import * as THREE from 'three';

// 둘레 (m, 세상 크기): 머리 공 · 몸통 · 팔(위·아래) · 손 · 다리(위·아래). 캐릭터 크기 1.7배 기준으로 잰 값
const R = { head: 0.33, torso: 0.15, arm: 0.055, fore: 0.05, hand: 0.055, thigh: 0.07, shin: 0.06 };
const FAR = 0.45; // 팔·다리에 맞은 자리가 몸통 축에서 이만큼 떨어지면 k 0

// y: 관절 기준 높이 (관절 단위, 캐릭터 크기만큼 커진다)
const w = (o, y = 0) => o.localToWorld(new THREE.Vector3(0, y, 0));

// 선분 ab 와 선분 cd 의 가장 가까운 거리 제곱과 ab 위 자리 s (0~1)
const d1 = new THREE.Vector3(), d2 = new THREE.Vector3(), r0 = new THREE.Vector3(), q1 = new THREE.Vector3(), q2 = new THREE.Vector3();
export function segSeg(a, b, c, d) {
  d1.subVectors(b, a); d2.subVectors(d, c); r0.subVectors(a, c);
  const A = d1.dot(d1), E = d2.dot(d2), F = d2.dot(r0);
  let s, t;
  if (A < 1e-9 && E < 1e-9) { s = t = 0; } else if (A < 1e-9) { s = 0; t = THREE.MathUtils.clamp(F / E, 0, 1); } else {
    const C = d1.dot(r0);
    if (E < 1e-9) { t = 0; s = THREE.MathUtils.clamp(-C / A, 0, 1); } else {
      const B = d1.dot(d2), den = A * E - B * B;
      s = den > 1e-9 ? THREE.MathUtils.clamp((B * F - C * E) / den, 0, 1) : 0;
      t = (B * s + F) / E;
      if (t < 0) { t = 0; s = THREE.MathUtils.clamp(-C / A, 0, 1); } else if (t > 1) { t = 1; s = THREE.MathUtils.clamp((B - C) / A, 0, 1); }
    }
  }
  q1.copy(a).addScaledVector(d1, s); q2.copy(c).addScaledVector(d2, t);
  return { d2: q1.distanceToSquared(q2), s };
}

// 화살이 이번에 지나간 길 a→b 가 캐릭터(rig)에 닿았는지 → { s: 길 위 자리, head, k, at: 길 위 맞은 자리, bone: 맞은 부위 관절 (화살을 꽂아 붙일 곳) } 또는 null
export function bodyHit(rig, a, b) {
  const hd = w(rig.head, 0.02);
  const neck = w(rig.spine, 0.2);
  const hip = w(rig.pelvis, -0.05);
  const parts = [['head', hd, hd, R.head, rig.head], ['torso', hip, neck, R.torso, rig.spine]];
  for (const s of ['R', 'L']) {
    const sh = w(rig[`shoulder${s}`]), el = w(rig[`elbow${s}`]), hn = w(rig[`hand${s}`]);
    const hp = w(rig[`hip${s}`]), kn = w(rig[`knee${s}`]), ft = w(rig[`foot${s}`]);
    const [S, E, H, K] = [rig[`shoulder${s}`], rig[`elbow${s}`], rig[`hip${s}`], rig[`knee${s}`]];
    parts.push(['limb', sh, el, R.arm, S], ['limb', el, hn, R.fore, E], ['limb', hn, hn, R.hand, E], ['limb', hp, kn, R.thigh, H], ['limb', kn, ft, R.shin, K]); // 손은 손 자리(도구를 쥐는 곳) 대신 아래팔에 붙인다
  }
  let best = null;
  for (const [kind, c, d, r, bone] of parts) {
    const h = segSeg(a, b, c, d);
    if (h.d2 > r * r || (best && h.s >= best.s)) continue;
    best = { s: h.s, kind, at: q1.clone(), bone };
  }
  if (!best) return null;
  const { at, bone } = best;
  if (best.kind === 'head') return { s: best.s, head: true, k: 1, at, bone };
  if (best.kind === 'torso') return { s: best.s, head: false, k: 1, at, bone };
  // 팔·다리: 몸통 가운데 축에서 맞은 자리까지 멀수록 약하다 (FAR 만큼 멀면 0)
  const off = Math.sqrt(segSeg(best.at, best.at, hip, neck).d2);
  return { s: best.s, head: false, k: THREE.MathUtils.clamp(1 - off / FAR, 0, 1), at, bone };
}
