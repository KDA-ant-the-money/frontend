/* 주가 칸 채우기 (app.js 258~292줄). 원본은 칸의 innerHTML을 바로 고쳤지만,
   React 화면이라 칸 컴포넌트(PriceCells.jsx)에 알리고 그쪽이 다시 그림 */
import { API } from './env.js';
import { BY, loadQuotes } from './data.js';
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

// 지금 화면에 있는 주가 칸 중 아직 값이 없는 종목만 받아서 채움.
// 주가 선 칸([data-sp])이 있는 종목은 같은 요청에 26주 주봉(trend)도 붙여 받음 (12-09: 예전 refreshSparks는 종목마다 /api/prices/코드 = 10년 일봉 전체, 100줄이면 100번·약 5MB)
const SPARK_WEEKS = 26;
export async function refreshQuotes(){
  const ids = sel => new Set([...document.querySelectorAll(sel)].map(c => c.dataset.p || c.dataset.pp || c.dataset.sp));
  const priced = ids('[data-p], [data-pp]'), spark = ids('[data-sp]');
  const withTrend = [...spark].filter(c => BY[c] && !BY[c].trend && !BY[c]._noTrend);
  const plain = [...priced].filter(c => BY[c] && BY[c].price == null && !withTrend.includes(c));
  const [a, b] = await Promise.all([loadQuotes(withTrend, SPARK_WEEKS), loadQuotes(plain)]);
  if (a || b) quoteBus.emit({ kind: 'refresh' });
}
export const refreshSparks = () => {};   // refreshQuotes가 함께 받음 (부르는 곳이 남아 있어도 되게 빈 함수로 둠)
