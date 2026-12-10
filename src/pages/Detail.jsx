import { useEffect, useState } from 'react';
/* 3. 종목 상세 (원본 Detail). 차트 상자는 빈 div로 두고 after()에서 원본 그리기 함수가 채움 */
import { STOCKS, loadSeries } from '../lib/data.js';
import { fmt, eok, pct, dirCls, wa, store, BASIS, MIN_N, fewData, listedLabel } from '../lib/format.js';
import { state, render, soft, parse, current } from '../lib/state.js';
import { jumpTo, replay } from '../lib/ui.js';
import { refreshQuotes } from '../lib/quotes.js';
import { toast } from '../lib/bus.js';
import { syncFavOne } from '../lib/auth.js';
import { drawQuarter, drawQuarter2, drawPrice, drawVerify, renderPV, vfAll, hasNext, isNextSel, idxOf, setVq, closeAIPanel } from '../lib/charts.js';
import { Logo, Heart, Back, SortBtn, Spark, SPARK_ICON, MoreChev } from '../components/Icons.jsx';
import { SumPrice, SimPrice } from '../components/PriceCells.jsx';
import AiTutor from '../components/AiTutor.jsx';

// 종목 화면 왼쪽 메뉴: [구역 id, 이름, 아이콘]
const ic = d => <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const DNAV = [
  ['sec-sum', '요약', ic(<><rect x="2" y="2" width="5" height="5" rx="1.2"/><rect x="9" y="2" width="5" height="5" rx="1.2"/><rect x="2" y="9" width="5" height="5" rx="1.2"/><rect x="9" y="9" width="5" height="5" rx="1.2"/></>)],
  ['sec-vf2', '실적 예측과 차트', ic(<><circle cx="8" cy="8" r="6"/><path d="M5.3 8.2 L7.2 10 L10.8 6"/></>)],
  ['sec-quarter', '분기별 실적 예측', ic(<path d="M3 14 V8 M8 14 V3 M13 14 V6"/>)],
  ['sec-alt', '대체데이터', ic(<><path d="M8 2 L14 5 L8 8 L2 5 Z"/><path d="M2 8.5 L8 11.5 L14 8.5"/></>)],
  ['sec-sim', '비슷한 종목', ic(<><circle cx="5.8" cy="8" r="3.8"/><circle cx="10.2" cy="8" r="3.8"/></>)],
];
// 원본은 다시 그릴 때마다 차트 상자가 새로 생김 → 같은 결과가 나오게 상자 안과 표시(dataset)를 비우고 그림
const BOXES = ['verifyChart', 'verifyResult', 'vf2Chart', 'vf2Steps', 'aiBox', 'qChart', 'q2Chart', 'priceChart', 'pvBody', 'verifyCompare', 'verifyScore'];
const TIP_BOX = new Set(['q2Chart', 'priceChart']);   // 원본 HTML에서 처음부터 <div class="tip"> 를 품고 있는 칸

export function detailView(s){
  const draw = () => { drawQuarter(s); if (state.q2Open) drawQuarter2(s); if (state.priceOpen) drawPrice(s); drawVerify(s); };
  const after = () => {
    BOXES.forEach(id => { const b = document.getElementById(id); if (!b) return; b.innerHTML = TIP_BOX.has(id) ? '<div class="tip"></div>' : ''; delete b.dataset.code; delete b.dataset.fq; b.removeAttribute('style'); });
    draw(); refreshQuotes();
    if (!s.prices && !s._noSeries) loadSeries(s).then(ok => { if (parse()[1] === s.code && parse()[2] !== 'alt') { if (ok) render(); else { s._noSeries = true; render(); } } });
  };
  return { title: s.name, draw, after };
}

