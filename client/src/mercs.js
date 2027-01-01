// 고양이 용병단 (화면): 용병들의 동작과 대화 (shared/mercs.js · server/mercs.js · docs/고양이_용병단_설계.md · 사무소 건물은 build.js)
// 단장은 사무소 안(merc-room.js)에 있고, 사냥터 용병들은 아주 가끔 들러 보고하고 쉬다 간다
// 자리는 서버 시각으로 정해져 모든 화면이 스스로 같은 자리에 그린다. 사냥터 전체를 돌다가 서 있는 동안 둘레(MERC_LEASH) 몬스터에게 달려가 친다
// 이야기하는 동안은 내 화면에서만 멈춰 있고, 끝나면 돌던 길을 빨리 걸어 따라잡는다 (cat.behind)
// 때린 피해는 그 몬스터를 맡은 화면(env.owns)만 서버에 알리고(mercHit), 서버가 모두에게 전한다
// 동료 (server/mercteam.js): 학생과 파티가 된 용병은 그 학생 곁을 따라다니며 그 학생이 때리는 몬스터를 함께 친다. 피해는 그 학생 화면만 알린다(mercAid)
import * as THREE from 'three';
import { MERCS, GROUNDS, TEAM, MERC_ACTS, MERC_DAY, MERC_LEASH, mercAt, mercGround, mercNo, mercDay, mercWhy, mercQuest, mercLv, mercDef, mercStops, mercNext, mercSees, MERC_SKILLS, mercSkillNo } from '../../shared/mercs.js';
import { ANIM, TOOLS, MONSTERS, JOB2, ARROW, BOLT, isBlocked, toCm } from '../../shared/world.js';
import { MERC_IN } from '../../shared/house.js';
import { fmtC } from './shop.js';
import { makeCatSteps, HUNT } from './cat-npcs.js';
import { updateCatBody } from './villager/animal-head.js';
import { MERC_COATS, buildMercWear, armMerc } from './villager/merc-wear.js';
import { GREAT_SLASH } from './villager/great-actions.js';
import { STAFF } from './villager/staff-actions.js';
import { STRUM } from './villager/harp-actions.js';
import { ZAP_OUT } from './villager/storm-actions.js';
import { makeQuestMark, setQuestMark, floatQuestMark, MARK_LIFT } from './quest-mark.js';

// 제 무기로 치기: 무기에 맞는 동작을 쓴다 (다른 무기의 동작을 쓰면 그 무기로 바꿔 쥔다). 화살·표창·마법 볼·음파는 동작이 맞는 순간 main.js hitFx 가 날린다
// reach 이만큼(m) 떨어져 친다 · at 맞는(쏘는) 순간 (초, main.js HIT_DELAY 와 같은 뜻) · fly 날아가는 빠르기 (m/초, 닿을 때 피해가 들어가게)
// aim [동작, 초] 먼저 겨눈다 · hold 스스로 끝나지 않는 동작을 이만큼(초) 하고 멈춘다
const OWN = {
  greatSword: { steps: [ANIM.GREAT_SLASH, ANIM.GREAT_SLASH2, ANIM.GREAT_SLASH3], reach: 1.3, at: GREAT_SLASH.dur * GREAT_SLASH.hit },
  knightSword: HUNT.woodSword,
  twinSword: { steps: [ANIM.TWIN1, ANIM.TWIN2, ANIM.TWIN3], reach: 1.1, at: 0.226 },
  crossStaff: { steps: [ANIM.STAFF_SWING1, ANIM.STAFF_SWING2, ANIM.STAFF_SWING3], reach: 1.1, at: STAFF[0].hit },
  shuriken: { steps: [ANIM.STAR1, ANIM.STAR2, ANIM.STAR3], reach: 4.5, at: 0.16, fly: JOB2.ninja.speed },
  huntBow: { aim: [ANIM.BOW_AIM, 0.9], steps: [ANIM.BOW_SHOT], reach: 6, at: 0.01, fly: ARROW.speed },
  stormBand: { steps: [ANIM.STORM_ZAP], reach: 4, at: ZAP_OUT + 0.1, hold: 1.1 },
  frostBook: { steps: [ANIM.STAFF_CAST], reach: 5, at: 0.72, fly: BOLT.speed },
  flameStaff: { steps: [ANIM.STAFF_CAST], reach: 5, at: 0.72, fly: BOLT.speed },
  woodHarp: { steps: [ANIM.HARP_STRUM1, ANIM.HARP_STRUM2, ANIM.HARP_STRUM3], reach: 4, at: STRUM.hit, fly: JOB2.bard.wave.speed },
};

// 직업 스킬: 동작 · 외치는 말 (세기·때는 shared/mercs.js MERC_SKILLS). 효과는 학생이 쓸 때와 같이 main.js hitFx 가 낸다
const SKILL = {
  great: { anim: ANIM.GREAT_THRUST, say: ['흐읍… 대검 찌르기다냥!', '수련을 게을리하면 안 된다냥!'] },
  dual: { anim: ANIM.TWIN_FLURRY, say: ['연속 베기다냥!'] },
  ninja: { anim: ANIM.STAR_STORM, say: ['표창 난무다냥!', '슉슉슉슉이다냥!'] },
  storm: { anim: ANIM.CHAIN_LIGHTNING, say: ['체인 라이트닝이다냥!', '찌리릿이다냥!'] },
  hunt: { anim: ANIM.SET_TRAP, say: ['덫을 놓았다냥!', '발밑을 조심해라냥!'] },
  frost: { anim: ANIM.ICE_ARROW, say: ['아이스 애로우다냥!', '꽁꽁 얼어라냥!'], fly: BOLT.speed },
  knight: { anim: ANIM.STRIKE_KNIGHT, say: ['강베기다냥!', '방패를 믿어라냥!'] },
  flame: { anim: ANIM.FLAMEBALL, say: ['플레임볼이다냥!', '뜨거운 맛이다냥!'], fly: BOLT.speed },
  priest: { anim: ANIM.HEAL_ALL_CAST, say: ['아프지 마라냥~', '내가 낫게 해 주겠다냥!'] },
  bard: { anim: ANIM.BRAVE_SONG, say: ['신나는 가락을 들어라냥~', '힘이 나는 노래다냥~'] },
};

const W = { SPEED: 1.5, RUN: 3.6, SWING: 2.2, STUCK: 4 }; // 걷기·뛰기 (m/s) · 한 대 사이 (초) · 막혀서 이만큼(초) 못 가면 순찰 자리로
const CATCH = 1; // 이야기하느라 늦은 만큼 따라잡는 빠르기 (제 걸음에 더하는 배수: 걷기 1.5 × (1 + 1) = 3 m/s, 뛰는 빠르기 3.6 보다 넉넉히 느려야 느린 기기에서도 처지지 않는다)
const HELD = 4 * 60000; // 이보다 오래(ms) 붙잡아 뒀으면 따라잡지 않고 지금 있을 자리로 옮긴다 (서버는 10분 전 자리까지만 받아 준다: server/mercs.js HELD)
const LEAVE = 5000; // 사냥터를 떠나기 이만큼(ms) 전에 인사하고 새 몬스터를 쫓지 않는다
const GREET = 3; // 이만큼(m) 안으로 새로 다가오면 인사

