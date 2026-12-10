/* ============================================================
   상태 & 라우터 (#home, #stocks, #stock-코드, #stock-코드-alt-번호)
   원본은 render()가 화면 전체를 innerHTML로 다시 그림 → 여기서는 App을 다시 그리게 하고,
   다 그린 뒤(App의 layout effect) 원본 render()의 뒷부분(fitTop·placeGliders·spy·after)을 같은 순서로 실행
   ============================================================ */
import { flushSync } from 'react-dom';

export const state = { market: '전체', sector: '전체', sort: { k: 'rev', d: -1 }, range: '6M', metric: 'rev', altSort: { k: 'hit', d: -1 }, altRange: '3Y', vq: null, priceOpen: false, q2Open: false, qMode: 'q', altShow: { rev: true, op: false }, showIdx: true, pvOpen: true, max: 100, pop: false };
// 지금 화면의 다시 그리기 함수 (창 크기·다크 모드가 바뀌면 차트만 다시 그림)
export const current = { draw: null };

// 종목코드는 영문이 섞인 것(0126Z0 등)도 받음 (12-08 점검)
export function parse(){ const h = location.hash.replace(/^#/, ''); if (!h || h === 'home') return []; if (h === 'stocks') return ['stocks']; const m = h.match(/^stock-([0-9A-Z]{6})(?:-alt-(\d+))?$/); if (m) return m[2] ? ['stock', m[1], 'alt', m[2]] : ['stock', m[1]]; return ['?']; }

let bump = null, hardNext = false, keepY = 0, hardVer = 0;
export const getHardVer = () => hardVer;
export const bindApp = f => { bump = f; };
/** 원본 render(): 화면 전체를 다시 그리고 after()까지 */
export function render(){
  hardNext = true; hardVer++; keepY = window.scrollY;
  if (bump) flushSync(() => bump());
  window.scrollTo(0, keepY);
}
/** 일부만 다시 그림 (버튼 표시 등). 차트는 부른 쪽이 직접 그림 */
export function soft(){ if (bump) flushSync(() => bump()); }
export const takeHard = () => { const h = hardNext; hardNext = false; return h; };
export const getKeepY = () => keepY;