// 연도 선택 + 그 연도의 분기 버튼 + 다음 분기 (원본 vfTabs)
function VfTabs({ s }){
  const list = vfAll(s); const cur = Math.min(state.vq ?? 0, list.length - 1);
  if (!list.length) return null;
  const nx = hasNext(s), onN = nx && isNextSel(),
    y = onN ? s.next.y : list[cur].y, years = [...new Set([...(nx ? [s.next.y] : []), ...list.map(q => q.y)])];
  const pickYear = e => { const yv = +e.target.value; if (hasNext(s) && s.next.y === yv) { setVq(s, state.vq ?? 0, false, true); return; } const i = vfAll(s).findIndex(q => q.y === yv); if (i >= 0) setVq(s, i); };
  return <>
    <label className="vf-pick on"><span className="sr">연도 선택</span><select data-vy-pick aria-label="연도 선택" value={y} onChange={pickYear}>{years.map(v => <option key={v} value={v}>{v}년</option>)}</select><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 L5 6.5 L8 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></label>
    {list.map((q, i) => [q, i]).filter(([q]) => q.y === y).sort((m, n) => m[0].q - n[0].q)
      .map(([q, i]) => { const on = !onN && i === cur; return <button key={q.label} className={`vf-tab${on ? ' on' : ''}`} data-act="vq" data-v={i} aria-pressed={on} onClick={() => setVq(s, i)}>{q.label}</button>; })}
    {nx && s.next.y === y ? <button className={`vf-tab${onN ? ' on' : ''}`} data-act="vqn" aria-pressed={onN} onClick={() => setVq(s, state.vq ?? 0, false, true)}>{s.next.label}</button> : null}
  </>;
}
function IdxToggle({ s }){
  const change = e => { state.showIdx = e.target.checked; soft(); drawVerify(s, { keep: true }); };
  return <label className="vf-idx"><input type="checkbox" data-idx-toggle checked={state.showIdx} onChange={change}/><i className="sw idx" aria-hidden="true"></i>{idxOf(s)[1]} 지수 함께 보기</label>;
}
const go = (e, h) => { if (e.target.closest('a')) return; location.hash = h; };
const Fold = ({ act, open, ctl, onClick }) => <button className="fold" data-act={act} aria-expanded={open} aria-controls={ctl} onClick={onClick}><span className="fl">{open ? '접기' : '펼치기'}</span> <span className="chev" aria-hidden="true">▾</span></button>;

