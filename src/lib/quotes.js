/* 주가 칸 채우기 (app.js 258~292줄). 원본은 칸의 innerHTML을 바로 고쳤지만,
   React 화면이라 칸 컴포넌트(PriceCells.jsx)에 알리고 그쪽이 다시 그림 */
import { API } from './env.js';
import { BY, loadQuotes, loadSeries } from './data.js';
import { quoteBus } from './bus.js';

/* 장중 10초마다: 지금 화면에 보이는 종목만 다시 받아, 값이 바뀐 칸만 고쳐 그리고 잠깐 색으로 표시 */
async function liveQuotes(){
  if (!API || document.hidden) return;
  const cells = [...document.querySelectorAll('[data-p], [data-pp], [data-sum]')].filter(c => c.offsetParent);
  const codes = [...new Set(cells.map(c => c.dataset.p || c.dataset.pp || c.dataset.sum))].filter(c => BY[c]);
  if (!codes.length) return;
  const old = Object.fromEntries(codes.map(c => [c, BY[c].price]));
  if (!(await loadQuotes(codes))) return;
  quoteBus.emit({ kind: 'live', codes: new Set(codes), old });
}
setInterval(liveQuotes, 10000);

// 지금 화면에 있는 주가 칸 중 아직 값이 없는 종목만 받아서 채움
export async function refreshQuotes(){
  const cells = [...document.querySelectorAll('[data-p], [data-pp]')];
  const need = [...new Set(cells.map(c => c.dataset.p || c.dataset.pp))].filter(c => BY[c] && BY[c].price == null);
  if (!need.length || !(await loadQuotes(need))) return;
  quoteBus.emit({ kind: 'refresh' });
}

// 전체 종목 표 주가 선 칸: 보이는 종목의 주가 선을 6개씩 나눠 받아서 그림 (원본 refreshSparks)
export async function refreshSparks(){
  const todo = [...new Set([...document.querySelectorAll('[data-sp]')].map(c => c.dataset.sp))].map(c => BY[c]).filter(s => s && !s.weekly && !s._noSeries);
  const worker = async () => { while (todo.length) { const s = todo.shift(); if (await loadSeries(s)) quoteBus.emit({ kind: 'spark', code: s.code }); } };
  await Promise.all(Array.from({ length: 6 }, worker));
}
