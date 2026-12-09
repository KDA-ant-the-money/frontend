/* 로그인 창 · 내 알림 창 (원본 openLogin·openMe와 그 click/change 처리) */
import { Fragment, useEffect, useRef, useState } from 'react';
import { store } from '../lib/format.js';
import { render } from '../lib/state.js';
import { toast, dlgBus } from '../lib/bus.js';
import { auth, api, loginWith, AUTH_BACK, pushOk, isIOS, pushSub, pushOn, pushOff } from '../lib/auth.js';

// 12-09 로그인 단추 로고: 카카오 말풍선(검정) · 구글 G(네 가지 색). 글자 앞에 붙임
const KAKAO_LOGO = <svg className="login-logo" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#000" fillOpacity=".9" d="M12 3C6.48 3 2 6.48 2 10.78c0 2.78 1.86 5.22 4.66 6.6l-.95 3.48c-.08.3.26.55.53.37l4.1-2.72c.55.07 1.1.11 1.66.11 5.52 0 10-3.48 10-7.84S17.52 3 12 3z"/></svg>;
const GOOGLE_LOGO = <svg className="login-logo" width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>;

// 원본 dlg(): <dialog class="me-dlg">, 바깥(배경)을 누르면 닫힘
// tabIndex -1 + 열 때 창 자체에 포커스: 안 그러면 첫 단추(닫기 ✕)에 포커스가 가서 아이폰에서 ✕ 둘레에 네모 테두리가 보였음 (12-08)
function Dlg({ id, dref, children }){
  return <dialog id={id} className="me-dlg" ref={dref} tabIndex={-1} onClick={e => { if (e.target === dref.current) dref.current.close(); }}>{children}</dialog>;
}
const showDlg = d => { d.showModal(); d.focus(); };
const Head = ({ title, close }) => <div className="me-h"><b>{title}</b><button className="me-x" data-act="dlgClose" aria-label="닫기" onClick={close}>✕</button></div>;

export function LoginDialog(){
  const d = useRef(null);
  useEffect(() => dlgBus.on(k => { if (k === 'login' && !d.current.open) showDlg(d.current); }), []);
  return <Dlg id="loginDlg" dref={d}>
    <Head title="노스트라 로그인" close={() => d.current.close()}/>
    <p className="me-p">관심 종목을 저장하고, 새 실적 예측·잠정실적·실제 실적이 나오면 카톡으로 받아 볼 수 있어요.</p>
    <div className="me-col"><button className="btn kakao" data-act="loginWith" data-v="kakao" onClick={() => loginWith('kakao')}>{KAKAO_LOGO}카카오로 시작하기</button><button className="btn" data-act="loginWith" data-v="google" onClick={() => loginWith('google')}>{GOOGLE_LOGO}구글로 시작하기</button></div>
  </Dlg>;
}

async function kakaoConnect(){ sessionStorage.setItem(AUTH_BACK, location.hash || '#home'); const j = await api('/api/kakao/connect?back=' + encodeURIComponent(location.origin + location.pathname)); location.href = j.url; }

// '보내기': 켜 둔 곳 모두로 (이 기기 브라우저 알림 + 카톡). 먼저 보내진 쪽이 오면 바로 알려 줌
function SendBtn({ x }){
  const [busy, setBusy] = useState(false);
  const send = async () => { setBusy(true);
    try {
      const jobs = [pushSub().then(sub => sub ? api('/api/push/send?code=' + x.stock_code, { method: 'POST' }) : Promise.reject(null)), api('/api/kakao/send?code=' + x.stock_code, { method: 'POST' })];
      let ok;
      try { ok = await Promise.any(jobs); }
      catch (agg) { throw (agg.errors || []).find(Boolean) || new Error('보낼 곳이 없어요'); }
      toast('보냈어요 · ' + (ok.title || '최근 소식'));
    } catch (err) { toast(err.message || '요청에 실패했어요'); } finally { setBusy(false); } };
  return <button className="btn sm me-send" data-act="ksend" data-v={x.stock_code} disabled={busy} aria-label={`${x.companies?.name || x.stock_code} 최근 소식 보내기`} onClick={send}>{busy ? '보내는 중' : '보내기'}</button>;
}

