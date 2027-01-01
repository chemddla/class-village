// 지역 이동 가림막 풍경 (main.js coverZone): 지역마다 하늘빛(sky)과 색연필 풍경(art)
// art 는 index.html 로딩 화면의 <g class="ld-art"> 안에 넣는 SVG 글이다. 선 색·굵기·떨림 거르개는 그 g 가 준다 (여기서는 모양과 칠한 색만)
// 자리: 가로 0~800 · 세로 0~240 (아래가 땅). 좁은 화면에서는 가운데 200~600 만 보이므로 중요한 것은 그 안에 둔다. 양옆 -600~1400 까지 땅을 깔아 넓은 화면도 채운다 (더 넓히면 떨림 거르개가 그만큼 넓은 그림을 만들어 느려진다)
// 우리 반 마을 풍경은 index.html 에 그려 둔 것을 그대로 쓴다 (입장 로딩 화면과 같음)
const hills = (far, near) => `<path d="M-600 260V185C-540 190-470 176-400 170S-150 215-20 168c90-46 210-58 330-30 80 18 150 20 230 2 90-20 190-14 280 26C960 206 1100 120 1300 140L1400 146V260z" fill="${far}"/>`
  + `<path d="M-600 260V218C-540 222-470 210-400 205S-140 235-20 206c120-34 250-40 380-18 150 26 300 12 460-24C900 152 1000 200 1200 200L1400 192V260z" fill="${near}"/>`;
const tree = (x, y, r, fill) => `<path d="M${x} ${y}v-28" fill="none" stroke-width="${r > 18 ? 6 : 5}"/><circle cx="${x}" cy="${y - r - 20}" r="${r}" fill="${fill}"/>`;
const pine = (x, y, s, fill) => `<path d="M${x} ${y}v-12" fill="none" stroke-width="6"/>`
  + `<path d="M${x - 21 * s} ${y - 10}L${x} ${y - 10 - 34 * s}L${x + 21 * s} ${y - 10}z" fill="${fill}"/>`
  + `<path d="M${x - 15 * s} ${y - 10 - 22 * s}L${x} ${y - 10 - 54 * s}L${x + 15 * s} ${y - 10 - 22 * s}z" fill="${fill}"/>`;
const flower = (x, y, fill) => `<path d="M${x} ${y}v-16" fill="none"/><circle cx="${x}" cy="${y - 21}" r="7" fill="${fill}"/>`;
const flame = (x, y, fill = '#ffb347') => `<path d="M${x} ${y}c-14-12-2-22 0-34 10 10 16 22 0 34z" fill="${fill}"/>`;
const torch = (x, y, fill) => `<path d="M${x} ${y}v-34" fill="none" stroke-width="5"/>` + flame(x, y - 28, fill);
const shard = (x, y, h, fill) => `<path d="M${x - h * 0.32} ${y}L${x} ${y - h}L${x + h * 0.36} ${y}z" fill="${fill}"/>`;
const reed = (x, y) => `<path d="M${x} ${y}v-50" fill="none"/><path d="M${x} ${y - 50}v-15" fill="none" stroke="#8a5a3a" stroke-width="9"/>`;
const snowPine = (x, y, s) => pine(x, y, s, '#8fbfa8') + `<path d="M${x - 15 * s} ${y - 10 - 22 * s}L${x} ${y - 10 - 54 * s}L${x + 15 * s} ${y - 10 - 22 * s}z" fill="#fffaf0"/>`; // 윗단에 눈이 쌓인 뾰족나무
// 안개 덩이: 구름 모양을 옆으로 길게 늘여 선 없이 옅게 (x·y 는 왼쪽 위, sx·sy 는 늘인 배율)
const fog = (x, y, sx, sy, op) => `<path transform="translate(${x} ${y}) scale(${sx} ${sy})" d="M40 62c-14 0-22-9-20-19 2-11 14-15 23-11 3-13 17-19 29-14 9 4 13 12 12 19 12-2 21 6 20 15-1 7-8 10-15 10z" fill="#fffaf0" stroke="none" opacity="${op}"/>`;
const butterfly = (x, y, fill) => `<circle cx="${x - 5}" cy="${y}" r="5.5" fill="${fill}"/><circle cx="${x + 5}" cy="${y}" r="5.5" fill="${fill}"/><path d="M${x} ${y - 7}v13" fill="none" stroke-width="3"/>`;
const bat = (x, y) => `<path d="M${x} ${y}q7-10 14 0q7-10 14 0" fill="none" stroke-width="3"/>`;
const cone = (x, y) => `<path d="M${x - 11} ${y}L${x} ${y - 28}L${x + 11} ${y}z" fill="#f27a63"/><path d="M${x - 6} ${y - 11}h12" fill="none" stroke="#fffaf0" stroke-width="4"/>`;
const hurdle = (x, y, w) => `<path d="M${x} ${y}v-26M${x + w} ${y}v-26" fill="none" stroke-width="5"/><path d="M${x - 5} ${y - 32}h${w + 10}v10h${-w - 10}z" fill="#fffaf0"/><path d="M${x + w / 2 - 7} ${y - 32}h14v10h-14z" fill="#f27a63"/>`;
// 도착 깃발의 바둑판 무늬: (x, y) 에서 가로 cols 칸 · 세로 2칸
const checks = (x, y, cols, w, h) => `<path d="${Array.from({ length: cols * 2 }, (_, i) => [i % cols, Math.floor(i / cols)]).filter(([c, r]) => (c + r) % 2 === 0).map(([c, r]) => `M${x + c * w} ${y + r * h}h${w}v${h}h${-w}z`).join('')}" fill="#4a3525" stroke="none"/>`;

