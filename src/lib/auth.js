/* ── 로그인 · 관심 종목 · 카톡 알림 (app.js 1566~1661줄) ─────────────────────────
   로그인: 백엔드 /api/auth/oauth(카카오·구글, 수퍼베이스 로그인)로 이동 → 돌아오면 주소 뒤 #access_token=… 을 읽어 이 브라우저에 보관
   관심 종목(하트): 로그인했으면 백엔드 /api/watchlist 에도 저장
   카톡 알림: /api/kakao/connect 로 카카오 동의 → 돌아오면 #kakao=connected */
import { API } from './env.js';
import { store } from './format.js';
import { toast, authBus } from './bus.js';

export const AUTH_KEY = 'nostra:auth';
export const auth = {
  get(){ try { return JSON.parse(localStorage.getItem(AUTH_KEY)); } catch { return null; } },
  set(v){ if (v) localStorage.setItem(AUTH_KEY, JSON.stringify(v)); else localStorage.removeItem(AUTH_KEY); authBus.emit(); },
};
export const AUTH_BACK = 'nostra:back';
// 12-09 사용자: 카톡 연결 없이 'AI 분석 카톡으로 보내기'를 누르면 동의만 받고 끝났음 → 보내려던 것을 기억해 뒀다가 연결되고 돌아오면 바로 보냄
const KAKAO_PENDING = 'nostra:kakaoPending';
/** 보내려던 카톡(경로·본문)을 기억하고 카카오 동의 화면으로 이동 */
export async function kakaoConnectThenSend(path, body){
  sessionStorage.setItem(KAKAO_PENDING, JSON.stringify({ path, body: body ?? null, at: Date.now() }));
  sessionStorage.setItem(AUTH_BACK, location.hash || '#home');
  try { const j = await api('/api/kakao/connect?back=' + encodeURIComponent(location.origin + location.pathname)); location.href = j.url; }
  catch (e) { sessionStorage.removeItem(KAKAO_PENDING); throw e; }
}
/** 카톡 연결에서 돌아온 뒤: 기억해 둔 것이 있으면 보냄 (30분 지난 것은 버림). 보냈으면 true */
export async function sendKakaoPending(){
  const raw = sessionStorage.getItem(KAKAO_PENDING); sessionStorage.removeItem(KAKAO_PENDING);
  let p; try { p = JSON.parse(raw); } catch { return false; }
  if (!p?.path || Date.now() - p.at > 30 * 60_000) return false;
  try { await api(p.path, { method: 'POST', ...(p.body ? { body: p.body } : {}) }); toast('카톡이 연결됐어요. 분석 리포트를 카톡 나와의 채팅으로 보냈어요'); }
  catch (e) { toast('카톡은 연결됐지만 리포트를 보내지 못했어요: ' + e.message); }
  return true;
}

