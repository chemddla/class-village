// 선생님 Google 로그인 확인: 선생님 화면이 Firebase(클래스 아레나와 같은 프로젝트)로 Google 로그인을 하고 받은 ID 토큰을 보내면,
// Google 이 공개한 열쇠로 서명을 직접 확인한다 (Firebase 서버 라이브러리 없이)
import crypto from 'node:crypto';

export const FIREBASE_PROJECT = process.env.FIREBASE_PROJECT || 'class-arena-b4ee3';
const KEYS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let keys = new Map(); // kid → 공개 열쇠
let keysUntil = 0;
async function publicKey(kid) {
  if (Date.now() > keysUntil || !keys.has(kid)) {
    const r = await fetch(KEYS_URL);
    if (!r.ok) throw new Error(`Google 열쇠를 받지 못함 (${r.status})`);
    const { keys: list } = await r.json();
    keys = new Map(list.map((k) => [k.kid, crypto.createPublicKey({ key: k, format: 'jwk' })]));
    const age = Number(/max-age=(\d+)/.exec(r.headers.get('cache-control') ?? '')?.[1] ?? 3600);
    keysUntil = Date.now() + age * 1000;
  }
  return keys.get(kid);
}

const part = (s) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

// 맞으면 { uid, email, name }, 아니면 { error }
export async function verifyGoogle(idToken) {
  try {
    const [h, p, sig] = String(idToken ?? '').split('.');
    if (!sig) return { error: 'Google 로그인 정보가 없어요' };
    const head = part(h);
    const body = part(p);
    if (head.alg !== 'RS256') return { error: 'Google 로그인 정보가 이상해요' };
    const key = await publicKey(head.kid);
    if (!key || !crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), key, Buffer.from(sig, 'base64url'))) return { error: 'Google 로그인 정보가 맞지 않아요' };
    const now = Date.now() / 1000;
    if (body.aud !== FIREBASE_PROJECT || body.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT}`) return { error: '다른 곳의 로그인 정보예요' };
    if (!(body.exp > now) || body.iat > now + 300 || !body.sub) return { error: 'Google 로그인이 지났어요. 다시 로그인해 주세요' };
    if (!body.email || body.email_verified === false) return { error: '메일 주소가 확인된 Google 계정으로 로그인해 주세요' };
    return { uid: body.sub, email: String(body.email).toLowerCase(), name: String(body.name ?? '') };
  } catch (err) {
    console.error('[Google 로그인 확인]', err.message);
    return { error: 'Google 로그인을 확인하지 못했어요. 잠시 뒤에 다시 해 보세요' };
  }
}
