import { useEffect, useRef, useState } from 'react';
import { toastBus } from '../lib/bus.js';
// 원본 toast(): 글을 바꾸고 2.4초 뒤 숨김
export default function Toast(){
  const [msg, setMsg] = useState(''), [hidden, setHidden] = useState(true), t = useRef(0);
  useEffect(() => toastBus.on(m => { setMsg(m); setHidden(false); clearTimeout(t.current); t.current = setTimeout(() => setHidden(true), 2400); }), []);
  return <div className="toast" id="toast" role="status" aria-live="polite" hidden={hidden}>{msg}</div>;
}