export const ZONE_ART = {
  들판: {
    sky: '#c9ecff',
    art: hills('#bfe3a0', '#9fd47e') + tree(262, 184, 28, '#7cc46a') + tree(616, 182, 17, '#a9d88c')
      + '<path d="M326 186c-8-14 6-26 18-18 4-14 26-14 30 0 14-6 24 8 14 18z" fill="#7cc46a"/>'
      + '<path d="M474 180v-24M504 180v-24M534 180v-24M564 180v-24" fill="none" stroke-width="5"/><path d="M464 162h110M464 172h110" fill="none" stroke-width="4"/>'
      + flower(304, 182, '#ffce54') + flower(404, 186, '#ffb3c7') + flower(424, 182, '#ffce54') + flower(446, 188, '#fffaf0') + flower(590, 194, '#ffb3c7')
      + butterfly(356, 120, '#ffce54') + butterfly(512, 104, '#ffb3c7'),
  },
  '깊은 숲': {
    sky: '#cfe9d6',
    art: hills('#86c480', '#63a862') + pine(170, 198, 1.5, '#4f9a5f') + pine(680, 178, 1.6, '#4f9a5f')
      + pine(292, 184, 1.7, '#4f9a5f') + pine(556, 170, 1.8, '#4f9a5f') + tree(345, 180, 22, '#6dbb62') + tree(505, 168, 24, '#6dbb62')
      + pine(238, 190, 1.2, '#3f8a50') + pine(398, 170, 2, '#3f8a50') + pine(452, 168, 1.4, '#3f8a50') + pine(610, 176, 1.25, '#3f8a50')
      + '<path d="M372 200v-9" fill="none" stroke-width="5"/><path d="M361 191c0-14 22-14 22 0z" fill="#f27a63"/><path d="M532 196v-8" fill="none" stroke-width="5"/><path d="M523 188c0-12 18-12 18 0z" fill="#ffce54"/>',
  },
  '안개 늪': {
    sky: '#d6e4df',
    art: fog(400, 92, 2.1, 0.55, 0.6) + fog(20, 120, 2, 0.5, 0.55) + hills('#a3c2a0', '#93c4c9')
      + '<path d="M291 184c3-18 4-34 2-52l-20-16 4-5 19 13 4-22 7 1-3 24 18-16 5 5-20 20c2 16 3 30 6 48z" fill="#9a7b63"/>'
      + fog(140, 128, 2.4, 0.55, 0.7) + fog(470, 138, 2.2, 0.5, 0.65)
      + reed(232, 204) + reed(246, 209) + reed(396, 214) + reed(410, 219) + reed(424, 214) + reed(520, 224) + reed(534, 228)
      + '<ellipse cx="330" cy="228" rx="24" ry="8" fill="#8fc98a"/><circle cx="337" cy="223" r="5" fill="#ffb3c7"/><ellipse cx="470" cy="234" rx="20" ry="7" fill="#8fc98a"/><ellipse cx="600" cy="226" rx="24" ry="8" fill="#8fc98a"/>'
      + '<ellipse cx="600" cy="216" rx="12" ry="9" fill="#7cc46a"/><circle cx="594" cy="208" r="4" fill="#fffaf0"/><circle cx="606" cy="208" r="4" fill="#fffaf0"/>',
  },
  '모래바람 사막': {
    sky: '#ffe8bf',
    art: '<circle cx="258" cy="72" r="28" fill="#ffce54"/>' + hills('#f4d595', '#ebc173')
      + '<path d="M626 180l36-42 36 42z" fill="#e9bd68"/><path d="M536 178l62-72 62 72z" fill="#f0c877"/><path d="M598 106l20 72" fill="none"/>'
      + '<path d="M398 186v-66c0-16 24-16 24 0v66z" fill="#7cc46a"/><path d="M398 160h-12c-12 0-16-8-16-16v-12c0-9 13-9 13 0v9c0 4 2 6 5 6h10z" fill="#7cc46a"/><path d="M422 148h12c4 0 5-2 5-6v-12c0-9 13-9 13 0v14c0 12-7 17-16 17h-14z" fill="#7cc46a"/>'
      + '<path d="M479 186v-28c0-10 14-10 14 0v28z" fill="#93cf74"/><path d="M493 174h8c3 0 3-1 3-4v-6c0-6 9-6 9 0v8c0 8-5 10-10 10h-10z" fill="#93cf74"/>'
      + '<path d="M296 192c4-18 38-20 44 0z" fill="#d9b98a"/>'
      + '<path d="M306 132c18-10 34 8 52-2 8-5 5-14-3-11M458 92c20-9 36 8 58-1" fill="none" stroke="#d6a65a" stroke-width="3"/>',
  },
  던전: {
    sky: '#d8d3e6',
    art: bat(248, 84) + bat(566, 66) + hills('#b3a8c4', '#9a8fb0')
      + '<path d="M322 186c-8-70 30-112 108-112s116 42 108 110z" fill="#9b98a6"/><path d="M394 186v-44c0-48 72-48 72 0v44z" fill="#3a2f45"/><path d="M382 186v-46c0-64 96-64 96 0v46" fill="none"/>'
      + '<path d="M352 116h16M492 112h16M420 86h20" fill="none" stroke-width="2.5"/>'
      + torch(358, 186) + torch(502, 186)
      + shard(576, 192, 42, '#cdbcf7') + shard(600, 194, 28, '#cdbcf7') + shard(282, 190, 36, '#cdbcf7') + shard(260, 192, 22, '#cdbcf7'),
  },
  '레이드 싸움터': {
    sky: '#ffd8cc',
    art: hills('#dfa18b', '#cc866f') + '<path d="M212 198l22-86 18 40 16-62 28 106z" fill="#9c6d61"/><path d="M522 192l20-72 18 34 20-66 30 102z" fill="#9c6d61"/>'
      + '<path d="M372 186v-72" fill="none" stroke-width="5"/><path d="M372 116h-36l11 11-11 11h36z" fill="#ffce54"/>'
      + '<path d="M430 190v-122" fill="none" stroke-width="6"/><path d="M430 70h64l-17 19 17 19h-64z" fill="#f27a63"/><path d="M443 80l6 18M455 80l6 18M467 80l6 18" fill="none" stroke="#fffaf0" stroke-width="3.5"/>'
      + '<path d="M318 184h26l-6 13h-14z" fill="#6b4a40"/>' + flame(331, 184) + '<path d="M486 186h26l-6 13h-14z" fill="#6b4a40"/>' + flame(499, 186),
  },
  '몬스터 러시 야영지': {
    sky: '#ffe2c4',
    art: '<circle cx="614" cy="128" r="36" fill="#ffb347"/>' + hills('#d9c08f', '#c7a873') + tree(246, 186, 24, '#9fc27a')
      + '<path d="M298 184l34-48 34 48z" fill="#ffce54"/><path d="M324 184l8-24 8 24z" fill="#4a3525"/>'
      + '<path d="M428 104v-15" fill="none"/><path d="M428 90h19l-5 6 5 6h-19z" fill="#ffce54"/><path d="M366 190l62-86 62 86z" fill="#f27a63"/><path d="M412 190l16-46 16 46z" fill="#4a3525"/>'
      + '<path d="M510 192l36-10M510 182l36 10" fill="none" stroke-width="6"/><path d="M528 184c-18-14-4-28 0-44 14 14 20 28 0 44z" fill="#ffb347"/><path d="M528 182c-7-6-2-12 0-18 6 6 8 12 0 18z" fill="#ffce54" stroke="none"/>'
      + shard(586, 194, 30, '#c9a06a') + shard(606, 195, 30, '#c9a06a') + shard(626, 196, 30, '#c9a06a') + '<path d="M574 184h64" fill="none" stroke-width="4"/>',
  },
  '지하 던전': {
    sky: '#cfcfe2',
    art: hills('#9d99b8', '#85819f') + '<path d="M356 190v-56c0-70 148-70 148 0v56z" fill="#aeaabd"/><path d="M384 190v-50c0-40 92-40 92 0v50z" fill="#2d2b3c"/>'
      + '<path d="M430 82v17M390 98l9 13M470 98l-9 13" fill="none" stroke-width="2.5"/>'
      + '<g stroke-width="2.5"><path d="M408 168h44l-5-11h-34z" fill="#464260"/><path d="M402 179h56l-6-11h-44z" fill="#5a5674"/><path d="M396 190h68l-6-11h-56z" fill="#6f6b8c"/></g>'
      + torch(336, 190, '#a9d3f5') + torch(524, 190, '#a9d3f5')
      + shard(280, 192, 42, '#a9d3f5') + shard(302, 193, 26, '#a9d3f5') + shard(580, 194, 34, '#a9d3f5') + shard(604, 195, 50, '#a9d3f5') + shard(236, 198, 22, '#a9d3f5'),
  },
  '눈꽃 설산': {
    sky: '#cde4f3',
    art: '<path d="M436 192l72-118 34 50 30-36 90 104z" fill="#b9cde0"/><path d="M486 110l22-36 21 31-15 10-12-9z" fill="#fffaf0"/><path d="M555 108l17-20 19 22-13-4-10 8z" fill="#fffaf0"/>'
      + hills('#ffffff', '#dbe9f3') + snowPine(250, 190, 1.7) + snowPine(304, 184, 1.2) + snowPine(654, 182, 1.4) + snowPine(176, 198, 1.3)
      + '<circle cx="400" cy="172" r="19" fill="#fffaf0"/><circle cx="400" cy="142" r="13" fill="#fffaf0"/><path d="M389 153h22" fill="none" stroke="#f27a63" stroke-width="5"/><path d="M400 143l12 3" fill="none" stroke="#ffb347" stroke-width="4"/>'
      + '<circle cx="395" cy="138" r="1.6" stroke-width="2"/><circle cx="404" cy="137" r="1.6" stroke-width="2"/><path d="M382 166l-18-12M418 166l18-12" fill="none" stroke-width="3"/>'
      + [[236, 70], [300, 104], [362, 60], [452, 80], [340, 128], [600, 64], [672, 100], [150, 110]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#fffaf0" stroke="none"/>`).join(''),
  },
  '장애물 달리기': {
    sky: '#d3f0ff',
    art: hills('#bfe3a0', '#9fd47e') + '<path d="M372 190v-104M488 188v-102" fill="none" stroke-width="6"/><path d="M372 86h116v28h-116z" fill="#fffaf0"/>'
      + checks(372, 86, 6, 116 / 6, 14) + '<path d="M372 86h116v28h-116z" fill="none"/>'
      + hurdle(262, 192, 46) + hurdle(540, 194, 46) + cone(336, 198) + cone(614, 196) + cone(214, 200),
  },
  '활쏘기 대결장': {
    sky: '#e6efd8',
    art: hills('#bfe3a0', '#9fd47e') + tree(258, 186, 26, '#7cc46a') + '<path d="M398 164l-14 28M442 164l14 26" fill="none" stroke-width="5"/>'
      + '<circle cx="420" cy="132" r="38" fill="#fffaf0"/><circle cx="420" cy="132" r="25" fill="#f27a63"/><circle cx="420" cy="132" r="11" fill="#ffce54"/>'
      + '<path d="M423 129l58-43M481 86l11-2M481 86l2 11M472 93l11-2M472 93l2 11" fill="none"/>'
      + '<path d="M520 192v-26h52v26z" fill="#ffce54"/><path d="M572 192v-26h46v26z" fill="#ffce54"/><path d="M544 166v-25h50v25z" fill="#ffce54"/><path d="M538 166v26M556 166v26M590 166v26M562 141v25M578 141v25" fill="none" stroke-width="2.5"/>',
  },
};
