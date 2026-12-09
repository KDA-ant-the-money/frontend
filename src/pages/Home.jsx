/* 1. 홈 (원본 Home) */
import { BY, STOCKS } from '../lib/data.js';
import { eok, pct, dirCls } from '../lib/format.js';
import { vfList, vfHit } from '../lib/charts.js';
import { SearchIcon } from '../components/Icons.jsx';
import { useSearch } from '../components/Search.jsx';

// 첫 화면 제목에서 '중소형주' 자리가 달력 넘기듯 위로 넘어가며 바뀌는 단어들
const REDUCE = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  const ex = BY['002310'] || STOCKS.find(s => vfList(s).length) || STOCKS[0];  // 미리보기 카드용 예시 종목
  const exN = vfList(ex).length * 2;
  const exHit = vfList(ex).reduce((n, q) => n + vfHit(q).n, 0);
  const { input, ul } = useSearch();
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
        {/* 서비스 시연 영상 (12-09): 소리 없이 자동 반복. 움직임 줄이기 설정이면 자동 재생 대신 재생 단추 */}
        <div className="demo has-video"><video src="./demo.mp4" poster="./demo-poster.jpg" muted loop playsInline preload="metadata" autoPlay={!REDUCE} controls={REDUCE}
          aria-label="Nostra 시연 영상: 종목 검색, 예측 적중률, 실적 예측 차트, AI 분석, 대체데이터, 전체 종목 목록"></video></div>
        <div className="float f1" aria-hidden="true"><small>{ex.name} {ex.next.label} 매출 예측</small><b>{eok(ex.next.fRev)}</b><span className={dirCls(ex.nextRevYoy)}>작년 같은 분기보다 {pct(ex.nextRevYoy)}</span></div>
        <div className="float f2" aria-hidden="true"><small>노스트라 적중률 (최근 4분기)</small><b>{exHit}/{exN}</b><div className="dots">{Array.from({ length: exN }, (_, i) => <i key={i} className={i < exHit ? 'on' : ''}></i>)}</div></div>
      </div>
    </section>
  );
}
