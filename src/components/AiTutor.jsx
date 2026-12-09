import { useEffect, useRef } from 'react';
import { SPARK_ICON } from './Icons.jsx';

// AI 분석 첫 사용 안내 (12-09): 처음 'AI 분석'을 누르면 예측 아카이브 위에 한 번 뜸
// 예시 애니메이션: 시작점 클릭 → 끝점 클릭 → 구간이 칠해짐 → 질문 고르기. 7초마다 되풀이
// 움직임 줄이기 설정이면 애니메이션 없이 끝난 모습만 보여 줌 (기본 스타일이 끝난 모습)
const LINE = 'M10 112 L40 102 L70 106 L96 84 L110 72 L130 88 L150 62 L175 74 L200 50 L225 66 L245 56 L262 60 L285 92 L310 86 L340 102 L350 96';
const STEPS = [
  ['차트에서 시작점 클릭', '궁금한 기간이 시작되는 날을 눌러요'],
  ['끝점 클릭', '라임색 예측 구간은 한 번만 누르면 통째로 골라져요'],
  ['질문 고르기', '추천 질문을 누르거나 직접 물어보세요'],
];
const CHIPS = ['이 가격 변동 설명해 줘', '이 움직임 뒤의 이벤트 찾기', '이 구간의 기술적 분석하기'];

export default function AiTutor({ onClose }){
  const go = useRef(null), close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {   // 처음 뜰 때 한 번만: '직접 해보기'에 초점, 카드가 화면에 보이게, Esc로 닫기
    go.current?.focus({ preventScroll: true });
    go.current?.closest('.ait')?.querySelector('.ait-card')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const k = e => { if (e.key === 'Escape') close.current(); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  return (
    <div className="ait" role="dialog" aria-modal="true" aria-labelledby="ait-title">
      <div className="ait-card">
        <div className="ait-main">
        <p className="ait-eyebrow">{SPARK_ICON}AI 분석 사용법</p>
        <h3 id="ait-title">주가 차트에서 구간을 고르면<br/>AI가 그 기간을 설명해 줘요</h3>
        <div className="ait-demo" aria-hidden="true">
          <svg viewBox="0 0 360 132" className="ait-svg">
            <rect className="ait-band" x="150" y="14" width="112" height="110" rx="3"/>
            <rect className="ait-shade" x="110" y="14" width="152" height="110"/>
            <path className="ait-line" d={LINE}/>
            <line className="ait-edge a" x1="110" y1="14" x2="110" y2="124"/>
            <line className="ait-edge b" x1="262" y1="14" x2="262" y2="124"/>
            <circle className="ait-dot a" cx="110" cy="72" r="5"/>
            <circle className="ait-dot b" cx="262" cy="60" r="5"/>
            <g className="ait-cur"><g className="ait-cur-in">
              <circle className="ait-ripple" r="12"/>
              <path d="M0 0 L0 15 L4 11.5 L7 18 L9.6 16.8 L6.7 10.5 L11.5 10.5 Z" className="ait-arrow"/>
            </g></g>
          </svg>
          <div className="ait-chips">{CHIPS.map((c, i) => <span key={c} className={'ait-chip c' + i}>{c}</span>)}</div>
        </div>
        </div>
        <div className="ait-side">
        <ol className="ait-steps">{STEPS.map(([t, d], i) => <li key={t} className={'s' + i}><b>{i + 1}</b><div><p>{t}</p><small>{d}</small></div></li>)}</ol>
        <div className="ait-act">
          <button type="button" className="ait-skip" onClick={onClose}>건너뛰기</button>
          <button type="button" className="ait-go" ref={go} onClick={onClose}>직접 해보기</button>
        </div>
        </div>
      </div>
    </div>
  );
}
