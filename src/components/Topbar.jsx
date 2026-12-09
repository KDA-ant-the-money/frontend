/* 상단 줄 (원본 index.html의 header + 로고 애니메이션·검색·다크 모드·로그인 버튼) */
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { store } from '../lib/format.js';
import { current } from '../lib/state.js';
import { auth } from '../lib/auth.js';
import { authBus, dlgBus } from '../lib/bus.js';
import { useSearch } from './Search.jsx';

const SearchSvg = () => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M16.5 16.5 L21 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>;
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };

export default function Topbar({ route }){
  const [sopen, setSopen] = useState(false), [dark, setDark] = useState(isDark), [authed, setAuthed] = useState(() => !!auth.get());
  const logo = useRef(null), mark = useRef(null);
  // 상단바 검색창: 고르면 입력을 비우고, 모바일에서는 검색 줄을 닫음
  const { input, ul, inp } = useSearch(() => setSopen(false));
  useEffect(() => authBus.on(() => setAuthed(!!auth.get())), []);
  // 로고: 처음 열 때 형광 칸이 한 바퀴, 마우스를 올리고 있는 동안 계속 돌고, 떼면 지금 바퀴를 마치고 제자리에서 멈춤
  useEffect(() => {
    const m = mark.current, l = logo.current; let hover = false;
    m.classList.add('run');
    const it = () => { if (!hover) m.classList.remove('run'); }, en = () => { hover = true; m.classList.add('run'); }, lv = () => { hover = false; };
    m.addEventListener('animationiteration', it); l.addEventListener('mouseenter', en); l.addEventListener('mouseleave', lv);
    return () => { m.removeEventListener('animationiteration', it); l.removeEventListener('mouseenter', en); l.removeEventListener('mouseleave', lv); };
  }, []);
  const theme = () => {
    const root = document.documentElement, nowDark = isDark();
    root.dataset.theme = nowDark ? 'light' : 'dark'; store.set('theme', root.dataset.theme);
    setDark(!nowDark);
    current.draw && current.draw();
  };
  // 검색칸이 보이게 먼저 그린 뒤(flushSync) 바로 포커스: 숨은 칸엔 포커스가 안 가서 폰에서 한 번 더 눌러야 했음. 누른 순간 안에서 포커스해야 아이폰 자판도 뜸 (12-09)
  const tsearch = () => { const on = !sopen; flushSync(() => setSopen(on)); if (on) inp.current.focus(); };
  const home = !route.length, stocks = route[0] === 'stocks' || route[0] === 'stock';
  return (
    <header className={'topbar' + (sopen ? ' sopen' : '')}>
      <div className="wrap">
        <a className="logo" href="#home" aria-label="Nostra 홈" ref={logo}>
          <svg className="mark" viewBox="0 0 44 44" aria-hidden="true" ref={mark}><rect x="4" y="4" width="16" height="16" rx="4"/><rect x="24" y="4" width="16" height="16" rx="4"/><rect x="4" y="24" width="16" height="16" rx="4"/><rect x="24" y="24" width="16" height="16" rx="4"/><clipPath id="mark-holes"><rect x="4" y="4" width="16" height="16" rx="4"/><rect x="24" y="4" width="16" height="16" rx="4"/><rect x="4" y="24" width="16" height="16" rx="4"/><rect x="24" y="24" width="16" height="16" rx="4"/></clipPath><g clipPath="url(#mark-holes)"><rect className="lime" x="24" y="24" width="16" height="16" rx="4"/></g></svg><span className="wm" aria-hidden="true">Nostra<span className="pt">.</span></span>
        </a>
        <nav className="nav" aria-label="주요 메뉴">
          <a href="#home" data-nav="home" className={home ? 'on' : ''}>홈</a>
          <a href="#stocks" data-nav="stocks" className={stocks ? 'on' : ''}>전체 종목</a>
          <span className="nav-ind" aria-hidden="true"></span>
        </nav>
        <div className="tsearch">
          <button className="tsearch-btn" data-act="tsearch" aria-label="종목 검색 열기" aria-expanded={sopen} onClick={tsearch}><SearchSvg/></button>
          <div className="tsearch-box" role="search"><SearchSvg/><input id="tq" type="search" autoComplete="off" placeholder="종목명 또는 종목코드 검색" aria-label="종목 검색" aria-controls="tsuggest" {...input}/>{ul('tsuggest')}</div>
        </div>
        <div className="auth">
          <button className="theme-btn" data-act="theme" role="switch" aria-checked={dark} aria-label="다크 모드" title="라이트 / 다크 모드 전환" onClick={theme}><span className="knob" aria-hidden="true"></span><svg className="i-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.7"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg><svg className="i-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/></svg></button>
          {authed
            ? <button className="btn me" data-act="me" onClick={() => dlgBus.emit('me')}>내 알림</button>
            : <><button className="btn me" data-act="login" onClick={() => dlgBus.emit('login')}>로그인</button><button className="btn dark" data-act="login" onClick={() => dlgBus.emit('login')}>회원가입</button></>}
        </div>
      </div>
    </header>
  );
}
