/* 화면 틀: 상단 줄 + 본문(해시 주소에 따라) + 토스트 + 로그인·내 알림 창
   원본 render()의 순서(메뉴 표시줄 → is-home → fitTop → glider → 왼쪽 메뉴 → 제목 → after)를 layout effect에서 그대로 */
import { useLayoutEffect, useState } from 'react';
import { byCode } from './lib/data.js';
import { state, current, parse, render, bindApp, takeHard, getHardVer, getKeepY } from './lib/state.js';
import { fitTop, moveInd, placeGliders, spy } from './lib/ui.js';
import Topbar from './components/Topbar.jsx';
import Toast from './components/Toast.jsx';
import { LoginDialog, MeDialog } from './components/Dialogs.jsx';
import Home, { homeView } from './pages/Home.jsx';
import Stocks, { stocksView } from './pages/Stocks.jsx';
import Detail, { detailView } from './pages/Detail.jsx';
import AltDetail, { altView } from './pages/AltDetail.jsx';
import NotFound from './pages/NotFound.jsx';

let fontsHooked = false;
window.addEventListener('hashchange', () => { state.pop = false; render(); window.scrollTo(0, 0); });

export default function App(){
  const [, setVer] = useState(0);
  useState(() => bindApp(() => setVer(v => v + 1)));
  let p = parse();
  if (p[0] === '?' || (p[0] === 'stock' && !byCode(p[1]))) {
    // 빈 화면은 띄우지 않음 (원본 12-08): 주소에 있는 종목코드가 맞으면 그 종목으로, 아니면 전체 종목(코드 없으면 홈)으로 조용히 옮김
    const h = decodeURIComponent(location.hash), code = (h.match(/[0-9A-Z]{6}/) || [])[0];
    history.replaceState(null, '', code && byCode(code) ? `#stock-${code}` : code || /stock/.test(h) ? '#stocks' : '#home');
    p = parse();
  }
  const hv = getHardVer(), key = location.hash;
  let view, page;
  if (!p.length) { view = homeView(); page = <Home key={key}/>; }
  else if (p[0] === 'stocks') { view = stocksView(); page = <Stocks key={key} hv={hv}/>; }
  else if (p[0] === 'stock' && byCode(p[1]) && p[2] === 'alt') { view = altView(byCode(p[1]), p[3]); page = <AltDetail key={key} s={byCode(p[1])} id={p[3]}/>; }
  else if (p[0] === 'stock' && byCode(p[1])) { view = detailView(byCode(p[1])); page = <Detail key={key} s={byCode(p[1])} hv={hv}/>; }
  else { view = {}; page = <NotFound key={key}/>; }

  useLayoutEffect(() => {
    if (!takeHard()) { placeGliders(); return; }
    current.draw = view.draw || null;
    moveInd();
    document.body.classList.toggle('is-home', !p.length);
    fitTop(); moveInd();
    placeGliders();
    spy(true);
    // 원본은 상단 줄이 처음부터 HTML에 있어 글꼴이 다 받아진 뒤(fonts.ready) 한 번 더 맞춤.
    // 여기서는 자료를 받은 뒤 상단 줄이 생기므로 그때 다시 기다림 (안 하면 메뉴 표시줄 폭이 글꼴 받기 전 폭으로 남음)
    if (!fontsHooked && document.fonts) { fontsHooked = true; document.fonts.ready.then(() => { fitTop(); moveInd(); }); }
    document.title = view.title ? `${view.title} | Nostra` : 'Nostra';
    view.after && view.after();
    window.scrollTo(0, getKeepY());
  });

  return <>
    <Topbar route={p}/>
    <main id="app">{page}</main>
    <Toast/>
    <LoginDialog/>
    <MeDialog/>
  </>;
}
