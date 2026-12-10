/* 1. 홈 (원본 Home) */
import { useRef, useState } from 'react';
import { SearchIcon } from '../components/Icons.jsx';
import { useSearch } from '../components/Search.jsx';

// 첫 화면 제목에서 '중소형주' 자리가 달력 넘기듯 위로 넘어가며 바뀌는 단어들
const ROLL_WORDS = ['중소형주', '대형주', '삼성전자', '코스닥 종목', '반도체주'];

export function homeView(){
  return { after(){
    // 제목 단어 넘기기: 지금 단어는 위로 빠지고 다음 단어가 아래에서 올라옴, 형광펜 폭도 단어 길이에 맞춰 늘었다 줄었다
    const roll = document.querySelector('.roll');
    if (roll && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const ws = [...roll.children]; let i = 0;
      const fit = () => { roll.style.width = ws[i].offsetWidth + 'px'; };
      ws.forEach(w => { w.style.position = 'absolute'; }); fit();
      const timer = setInterval(() => {
        if (!document.body.contains(roll)) { clearInterval(timer); return; }
        const cur = ws[i]; i = (i + 1) % ws.length; const nx = ws[i];
        nx.className = 'r-down'; void nx.offsetWidth;
        cur.className = 'r-up'; nx.className = 'r-in'; fit();
      }, 2600);
    }
  } };
}

export default function Home(){
  const { input, ul } = useSearch();
  const vid = useRef(null);
  const [playing, setPlaying] = useState(false);
  const play = () => { const v = vid.current; if (!v) return; v.currentTime = 0; setPlaying(true); v.play().catch(() => setPlaying(false)); };
  return (
    <section className="hero wrap">
      <div>
        <h1 className="r1" aria-label="대체데이터로 미리 보는 중소형주 실적 예측">대체데이터로 미리 보는<br/><span className="hl"><span className="roll" aria-hidden="true">{ROLL_WORDS.map((w, i) => <span key={w} className={i ? 'r-down' : 'r-in'}>{w}</span>)}</span> 실적 예측</span></h1>
        <p className="lead r2">수출, 물가, 검색량 데이터로 증권사 리포트가 없는 중소형주의<br/>다음 분기 매출과 영업이익을 분기가 끝나기 43일 전에 예측해요.<br/>실적이 나오면 예측이 얼마나 맞았는지도 공개해요.</p>      <div className="search r3">
          <label htmlFor="q">종목 검색</label>
          <div className="box"><SearchIcon/><input id="q" type="search" autoComplete="off" placeholder="종목명 또는 종목코드" aria-controls="suggest" {...input}/></div>
          {ul('suggest')}
        </div>
      </div>
      <div className="hero-vis r4">
        {/* 서비스 시연 영상: 처음엔 멈춘 화면 + 가운데 재생 단추, 눌러야 처음부터 재생 (12-10)
            끝나면 다시 멈춘 화면·재생 단추로. 자동 재생 안 함 → 데이터 아끼고 움직임 줄이기 설정과도 맞음 */}
        <div className="demo has-video">
          <video ref={vid} src="./demo.mp4" poster="./demo-poster.jpg" muted playsInline preload="none" controls={playing}
            onEnded={() => { setPlaying(false); vid.current.load(); }}
            aria-label="Nostra 시연 영상: 종목 검색, 관심 종목·알림, 실적 예측 차트, AI 분석, 대체데이터, 전체 종목 목록"></video>
          {!playing && <button type="button" className="demo-play" aria-label="시연 영상 재생" onClick={play}>
            <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></button>}
        </div>
      </div>
    </section>
  );
}
