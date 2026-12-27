// 머리 위 퀘스트 표시: 색연필로 그린 작은 말풍선 (마을 고양이 main.js · 용병 mercs.js · 지도 minimap.js 가 같은 그림을 쓴다)
// take 받을 부탁이 있다 = 노란 ! · do 하는 중 = 종이색 점 셋 · done 다 했으니 알려 주기 = 초록 ?
import * as THREE from 'three';
import { DEFS } from './icons.js';

const INK = '#4a3525', PAPER = '#fffaf0'; // style.css 의 --line · --card
const VW = 24, VH = 26, PX = 8; // 그림 칸 (꼬리 끝이 아래 가운데) · 한 칸의 픽셀 수
const TALL = 0.7; // 화면 속 키 (m)
export const MARK_LIFT = 1.1; // 표시가 있으면 말풍선을 이만큼(m) 올린다 (titleLift). 위에서 내려다보면 높이 차이가 줄어 보여서 키보다 넉넉히

// 손으로 그은 듯 살짝 찌그러진 말풍선. 점 셋은 덜 급하니 납작하고 작게
const ROUND = 'M12.2 1.6C18.2 1.4 22.4 5.2 22.3 10.8 22.2 15.6 19.2 19 14.9 19.9L12.1 24.2 9.4 20C4.9 19.2 1.8 15.8 1.7 11 1.6 5.6 6 1.8 12.2 1.6z';
const FLAT = 'M12.1 7.2C18.4 7 22.3 9.3 22.3 13.6 22.3 17.4 19.4 19.7 14.7 20.1L12.1 24.2 9.5 20.2C4.7 19.8 1.7 17.6 1.7 13.8 1.7 9.4 5.8 7.4 12.1 7.2z';
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const MARKS = {
  take: { shape: ROUND, wash: '#ffce54', glyph: `<path d="M10.2 5.9C10.2 4.7 11 4.2 12 4.2s1.9.5 1.8 1.7L13.2 11.6c-.1.8-.5 1.2-1.2 1.2s-1.1-.4-1.2-1.2z"/>${dot(12, 16, 1.65)}` },
  do: { shape: FLAT, wash: 'none', glyph: dot(7.2, 13.7, 1.6) + dot(12, 13.5, 1.6) + dot(16.8, 13.7, 1.6) },
  done: { shape: ROUND, wash: '#93cf74', glyph: `<path d="M8.6 7.9C8.8 5.8 10.2 4.9 12.1 4.9c2 0 3.5 1.1 3.5 3 0 2.4-3.4 2.5-3.5 4.7" fill="none" stroke="${INK}" stroke-width="2.7" stroke-linecap="round"/>${dot(12.1, 16.2, 1.6)}` },
};

const pics = new Map(); // 표시 → { canvas, tex } (모두 같이 쓴다)
function pic(kind) {
  if (pics.has(kind)) return pics.get(kind);
  const { shape, wash, glyph } = MARKS[kind];
  const canvas = document.createElement('canvas');
  canvas.width = VW * PX;
  canvas.height = VH * PX;
  const tex = new THREE.CanvasTexture(canvas); // 멀면 작게 보이므로 줄인 그림(mipmap)을 쓴다
  tex.colorSpace = THREE.SRGBColorSpace;
  const img = new Image();
  img.onload = () => { canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height); tex.needsUpdate = true; };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" width="${canvas.width}" height="${canvas.height}">${DEFS}
<path d="${shape}" fill="${PAPER}"/>
${wash === 'none' ? '' : `<path d="${shape}" fill="${wash}" opacity="0.6"/><g filter="url(#lu-wash)" transform="rotate(-35 12 12)"><path d="${shape}" fill="${wash}" transform="rotate(35 12 12)"/></g>`}
<g filter="url(#lu-pencil)" fill="${INK}"><path d="${shape}" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>${glyph}</g></svg>`)}`;
  const p = { canvas, tex };
  pics.set(kind, p);
  return p;
}

// 머리 위에 띄울 표시 하나. setQuestMark 로 종류를 정한다
export function makeQuestMark() {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pic('take').tex, depthWrite: false, transparent: true }));
  s.renderOrder = 10;
  s.center.set(0.5, 0); // 꼬리 끝이 기준
  s.scale.set((TALL * VW) / VH, TALL, 1);
  return s;
}
export const setQuestMark = (mark, kind) => { mark.material.map = pic(kind).tex; };
// 이름표 바로 위에서 천천히 오르내린다 (매 화면)
export const floatQuestMark = (mark, label) => { mark.position.y = label.position.y + 0.2 + Math.sin(performance.now() / 300) * 0.04; };

// 지도: 꼬리 끝이 (0, 0) 을 가리키게 h 높이로 그린다
export function drawQuestMark(g, kind, h) {
  const w = (h * VW) / VH;
  g.drawImage(pic(kind).canvas, -w / 2, -h, w, h);
}
