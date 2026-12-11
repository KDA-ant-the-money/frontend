/* 4. 대체데이터 상세 (원본 AltDetail) */
import { state, render } from '../lib/state.js';
import { drawAlt, altForecast } from '../lib/charts.js';
import { Back } from '../components/Icons.jsx';

const pick = (s, id) => s.alts.find(x => x.id === id) || s.alts[0];
export function altView(s, id){
  const a = pick(s, id);
  const draw = () => drawAlt(s, a);
  return { title: `${a.name} | ${s.name}`, draw, after: draw };
}

export default function AltDetail({ s, id }){
  const a = pick(s, id);
  const fc = altForecast(s);   // 아직 실적 전인 분기의 예측 (있으면 범례에 '노스트라 예측 (점선)')
  const show = e => { state.altShow = { ...state.altShow, [e.target.value]: e.target.checked }; render(); };
  return (
  <div className="wrap page">
    <a className="back" href={`#stock-${s.code}`}><Back/>{s.name}</a>
    <div className="list-grid alt-layout">
      {/* 왼쪽: 제목 + 대체데이터 목록, 오른쪽 차트 박스는 제목 높이에서 시작 */}
      <aside className="lside">
        <h1 className="list-title">{s.name} 대체 데이터</h1>
        <nav className="sectors alt-list" aria-label={`${s.name} 대체 데이터 목록`}>{[...s.alts].sort((x, y) => (y.hit ?? -1) - (x.hit ?? -1)).map(x => <button key={x.id} className={x === a ? 'on' : ''} data-act="go" data-v={`#stock-${s.code}-alt-${x.id}`} aria-current={x === a ? 'page' : 'false'} title={x.name} onClick={() => { location.hash = `#stock-${s.code}-alt-${x.id}`; }}><span className="altnm">{x.name}</span><small>{x.hit == null ? '' : `${x.hit}%`}</small></button>)}</nav>
      </aside>
      <section className="panel">
        {/* 차트 위: 지금 고른 대체데이터 설명 */}
        {/* 12-09: 적중률·오차를 큰 숫자로 강조, 출처·단위는 제목 아래 한 줄로 */}
        <div className="alt-info">
          <div className="alt-head">
            <h2>{a.name}</h2>
            <p className="alt-meta"><span>출처 {a.src}</span><span>분기별, 작년 같은 분기 대비</span></p>
          </div>
          <dl className="alt-kpi">
            <div className="k-hit"><dt className="dt-help">적중률<span className="help" tabIndex="0" aria-label="적중률 설명">?<span className="tipbox tip-alt" role="tooltip">이 지표로 매출 증가율이 늘지·줄지를 <em>맞힌 비율</em></span></span></dt>
              <dd>{a.hit == null ? <span className="few">데이터 부족</span> : <><b>{a.hit}<small>%</small></b><span className="ebar hit" aria-hidden="true"><i style={{ width: Math.min(100, a.hit) + '%' }}></i></span></>}</dd></div>
            <div className="k-err"><dt>오차</dt><dd>{a.err == null ? <span className="few">데이터 부족</span> : <b>{a.err.toFixed(1)}<small>%p</small></b>}</dd></div>
          </dl>
        </div>
        <div className="panel-head">
          <div className="radios" role="group" aria-label="함께 볼 실적 (여러 개 선택 가능)">
            {[['rev', '매출'], ['op', '영업이익']].map(([k, l]) => <label key={k}><input type="checkbox" name="altShow" value={k} checked={state.altShow[k]} onChange={show}/>{l}</label>)}
          </div>
          <div className="seg" role="group" aria-label="기간">{['1Y', '3Y', '5Y', 'ALL'].map(r => <button key={r} className={state.altRange === r ? 'on' : ''} data-act="altRange" data-v={r} aria-pressed={state.altRange === r} onClick={() => { state.altRange = r; render(); }}>{r}</button>)}</div>
        </div>
        <div className="legend">
          <span><i className="sw line" style={{ background: 'var(--alt-line)' }}></i>{a.name} (전년 대비)</span>
          {state.altShow.rev ? <span><i className="sw line" style={{ background: 'var(--ink)' }}></i>실제 매출 (전년 대비, 분기)</span> : null}
          {state.altShow.op ? <span><i className="sw line" style={{ background: 'var(--ink-3)' }}></i>실제 영업이익 (전년 대비, 분기)</span> : null}
          {(state.altShow.rev && fc.has.rev) || (state.altShow.op && fc.has.op) ? <span><i className="sw line" style={{ background: 'none', borderTop: '2px dotted var(--ink)', height: 0 }}></i>노스트라 예측 (점선)</span> : null}
        </div>
        <div className="chart" id="altChart"></div>
      </section>
    </div>
  </div>);
}
