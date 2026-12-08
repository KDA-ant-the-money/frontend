/* 종목 검색 (홈 검색창 + 상단바 검색창 공용) — 원본 bindSearch */
import { useRef, useState } from 'react';
import { findStocks } from '../lib/search.js';
import { toast } from '../lib/bus.js';
import { Logo } from './Icons.jsx';

export function useSearch(done){
  const [open, setOpen] = useState(false), [list, setList] = useState([]), [sel, setSel] = useState(-1), [shown, setShown] = useState('');
  const inp = useRef(null);
  const show = val => { const v = val.trim(); const l = findStocks(v); setList(l); setSel(-1); setShown(v); setOpen(!!v); };
  const finish = blurOnly => { if (!blurOnly && inp.current) inp.current.value = ''; done && done(blurOnly); };
  const go = s => { location.hash = `#stock-${s.code}`; setOpen(false); inp.current?.blur(); finish(false); };   // blur: 고른 뒤 검색창은 예전처럼 닫힌 모양으로
  const input = {
    ref: inp,   // 원본처럼 입력값은 input이 들고 있음 (value 속성을 따로 두지 않음)
    onInput: e => show(e.target.value),
    onFocus: e => { if (e.target.value.trim()) show(e.target.value); },
    onBlur: () => setTimeout(() => { setOpen(false); finish(true); }, 150),
    onKeyDown: e => {
      if (e.key === 'ArrowDown' && list.length) { e.preventDefault(); setSel(sel < 0 ? 0 : (sel + 1) % list.length); }
      else if (e.key === 'ArrowUp' && list.length) { e.preventDefault(); setSel(sel < 0 ? list.length - 1 : (sel - 1 + list.length) % list.length); }
      else if (e.key === 'Escape') { setOpen(false); inp.current.blur(); }
      else if (e.key === 'Enter' && !e.nativeEvent.isComposing) { if (list[sel] || list[0]) go(list[sel] || list[0]); else toast('찾는 종목이 없어요. 종목명이나 6자리 코드로 검색해 보세요'); }
    },
  };
  const ul = (id) => <ul className="suggest" id={id} hidden={!open}>{!shown ? null : list.length
    ? list.map((s, i) => <li key={s.code}><button className={i === sel ? 'sel' : ''} data-act="go" data-v={`#stock-${s.code}`} onMouseDown={e => e.preventDefault()} onClick={e => { e.preventDefault(); e.stopPropagation(); go(s); }}><span className="nm"><Logo s={s}/><b>{s.name}</b></span><small>{s.sector} {s.code}</small></button></li>)
    : <li className="none">'{shown}'에 맞는 종목이 없어요</li>}</ul>;
  return { input, ul, inp };
}
