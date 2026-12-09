/* 주가 칸 (원본 [data-p]·[data-pp]·[data-sum]). refreshQuotes·liveQuotes가 알리면 그 칸만 다시 그리고,
   10초 갱신으로 값이 바뀌면 잠깐 색을 칠함(tick-up/down). 다른 부분을 다시 그릴 때는 원본처럼 건드리지 않게 memo */
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BY } from '../lib/data.js';
import { fmt } from '../lib/format.js';
import { quoteBus } from '../lib/bus.js';
import { replay } from '../lib/ui.js';
import { ChgTag, Spark } from './Icons.jsx';

function useCell(code, onRefresh){
  const ref = useRef(null), tick = useRef(null), [, setN] = useState(0), [live, setLive] = useState(false);
  useEffect(() => quoteBus.on(ev => {
    const el = ref.current, s = BY[code]; if (!el || !s) return;
    if (ev.kind === 'refresh') { if (onRefresh && onRefresh(s)) setN(n => n + 1); return; }
    if (ev.kind !== 'live' || !ev.codes.has(code) || !el.offsetParent) return;
    if (s.price == null || s.price === ev.old[code]) return;
    tick.current = ev.old[code] != null ? (s.price > ev.old[code] ? 'tick-up' : 'tick-down') : null;
    setLive(true); setN(n => n + 1);
  }), [code]);
  useLayoutEffect(() => { if (tick.current) { replay(ref.current, ['tick-up', 'tick-down'], tick.current); tick.current = null; } });
  return [ref, live];
}
const PriceInner = ({ s }) => s.price == null ? <span className="pr" style={{ color: 'var(--ink-3)' }}>-</span> : <><span className="pr">{fmt(s.price)}원</span><ChgTag v={s.chg}/></>;
// 전체 종목 표
export const ListPrice = memo(function ListPrice({ s }){
  const [ref] = useCell(s.code, () => true);
  return <td data-p={s.code} ref={ref}><PriceInner s={s}/></td>;
});
// 전체 종목 표 주가 선 칸 (원본 sparkCell, 12-07에 칸째 빠졌다가 되살림 — 제목 글자 '추이'는 없이). 전일 대비 오르면 빨강, 내리면 파랑
export const SparkCell = memo(function SparkCell({ s }){
  const [, setN] = useState(0);
  // 선 = 최근 26주 주봉(s.trend, 12-09). 상세 화면 주가 차트는 그대로 일봉(s.prices). 선 색은 전일 대비(chg)를 따름 → 지금 주가가 나중에 들어와도(refresh·live) 다시 그림
  useEffect(() => quoteBus.on(ev => { if ((ev.kind === 'spark' && ev.code === s.code) || ev.kind === 'refresh' || (ev.kind === 'live' && ev.codes.has(s.code))) setN(n => n + 1); }), [s.code]);
  return <td className="spk" data-sp={s.code}>{s.trend ? <Spark vals={s.trend.slice(-26)} color={(s.chg ?? 0) >= 0 ? 'var(--up)' : 'var(--down)'} w={67} h={28}/> : null}</td>;
});
// 비슷한 종목 표
export const SimPrice = memo(function SimPrice({ s }){
  const [ref] = useCell(s.code, x => x.price != null);
  return <td data-pp={s.code} ref={ref}>{s.price == null ? '-' : fmt(s.price) + '원'}</td>;
});
// 종목 요약 (10초 갱신 때만 바뀜, 원본과 같음)
export const SumPrice = memo(function SumPrice({ s }){
  const [ref, live] = useCell(s.code, null);
  return <div className="sum2-p" data-sum={s.code} ref={ref}>{live || s.price != null
    ? <><span className="p">{fmt(s.price)}원</span><ChgTag v={s.chg} big/></>
    : <><span className="p" style={{ color: 'var(--ink-3)' }}>-</span><small style={{ color: 'var(--ink-3)' }}>{s._noSeries ? '주가 정보를 받지 못했어요' : '주가를 불러오는 중'}</small></>}</div>;
});
