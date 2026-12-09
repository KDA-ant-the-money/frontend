/* 2. 전체 종목 (원본 Stocks + swapStocks) */
import { STOCKS, SECTORS } from '../lib/data.js';
import { fmt, eok, pct, dirCls, store } from '../lib/format.js';
import { state, render, soft } from '../lib/state.js';
import { placeGliders, replay } from '../lib/ui.js';
import { refreshQuotes, refreshSparks } from '../lib/quotes.js';
import { toast } from '../lib/bus.js';
import { syncFavOne } from '../lib/auth.js';
import { Logo, Heart, VerdictTag, SortBtn } from '../components/Icons.jsx';
import { ListPrice, SparkCell } from '../components/PriceCells.jsx';

// 시장·업종을 바꿀 때 화면 전체를 다시 그리지 않고 표만 갈아 끼움 → 탭과 업종 목록은 그대로 남아서 선택 표시가 부드럽게 옮겨 감
let swapKey = 0, swapIn = false;
function swapStocks(){
  if (!document.querySelector('.list-grid')) { render(); return; }
  swapKey++; swapIn = true;
  soft(); refreshQuotes(); refreshSparks(); placeGliders();
}
const go = (e, code) => { if (e.target.closest('a')) return; location.hash = `#stock-${code}`; };
function favRow(e, code){
  e.stopPropagation();
  const f = store.get('fav', []); const on = !f.includes(code); store.set('fav', on ? [...f, code] : f.filter(c => c !== code));
  swapIn = false; render();
  const hb = document.querySelector(`.heart-btn[data-v="${code}"]`); if (hb && on) replay(hb, ['heart-pop'], 'heart-pop');
  toast(on ? '관심 종목에 추가했어요' : '관심 종목에서 뺐어요');
  syncFavOne(code);
}

export const stocksView = () => ({ title: '전체 종목', after: () => { refreshQuotes(); refreshSparks(); } });

export default function Stocks({ hv }){
  const inMarket = STOCKS.filter(s => state.market === '전체' || s.market === state.market);
  const rows = inMarket.filter(s => state.sector === '전체' || s.sector === state.sector);
  const key = { price: s => s.price, chg: s => s.chg, mcap: s => s.mcap, rev: s => s.next.fRev, op: s => s.next.fOp, yoy: s => s.nextRevYoy }[state.sort.k];
  rows.sort((a, b) => { const x = key(a), y = key(b); return x == null ? 1 : y == null ? -1 : (x - y) * state.sort.d; });
  const count = sec => inMarket.filter(s => sec === '전체' || s.sector === sec).length;
  const favs = store.get('fav', []);
  const sort = v => { state.sort = state.sort.k === v ? { k: v, d: -state.sort.d } : { k: v, d: -1 }; swapIn = false; render(); };
  return (
  <div className="wrap page">
    <div className="list-grid">
      <aside className="lside">
        <h1 className="list-title">전체 종목</h1>
        <div className="seg" role="group" aria-label="시장">{['전체', '코스피', '코스닥'].map(m => <button key={m} className={state.market === m ? 'on' : ''} data-act="market" data-v={m} aria-pressed={state.market === m} onClick={() => { state.market = m; state.max = 100; swapStocks(); }}>{m}</button>)}</div>
        <nav className="sectors" aria-label="업종">
          {['전체', ...SECTORS].map(sec => <button key={sec} className={state.sector === sec ? 'on' : ''} data-act="sector" data-v={sec} aria-pressed={state.sector === sec} onClick={() => { state.sector = sec; state.max = 100; swapStocks(); }}>{sec}<small>{count(sec)}</small></button>)}
        </nav>
      </aside>
      <div key={swapKey} className={'tbl-wrap panel' + (swapIn ? ' swap-in' : '')} style={{ padding: '8px 16px' }}>
        {rows.length ? <><table className="tbl">
          <thead><tr>
            <th scope="col">종목</th>
            <th scope="col"><SortBtn st={state.sort} k="price" label="주가" onSort={sort}/></th>
            <th scope="col"><span className="sr">주가 추이</span></th>
            <th className="gapc" aria-hidden="true"></th>
            <th scope="col"><i className="sw fill th-mark" aria-hidden="true"></i><SortBtn st={state.sort} k="rev" label="예상 매출" onSort={sort}/></th>
            <th scope="col"><i className="sw fill th-mark" aria-hidden="true"></i><SortBtn st={state.sort} k="op" label="예상 영업이익" onSort={sort}/></th>
            <th scope="col" className="th-help"><SortBtn st={state.sort} k="yoy" label="실적 전망" onSort={sort}/><span className="help" tabIndex="0" aria-label="실적 전망 설명">?<span className="tipbox" role="tooltip"><b>실적 전망이란?</b>다음 분기 노스트라 예상 매출을 <em>작년 같은 분기</em>와 비교한 결과예요.<span className="tiprow"><i className="up">개선</i>3% 이상 늘어날 것으로 예상</span><span className="tiprow"><i>유지</i>±3% 안쪽</span><span className="tiprow"><i className="down">부진</i>3% 이상 줄어들 것으로 예상</span>막대는 가운데 선을 기준으로 오른쪽은 증가, 왼쪽은 감소 폭이에요 (끝이 ±20%).</span></span></th>
            <th scope="col"><span className="sr">관심 종목</span></th>
          </tr></thead>
          <tbody>{rows.slice(0, state.max).map(s => (
            <tr key={s.code} data-act="go" data-v={`#stock-${s.code}`} onClick={e => go(e, s.code)}>
              <td><a className="co" href={`#stock-${s.code}`}><Logo s={s}/><span><b>{s.name}</b></span></a></td>
              <ListPrice s={s} hv={hv}/>
              <SparkCell s={s}/>
              <td className="gapc" aria-hidden="true"></td>
              <td><b className="fv">{eok(s.next.fRev)}</b><span className={`sub ${dirCls(s.nextRevQoq)}`} title="전년 분기 대비 (작년 같은 분기 매출과 비교)">{pct(s.nextRevQoq)}</span></td>
              <td><b className="fv">{eok(s.next.fOp)}</b><span className={`sub ${s.nextOpTxt ? (s.nextOpTxt === '흑자 전환' ? 'up' : 'down') : dirCls(s.nextOpQoq)}`} title="전년 분기 대비 (작년 같은 분기 영업이익과 비교)">{s.nextOpTxt || pct(s.nextOpQoq)}</span></td>
              <td><VerdictTag s={s}/></td>
              <td><button className="heart-btn" data-act="favRow" data-v={s.code} aria-pressed={favs.includes(s.code)} aria-label={`${s.name} 관심 종목${favs.includes(s.code) ? '에서 빼기' : '에 추가'}`} onClick={e => favRow(e, s.code)}><Heart f={favs.includes(s.code)}/></button></td>
            </tr>))}
          </tbody>
        </table>{rows.length > state.max ? <button className="btn more-rows" data-act="moreRows" onClick={() => { state.max += 100; swapStocks(); }}>{fmt(Math.min(100, rows.length - state.max))}개 더 보기 <small>({fmt(state.max)} / {fmt(rows.length)})</small></button> : null}</> : <p className="nores">이 시장에는 {state.sector} 업종 종목이 없어요. 다른 업종을 골라 보세요.</p>}
      </div>
    </div>
  </div>);
}