export function MeDialog(){
  const d = useRef(null);
  // view: null(처음·불러오는 중) | { err } | { k, w, psub }
  const [view, setView] = useState(null), [wait, setWait] = useState(false), [ver, setVer] = useState(0);
  const close = () => d.current.close();
  // 이미 열려 있으면(스위치·체크 뒤 새로 고침) 지금 화면을 그대로 두고 바꿔 끼움. 처음 열 때도 0.6초 넘게 걸릴 때만 '불러오는 중'
  const openMe = async () => {
    if (!d.current.open) { setView(null); setWait(false); showDlg(d.current); }
    const t = setTimeout(() => setWait(true), 600);
    let k = null, w = [], psub = null;
    try { [k, w, psub] = await Promise.all([api('/api/kakao/status'), api('/api/watchlist').then(j => j.watchlist || []), pushSub().catch(() => null)]); }
    catch (e) { clearTimeout(t); setView({ err: e.message }); return; }
    clearTimeout(t); setView({ k, w, psub }); setVer(v => v + 1);
  };
  const ref = useRef(openMe); ref.current = openMe;
  useEffect(() => dlgBus.on(k => { if (k === 'me') ref.current(); }), []);
  const fail = err => toast(err.message || '요청에 실패했어요');
  const logout = async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => null); auth.set(null); store.set('fav', []); render(); close(); toast('로그아웃했어요'); };   // 로그아웃하면 이 기기 하트도 비움 (다른 계정 하트가 남지 않게)
  const kalerts = async e => { const t = e.target;
    try {
      if (t.dataset.c !== '1') { t.checked = false; await kakaoConnect(); return; }
      const on = t.checked; t.disabled = true;
      try { await api('/api/kakao/alerts', { method: 'PUT', body: JSON.stringify({ on }) }); toast(on ? '카톡 알림을 켰어요' : '카톡 알림을 껐어요'); openMe(); }
      catch (err) { t.checked = !on; t.disabled = false; throw err; }
    } catch (err) { fail(err); t.disabled = false; } };
  const palerts = async e => { const t = e.target, on = t.checked; t.disabled = true;
    try { if (on) { await pushOn(); toast('이 기기로 알림을 보내 드려요'); } else { await pushOff(); toast('이 기기 알림을 껐어요'); } openMe(); }
    catch (err) { t.checked = !on; t.disabled = false; fail(err); } };
  const wdel = async code => { try { await api(`/api/watchlist/${code}`, { method: 'DELETE' }); store.set('fav', store.get('fav', []).filter(c => c !== code)); openMe(); render(); } catch (err) { fail(err); } };
  const wtoggle = async e => { const t = e.target;
    try { await api(`/api/watchlist/${t.dataset.v}`, { method: 'PUT', body: JSON.stringify({ [t.dataset.k]: t.checked }) }); toast('알림 설정을 저장했어요'); }
    catch (err) { t.checked = !t.checked; toast(err.message); } };

  let body;
  if (!view) body = <><Head title="내 알림" close={close}/><p className="me-p me-wait" hidden={!wait}>불러오는 중…</p></>;
  else if (view.err) body = <><Head title="내 알림" close={close}/><p className="me-p">{view.err}</p></>;
  else {
    const { k, w, psub } = view;
    const kakao = !k.ready ? <p className="me-p">카톡 알림은 백엔드 설정(카카오 키) 뒤에 켤 수 있어요.</p>
      : !k.connected ? <><p className="me-p">카톡 '나와의 채팅'으로 관심 종목 소식을 보내 드려요. 카카오에서 <b>카카오톡 메시지 전송</b>에 동의해 주세요.</p><button className="btn kakao" data-act="kconnect" onClick={() => kakaoConnect().catch(fail)}>카톡 알림 연결</button></>
      : <>{!k.can_send ? <p className="me-p">⚠️ {k.last_error || '다시 연결이 필요해요'}</p> : k.alerts_on === false ? <p className="me-p">카톡 알림을 꺼 뒀어요. 다시 켜면 그 뒤 소식부터 보내요.</p> : null}
         {k.can_send ? null : <div className="me-row"><button className="btn kakao" data-act="kconnect" onClick={() => kakaoConnect().catch(fail)}>다시 연결</button></div>}</>;
    const rows = w.length ? w.map(x => <li key={x.stock_code}><a href={`#stock-${x.stock_code}`} data-act="dlgClose" onClick={close}>{x.companies?.name || x.stock_code}</a>
        <label><input type="checkbox" data-act="wtoggle" data-v={x.stock_code} data-k="alert_pred" defaultChecked={!!x.alert_pred} onChange={wtoggle}/>예측</label>
        <label><input type="checkbox" data-act="wtoggle" data-v={x.stock_code} data-k="alert_real" defaultChecked={!!x.alert_real} onChange={wtoggle}/>실적</label>
        <label title="AI 분석이 새로 나오면 결론과 리포트 링크를 보내요"><input type="checkbox" data-act="wtoggle" data-v={x.stock_code} data-k="alert_report" defaultChecked={!!x.alert_report} onChange={wtoggle}/>리포트</label>
        {(k.connected && k.can_send && k.alerts_on !== false) || psub ? <SendBtn x={x}/> : null}
        <button className="me-x" data-act="wdel" data-v={x.stock_code} aria-label={`${x.companies?.name || x.stock_code} 빼기`} onClick={() => wdel(x.stock_code)}>✕</button></li>)
      : <li className="me-empty">종목 화면에서 ♡를 누르면 여기에 담겨요</li>;
    body = <>
      <Head title="내 알림" close={close}/>
      <section className="me-sec"><div className="me-sec-h"><h4>브라우저 알림</h4><label className="me-sw"><span className="sr">이 기기 브라우저 알림 켜기</span><input type="checkbox" role="switch" data-act="palerts" defaultChecked={!!psub} aria-label="이 기기 브라우저 알림 켜기" onChange={palerts}/></label></div>{!pushOk() ? <p className="me-p">{isIOS() ? <>아이폰은 공유 → <b>홈 화면에 추가</b>한 뒤 그 아이콘으로 열면 켤 수 있어요.</> : '이 브라우저는 알림을 지원하지 않아요.'}</p> : Notification.permission === 'denied' ? <p className="me-p">⚠️ 알림이 차단돼 있어요. 주소창 왼쪽 아이콘 → <b>알림</b>을 허용으로 바꾼 뒤 새로고침해 주세요.</p> : null}</section>
      <section className="me-sec"><div className="me-sec-h"><h4>카카오톡 알림</h4>{k.ready ? <label className="me-sw"><span className="sr">카카오톡 알림 켜기</span><input type="checkbox" role="switch" data-act="kalerts" data-c={k.connected ? 1 : 0} defaultChecked={k.connected && k.alerts_on !== false} aria-label="카카오톡 알림 켜기" onChange={kalerts}/></label> : null}</div>{kakao}</section>
      <section className="me-sec"><h4>관심 종목 {w.length}개</h4><ul className="me-list">{rows}</ul></section>
      <button className="btn ghost me-out" data-act="logout" onClick={logout}>로그아웃</button>
    </>;
  }
  return <Dlg id="meDlg" dref={d}><Fragment key={ver}>{body}</Fragment></Dlg>;
}