// take(부탁)·done(고마움)은 의뢰마다: shared/mercs.js 의 list 와 같은 차례
const TALK = {
  captain: { hi: ['고양이 용병단에 잘 왔다냥', '용병 사무소다냥, 무슨 일이냥?'], take: [
      ['가장 어려운 의뢰가 하나 있다냥', '필드보스를 쓰러뜨려 줄 용사를 찾는다냥'],
      ['던전 깊은 곳에서 으르렁 소리가 들린다냥', '우두머리를 잠재워 줄 용사를 찾는다냥'],
      ['요즘 사냥터 몬스터들이 너무 기세등등하다냥', '제법 센 녀석들로만 골라 혼내 주겠냥?'],
      ['사무소 벽을 더 튼튼하게 쌓으려 한다냥', '돌이 많이 든다냥, 힘 좀 써 주겠냥?'],
      ['오늘 저녁은 용병단 잔치다냥', '생선이 없으면 잔치가 아니다냥, 부탁한다냥'],
    ], done: [
      ['훌륭하다냥! 용병단의 이름으로 고맙다냥'],
      ['으르렁 소리가 뚝 그쳤다냥, 대단하다냥!'],
      ['사냥터가 한결 조용해졌다냥, 믿음직하다냥'],
      ['이만하면 용이 와도 끄떡없겠다냥!'],
      ['오늘 잔치의 주인공은 너다냥!', '제일 큰 놈은 내가 먹겠다냥… 흠흠'],
    ],
    story: [[`우리 용병단은 ${MERCS.length > 8 ? '열' : '여덟'} 마리다냥`, `들판과 숲과 늪${MERCS.length > 8 ? '과 사막' : ''}에 두 마리씩 나가 있다냥`, `부단장은 ${MERCS.length > 8 ? '네' : '세'} 곳을 돌며 모두를 살핀다냥`], ['가끔 한 마리씩 보고하러 들른다냥', '벽난로 앞 방석은 다들 제일 좋아한다냥'], ['손이 모자란 사냥터에는 가끔 파견을 보낸다냥', '누가 어디 있는지는 내 책상 위 명부를 봐라냥']] },
  vice: { hi: ['순찰 중이다냥, 이상 없냥?', '부단장 은비다냥'], take: [
      ['마침 손이 모자랐다냥', '이 사냥터를 한 바퀴 정리해 주겠냥?'],
      ['순찰길에 나뭇가지가 자꾸 망토에 걸린다냥', '길가 나무를 좀 손봐 주겠냥?'],
      ['순찰길에 돌부리가 많아 발을 찧었다냥', '아무에게도 말하지 말고, 바위 좀 캐 주겠냥?'],
      ['벌레가 자꾸 내 깃털 모자에 앉는다냥', '체통이 말이 아니다냥, 좀 잡아 주겠냥?'],
      ['오늘은 보고할 것이 산더미다냥', '나 대신 한 바퀴 돌며 살펴봐 주겠냥?'],
    ], done: [
      ['빈틈없는 솜씨다냥, 단장님께도 전하겠다냥'],
      ['망토가 무사하다냥, 깔끔한 솜씨다냥'],
      ['이제 뒷짐 지고 걸어도 되겠다냥'],
      ['모자가 다시 우아해졌다냥, 고맙다냥'],
      ['모두 이상 없냥? 좋다냥, 그대로 적어 두겠다냥'],
    ],
    story: [['나는 10분마다 사냥터를 옮긴다냥', '못 찾겠으면 사무소의 단장님께 물어봐라냥']] },
  field1: { hi: ['안녕냥! 신입 용병 콩이다냥!', '슉슉! 표창 던지기 연습 중이다냥!'], take: [
      ['내가 벽난로 장작 당번인데 깜빡했다냥!', '단장님이 아시기 전에 나무 좀 베어 주겠냥?'],
      ['사무소 꽃병을 내가 깨뜨릴 뻔했다냥!', '꽃은 다 쏟았다냥… 새로 꺾어다 주겠냥?'],
      ['표창 던지기 연습을 하다가 다 흩어졌다냥!', '뭐가 뭔지 모르겠다냥, 떨어진 건 다 주워 주겠냥?'],
      ['나비를 쫓다가 순찰을 빼먹었다냥!', '또 빼먹기 전에 네가 먼저 잡아 주겠냥?'],
      ['날개콩이랑 짹짹이가 내 간식 위에 앉아 안 비킨다냥!', '닌자 체면이 있지, 쫓아내는 걸 도와주겠냥?'],
    ], done: [
      ['우와, 장작이 산더미다냥!', '단장님께는 비밀이다냥, 쉿!'],
      ['처음 꽃보다 더 예쁘다냥!', '꽃병은 이제 두 손으로 들겠다냥'],
      ['내 표창보다 다른 게 더 많다냥?', '그래도 깨끗해졌다냥, 고맙다냥!'],
      ['이제 순찰에만 집중할 수 있다냥!', '…저기 나비다냥! 아, 아니다냥'],
      ['간식을 되찾았다냥! 슉슉!', '다음 간식은 너랑 나눠 먹겠다냥'],
    ],
    story: [['나는 닌자다냥! 아직 신입이지만 말이다냥', '표창은 세 번째에 힘껏 던져야 제일 세다냥'], ['살금살금 다가가려고 했는데 배에서 꼬르륵 소리가 났다냥', '닌자도 간식은 먹어야 한다냥']] },
  field2: { hi: ['찌릿! 내 팔찌는 만지지 마라냥'], take: [
      ['하악냥이랑 깍깍이는 날쌔서 골치다냥', '너도 발이 빠르냥? 도와주겠냥?'],
      ['바위에 손을 대면 찌릿한 게 땅으로 빠진다냥', '팔찌를 식힐 돌이 필요하다냥, 캐 주겠냥?'],
      ['내가 물에 손을 넣으면 물고기가 다 달아난다냥', '전기 때문이다냥… 대신 낚아 주겠냥?'],
      ['학용품 녀석들이 내 정전기에 자꾸 달라붙는다냥', '털이 무거워 죽겠다냥, 좀 떼어 주겠냥?'],
      ['포탈이 지지직거린다는 말이 있다냥', '내가 가면 더 지지직거린다냥, 살펴봐 주겠냥?'],
    ], done: [
      ['나보다 빠른 것 같다냥… 제법이다냥!'],
      ['오오, 찌릿한 게 쏙 빠졌다냥!'],
      ['구울 필요도 없다냥, 내가 만지면 익는다냥!'],
      ['몸이 가볍다냥! 이제 번개처럼 달리겠다냥'],
      ['다 멀쩡하냥? 역시 내 탓이었다냥…'],
    ],
    story: [['나는 전격술사다냥, 손끝에서 번개가 나간다냥', '그래서 단장님이 번개라고 불러 준다냥'], ['비 오는 날엔 털이 다 곤두선다냥', '정전기 때문에 아무도 옆에 안 앉는다냥…']] },
  forest1: { hi: ['숲 어귀는 내가 지킨다냥'], take: [
      ['비가 와서 흙길이 또 패였다냥', '돌로 메워야 하는데, 바위 좀 캐 주겠냥?'],
      ['활이 낡아서 새로 깎아야 한다냥', '좋은 나무를 고르려면 많이 찍어 봐야 한다냥, 도와주겠냥?'],
      ['도토리 다람쥐가 내 모자를 도토리로 안다냥', '버섯 지우개는 내 발자국을 지운다냥, 쫓아 주겠냥?'],
      ['숨을 참고 겨누는데 벌레가 코에 앉는다냥', '에취 하면 다 도망간다냥, 좀 잡아 주겠냥?'],
      ['숲에 흘린 것들이 많으면 덫을 숨길 수 없다냥', '바닥에 떨어진 것 좀 주워 주겠냥?'],
    ], done: [
      ['이제 발이 안 빠지겠다냥, 고맙다냥'],
      ['결이 곧은 나무다냥, 좋은 활이 되겠다냥'],
      ['모자가 무사하다냥, 고맙다냥'],
      ['코가 조용하다냥… 이제 한 발에 맞히겠다냥'],
      ['숲 바닥이 말끔하다냥, 사냥꾼 눈이구나냥'],
    ],
    story: [['숲에서는 흙길을 따라가라냥', '길을 벗어나면 지도가 안개에 가려진다냥'], ['사냥꾼은 서두르지 않는다냥', '시위를 끝까지 당기고, 숨을 참고, 톡 놓는다냥']] },
  forest2: { hi: ['여기까지 왔냥? 대단하다냥'], take: [
      ['버섯국을 끓이려는데 냄비밖에 없다냥', '순찰 도는 동안 버섯 좀 따 주겠냥?'],
      ['다친 친구에게는 생선죽이 제일이다냥', '숲속 샘에서 물고기 좀 낚아 주겠냥?'],
      ['개굴이랑 이끼 나무자가 밤새 시끄럽다냥', '다친 친구들이 잠을 못 잔다냥, 조용히 시켜 주겠냥?'],
      ['벌레가 약초 잎을 다 갉아 먹는다냥', '다치지 않게 살살 잡아 주겠냥?'],
      ['약을 달이려면 불을 오래 때야 한다냥', '땔감이 모자란다냥, 나무 좀 찍어 주겠냥?'],
    ], done: [
      ['냄비가 넘치겠다냥! 한 그릇 먹고 가라냥'],
      ['싱싱하다냥! 이 죽이면 금방 나을 거다냥'],
      ['다들 새근새근 잘 잔다냥, 고맙다냥'],
      ['약초가 다시 파릇파릇하다냥, 고맙다냥'],
      ['보글보글 잘 끓는다냥', '쓰지 않게 꿀도 넣겠다냥'],
    ],
    story: [['골짜기 샘물 소리를 들으면 마음이 편하다냥', '밤에는 반딧불도 놀러 온다냥'], ['나는 사제다냥, 다친 용병은 다 내가 돌본다냥', '말 안 듣는 몬스터는 이 십장으로 콩 때려 준다냥']] },
  swamp1: { hi: ['발밑 조심해라냥, 늪이다냥'], take: [
      ['점심거리를 낚는데 한 마리도 못 잡았다냥', '비옷만 다 젖었다냥, 대신 낚아 주겠냥?'],
      ['얼음 버섯 꼬치를 새로 만들어 봤다냥', '맛은 아직 모른다냥, 버섯 좀 따 주겠냥?'],
      ['소금쟁이랑 우렁이가 내 얼음판을 차지했다냥', '미끄럼을 못 탄다냥, 비켜 달라고 해 주겠냥?'],
      ['진흙에 장화가 자꾸 빠진다냥', '디딤돌을 놓으려는데 돌 좀 캐 주겠냥?'],
      ['늪 벌레가 비옷 속까지 들어온다냥', '간지러워서 책을 못 읽겠다냥, 잡아 주겠냥?'],
    ], done: [
      ['이걸 다 네가 낚은 거냥?', '나는 장화 한 짝을 낚았다냥'],
      ['꼬치가 꽁꽁 얼었다냥… 이가 시리다냥!', '그래도 맛있다냥, 고맙다냥'],
      ['슈우웅! 역시 미끄럼은 혼자 타야 제맛이다냥', '너는 특별히 태워 주겠다냥'],
      ['폴짝폴짝! 이제 장화가 뽀송하다냥'],
      ['드디어 다음 쪽을 읽을 수 있겠다냥, 고맙다냥'],
    ],
    story: [['진흙물에서는 걸음이 느려진다냥', '싸울 때는 흙길 위가 좋다냥'], ['나는 빙결술사다냥, 이 책을 펴면 얼음이 날아간다냥', '물웅덩이를 얼려서 미끄럼 타는 건 비밀이다냥']] },
  swamp2: { hi: ['안개 속에서 용케 찾아왔다냥'], take: [
      ['버들 웅덩이가 온통 몬스터 차지다냥', '힘 좀 빌려주겠냥?'],
      ['다리 널빤지가 삐걱거린다냥', '누가 빠지기 전에 고치겠다냥, 나무 좀 찍어 주겠냥?'],
      ['안개 속에서 발소리가 너무 많이 들린다냥', '누구든 좋다냥, 수를 좀 줄여 주겠냥?'],
      ['등불에 비친 게 전부 몬스터인 줄 알았다냥', '떨어진 물건이었다냥… 좀 치워 주겠냥?'],
      ['안개가 짙어 순찰길이 안 보인다냥', '눈 밝은 네가 한 바퀴 살펴봐 주겠냥?'],
    ], done: [
      ['든든하다냥, 다음에도 부탁한다냥'],
      ['이제 내가 뛰어도 안 부서지겠다냥'],
      ['늪이 조용하다냥… 이제 빗소리만 들린다냥'],
      ['이제 등불을 켜도 안 놀라겠다냥', '…놀란 적은 없다냥'],
      ['모두 무사하다니 다행이다냥, 고맙다냥'],
    ],
    story: [['안개가 짙은 날엔 소리로 길을 찾는다냥', '너도 귀를 쫑긋 세워 봐라냥'], ['기사는 맨 앞에 서는 고양이다냥', '친구가 뒤에 있으면 방패가 무겁지 않다냥']] },
  desert1: { hi: ['천막촌에 온 걸 환영한다냥', '모래바람 속을 걸어왔냥? 물부터 마셔라냥'], take: [
      ['모래바람이 불면 길 잃는 여행자가 꼭 생긴다냥', '나 대신 한 바퀴 돌며 살펴봐 주겠냥?'],
      ['노래를 불러 주면 물고기가 온다고 들었다냥', '다 거짓말이다냥, 대신 낚아 주겠냥?'],
      ['사막여우랑 컴퍼스 전갈이 천막 밑을 판다냥', '천막이 기울었다냥, 쫓아 주겠냥?'],
      ['벌레가 하프 줄에 앉아 소리가 안 난다냥', '공연 전에 좀 잡아 주겠냥?'],
      ['바람에 여행자들 짐이 다 날아갔다냥', '모래에 묻히기 전에 주워 주겠냥?'],
    ], done: [
      ['다들 무사하다니 다행이다냥', '덕분에 오늘은 해 지는 걸 볼 수 있겠다냥'],
      ['물고기에게는 노래보다 낚싯대구나냥', '오늘 노래는 너를 위해 부르겠다냥'],
      ['천막이 다시 반듯해졌다냥, 고맙다냥'],
      ['띠링~ 소리가 맑다냥! 맨 앞자리를 주겠다냥'],
      ['짐 주인들이 춤을 추며 좋아했다냥!'],
    ],
    story: [['내 이름은 해 질 때 태어나서 노을이다냥', '사막은 그때가 제일 예쁘다냥'], ['길을 잃으면 물가부터 찾아라냥', '오아시스 물은 마셔도 된다냥'], ['나는 노래하며 떠도는 음유시인이다냥', '이 하프 소리를 따라오면 천막촌이 나온다냥']] },
  desert2: { hi: ['덥다냥… 양산 그늘로 들어와라냥'], take: [
      ['돋보기 코브라가 햇볕을 모아 내 수염을 그을렸다냥!', '지우개 쇠똥구리는 지우개 똥을 내 그늘로 굴린다냥, 좀 말려 주겠냥?'],
      ['돌로 그늘을 쌓으면 양산을 안 들어도 된다냥', '바위 좀 캐 주겠냥? 나는 너무 덥다냥…'],
      ['각도기 산양이랑 색종이 도마뱀이 내 그늘을 뺏었다냥', '그늘은 하나뿐이다냥, 되찾아 주겠냥?'],
      ['낮잠 자는 사이 짐이 모래에 흩어졌다냥', '발바닥이 뜨거워 못 줍겠다냥, 도와주겠냥?'],
      ['유적을 순찰해야 하는데 양산이 부러졌다냥', '양산을 고치는 동안 대신 돌아 주겠냥?'],
    ], done: [
      ['속이 다 시원하다냥!', '이제 낮잠을 잘 수 있겠다냥'],
      ['그늘이 생겼다냥! 여기서 안 나가겠다냥'],
      ['내 그늘이 돌아왔다냥! 옆자리는 네 거다냥'],
      ['하나도 안 빠졌다냥, 고맙다냥!'],
      ['유적도 멀쩡하고 양산도 멀쩡하다냥!'],
    ],
    story: [['사막은 낮엔 뜨겁고 밤엔 춥다냥', '그래서 양산이랑 담요를 둘 다 챙긴다냥'], ['화염술사가 덥다고 하면 다들 웃는다냥', '불은 뜨겁고 해는 더 뜨겁다냥…']] },
};
// 사무소에 들른 용병: 인사 · 단장에게 하는 보고 · 단장의 대답
const VISIT = { hi: ['잠깐 들렀다냥, 금방 다시 나간다냥', '사무소에 오니 마음이 놓인다냥'], go: ['사무소에 들렀다 온다냥!', '단장님께 보고하러 간다냥!'], move: ['다음 사냥터로 간다냥!'],
  away: ['다른 사냥터로 파견 간다냥!', '파견 명령이다냥, 다녀오겠다냥!'], back: ['파견이 끝났다냥, 내 사냥터로 돌아간다냥!'], out: ['파견 나왔다냥, 여기는 내가 돕겠다냥!', '다른 사냥터 공기는 새롭다냥'],
  report: ['단장님, 오늘도 이상 없습니다냥!', '단장님, 순찰 보고 드립니다냥!'], reply: ['수고 많았다냥, 불 좀 쬐고 가라냥', '든든하다냥, 몸조심해라냥'] };
