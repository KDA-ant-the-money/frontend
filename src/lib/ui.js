/* 상단 줄·메뉴 표시줄·선택 표시(glider)·왼쪽 메뉴 따라가기 (app.js에서 그대로) */
import { current, parse } from './state.js';

// 종목 화면 왼쪽 메뉴 구역 id (아이콘·이름은 Detail.jsx)
export const DNAV_IDS = ['sec-sum', 'sec-vf2', 'sec-quarter', 'sec-alt', 'sec-sim'];

// 메뉴를 누르면 그 구역으로 부드럽게 이동, 스크롤하면 지금 보고 있는 구역에 표시가 따라감
export const headH = () => (document.querySelector('.topbar')?.offsetHeight || 78) + (matchMedia('(max-width:960px)').matches ? (document.querySelector('.dside')?.offsetHeight || 0) : 0) + 14;
let spyLock = 0, spyAt = null;
export const getSpyAt = () => spyAt;
export function setDnav(id){
  const nav = document.querySelector('.dnav'); if (!nav || spyAt === id) return;
  spyAt = id;
  nav.querySelectorAll('button').forEach(b => { const on = b.dataset.v === id; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'true' : 'false'); });
  placeGliders();
}
export function jumpTo(id){
  const el = document.getElementById(id); if (!el) return;
  setDnav(id); spyLock = Date.now() + 900;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - headH(), behavior: reduce ? 'auto' : 'smooth' });
}
export function spy(reset){
  if (reset) spyAt = null;
  const nav = document.querySelector('.dnav'); if (!nav) return;
  if (!reset && Date.now() < spyLock) return;
  const line = headH() + 40;
  let cur = DNAV_IDS[0];
  for (const id of DNAV_IDS) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= line) cur = id; }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = DNAV_IDS[DNAV_IDS.length - 1];
  setDnav(cur);
}
let spyRaf = 0; window.addEventListener('scroll', () => { if (!spyRaf) spyRaf = requestAnimationFrame(() => { spyRaf = 0; spy(); }); }, { passive: true });