// 마지막으로 그린 종목 (12-08): AI 분석을 켜 둔 채 다른 종목으로 가면 새 종목에서는 꺼진 상태로 시작
let lastCode = null;
export default function Detail({ s, hv }){
  if (lastCode !== s.code) { if (lastCode !== null && state.ai) { state.ai = false; closeAIPanel(); } lastCode = s.code; }
  const fav = store.get('fav', []).includes(s.code);
  const altKey = { hit: a => a.hit ?? -1, err: a => a.err ?? 999 }[state.altSort.k];
  const alts = [...s.alts].sort((a, b) => (altKey(a) - altKey(b)) * state.altSort.d);
  const ALT_ROWS = 5;  // 표는 5줄까지만, 나머지는 더보기(대체데이터 화면 왼쪽 목록)에서 봄
  // 비슷한 종목 Top 5 (같은 업종 + 이번 분기 잠정실적이 아직 안 나온 종목을 '지난 분기 실적을 처음 공개한 날'이 빠른 순, 같으면 종목코드 순)
  const firstOut = x => { const q = [...x.qs].reverse().find(o => o.reported); if (!q) return Infinity; const d = [q.prelim, q.actual].filter(Boolean).map(Number); return d.length ? Math.min(...d) : Infinity; };
  const sim = STOCKS.filter(x => x !== s && x.sector === s.sector && x.next?.pRev == null && x.next?.pOp == null)
    .map(x => [x, firstOut(x)]).sort((m, k) => m[1] - k[1] || m[0].code.localeCompare(k[0].code)).slice(0, 5).map(([x]) => x);

  const toggleFav = () => {
    const f = store.get('fav', []); const on = !f.includes(s.code); store.set('fav', on ? [...f, s.code] : f.filter(c => c !== s.code));
    render(); if (on) document.querySelectorAll('[data-act="fav"]').forEach(b => replay(b, ['heart-pop'], 'heart-pop'));
    toast(on ? '관심 종목에 추가했어요' : '관심 종목에서 뺐어요');
    syncFavOne(s.code);
  };
  const altSort = v => { state.altSort = state.altSort.k === v ? { k: v, d: -state.altSort.d } : { k: v, d: v === 'err' ? 1 : -1 }; render(); };
  // AI 분석 단추: 켜고 끄기만 함. 켜면 차트에서 구간을 직접 고름 (12-08 사용자 요청: 예측 구간 자동 선택은 되돌림)
  // 12-09: 한 번도 안 눌러 본 사람에게는 단추를 눈에 띄게(fresh), 처음 켤 때는 사용법(AiTutor)을 한 번 보여 줌
  const [tutor, setTutor] = useState(false);
  const fresh = !store.get('aiSeen', false);
  const toggleAI = () => {
    if (state.ai) { state.ai = false; closeAIPanel(); soft(); current.draw && current.draw(); return; }
    if (fresh) store.set('aiSeen', true);
    state.ai = true; soft(); drawVerify(s, { keep: true });
    if (!store.get('aiTutor', false)) setTutor(true);
  };
  const closeTutor = () => { store.set('aiTutor', true); setTutor(false); };
  useEffect(() => () => { closeAIPanel(); state.ai = false; }, [s.code]);   // 다른 화면으로 가면 패널을 닫고 AI 분석도 끔
  const fold3 = () => { state.pvOpen = !state.pvOpen; soft(); if (state.pvOpen) { const l = vfAll(s); renderPV(s, l[Math.min(state.vq ?? 0, l.length - 1)]); } };
  const qMode = m => { if ((state.qMode || 'q') === m) return; state.qMode = m; soft(); drawQuarter(s); };
  const fold2 = () => { state.q2Open = !state.q2Open; soft(); if (state.q2Open) drawQuarter2(s); };
  const fold = () => { state.priceOpen = !state.priceOpen; soft(); if (state.priceOpen) drawPrice(s); };
  const range = r => { state.range = r; soft(); drawPrice(s); };
  // 판정한 분기가 MIN_N개 미만이면 비율 대신 '데이터 부족' (12-08: 신규 상장 회사 등)
  const few = (n) => <b className="few" title={n ? `판정한 분기가 ${n}개뿐이라 비율을 내지 않았어요 (${MIN_N}개부터)` : `아직 판정한 분기가 없어요 (${MIN_N}개부터 계산)`}>데이터 부족</b>;
  const hit = (k, v, n) => <div className="m2" key={k}><span>{k}</span><span className="ebar hit" aria-hidden="true"><i style={{ width: (fewData(v, n) ? 0 : Math.min(100, v).toFixed(1)) + '%' }}></i></span>{fewData(v, n) ? few(n) : <b>{Math.round(v) + '%'}</b>}</div>;
  const err = (k, v, n) => <div className="m2" key={k}><span>{k}</span><span className="ebar" aria-hidden="true"><i className={!fewData(v, n) && v <= 5 ? 'good' : ''} style={{ width: (fewData(v, n) ? 0 : Math.min(100, v).toFixed(1)) + '%' }}></i></span>{fewData(v, n) ? few(n) : <b>{v.toFixed(1) + '%'}</b>}</div>;
  const listed = listedLabel(s.listedOn);

  return (<>
  <div className="wrap page">
    <a className="back m-only" href="#stocks"><Back/>전체 종목</a>
    <div className="dlayout">
    <aside className="dside">
      <a className="back d-only" href="#stocks"><Back/>전체 종목</a>
      <nav className="dnav" aria-label={`${s.name} 화면 메뉴`}>{DNAV.map(([id, label, icon], k) => <button key={id} className={k === 0 ? 'on' : ''} data-act="jump" data-v={id} onClick={() => jumpTo(id)}>{icon}<span>{label}</span></button>)}</nav>
    </aside>
    <div className="dmain">

    <div className="sum2-h" id="sec-sum">
      <div>
        <div className="meta"><span>{s.code}</span><i></i><span>{s.market}</span><i></i><span>{s.sector}</span>{BASIS[s.basis] ? <><i></i><span className="basis" tabIndex="0" title={BASIS[s.basis][1]}>{BASIS[s.basis][0]} 실적</span></> : null}{listed ? <><i></i><span className="basis listed" tabIndex="0" title={listed[1]}>{listed[0]}</span></> : null}</div>
        <div className="nm"><h1>{s.name}</h1><button className="icon-btn" data-act="fav" aria-pressed={fav} aria-label={`관심 종목${fav ? '에서 빼기' : '에 추가'}`} onClick={toggleFav}><Heart f={fav}/></button></div>
      </div>
    </div>
    <section className="sum2" aria-label="종목 요약">
      <div className="sum2-g">
        <div className="sum2-c">
          <div className="sum2-k"><b>주가</b></div>
          <SumPrice s={s} hv={hv}/>
          <div className="sum2-f"><span>{s.next.label} 예상 매출 <b>{s.next.fRev == null ? '예측 없음' : eok(s.next.fRev) + '원'}</b></span><span>예상 영업이익 <b>{s.next.fOp == null ? '예측 없음' : eok(s.next.fOp) + '원'}</b></span></div>
        </div>
        <div className="sum2-c">
          <div className="sum2-k"><b>적중률<span className="help" tabIndex="0" aria-label="적중률 설명">?<span className="tipbox tip-r" role="tooltip">실적이 작년 같은 분기보다 늘지 줄지 미리 예측하고, <em>실제 발표와 맞은 비율</em>이에요. {s.hitRevN ? `2021년 2분기부터 ${s.hitRevN}개 분기` : '전체 분기'} 기준이에요.</span></span></b></div>
          {hit('매출', s.hitRev, s.hitRevN)}{hit('영업이익', s.hitOp, s.hitOpN)}
        </div>
        <div className="sum2-c">
          <div className="sum2-k"><b>오차율<span className="help" tabIndex="0" aria-label="오차율 설명">?<span className="tipbox tip-r" role="tooltip">예측한 금액이 실제 발표 금액과 <em>몇 % 차이 났는지</em>예요. 분기마다 잰 값 중 가운데 값이고, 낮을수록 정확해요. 영업이익은 0에 가까울 때 부풀지 않게 매출의 3%를 더해 나눠요. {s.errRevN ? `2021년 2분기부터 ${s.errRevN}개 분기` : '전체 분기'} 기준이에요.</span></span></b></div>
          {err('매출', s.errRev, s.errRevN)}{err('영업이익', s.errOp, s.errOpN)}
        </div>
      </div>
    </section>

    <div className="stack">
      <section className="panel" id="sec-verify" style={{ display: 'none' }} aria-hidden="true" aria-labelledby="vf-title">
        <div className="panel-head">
          <div><h2 id="vf-title">노스트라 예측과 실제 실적 비교</h2></div>
        </div>
        <div className="vf-bar">
        <div className="vf-tabs" role="group" aria-label="분기 선택"><VfTabs s={s}/></div>
        <div className="vf-opts">
          <IdxToggle s={s}/>
          <span className="vf-lg"><i className="sw line" style={{ background: 'var(--ink)' }}></i>{s.name} 주가</span>
        </div>
        </div>
        <div className="chart" id="verifyChart"></div>
        <div className="vf-result" id="verifyResult"></div>
      </section>

      {/* 실적 예측과 차트 (12-09: 예측 아카이브에서 이름 바꿈) */}
      <section className="panel" id="sec-vf2" aria-labelledby="vf2-title">
        <div className="panel-head"><div><h2 id="vf2-title">실적 예측과 차트</h2></div></div>
        <div className="vf-bar">
        <div className="vf-tabs vf2-tabs" role="group" aria-label="분기 선택 2"><VfTabs s={s}/></div>
        <div className="vf-opts">
          <IdxToggle s={s}/>
          <span className="vf-lg"><i className="sw line" style={{ background: 'var(--ink)' }}></i>{s.name} 주가</span>
          {state.ai && <button type="button" className="ai-help" onClick={() => setTutor(true)}>사용법</button>}
          <button className={'ai-btn' + (state.ai ? ' on' : fresh ? ' fresh' : '')} data-act="ai" aria-pressed={!!state.ai} onClick={toggleAI}>{SPARK_ICON}AI 분석</button>
        </div>
        </div>
        <div className="chart" id="vf2Chart"></div>
        <div className="ai-box" id="aiBox" hidden={!state.ai}></div>
        <div className="vf2-steps" id="vf2Steps"></div>
        {tutor && <AiTutor onClose={closeTutor}/>}
      </section>

      {/* 삭제된 박스들: 렌더 코드가 id를 참조하므로 숨김 처리 (원본과 같음) */}
      <div className="gone" style={{ display: 'none' }} aria-hidden="true">
      <section className="panel" id="sec-pv" aria-labelledby="pv-title">
        <div className="panel-head">
          <div><h2 id="pv-title">노스트라 예측 돌아보기</h2><p>예측을 먼저 보고, 그 뒤 주가 흐름과 실제 결과를 확인해요</p></div>
          <Fold act="fold3" open={state.pvOpen} ctl="pvBody" onClick={fold3}/>
        </div>
        <div id="pvBody" hidden={!state.pvOpen}></div>
      </section>
      <section className="panel" id="sec-compare" aria-labelledby="cmp-title"><div id="verifyCompare"></div></section>
      <section className="panel" id="sec-score" aria-labelledby="sc-title"><div id="verifyScore"></div></section>
      <section className="panel" id="sec-price">
        <div className="panel-head">
          <div><h2>노스트라 적중률</h2><p>노스트라 예측 발표일부터 실제 실적 발표일까지를 예측 방향 색으로 표시해요</p></div>
          <Fold act="fold" open={state.priceOpen} ctl="priceBody" onClick={fold}/>
        </div>
        <div id="priceBody" hidden={!state.priceOpen}>
        <div className="panel-head" style={{ justifyContent: 'flex-end', marginTop: -4 }}>
          <div className="seg" role="group" aria-label="기간">{['6M', '1Y', '3Y', 'ALL'].map(r => <button key={r} className={state.range === r ? 'on' : ''} data-act="range" data-v={r} aria-pressed={state.range === r} onClick={() => range(r)}>{r}</button>)}</div>
        </div>
        <div className="legend">
          <span><i className="sw" style={{ background: 'var(--marker)', border: '1.5px solid var(--ink)' }}></i>노스트라 예측 공개</span>
          <span><i className="sw ring"></i>잠정실적 발표</span>
          <span><i className="sw" style={{ background: 'var(--ink)', borderRadius: '50%' }}></i>실제 실적 발표</span>
          <span><i className="sw" style={{ background: 'var(--up)', opacity: .3 }}></i>증가 예측 구간</span>
          <span><i className="sw" style={{ background: 'var(--down)', opacity: .3 }}></i>감소 예측 구간</span>
          <span>진할수록 확신 높음</span>
        </div>
        <div className="chart" id="priceChart"><div className="tip"></div></div>
        </div>
      </section>
      </div>

      <section className="panel" id="sec-quarter">
        <div className="panel-head">
          <div><h2>{state.qMode === 'y' ? '연도별 실적 예측' : '분기별 실적 예측'}</h2></div>
          {/* 분기별 ↔ 연도별 (12-10): 바꿀 때마다 제목·범례·차트가 같이 바뀜 */}
          <div className="seg" role="group" aria-label="실적 보기 단위">{[['q', '분기별'], ['y', '연도별']].map(([m, t]) => <button key={m} className={(state.qMode || 'q') === m ? 'on' : ''} data-act="qMode" data-v={m} aria-pressed={(state.qMode || 'q') === m} onClick={() => qMode(m)}>{t}</button>)}</div>
        </div>
        <div className="legend">
          <span><i className="sw" style={{ background: 'var(--marker)' }}></i>{state.qMode === 'y' ? '노스트라 예측 (네 분기 합)' : '노스트라 예측'}</span>
          <span><i className="sw" style={{ background: 'var(--ink-2)' }}></i>{state.qMode === 'y' ? '연간 실적' : '실제 실적'}</span>
          {state.qMode === 'y' ? null : <span><i className="sw" style={{ border: '1.5px dashed var(--ink-3)' }}></i>잠정실적</span>}
        </div>
        {state.qMode === 'y' ? <p className="note q-note">연간 실적은 네 분기를 더한 값이에요. 올해는 발표된 분기 실적에 다음 분기 노스트라 예측을 더한 연간 전망이에요.</p> : null}
        <div id="qChart"></div>
      </section>

      <div className="gone" style={{ display: 'none' }} aria-hidden="true">
      <section className="panel" id="sec-quarter2">
        <div className="panel-head">
          <div><h2>분기별 실적 예측 <span className="alt-chip">차트로 보기</span></h2></div>
          <Fold act="fold2" open={state.q2Open} ctl="q2Body" onClick={fold2}/>
        </div>
        <div id="q2Body" hidden={!state.q2Open}>
          <div className="legend">
            <span><i className="sw" style={{ background: 'var(--marker)' }}></i>매출</span>
            <span><i className="sw" style={{ background: 'var(--ink-2)' }}></i>영업이익</span>
            <span><i className="sw line" style={{ background: 'var(--alt)' }}></i>예측 오차율 (매출·영업이익 평균)</span>
            <span><i className="sw" style={{ border: '1.5px dashed var(--ink-3)' }}></i>다음 분기 노스트라 예측</span>
          </div>
          <div className="chart" id="q2Chart"><div className="tip"></div></div>
        </div>
      </section>
      </div>

      <div className="two">
        <section className="panel" id="sec-alt">
          <div className="panel-head"><div><h2>{s.name} 대체데이터</h2></div>{alts.length ? <a className="more" href={`#stock-${s.code}-alt-${alts[0]?.id}`}>더보기<MoreChev/></a> : null}</div>
          {alts.length ? null : <p className="note">이 종목에 연결된 대체데이터가 아직 없어요.</p>}
          <div className="tbl-wrap mini"><table className="tbl">
            <thead><tr><th scope="col">대체데이터</th><th scope="col">최근 값</th><th scope="col"><SortBtn st={state.altSort} k="hit" label="적중률" act="altSort" onSort={altSort}/></th><th scope="col"><SortBtn st={state.altSort} k="err" label="오차율" act="altSort" onSort={altSort}/></th><th scope="col">추이</th></tr></thead>
            <tbody>{alts.slice(0, ALT_ROWS).map(a => (
              <tr key={a.id} data-act="go" data-v={`#stock-${s.code}-alt-${a.id}`} onClick={e => go(e, `#stock-${s.code}-alt-${a.id}`)}>
                <td><a className="altnm" href={`#stock-${s.code}-alt-${a.id}`} title={a.name}><b>{a.name}</b></a></td>
                <td className={dirCls(a.value)}>{pct(a.value)}</td>
                {a.hit == null ? <td className="few" title={a.n ? `회사 실적과 겹치는 분기가 ${a.n}개뿐이라 계산하지 않았어요` : "회사 실적과 겹치는 분기가 아직 없어 계산하지 않았어요"}>데이터 부족</td> : <td {...(a.short ? { className: 'short', title: `이력 적음 (${a.n}개 분기로 계산)` } : {})}>{a.hit + '%'}</td>}
                {a.err == null ? <td className="few" title={a.n ? `회사 실적과 겹치는 분기가 ${a.n}개뿐이라 계산하지 않았어요` : "회사 실적과 겹치는 분기가 아직 없어 계산하지 않았어요"}>데이터 부족</td> : <td {...(a.short ? { className: 'short', title: `이력 적음 (${a.n}개 분기로 계산)` } : {})}>{a.err.toFixed(1) + '%p'}</td>}
                <td><Spark vals={a.series.slice(-12)} color={a.value >= 0 ? 'var(--up)' : 'var(--down)'} w={72} h={24}/></td>
              </tr>))}
            </tbody>
          </table></div>
        </section>

        <section className="panel" id="sec-sim">
          <div className="panel-head"><div><h2 className="h2-help">{s.name}{wa(s.name)} 비슷한 종목 Top 5<span className="help help-lg" tabIndex="0" aria-label="비슷한 종목 선정 기준">?<span className="tipbox tip-left" role="tooltip"><b>어떻게 골랐나요?</b><span className="tiprow"><i>①</i>{s.name}{wa(s.name)} <em>같은 업종({s.sector})</em> 종목 중에서</span><span className="tiprow"><i>②</i>이번 분기 실적이 아직 안 나온 종목만 골라</span><span className="tiprow"><i>③</i><em>지난 분기 실적을 먼저 발표한 순</em>으로 5개를 보여줘요.</span>먼저 발표하는 같은 업종 종목의 결과를 보면, 이 종목 실적 흐름도 미리 가늠해 볼 수 있어요.</span></span></h2></div></div>
          <div className="tbl-wrap mini"><table className="tbl">
            <thead><tr><th scope="col">기업명</th><th scope="col">주가</th><th scope="col">오차율</th><th scope="col">예측일</th></tr></thead>
            <tbody>{sim.map(x => (
              <tr key={x.code} data-act="go" data-v={`#stock-${x.code}`} onClick={e => go(e, `#stock-${x.code}`)}>
                <td><a className="co" href={`#stock-${x.code}`}><Logo s={x}/><span><b>{x.name}</b></span></a></td>
                <SimPrice s={x} hv={hv}/>
                <td>{x.errRev == null ? '-' : x.errRev.toFixed(1) + '%'}</td>
                <td>{x.next.ours.getMonth() + 1}/{x.next.ours.getDate()}</td>
              </tr>))}
            </tbody>
          </table></div>
        </section>
      </div>
    </div>
  </div>
    </div>
  </div>
  {/* AI 분석 패널 (React판): 넓은 화면은 오른쪽에서 밀려 나오고, 좁은 화면은 아래에서 올라옴. 안쪽은 renderAI가 채움 */}
  <aside className="ai-panel" id="aiPanel" aria-label="AI 분석" aria-hidden="true"></aside>
  </>);
}