// 함께 싸우자는 말 · 함께 가게 됐을 때 · 거절당했을 때 · 헤어질 때
const JOIN = {
  captain: '좋은 솜씨다냥. 내 검도 보태겠다냥, 함께 싸우겠냥?', vice: '빈틈을 내가 메우겠다냥. 함께 싸우겠냥?',
  field1: '나도 끼워 줘라냥! 같이 싸우자냥!', field2: '둘이면 더 빠르다냥. 함께 싸우겠냥?',
  forest1: '숲에서는 둘이 든든하다냥. 함께 싸우겠냥?', forest2: '혼자는 힘들어 보인다냥. 도와줘도 되겠냥?',
  swamp1: '늪에서는 등을 맡길 동료가 필요하다냥. 함께 싸우겠냥?', swamp2: '안개가 짙다냥. 함께 싸우자냥.',
  desert1: '사막은 혼자 걷기엔 넓다냥. 함께 싸우겠냥?', desert2: '덥지만 도와주겠다냥. 함께 싸우겠냥?',
};
const PAL = { yes: ['좋다냥, 같이 가자냥!', '등은 내게 맡겨라냥!'], no: ['알겠다냥, 몸조심해라냥', '다음에 함께하자냥'], bye: ['즐거운 사냥이었다냥!', '또 함께 싸우자냥!'], hi: ['든든하지 않냥?', '다음 몬스터는 어디 있냥?'] };
const PALS = { side: 1.5, talk: 1.3, far: 18, from: 7, part: 3.2 }; // 학생 옆에 서는 거리 · 이야기할 때 거리 · 이보다 멀면 근처로 옮겨 온다 · 달려오기 시작하는 거리 (m) · 헤어지는 인사 (초)
const WHY = {
  ok: '내 의뢰는 오늘 이미 끝냈다냥, 내일 또 와라냥',
  day: `오늘 의뢰 ${MERC_DAY}건을 다 했다냥, 푹 쉬고 내일 보자냥`,
  tool: '내 일에는 도구가 있어야 한다냥, 작업대에서 만들어 와라냥',
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// 무엇을 얼마나 (받기 전에는 mercQuest 로 만든 것을 넣는다)
export function mercText(q) {
  const { kinds, boss, act, lo } = mercDef(q), stops = mercStops(q), where = q.g ? `${GROUNDS[q.g].name}에서 ` : act === 'dg' ? '' : act ? '어디서든 ' : '사냥터 어디서든 '; // 단장 의뢰는 어디서나
  if (boss) return `필드보스 ${q.n}마리 쓰러뜨리기`;
  if (stops) return `${where}${stops.map((s) => s.name).join(' → ')} 차례로 둘러보기`;
  if (act) return `${where}${MERC_ACTS[act].text(q.n, q.g)}`;
  return `${where}${lo ? `Lv ${lo} 이상 ` : ''}${kinds ? kinds.map((k) => MONSTERS[k].name).join('·') : '몬스터'} ${q.n}마리 쓰러뜨리기`;
}
const mercUnit = (q) => MERC_ACTS[mercDef(q).act]?.unit ?? '마리';
export const mercName = (i) => `${MERCS[i].at && i > 1 ? `${JOB2[MERCS[i].job].name} ` : ''}${MERCS[i].rank} ${MERCS[i].name}`; // 닌자 용병 콩이 · 단장 백호

// env: { scene, village 마을 그룹, labels 마을 이름표 목록, send, puff(x, z) 떠난 자리의 연기, here() 지금 맵, monsters(), alive(m), owns(id), me(), lv(), ready() 의뢰를 받을 수 있나,
//   open() 사무소가 서 있나, sid() 내 번호, charOf(sid) 그 학생 캐릭터, foe(sid) 그 학생이 방금 때린 몬스터, girth(m) 몬스터 몸 반지름 }
export function createMercs(env) {
  let off = 0; // 서버 시각 - 이 기기 시각 (ms): 태블릿 시계가 틀려도 같은 자리에
  let mc = null; // 내 의뢰 (서버 who.mc)
  let talking = -1;
  let team = new Map(); // 용병 번호 → { sid, until, ask, name } (서버 mercTeam)
  const made = []; // 만든 용병들: 그리기·막힘은 main.js 가 마을 고양이와 함께 챙긴다
  const now = () => Date.now() + off;
  const mine = () => mercDay(mc, new Date(now() + 9 * 3600e3).toISOString().slice(0, 10));
  const cats = MERCS.map((def, i) => ({ def, i, char: null, g: '', step: 0, cool: 0, hitT: 0, target: null, stuck: 0, holdT: 0, chaseT: 0, skip: null, near: false, behind: 0, heldAt: 0 }));

  function* make(cat) { // 그 맵에 처음 들어갔을 때 장면마다 한 조각씩 만든다 (다 될 때까지 cat.char 는 비어 있다)
    const { def } = cat;
    const char = yield* makeCatSteps({ name: mercName(cat.i), coat: MERC_COATS[def.id], size: def.size, dress: (rig) => buildMercWear(rig, def.id) });
    yield;
    armMerc(char, def.id, TOOLS.indexOf(def.tool));
    yield;
    let ready = false;
    env.warm(char.root).finally(() => { ready = true; }); // 셰이더·그림도 미리
    while (!ready) yield 'wait';
    cat.char = char;
    cat.holder = new THREE.Group(); // 다른 맵이면 통째로 숨긴다
    cat.holder.add(cat.char.root);
    env.scene.add(cat.holder);
    cat.mark = makeQuestMark();
    cat.mark.visible = false;
    cat.char.root.add(cat.mark);
    made.push(cat);
  }
  // 그 용병 머리 위 표시: done 다 한 의뢰를 알릴 수 있다 · do 이 용병의 의뢰를 하는 중 · take 받을 의뢰가 있다 (다른 의뢰를 하는 중이면 없음)
  function markOf(i) {
    if (!env.ready()) return null;
    if (env.mainOn?.(MERCS[i].id)) return 'take'; // 메인 퀘스트에서 이 용병에게 말을 걸 차례
    const m = mine(), why = mercWhy(m, i, env.lv(), env.own(), now());
    return why === 'done' ? 'done' : why === 'mine' ? 'do' : !why && !m.q ? 'take' : null;
  }
  function showMark(cat) {
    const k = talking === cat.i ? null : markOf(cat.i);
    if (k !== cat.mk) {
      cat.mk = k;
      cat.mark.visible = !!k;
      cat.char.titleLift = k ? MARK_LIFT : 0; // 말풍선은 표시 위로
      if (k) setQuestMark(cat.mark, k);
    }
    if (k) floatQuestMark(cat.mark, cat.char.label);
  }

  // 순찰하다 선 자리에서 가장 가까운 몬스터 (필드보스·졸개는 이름이 달라 빠진다)
  function prey(p, skip) {
    let best = null, bd = MERC_LEASH;
    for (const m of env.monsters()) {
      if (!GROUNDS[p.g]?.id.test(m.id ?? '') || m === skip || !env.alive(m)) continue;
      const d = Math.hypot(m.root.position.x - p.x, m.root.position.z - p.z);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  // (x, z) 에서 stop(m) 앞까지 걸어간다. 닿았으면 true
  function walk(cat, x, z, stop, speed, dt) {
    const { char } = cat, dx = x - char.x, dz = z - char.z, d = Math.hypot(dx, dz);
    if (d <= stop + 0.05) { cat.stuck = 0; return true; }
    const s = Math.min(speed * dt, d - stop), to = Math.atan2(dx, dz);
    // 나무·바위에 닿으면 비스듬히 비켜 간다 (75도까지만: 늘 조금씩 가까워져 같은 자리를 맴돌지 않는다)
    const rot = [0, 0.7, -0.7, 1.3, -1.3].map((a) => to + a).find((a) => !isBlocked(char.x + Math.sin(a) * s, char.z + Math.cos(a) * s, 0.3));
    if (rot === undefined) { cat.stuck += dt; char.targetRot = to; char.setAnim(ANIM.IDLE); return false; }
    char.setPose(char.x + Math.sin(rot) * s, char.z + Math.cos(rot) * s, rot);
    char.setAnim(speed >= W.RUN ? ANIM.RUN : ANIM.WALK);
    return false;
  }
  // 쏘는 길에 나무·바위가 없나 (있으면 더 다가간다)
  function clear(a, x, z) {
    const d = Math.hypot(x - a.x, z - a.z);
    for (let s = 0.5; s < d - 0.6; s += 0.4) if (isBlocked(a.x + (x - a.x) * s / d, a.z + (z - a.z) * s / d, 0.1)) return false;
    return true;
  }
  const face = ({ char, target }) => { const { x, z } = target.root.position; char.targetRot = Math.atan2(x - char.x, z - char.z); return Math.hypot(x - char.x, z - char.z); };
  function strike(cat, H) {
    const d = face(cat);
    cat.hitT = H.at + (H.fly ? Math.max(0, d - 0.9) / H.fly : 0);
    cat.holdT = H.hold ?? 0;
    cat.char.setAnim(H.steps[cat.step++ % H.steps.length]);
  }
  const swing = (cat, H) => { if (H.aim) { cat.char.setAnim(H.aim[0]); cat.holdT = H.aim[1]; } else strike(cat, H); };
  // 겨누거나 지지는 중: 몬스터를 따라 본다
  function aiming(cat, H, dt) {
    if (!(cat.holdT > 0)) return false;
    if (cat.target && env.alive(cat.target)) face(cat);
    if ((cat.holdT -= dt) > 0) return true;
    if (cat.target && cat.char.anim === H.aim?.[0]) strike(cat, H); else relax(cat);
    return true;
  }
  // 직업 스킬: 이번 차례에 아직 안 썼으면 다음에 칠 때 쓴다
  const ready = (cat) => MERC_SKILLS[cat.def.job].at && cat.skillNo !== mercSkillNo(cat.i, now());
  // 단장: 사무소에서 가까이 선 학생도 용병도 없을 때 대검을 찔러 보인다
  function showing(cat) {
    const no = mercSkillNo(cat.i, now()), close = (o) => Math.hypot(o.x - cat.char.x, o.z - cat.char.z) < 2.6;
    cat.skillNo ??= no; // 막 들어왔을 때 바로 휘두르지 않게
    return cat.skillNo !== no && !close(env.me()) && !cats.some((c) => c !== cat && c.holder?.visible && close(c.char));
  }
  function useSkill(cat, d) {
    const { job } = cat.def, S = SKILL[job], D = MERC_SKILLS[job];
    cat.skillNo = mercSkillNo(cat.i, now());
    if (cat.i === 0 || !cat.char.bubble) cat.char.say(pick(S.say), 2.5);
    cat.char.setAnim(S.anim);
    if (D.at) cat.skill = { no: cat.skillNo, t: S.fly ? -Math.max(0, d - 0.9) / S.fly : 0, k: 0, D };
  }
  // 스킬 피해가 들어갈 때마다, 이 화면이 맡은 몬스터 것만 서버에 알린다
  function skillStep(cat, dt) {
    const s = cat.skill;
    s.t += dt;
    for (; s.k < s.D.at.length && s.t >= s.D.at[s.k]; s.k++) for (const m of struck(cat, s.D)) if (env.owns(m.id)) env.send('mercHit', [cat.i, m.id, s.no, s.k]);
    if (s.k >= s.D.at.length) cat.skill = null;
  }
  function struck(cat, D) {
    const chain = cat.char.chainFx?.tg?.map((t) => t.mon); // 체인 라이트닝: 번개가 이어진 몬스터
    const { x, z } = cat.target.root.position, far = (m) => Math.hypot(m.root.position.x - x, m.root.position.z - z);
    return (chain ?? [...env.monsters()].filter((m) => m === cat.target || far(m) <= D.r).sort((a, b) => far(a) - far(b))).filter((m) => m.id && env.alive(m)).slice(0, D.max);
  }
  const relax = (cat) => { cat.skill = null; cat.hitT = cat.holdT = 0; cat.char.actLeft = 0; cat.char.setAnim(ANIM.IDLE); }; // 겨누던 것·지지던 것까지 멈춘다 (스스로 끝나지 않는 동작이라)
  function act(cat, p, dt) {
    const { char, def } = cat, H = OWN[def.tool];
    cat.cool -= dt;
    if (cat.hitT > 0 && (cat.hitT -= dt) <= 0 && cat.target && env.alive(cat.target) && env.owns(cat.target.id)) env.send('mercHit', [cat.i, cat.target.id]);
    if (cat.skill) skillStep(cat, dt);
    if (aiming(cat, H, dt) || char.actLeft > 0) return; // 휘두르는 중
    if (cat.aidT > 0) { cat.aidT = 0; cat.cool = Math.max(cat.cool, 1); useSkill(cat); return; } // 달래·노을: 학생을 돕는다 (때는 서버가, aid)
    if (MERC_SKILLS[def.job].show && p.g === 'office' && showing(cat)) { useSkill(cat); return; }
    if (p.walk) cat.skip = null;
    const m = p.walk || cat.bye ? null : prey(p, cat.skip);
    if (!m || cat.cool > 0) cat.chaseT = 0; else if ((cat.chaseT += dt) > W.STUCK) { cat.skip = m; cat.chaseT = 0; return; } // 나무를 돌며 이만큼 쫓아도 못 치면 이번에는 다른 몬스터를
    if (m) {
      const { x, z } = m.root.position;
      const skill = ready(cat), reach = (skill && MERC_SKILLS[def.job].reach) || H.reach;
      if (cat.cool > 0 && cat.target === m && Math.hypot(x - char.x, z - char.z) < H.reach + 0.9) { face(cat); char.setAnim(ANIM.IDLE); return; } // 숨 고르는 동안 조금 멀어진 것은 쫓지 않는다 (뛰기·서기가 번갈아 떨지 않게)
      if (cat.stuck < W.STUCK && walk(cat, x, z, reach > 2 && !clear(char, x, z) ? 1.5 : reach + 0.2, W.RUN, dt)) {
        char.targetRot = Math.atan2(x - char.x, z - char.z);
        if (cat.cool > 0) { char.setAnim(ANIM.IDLE); return; }
        cat.target = m;
        cat.cool = W.SWING;
        if (skill) { useSkill(cat, Math.hypot(x - char.x, z - char.z)); return; }
        swing(cat, H);
      } else if (cat.stuck >= W.STUCK) char.setAnim(ANIM.IDLE); // 막힌 곳 너머 몬스터: 다음 순찰까지 지켜본다
      return;
    }
    if (cat.stuck >= W.STUCK && p.walk) { char.setPose(p.x, p.z, char.targetRot); cat.stuck = 0; }
    const far = Math.hypot(p.x - char.x, p.z - char.z);
    cat.late = far > (cat.late ? 0.3 : 1); // 뒤처졌으면 다 따라잡을 때까지 뛴다 (걷기·뛰기가 번갈아 떨지 않게)
    if (walk(cat, p.x, p.z, 0, cat.late ? W.RUN : W.SPEED * 1.1, dt)) {
      if (p.rot !== undefined) char.targetRot = p.rot; // 사무소 안: 단장은 문 쪽, 들른 용병은 단장이나 벽난로·지도·의뢰판을 본다
      char.setAnim(p.walk ? ANIM.WALK : ANIM.IDLE); // 순찰 자리를 따라잡아도 걷는 중이면 걷기 그대로 (걷기·서기가 번갈아 떨지 않게)
    }
  }

  // ── 동료 ──
  // 학생 뒤쪽 옆자리. 용병이 둘이면 양옆으로
  function palSpot(cat, t, here) {
    const o = env.charOf(t.sid);
    if (!o || !GROUNDS[here]?.in(o.x, o.z)) return { g: '', pal: t }; // 다른 맵에 있으면 보이지 않는다
    const s = [...team].some(([i, u]) => u.sid === t.sid && i < cat.i) ? 1 : -1, a = o.targetRot + Math.PI + s * 0.9;
    return { g: here, x: o.x + Math.sin(a) * PALS.side, z: o.z + Math.cos(a) * PALS.side, walk: false, pal: t, o };
  }
  // 멀리 있던 용병이 학생 쪽으로 달려오기 시작하는 자리
  function comeFrom({ o, x, z }) {
    for (let k = 0; k < 8; k++) {
      const a = o.targetRot + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.6;
      const at = [o.x + Math.sin(a) * PALS.from, o.z + Math.cos(a) * PALS.from];
      if (!isBlocked(...at, 0.4)) return at;
    }
    return [x, z];
  }
  function palAct(cat, p, dt) {
    const { char, def } = cat, { o, pal } = p, H = OWN[def.tool];
    cat.cool -= dt;
    if (cat.hitT > 0 && (cat.hitT -= dt) <= 0 && pal.sid === env.sid() && cat.target && env.alive(cat.target)) env.send('mercAid', [cat.i, cat.target.id, toCm(char.x), toCm(char.z)]);
    if (aiming(cat, H, dt) || char.actLeft > 0) return;
    const away = Math.hypot(o.x - char.x, o.z - char.z);
    if (away > PALS.far || (cat.stuck >= W.STUCK && away > 4)) { env.puff(char.x, char.z); char.setPose(...comeFrom(p), char.targetRot); cat.stuck = 0; return; }
    const m = pal.ask ? null : env.foe(pal.sid), at = m?.root.position;
    if (m && Math.hypot(at.x - o.x, at.z - o.z) < TEAM.reach) {
      if (walk(cat, at.x, at.z, (H.reach > 2 && !clear(char, at.x, at.z) ? 1.5 : H.reach) + Math.max(0, env.girth(m) - 0.35), away > 6 ? 6.5 : 4.6, dt)) {
        char.targetRot = Math.atan2(at.x - char.x, at.z - char.z);
        if (cat.cool > 0) { char.setAnim(ANIM.IDLE); return; }
        cat.target = m;
        cat.cool = W.SWING;
        swing(cat, H);
      }
      return;
    }
    // 따라가기: 곁에 있으면 서 있고, 조금 멀어지면 옆자리까지 뛴다
    if (away < 2.6 && !cat.follow) { char.targetRot = pal.ask ? Math.atan2(o.x - char.x, o.z - char.z) : o.targetRot; char.setAnim(ANIM.IDLE); return; }
    cat.follow = !walk(cat, p.x, p.z, 0.15, away > 5 ? 7 : 4.6, dt);
  }

  // 손짓·끄덕임은 스스로 끝나지 않는 동작이라 secs 뒤에 멈춘다 (안 멈추면 그 자리에 굳는다)
  const pose = (cat, anim, secs) => { cat.char?.setAnim(anim); cat.poseT = secs; };
  let slow = 0, seeT = 0;
  function update(dt) {
    const here = env.here(), t = now(), me = env.me();
    if ((seeT -= dt) <= 0) { seeT = 0.5; if (me && env.ready() && mercSees(mine().q, me.x, me.z)) env.send('mercSee'); } // 둘러볼 곳에 왔다
    let one = false;
    for (const cat of cats) {
      const pal = team.get(cat.i);
      if (cat.part > 0 && talking !== cat.i && ((cat.part -= dt) <= 0 || pal || cat.g !== here)) { // 헤어지는 인사를 마치면 연기와 함께 제자리로
        if (!pal && cat.g === here) env.puff(cat.char.x, cat.char.z);
        cat.part = 0;
        if (!pal) cat.g = '';
      }
      if (pal) cat.behind = 0; else if (cat.behind > 0 && talking !== cat.i) cat.behind = Math.max(0, cat.behind - dt * 1000 * CATCH);
      const at = t - cat.behind;
      const p = talking === cat.i ? cat.p : (cat.p = pal ? palSpot(cat, pal, here) : cat.part > 0 ? { g: here, x: cat.char.x, z: cat.char.z, walk: false } : mercAt(cat.i, at, env.open())), on = p.g === here; // 이야기하는 동안은 떠나지 않는다
      if (!cat.char) {
        if (!on || one || !me) continue; // 한 번에 한 마리씩
        one = true;
        cat.making ??= make(cat);
        const t0 = performance.now(); // 한 장면에 4ms 까지만
        let done = false;
        for (let r = {}; !done && r.value !== 'wait' && performance.now() - t0 < 4;) { r = cat.making.next(); done = r.done; }
        if (!done) continue;
      }
      cat.holder.visible = on;
      if (!on) { if (cat.g && cat.g === here && Math.hypot(cat.char.x - MERC_IN[0], cat.char.z - MERC_IN[1]) > 1) env.puff(cat.char.x, cat.char.z); cat.g = ''; cat.bye = false; cat.behind = 0; continue; }
      const { char } = cat;
      if (cat.g !== p.g) { cat.g = p.g; cat.stuck = 0; cat.near = true; relax(cat); char.setPose(...(p.pal ? comeFrom(p) : [p.x, p.z]), p.rot ?? 0); }
      if (cat.poseT > 0 && (cat.poseT -= dt) <= 0 && (char.anim === ANIM.TALK || char.anim === ANIM.NOD || char.anim === ANIM.WAVE)) { char.setAnim(ANIM.IDLE); char.actLeft = 0; }
      if (cat.aidT > 0) cat.aidT -= dt; // 오래 바쁘거나 이야기하는 중이면 동작은 건너뛴다
      if (talking === cat.i) {
        char.targetRot = Math.atan2(me.x - char.x, me.z - char.z);
        if (char.actLeft <= 0) char.setAnim(ANIM.IDLE);
      } else if (cat.part > 0) { if (char.actLeft <= 0 && char.anim !== ANIM.WAVE) char.setAnim(ANIM.IDLE); }
      else if (p.pal) palAct(cat, p, dt);
      else act(cat, p, dt);
      if (cat.line && (cat.lineT -= dt) <= 0 && (!p.pal || Math.hypot(p.o.x - char.x, p.o.z - char.z) < 4 || cat.lineT < -4)) { char.say(cat.line, 5); if (char.actLeft <= 0) char.setAnim(cat.part > 0 || p.pal?.ask ? ANIM.WAVE : ANIM.NOD); cat.poseT = 2; cat.line = ''; }
      const to = !p.pal && !(cat.part > 0) && talking < 0 && p.g !== 'office' ? mercAt(cat.i, at + LEAVE, env.open()) : p, next = to.g;
      if (next !== p.g && !cat.bye) { char.say(pick(next === 'office' ? VISIT.go : to.away ? VISIT.away : p.away ? VISIT.back : VISIT.move), 4); if (char.actLeft <= 0) char.setAnim(ANIM.WAVE); }
      cat.bye = next !== p.g;
      if (p.report && !cat.report && talking < 0) { char.say(pick(VISIT.report), 4); pose(cat, ANIM.TALK, 3.5); cat.replyT = 4.5; }
      cat.report = p.report;
      if (cat.replyT > 0 && (cat.replyT -= dt) <= 0 && talking < 0 && cats[0].g === 'office') { cats[0].char.say(pick(VISIT.reply), 4); pose(cats[0], ANIM.NOD, 2.4); } // 단장이 학생과 나가 있으면 대답이 없다
      const close = !!me && Math.hypot(me.x - char.x, me.z - char.z) < GREET;
      if (close && !cat.near && !p.pal && !(cat.part > 0) && talking < 0 && cat.char.actLeft <= 0 && !cat.char.bubble) { char.say(pick(hello(cat)), 3); if (!prey(p)) char.setAnim(ANIM.WAVE); }
      cat.near = close;
      showMark(cat);
      cat.lag = (cat.lag ?? 0) + dt;
      if ((slow + cat.i) % (char.animEvery ?? 1)) continue; // 멀거나 화면 밖이면 몇 장면에 한 번만 (main.js 가 정한다)
      const step = Math.min(cat.lag, 0.25);
      cat.lag = 0;
      if (char.resting) { char.rest(step); continue; } // 보이는 거리 밖: 시간만 흐른다
      char.update(step);
      updateCatBody(char.villager.rig, char.time, false);
    }
    slow++;
  }

  const hello = ({ def, i, p }) => (p?.pal ? (p.pal.ask ? [JOIN[def.id]] : PAL.hi) : i && p?.g === 'office' ? VISIT.hi : p?.away ? VISIT.out : TALK[def.id].hi);
  const near = (x, z, reach) => {
    let best = -1, bd = reach;
    for (const { char, holder, i } of cats) {
      const d = holder?.visible ? Math.hypot(char.x - x, char.z - z) : Infinity;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  // 대화창 고르기 (client/src/talk.js 의 items)
  function items(i) {
    const m = mine(), why = env.ready() ? mercWhy(m, i, env.lv(), env.own(), now()) : 'tut', T = TALK[MERCS[i].id];
    const bye = { label: '다음에 또 올게' };
    const t = team.get(i), mineToo = t?.sid === env.sid();
    if (mineToo && t.ask) return [
      { label: '좋아, 함께 싸우자!', run: () => env.answer(i, true), say: () => [pick(PAL.yes)], then: [{ label: '가자!' }] },
      { label: '지금은 혼자 할게', run: () => env.answer(i, false), say: () => [pick(PAL.no)], then: [bye] },
    ];
    const quest = () => {
      if (why === 'done') return { label: '의뢰를 마쳤어요!', run: () => env.send('mercDone', i), say: () => (m.q.m === MERCS[i].id ? T.done[m.q.k ?? 0] : ['오, 의뢰를 마쳤냥? 내가 대신 전하겠다냥', '수고했다냥, 보상을 받아라냥!']), then: [bye] };
      if (why === 'mine') return { label: '의뢰가 뭐였더라?', say: () => [`${mercText(m.q)}다냥`, `지금까지 ${m.q.h}${mercUnit(m.q)}, ${m.q.n - m.q.h}${mercUnit(m.q)} 남았다냥`, ...(mercNext(m.q) ? [`다음은 ${mercNext(m.q).name}다냥, 지도를 펴 봐라냥`] : [])] };
      if (why) return { label: '의뢰 있어요?', say: () => [why === 'lv' ? `${mercLv(i, now()) > MERCS[i].q.lv ? '이번' : '내'} 의뢰는 Lv ${mercLv(i, now())}부터 맡길 수 있다냥` : why === 'tut' ? '마을 생활부터 익히고 오라냥 (튜토리얼)' : WHY[why]] };
      const q = mercQuest(i, env.lv(), env.own(), now());
      return { label: m.q ? '다른 의뢰로 바꾸기' : '의뢰 받기', say: () => [...T.take[q.k], `${mercText(q)}! 보상은 경험치 ${env.paced(q.xp)}, ${fmtC(q.c)}이다냥`, ...(m.q ? ['지금 하던 의뢰는 그만두게 된다냥, 괜찮냥?'] : [])], then: [
        { label: '좋아, 맡을게!', run: () => env.send('mercTake', i), say: () => ['부탁한다냥! 다 하면 용병단 누구에게나 알려 달라냥'], then: [{ label: '다녀올게!' }] },
        { label: '조금 있다가' },
      ] };
    };
    return [...(env.main?.(MERCS[i].id) ?? []), quest(),
      ...(mineToo ? [{ label: '이제 돌아가도 돼', run: () => env.send('mercBye', i), say: () => [pick(PAL.bye)], then: [bye] }] : []),
      ...(MERCS[i].id === 'captain' ? [{ label: '부단장은 어디 있어요?', say: () => [team.has(1) && !team.get(1).ask ? `은비는 지금 ${team.get(1).name}님과 함께 사냥 중이다냥` : mercAt(1, now(), env.open()).g === 'office' ? '마침 사무소에 들렀다냥, 여기 어디 있을 거다냥' : `은비는 지금 ${GROUNDS[mercGround(1, now())].name}에 있다냥`] }] : []),
      { label: '이야기 나누기', say: () => pick(T.story) }, bye];
  }

  return {
    cats: made, update, near, items,
    char: (i) => cats[i].char,
    greeting: (i) => pick(hello(cats[i])),
    gesture: (i) => pose(cats[i], ANIM.TALK, 2.5),
    talkWith: (i) => {
      if (talking >= 0) { // 붙잡아 둔 만큼 늦었다
        const cat = cats[talking];
        cat.behind += now() - cat.heldAt;
        if (cat.behind > HELD) { cat.behind = 0; if (cat.i && !team.has(cat.i)) { env.puff(cat.char.x, cat.char.z); cat.g = ''; } } // 단장은 늘 제자리
      }
      talking = i;
      if (i < 0) return;
      cats[i].heldAt = now();
      const { char } = cats[i], me = env.me();
      relax(cats[i]);
      if (team.get(i)?.sid === env.sid() && Math.hypot(char.x - me.x, char.z - me.z) < PALS.talk) { // 함께 싸우다 바싹 붙어 있으면 한 걸음 물러선다 (겹쳐 서면 내 캐릭터에 가려진다)
        const to = Math.atan2(char.x - me.x, char.z - me.z);
        const a = [0, 0.7, -0.7, 1.4, -1.4, 2.4, -2.4, 3.1].map((k) => to + k).find((k) => !isBlocked(me.x + Math.sin(k) * PALS.talk, me.z + Math.cos(k) * PALS.talk, 0.3));
        if (a !== undefined) { char.setPose(me.x + Math.sin(a) * PALS.talk, me.z + Math.cos(a) * PALS.talk, a + Math.PI); me.setPose(me.x, me.z, a); }
      }
    },
    healerNear: (x, z) => cats.some((c) => MERC_SKILLS[c.def.job].heal && c.holder?.visible && Math.hypot(c.p.x - x, c.p.z - z) < MERC_SKILLS[c.def.job].range + 3),
    aid: (i) => { cats[i].aidT = 3; },
    toolOn: (id) => cats.find((c) => c.target?.id === id)?.def.tool, // 이 몬스터를 치던 용병의 무기 (맞은 자리 불티·눈꽃·번개, main.js monHitFrom)
    // 서버가 보낸 내 의뢰: 막 다 했거나 둘러볼 곳 하나를 봤으면 그 의뢰를 돌려준다 (알림)
    onState([t, next]) {
      const was = mc?.q;
      off = t - Date.now();
      mc = next;
      return was && next?.q && was.m === next.q.m && was.h < next.q.h && (next.q.h >= next.q.n || mercNext(next.q)) ? next.q : null;
    },
    // 서버가 보낸 동료 목록: 새로 묻는 용병은 달려와 말을 걸고, 끝난 용병은 인사하고 떠난다
    onTeam(list) {
      const old = team;
      team = new Map((list ?? []).map(([i, sid, left, ask, name]) => [i, { sid, until: Date.now() + left, ask: !!ask, name }]));
      for (const [i, t] of team) {
        const was = old.get(i), cat = cats[i];
        if (was?.sid === t.sid && was.ask === t.ask) continue;
        cat.line = t.ask ? JOIN[cat.def.id] : pick(PAL.yes);
        cat.lineT = t.ask ? 0.4 : 0;
        cat.target = null;
        if (cat.char) relax(cat); // 쓰던 스킬·겨누던 것을 멈추고 간다
        cat.follow = true;
      }
      for (const [i, t] of old) if (!team.has(i)) {
        const cat = cats[i];
        cat.target = null;
        if (cat.char) relax(cat);
        cat.line = '';
        if (cat.char && cat.holder.visible) { cat.part = PALS.part; cat.line = pick(t.ask ? PAL.no : PAL.bye); cat.lineT = 0; }
      }
    },
    team: () => team,
    // 지도에 그릴 것: 그 맵에서 지금 용병이 있는 자리 · 둘러볼 차례인 용병의 자리(깃발)
    marks(g) {
      const next = env.ready() ? mercNext(mine().q) : null, out = next?.post && GROUNDS[g]?.in(next.x, next.z) ? [{ x: next.x, z: next.z, icon: '🚩', name: next.name }] : [];
      for (const { def, char, holder, p } of cats) if (def.rank === '용병' && p?.g === g) out.push({ ...(holder?.visible ? { x: char.x, z: char.z } : { x: p.x, z: p.z }), icon: '🐾', name: `용병 ${def.name}` });
      return out;
    },
    // 의뢰를 받거나 알리러 찾아갈 용병: 들판에서 가장 가까운 용병 (받을 수 있는 의뢰가 있는 용병만). 없으면 콩이가 있는 곳 { g, x, z }
    quester(x, z) {
      const m = mine(), done = m.q && m.q.h >= m.q.n, far = (p) => Math.hypot(p.x - x, p.z - z);
      const spots = cats.map(({ i, p }) => ({ i, ...(p ?? mercAt(i, now(), env.open())) })); // 함께 싸우는 중이면 그 학생 곁 (다른 맵이면 g 가 '')
      const kong = mercNo('field1');
      return spots.filter((p) => p.g === 'field' && (done || !mercWhy(m, p.i, env.lv(), env.own(), now()))).sort((a, b) => far(a) - far(b))[0] ?? (spots[kong].g ? spots[kong] : { ...mercAt(kong, now(), env.open()) });
    },
    // 이 용병들 가운데 지금 가장 가까운 용병이 있는 곳 { g, x, z } (메인 퀘스트 길 안내 · 다른 맵에서 함께 싸우는 중인 용병은 뺀다)
    where(ids, x, z) {
      return cats.filter((c) => ids.includes(c.def.id)).map(({ i, p }) => p ?? mercAt(i, now(), env.open())).filter((p) => p.g).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] ?? null;
    },
    now, // 서버 시각
    quest: () => (env.ready() ? mine().q : null),
    today: () => mine().ok.length,
  };
}