// 탭·업종 목록의 선택 표시(glider): 이전 자리에서 새로 고른 버튼 자리로 미끄러짐
const glPos = new Map(); let glRoute = null;
// 글꼴·적중률 숫자가 늦게 들어와 버튼 폭이 바뀌면 선택 표시가 옆으로 어긋나던 것 (12-08): 버튼 크기가 바뀌면 다시 맞춤
let glRaf = 0; const glRO = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { cancelAnimationFrame(glRaf); glRaf = requestAnimationFrame(() => placeGliders(true)); }) : null;
export const getGlRoute = () => glRoute;
export function placeGliders(instant){
  const route = location.hash.replace(/-alt-\d+$/, '-alt');  // 같은 종목의 대체데이터끼리 오갈 때는 선택 표시가 미끄러지게
  if (glRoute !== route) { glPos.clear(); glRoute = route; instant = true; }
  const seen = {};
  document.querySelectorAll('.seg, .sectors, .vf-tabs, .alttabs, .dnav').forEach(g => {
    const base = g.className.split(' ')[0] + ':' + (g.getAttribute('aria-label') || '');
    const key = base + '#' + (seen[base] = (seen[base] || 0) + 1);
    const on = g.querySelector(':scope > button.on');
    let gl = g.querySelector(':scope > .glider');
    if (!on) { gl && gl.remove(); g.classList.remove('has-glider'); glPos.delete(key); return; }
    if (glRO) g.querySelectorAll(':scope > button').forEach(b => glRO.observe(b));
    const to = { l: on.offsetLeft, t: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
    const from = glPos.get(key);
    if (!gl) { gl = document.createElement('span'); gl.className = 'glider'; gl.setAttribute('aria-hidden', 'true'); g.prepend(gl); }
    g.classList.add('has-glider');
    const set = p => { gl.style.left = p.l + 'px'; gl.style.top = p.t + 'px'; gl.style.width = p.w + 'px'; gl.style.height = p.h + 'px'; };
    if (instant || !from) { gl.classList.add('noanim'); set(to); void gl.offsetWidth; gl.classList.remove('noanim'); }
    else if (from.l !== to.l || from.t !== to.t || from.w !== to.w || !gl.style.width) { gl.classList.add('noanim'); set(from); void gl.offsetWidth; gl.classList.remove('noanim'); set(to); }
    glPos.set(key, to);
    // 가로로 넘치는 대체데이터 탭은 선택한 탭이 보이도록 스크롤
    if ((g.classList.contains('alttabs') || g.classList.contains('dnav') || g.classList.contains('alt-list')) && g.scrollWidth > g.clientWidth) g.scrollLeft = Math.max(0, on.offsetLeft - (g.clientWidth - on.offsetWidth) / 2);
  });
}

// 메뉴 밑 형광 바를 선택된 메뉴 아래로 옮김 (처음엔 애니메이션 없이 자리만 잡음)
let indReady = false, indAt = null;
// 상단 줄이 화면보다 넓으면 줄 전체(로고·메뉴·버튼·간격)를 같은 비율로 줄임 (12-08)
export function fitTop(){
  const w = document.querySelector('.topbar .wrap'); if (!w) return;
  // 아래 붙는 메뉴(.dside)가 상단 줄 실제 높이 바로 밑에 붙도록
  const setH = () => document.documentElement.style.setProperty('--top-h', document.querySelector('.topbar').offsetHeight + 'px');
  w.style.zoom = ''; w.style.paddingLeft = w.style.paddingRight = '';
  const pad = parseFloat(getComputedStyle(w).paddingRight) || 0, have = w.clientWidth - 2 * pad;
  // 홈은 검색 버튼이 숨어 덜 줄어들어 다른 화면과 크기가 달랐음 → 검색 버튼이 있는 모양으로 재서 어느 화면이든 같은 크기 (12-08)
  const home = document.body.classList.contains('is-home'); if (home) document.body.classList.remove('is-home');
  const kids = [...w.children].filter(c => c.offsetParent), need = kids.length ? kids.at(-1).getBoundingClientRect().right - kids[0].getBoundingClientRect().left : 0;
  if (home) document.body.classList.add('is-home');
  if (need <= have + 1) return setH();
  // 양옆 여백은 줄이지 않고 그대로 둠 (줄인 만큼 커지게 다시 잡음)
  const z = have / need;
  w.style.zoom = z.toFixed(3); w.style.paddingLeft = w.style.paddingRight = (pad / z).toFixed(1) + 'px';
  setH();
}
export function moveInd(){
  const ind = document.querySelector('.nav-ind'), a = document.querySelector('.nav a.on'); if (!ind) return;
  if (!indReady) ind.classList.add('noanim');
  ind.style.width = a ? a.offsetWidth + 'px' : '0';
  ind.style.left = a ? a.offsetLeft + 'px' : '0';
  if (!indReady) { void ind.offsetWidth; ind.classList.remove('noanim'); indReady = true; }
  else if (a && indAt !== a.dataset.nav) { ind.classList.remove('boing'); void ind.offsetWidth; ind.classList.add('boing'); }
  indAt = a ? a.dataset.nav : null;
}
let rT; window.addEventListener('resize', () => { fitTop(); placeGliders(true); const ind = document.querySelector('.nav-ind'); ind && ind.classList.add('noanim'); moveInd(); requestAnimationFrame(() => ind && ind.classList.remove('noanim')); });
document.fonts && document.fonts.ready.then(() => { fitTop(); moveInd(); });
window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => current.draw && current.draw(), 120); });

// 도움말(?) 말풍선이 화면 밖으로 잘리지 않게 (12-08 아이폰: 대체데이터 상세의 적중률 말풍선이 왼쪽 끝에서 잘림)
// 보이기 직전(누름·마우스 올림·포커스)에 말풍선 폭을 재서, 화면 가장자리에서 8px 안쪽으로 옆으로 밀어 둠. 꼬리(::before)는 ? 아이콘 자리에 남김
function fitTip(e){
  const h = e.target.closest?.('.help'), t = h && h.querySelector('.tipbox'); if (!t) return;
  t.style.setProperty('--tx', '0px');
  const r = t.getBoundingClientRect(), vw = document.documentElement.clientWidth, m = 8;
  const dx = r.left < m ? m - r.left : r.right > vw - m ? vw - m - r.right : 0;
  t.style.setProperty('--tx', Math.round(dx) + 'px');
}
['touchstart', 'mouseover', 'focusin'].forEach(k => document.addEventListener(k, fitTip, { passive: true, capture: true }));

/** 같은 애니메이션을 다시 틀 때: 클래스를 뺐다가 다시 붙임 (React가 남겨 둔 클래스도 다시 돌게) */
export function replay(el, remove, add){ if (!el) return; el.classList.remove(...remove); void el.offsetWidth; el.classList.add(add); }
export { parse };