/** 처음 열 때 주소 뒤 토큰·카톡 결과를 읽고 지움. 원래 보던 화면 주소로 바꿔 둠 (원본은 첫 화면을 그린 뒤 다시 그림 → 여기서는 그리기 전에 처리) */
export function readAuthHash(){
  const h = new URLSearchParams(location.hash.slice(1));
  const back = sessionStorage.getItem(AUTH_BACK) || '#home';
  const clean = () => { history.replaceState(null, '', location.pathname + location.search + back); sessionStorage.removeItem(AUTH_BACK); };
  if (h.get('access_token')) {
    localStorage.setItem(AUTH_KEY, JSON.stringify({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_at: Date.now() + (+h.get('expires_in') || 3600) * 1000 }));
    clean(); return { msg: '로그인했어요', sync: true };
  } else if (h.get('kakao')) {
    const ok = h.get('kakao') === 'connected';
    if (!ok) sessionStorage.removeItem(KAKAO_PENDING);
    clean(); return { pending: ok && !!sessionStorage.getItem(KAKAO_PENDING), msg: ok ? '카톡 알림이 연결됐어요. 카톡 \'나와의 채팅\'에서 확인 메시지를 봐 주세요' : '카톡 연결 실패: ' + (h.get('why') || '다시 시도해 주세요'), open: true };
  } else if (h.get('error_description') || h.get('error')) {
    clean(); return { msg: '로그인 실패: ' + (h.get('error_description') || h.get('error')).replace(/\+/g, ' ') };
  }
  return null;
}
export async function api(path, init = {}){
  let a = auth.get();
  if (!a) throw new Error('로그인이 필요해요');
  if (a.expires_at - Date.now() < 60_000) {
    const r = await fetch(API + '/api/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: a.refresh_token }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) { auth.set(null); throw new Error('로그인이 만료됐어요. 다시 로그인해 주세요'); }
    a = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + j.expires_in * 1000 };
    localStorage.setItem(AUTH_KEY, JSON.stringify(a));
  }
  const r = await fetch(API + path, { ...init, headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers, Authorization: 'Bearer ' + a.access_token } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) auth.set(null);
  if (!r.ok) throw new Error(j.error || '요청에 실패했어요');
  return j;
}
export async function loginWith(provider){
  sessionStorage.setItem(AUTH_BACK, location.hash || '#home');
  try {
    const r = await fetch(`${API}/api/auth/oauth?provider=${provider}&redirect_to=${encodeURIComponent(location.origin + location.pathname)}`);
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    location.href = j.url;
  } catch (e) { toast(e.message || '로그인 주소를 받지 못했어요'); }
}
export const watchBody = () => ({ alert_alt: true, alert_pred: true, alert_real: true });
/** 로그인 직후: 이 브라우저에 하트한 종목을 내 관심 종목(백엔드)에 올린 뒤, 서버 목록을 내려받아 하트를 맞춤 */
export async function syncFav(){
  const f = store.get('fav', []);
  await Promise.all(f.map(c => api(`/api/watchlist/${c}`, { method: 'PUT', body: JSON.stringify(watchBody()) }).catch(() => null)));
  await pullFav();
}
/** 서버 관심 종목 → 이 브라우저 하트 (같은 계정이면 다른 기기에서 담은 종목도 보이게, 12-07 옛 화면 → 12-08 React로 옮김) */
export async function pullFav(){
  try {
    const w = (await api('/api/watchlist')).watchlist || [];
    const codes = w.map(x => x.stock_code);
    if (JSON.stringify([...codes].sort()) !== JSON.stringify([...store.get('fav', [])].sort())) { store.set('fav', codes); (await import('./state.js')).render(); }
  } catch { /* 로그인 만료 등: 하트는 그대로 */ }
}
/** 하트를 누른 뒤: 로그인했으면 백엔드에도 같은 상태로 (원본 두 번째 click 처리) */
export function syncFavOne(code){
  if (!auth.get() || !code) return;
  setTimeout(() => { const on = store.get('fav', []).includes(code);
    api(`/api/watchlist/${code}`, on ? { method: 'PUT', body: JSON.stringify(watchBody()) } : { method: 'DELETE' })
      .then(() => on && toast('관심 종목 알림을 켰어요 · 카톡을 연결하면 카톡으로도 알려 드려요')).catch(err => toast(err.message)); }, 0);
}
/* 브라우저 알림(웹 푸시): 이 기기에서 켜기·끄기 */
export const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;
export async function pushSub(){ if (!pushOk()) return null; const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null; }
const u8 = b64 => { const s = atob((b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, c => c.charCodeAt(0)); };
const deviceName = () => { const u = navigator.userAgent; const os = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iOS' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : '기타'; const b = /SamsungBrowser/.test(u) ? '삼성 인터넷' : /Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : '브라우저'; return os + ' · ' + b; };
export async function pushOn(){
  if (!pushOk()) throw new Error(isIOS() ? '아이폰은 공유 → 홈 화면에 추가한 뒤 그 아이콘으로 열어 주세요' : '이 브라우저는 알림을 지원하지 않아요');
  const perm = await Notification.requestPermission();
  if (perm === 'denied') throw new Error('알림이 차단돼 있어요. 주소창 왼쪽 아이콘 → 알림을 허용으로 바꾼 뒤 새로고침해 주세요');
  if (perm !== 'granted') throw new Error('알림 허용 창이 닫혔어요. 스위치를 다시 눌러 허용을 골라 주세요');
  const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
  const k = await fetch(API + '/api/push/key').then(r => r.json());
  if (!k.public_key) throw new Error('알림 서버 설정이 아직 없어요');
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(k.public_key) });
  await api('/api/push/subscribe', { method: 'POST', body: JSON.stringify({ subscription: sub.toJSON(), device: deviceName() }) });
}
export async function pushOff(){
  const sub = await pushSub(); if (!sub) return;
  await api('/api/push/subscribe', { method: 'DELETE', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => null);
  await sub.unsubscribe();
}
