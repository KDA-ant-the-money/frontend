/* 원본 ICON·logo·chgTag·divBar·verdictTag·spark·sortBtn를 JSX로 (같은 SVG·클래스) */
import { useState } from 'react';
import { sparkD, verdict } from '../lib/format.js';

export const SortIcon = () => <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><path d="M5 1 L9 5 H1 Z M5 11 L1 7 H9 Z" fill="currentColor"/></svg>;
export const SortUp = () => <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><path d="M5 1 L9 5 H1 Z" fill="currentColor"/><path d="M5 11 L1 7 H9 Z" fill="currentColor" opacity=".25"/></svg>;
export const SortDown = () => <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><path d="M5 1 L9 5 H1 Z" fill="currentColor" opacity=".25"/><path d="M5 11 L1 7 H9 Z" fill="currentColor"/></svg>;
export const Heart = ({ f }) => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4l-1.3-1.2C6 15 3 12.2 3 8.8 3 6 5.2 3.8 8 3.8c1.6 0 3.1.7 4 1.9.9-1.2 2.4-1.9 4-1.9 2.8 0 5 2.2 5 5 0 3.4-3 6.2-7.7 10.4L12 20.4z" fill={f ? 'var(--marker)' : 'none'} stroke={f ? 'var(--marker-ink)' : 'var(--ink-2)'} strokeWidth="1.6" strokeLinejoin="round"/></svg>;
export const Back = () => <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 L5 8 L10 13" fill="none" stroke="currentColor" strokeWidth="1.8"/></svg>;
export const SearchIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="var(--ink-2)" strokeWidth="2"/><path d="M16.5 16.5 L21 21" stroke="var(--ink-2)" strokeWidth="2" strokeLinecap="round"/></svg>;

// 회사 로고: 네이버 로고 그림이 없으면 첫 글자만 (원본 onerror="this.remove()")
export function Logo({ s }){
  const [ok, setOk] = useState(true);
  return <span className="lg" aria-hidden="true">{s.name[0]}{ok && <img src={`https://ssl.pstatic.net/imgstock/fn/real/logo/stock/Stock${s.code}.svg`} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setOk(false)}/>}</span>;
}
// 등락률: 대각선 화살표 + 부호 없는 퍼센트, 상승 빨강·하락 파랑
export function ChgTag({ v, big }){
  if (v == null) return null; const up = v >= 0;
  return <span className={`chg ${up ? 'up' : 'down'}${big ? ' big' : ''}`} aria-label={`${up ? '상승' : '하락'} ${Math.abs(v).toFixed(2)}%`}><svg viewBox="0 0 12 12" aria-hidden="true"><path d={up ? 'M3 9 L9 3 M4.5 3 H9 V7.5' : 'M3 3 L9 9 M9 4.5 V9 H4.5'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>{Math.abs(v).toFixed(2)}%</span>;
}
// 가운데 0을 기준으로 오른쪽(빨강)은 증가, 왼쪽(파랑)은 감소. ±20%를 끝으로 봄
export function DivBar({ v }){
  if (v == null) return null; const w = Math.min(Math.abs(v), 20) / 20 * 50;
  return <span className="dbar" aria-hidden="true"><i className={v >= 0 ? 'p' : 'n'} style={{ width: w.toFixed(1) + '%' }}></i></span>;
}
export function VerdictTag({ s }){ const [t, c] = verdict(s); return <span className="vd"><DivBar v={s.nextRevYoy}/><span className={`vd-t ${c}`}>{t}</span></span>; }
export function Spark({ vals, color, w = 96, h = 28 }){
  const d = sparkD(vals, w, h); if (!d) return null;
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><path d={d} fill="none" stroke={color} strokeWidth="1.6"/></svg>;
}
// 정렬 화살표: ▲ 진함 = 높은 순(큰 값이 위), ▼ 진함 = 낮은 순(작은 값이 위)
export function SortBtn({ st, k, label, act = 'sort', onSort }){
  const on = st.k === k, hi = st.d < 0, how = on ? (hi ? '높은 순' : '낮은 순') : '정렬';
  return <button className={`sort${on ? ' on' : ''}`} data-act={act} data-v={k} aria-label={`${label} ${how}`} title={`${label} ${how}`} onClick={() => onSort(k)}>{label}{on ? (hi ? <SortUp/> : <SortDown/>) : <SortIcon/>}</button>;
}
// 12-09 AI 아이콘: 곡선 네 갈래 반짝임 + 작은 반짝임 (예전 별 모양 대신)
export const SPARK_ICON = <svg width="19" height="19" viewBox="1.5 1.5 21 19" aria-hidden="true"><path d="M10 3C10 7.4 13.6 11 18 11C13.6 11 10 14.6 10 19C10 14.6 6.4 11 2 11C6.4 11 10 7.4 10 3Z M18.5 2C18.5 3.7 19.8 5 21.5 5C19.8 5 18.5 6.3 18.5 8C18.5 6.3 17.2 5 15.5 5C17.2 5 18.5 3.7 18.5 2Z" fill="currentColor"/></svg>;
export const MoreChev = () => <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 L10.5 8 L6 12.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;
