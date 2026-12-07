/* ============================================================
   실제 데이터 (백엔드 /api/screen, 예전 data.json과 같은 모양) → 화면이 쓰는 모양으로 바꿈
   data.json 구조
     qs   : 2018Q1~2026Q4 분기 이름 (대체데이터·매출 증가율이 이 순서)
     rq   : 실적이 나온 분기 (2021Q2~), asofs[i] = 그 분기 노스트라 예측일
     fq   : 다음 분기 (아직 실적 발표 전), asof = 그 예측일
     s    : 대체데이터 [이름, 분기별 전년 대비 %]
     c    : 종목 [코드, 이름, 업종, 매출 전년대비%(qs), 대체데이터 번호들,
                  실제 매출(rq), 예측 매출(rq), 실제 영업이익(rq), 예측 영업이익(rq),
                  확신(rq), 다음 분기 [예측 매출, 하단, 상단, 작년 같은 분기 매출, 예측 영업이익],
                  매출 오차율, 시장, 매출이 늘어날 확률, 잠정실적까지 날수(rq), 정기보고서까지 날수(rq),
                  16~33: 백엔드가 계산한 적중률·오차율·전년 대비·실적 전망·분기별 오차·적중·대체데이터 성적·늦은 예측 표시]
   화면은 숫자를 계산하지 않고 백엔드 값을 읽기만 함 (백엔드 docs/SCREEN_FIELDS.md)
   주가는 백엔드(API)에서 받음. 못 받으면 주가 칸만 비워 둠
   ============================================================ */
const DAY = 864e5;
const TODAY = new Date(); TODAY.setHours(0, 0, 0, 0);
const addDays = (d, n) => new Date(d.getTime() + n * DAY);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;

/* 백엔드 주소: 내 PC에서 열면 로컬 백엔드, 배포된 화면은 Render 백엔드 (무료라 오래 쉬면 첫 응답이 1분쯤 걸림) */
/* 주소 끝에 ?api=render 를 붙이면 내 PC에서도 Render 백엔드 주가로 볼 수 있음 */
const RENDER = 'https://backend-uz3o.onrender.com';
const API = new URLSearchParams(location.search).get('api') === 'render' ? RENDER : (location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? 'http://localhost:3000' : RENDER;
/* 자료: 백엔드 /api/screen(수퍼베이스 최신 자료). 예전 고정본 data.json은 값이 낡아 대신 쓰지 않고, 못 받으면 안내만 함 */
const D = await fetch(API + '/api/screen').then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => {
  document.body.insertAdjacentHTML('afterbegin', '<p role="alert" style="margin:24px;padding:16px;border-radius:12px;background:var(--paper,#fff);font-size:15px">자료를 불러오지 못했어요. 서버가 깨어나는 중일 수 있으니 잠시 후 새로고침해 주세요.</p>');
  throw new Error('screen');
});

const DATES = (() => { const a = []; let d = new Date(TODAY); while (a.length < 1000) { const w = d.getDay(); if (w !== 0 && w !== 6) a.unshift(new Date(d)); d = addDays(d, -1); } return a; })();
function nearest(date){ if (!date) return -1; if (date < DATES[0]) return -1; if (date > DATES[DATES.length - 1]) return Infinity; let lo = 0, hi = DATES.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (DATES[m] < date) lo = m + 1; else hi = m; } return lo; }
const FLAT = DATES.map(() => 1);   // 주가가 없을 때 차트 뼈대만 그리기 위한 평평한 선

const qInfo = s => { const y = +s.slice(0, 4), q = +s[5]; return { y, q, label: `${String(y).slice(2)}.${q}Q`, end: new Date(y, q * 3, 0) }; };
const QUARTERS = [...D.rq, D.fq].map(qInfo);
const QS = D.qs.map(qInfo);                       // 대체데이터 차트의 가로축 (분기)
const OFF = D.qs.indexOf(D.rq[0]);                // rq[0]이 qs에서 몇 번째인지
const fromEnd = (Q, days) => days == null ? null : addDays(Q.end, days);

const SRC = [[/ 값$/, '한국은행 생산자물가'], [/수출 단가$/, '관세청 수출입 (무게당 수출 금액)'], [/수출액$/, '관세청 수출입'], [/ (생산|출하)$/, '통계청 산업활동동향'], [/ 매출$/, '통계청 서비스업 동향'], [/./, '공공 통계']];

function buildStock(x){
  const [code, name, sector, yoy, sIdx, ra, rp, oa, op, conf, n, err, market, prob, first, rep, gErr = null, gN = 0, oErr = null, oN = 0, rHit = null, rHitN = 0, oHit = null, oHitN = 0,
    rYoy = null, oYoy = null, oTxt = null, outlook = null, qeR = [], qeO = [], qhR = [], qhO = [], altS = [], lateQ = [], preQ = []] = x;   // preQ(34): [...rq, fq] 분기마다 [잠정 매출, 잠정 영업이익, 잠정 공시일까지 날수(분기말 기준)] (DART 영업(잠정)실적 공시, 없으면 빈칸)
  // 16~33번은 백엔드(수퍼베이스)가 계산한 값. 화면은 계산하지 않고 읽기만 함 (백엔드 docs/SCREEN_FIELDS.md)
  const last = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return a[i]; return null; };
  const qs = D.rq.map((rq, i) => {
    const Q = QUARTERS[i], y = yoy[OFF + i];
    const prevRev = ra[i] != null && y != null && y > -100 ? ra[i] / (1 + y / 100) : (i >= 4 ? ra[i - 4] : null);
    const prevOp = i >= 4 ? oa[i - 4] : null;
    const q = {
      ...Q, reported: ra[i] != null,
      rev: ra[i], op: oa[i], fRev: rp[i], fOp: op[i], pRev: preQ[i]?.[0] ?? null, pOp: preQ[i]?.[1] ?? null,
      ours: new Date(D.asofs[i]), prelim: fromEnd(Q, first[i]), actual: fromEnd(Q, rep[i] ?? first[i]),
      conf: conf[i] == null ? 0.6 : clamp(Math.abs(conf[i]) / 100, 0.3, 0.97),
      _rev: ra[i], _op: oa[i], prevRev, prevOp,
      eRev: qeR[i] ?? null, eOp: qeO[i] ?? null, hRev: qhR[i] ?? null, hOp: qhO[i] ?? null, late: lateQ[i] === 1,   // 분기 오차율(%)·적중(1/0)·나중에 다시 만든 예측
    };
    q.ok = q.rev != null && q.op != null && q.fRev != null && q.fOp != null;
    q.dirUp = q.fRev != null && prevRev != null ? q.fRev >= prevRev : (y ?? 0) >= 0;
    return q;
  });
  // 다음 분기: 아직 발표 전
  const NQ = QUARTERS[QUARTERS.length - 1], k = D.rq.length - 4;
  const next = { ...NQ, reported: false, ok: false, rev: null, op: null, fRev: n[0], fOp: n[4], pRev: preQ[D.rq.length]?.[0] ?? null, pOp: preQ[D.rq.length]?.[1] ?? null,
    ours: new Date(D.asof), prelim: fromEnd(NQ, preQ[D.rq.length]?.[2] ?? null), actual: null,   // 다음 분기 발표 예정일은 공시된 값이 없어 비움 (작년 날짜로 짐작하지 않음, 12-07)
    conf: 0.6, _rev: null, _op: null, prevRev: n[3], prevOp: oa[k] };
  next.dirUp = n[3] > 0 ? n[0] >= n[3] : true;
  qs.push(next);

  // 적중률·오차율: 백엔드 값 (2021년 2분기부터 전체 기간, 늦은 예측·채운 예측 제외)
  const s = {
    name, code, market, sector, price: null, chg: null, prices: null, qs, next,
    last: [...qs].reverse().find(q => q.reported) || next,
    errRev: gErr, errRevN: gN, errOp: oErr, errOpN: oN, hitRev: rHit, hitRevN: rHitN, hitOp: oHit, hitOpN: oHitN, prob, outlook,
    // 목록의 %: 백엔드 값 (작년 같은 분기 대비). 영업이익은 둘 다 흑자일 때만 %, 아니면 흑자 전환·적자 전환·적자 지속
    nextRevQoq: rYoy, nextOpQoq: oYoy, nextOpTxt: oTxt || '', nextRevYoy: rYoy,
    yoyQs: yoy,
    // 영업이익 전년 대비 %는 두 분기 모두 흑자일 때만. 어느 쪽이 적자면 %가 뜻이 없어서 말(흑자 전환·적자 전환·적자 지속)로
    opYoyQs: QS.map((_, j) => { const i = j - OFF; return i >= 4 && oa[i] > 0 && oa[i - 4] > 0 ? (oa[i] / oa[i - 4] - 1) * 100 : null; }),
    opTurnQs: QS.map((_, j) => { const i = j - OFF; if (i < 4 || oa[i] == null || oa[i - 4] == null || (oa[i] > 0 && oa[i - 4] > 0)) return null; return oa[i - 4] > 0 ? '적자 전환' : oa[i] > 0 ? '흑자 전환' : '적자 지속'; }),
    revQs: QS.map((_, j) => { const i = j - OFF; return i >= 0 && i < ra.length ? ra[i] : null; }),
  };
  s.alts = sIdx.map((si, j) => {
    const [aname, series] = D.s[si], [hit = null, err = null, an = 0, short = 0] = altS[j] || [], value = last(series);   // 성적: 백엔드 값
    return { id: String(j + 1), name: aname, series, value, hit, err, n: an, short: short === 1, weight: null, src: SRC.find(r => r[0].test(aname))[1], cycle: '분기' };
  });
  return s;
}
const STOCKS = D.c.map(buildStock);
const BY = Object.fromEntries(STOCKS.map(s => [s.code, s]));
const byCode = c => BY[c];
// 업종: 종목 수가 많은 순
const SECTORS = Object.entries(STOCKS.reduce((m, s) => (m[s.sector] = (m[s.sector] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]).map(e => e[0]);

/* ---- 주가: 지금 가격은 여러 종목을 한 번에, 주가 선은 종목 화면을 열 때 ---- */
async function loadQuotes(codes){
  if (!API || !codes.length) return false;
  let got = false;
  for (let i = 0; i < codes.length; i += 100) {
    const r = await fetch(API + '/api/prices?codes=' + codes.slice(i, i + 100)).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    Object.entries(r).forEach(([c, q]) => { const s = BY[c]; if (s && q && q.price != null) { s.price = q.price; s.chg = q.rate; got = true; } });
  }
  return got;
}
async function loadSeries(s){
  if (!API || s.prices || s._loading) return false;
  s._loading = true;
  const P = await fetch(API + '/api/prices/' + s.code).then(r => r.ok ? r.json() : []).catch(() => []);
  s._loading = false;
  if (!Array.isArray(P) || !P.length) { s._noSeries = true; return false; }
  const pts = P.map(([d, v]) => [new Date(d), +v]).filter(p => !isNaN(p[1])).sort((a, b) => a[0] - b[0]);
  if (!pts.length) { s._noSeries = true; return false; }
  s.weekly = pts.map(p => p[1]);   // 목록 '추이' 칸용 (백엔드 주가는 주 단위)
  let j = 0, cur = pts[0][1];
  s.prices = DATES.map(d => { while (j < pts.length && pts[j][0] <= d) { cur = pts[j][1]; j++; } return cur; });
  if (s.price == null) { s.price = pts[pts.length - 1][1]; if (pts.length > 1) s.chg = (pts[pts.length - 1][1] / pts[pts.length - 2][1] - 1) * 100; }
  return true;
}

/* ============================================================
   포맷 & 공통 조각
   ============================================================ */
const fmt = n => n == null || isNaN(n) ? '-' : Math.round(n).toLocaleString('ko-KR');
const eok = n => { if (n == null || isNaN(n)) return '-'; const a = Math.abs(n); return a >= 10000 ? (n / 10000).toFixed(a >= 100000 ? 1 : 2) + '조' : fmt(n) + '억'; };
const pct = (v, d = 1) => v == null || isNaN(v) ? '-' : (v > 0 ? '+' : '') + v.toFixed(d) + '%';
const dirCls = v => v > 0 ? 'up' : v < 0 ? 'down' : '';
// 받침 있으면 '과', 없으면 '와' (한울가스와 / 누리제지와 / 삼원케미칼과)
const wa = w => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c <= 11171 && c % 28 ? '과' : '와'; };
const md = d => `${d.getMonth() + 1}월 ${d.getDate()}일`;
const ym = d => `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, '0')}`;
const dday = d => d ? Math.ceil((d - TODAY) / DAY) : null;
const sparkCell = s => s.weekly ? spark(s.weekly.slice(-26), (s.chg ?? 0) >= 0 ? 'var(--up)' : 'var(--down)', 67, 28) : '';
const priceCell = s => s.price == null ? '<span class="pr" style="color:var(--ink-3)">-</span>' : `<span class="pr">${fmt(s.price)}원</span>${chgTag(s.chg)}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = {
  get(k, d){ try { const v = localStorage.getItem('nostra:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v){ try { localStorage.setItem('nostra:' + k, JSON.stringify(v)); } catch (e) {} },
};
function toast(msg){ const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, 2400); }
const ICON = {
  sort: '<svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><path d="M5 1 L9 5 H1 Z M5 11 L1 7 H9 Z" fill="currentColor"/></svg>',
  sortUp: '<svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><path d="M5 1 L9 5 H1 Z" fill="currentColor"/><path d="M5 11 L1 7 H9 Z" fill="currentColor" opacity=".25"/></svg>',
  sortDown: '<svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><path d="M5 1 L9 5 H1 Z" fill="currentColor" opacity=".25"/><path d="M5 11 L1 7 H9 Z" fill="currentColor"/></svg>',
  heart: f => `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4l-1.3-1.2C6 15 3 12.2 3 8.8 3 6 5.2 3.8 8 3.8c1.6 0 3.1.7 4 1.9.9-1.2 2.4-1.9 4-1.9 2.8 0 5 2.2 5 5 0 3.4-3 6.2-7.7 10.4L12 20.4z" fill="${f ? 'var(--marker)' : 'none'}" stroke="${f ? 'var(--marker-ink)' : 'var(--ink-2)'}" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  bell: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.4 16.6V11a6.6 6.6 0 0 1 13.2 0v5.6l1.8 2.1H3.6z M9.7 21a2.4 2.4 0 0 0 4.6 0" fill="none" stroke="var(--ink-2)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  back: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 L5 8 L10 13" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  search: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="var(--ink-2)" stroke-width="2"/><path d="M16.5 16.5 L21 21" stroke="var(--ink-2)" stroke-width="2" stroke-linecap="round"/></svg>',
  play: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5 L19 12 L8 19 Z" fill="var(--ink)"/></svg>',
};
const logo = s => `<span class="lg" aria-hidden="true">${s.name[0]}<img src="https://ssl.pstatic.net/imgstock/fn/real/logo/stock/Stock${s.code}.svg" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"></span>`;
// 등락률: 대각선 화살표 + 부호 없는 퍼센트, 상승 빨강·하락 파랑
// 결론: 이번 분기 매출이 작년 같은 분기보다 어떻게 될지 한 단어로
// 실적 전망: 이번 분기 매출을 작년 같은 분기와 비교해 개선 / 유지 / 부진 세 단계로
const verdict = s => { const o = s.outlook; if (o == null) return ['-', '', '알 수 없을']; return o === '개선' ? ['개선', 'up', '늘어날'] : o === '유지' ? ['유지', 'flat', '비슷할'] : ['부진', 'down', '줄어들']; };
const hits8 = s => Math.round(s.hitRev / 100 * 8);
// 가운데 0을 기준으로 오른쪽(빨강)은 증가, 왼쪽(파랑)은 감소. ±20%를 끝으로 봄
const divBar = v => { if (v == null) return ''; const w = Math.min(Math.abs(v), 20) / 20 * 50; return `<span class="dbar" aria-hidden="true"><i class="${v >= 0 ? 'p' : 'n'}" style="width:${w.toFixed(1)}%"></i></span>`; };
const verdictTag = s => { const [t, c] = verdict(s); return `<span class="vd">${divBar(s.nextRevYoy)}<span class="vd-t ${c}">${t}</span></span>`; };
const chgTag = (v, big) => { if (v == null) return ''; const up = v >= 0; return `<span class="chg ${up ? 'up' : 'down'}${big ? ' big' : ''}" aria-label="${up ? '상승' : '하락'} ${Math.abs(v).toFixed(2)}%"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="${up ? 'M3 9 L9 3 M4.5 3 H9 V7.5' : 'M3 3 L9 9 M9 4.5 V9 H4.5'}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${Math.abs(v).toFixed(2)}%</span>`; };
const spark = (vals, color, w = 96, h = 28) => { vals = (vals || []).filter(v => v != null && !isNaN(v)); if (vals.length < 2) return ''; const mn = Math.min(...vals), mx = Math.max(...vals); const d = vals.map((v, i) => (i ? 'L' : 'M') + (i / (vals.length - 1) * w).toFixed(1) + ' ' + (h - 2 - (v - mn) / ((mx - mn) || 1) * (h - 4)).toFixed(1)).join(''); return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="${color}" stroke-width="1.6"/></svg>`; };
// 정렬 화살표: ▲ 진함 = 높은 순(큰 값이 위), ▼ 진함 = 낮은 순(작은 값이 위)
function sortBtn(st, key, label, act = 'sort'){ const on = st.k === key, hi = st.d < 0, how = on ? (hi ? '높은 순' : '낮은 순') : '정렬'; return `<button class="sort${on ? ' on' : ''}" data-act="${act}" data-v="${key}" aria-label="${label} ${how}" title="${label} ${how}">${label}${on ? (hi ? ICON.sortUp : ICON.sortDown) : ICON.sort}</button>`; }
const HATCH = id => `<defs><pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="8" fill="var(--marker)"/><rect x="4" width="4" height="8" fill="var(--paper)"/></pattern></defs>`;

/* ============================================================
   상태 & 라우터 (#home, #stocks, #stock-코드, #stock-코드-alt-번호)
   ============================================================ */
const state = { market: '전체', sector: '전체', sort: { k: 'rev', d: -1 }, range: '6M', metric: 'rev', altSort: { k: 'hit', d: -1 }, altRange: '3Y', vq: null, priceOpen: false, q2Open: false, altShow: { rev: true, op: false }, showIdx: true, pvOpen: true, max: 100, pop: false };
let current = { draw: null };
function parse(){ const h = location.hash.replace(/^#/, ''); if (!h || h === 'home') return []; if (h === 'stocks') return ['stocks']; const m = h.match(/^stock-(\d{6})(?:-alt-(\d+))?$/); if (m) return m[2] ? ['stock', m[1], 'alt', m[2]] : ['stock', m[1]]; return ['?']; }
function render(){
  const p = parse();
  let view;
  if (!p.length) view = Home();
  else if (p[0] === 'stocks') view = Stocks();
  else if (p[0] === 'stock' && byCode(p[1]) && p[2] === 'alt') view = AltDetail(byCode(p[1]), p[3]);
  else if (p[0] === 'stock' && byCode(p[1])) view = Detail(byCode(p[1]));
  else view = NotFound();
  const keepY = window.scrollY;
  // 같은 화면을 다시 그릴 때(정렬 등)는 왼쪽 메뉴 선택을 지금 자리 그대로 두어 초록 표시가 왔다 갔다 하지 않게
  const keepAt = glRoute === location.hash.replace(/-alt-\d+$/, '-alt') ? spyAt : null;
  document.getElementById('app').innerHTML = view.html;
  window.scrollTo(0, keepY);
  if (keepAt) document.querySelectorAll('.dnav > button').forEach(b => { const on = b.dataset.v === keepAt; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'true' : 'false'); });
  current = view;
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', (a.dataset.nav === 'home' && !p.length) || (a.dataset.nav === 'stocks' && (p[0] === 'stocks' || p[0] === 'stock'))));
  moveInd();
  document.body.classList.toggle('is-home', !p.length);
  placeGliders();
  spy(true);
  document.title = view.title ? `${view.title} | Nostra` : 'Nostra';
  view.after && view.after();
  window.scrollTo(0, keepY);
}
window.addEventListener('hashchange', () => { state.pop = false; render(); window.scrollTo(0, 0); });
// 종목 화면 왼쪽 메뉴: [구역 id, 이름, 아이콘]
const DNAV = [
  ['sec-sum', '요약', '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="5" height="5" rx="1.2"/><rect x="9" y="2" width="5" height="5" rx="1.2"/><rect x="2" y="9" width="5" height="5" rx="1.2"/><rect x="9" y="9" width="5" height="5" rx="1.2"/></svg>'],
  ['sec-vf2', '예측 아카이브', '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6"/><path d="M5.3 8.2 L7.2 10 L10.8 6"/></svg>'],
  ['sec-quarter', '분기별 실적 예측', '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14 V8 M8 14 V3 M13 14 V6"/></svg>'],
  ['sec-alt', '대체데이터', '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2 L14 5 L8 8 L2 5 Z"/><path d="M2 8.5 L8 11.5 L14 8.5"/></svg>'],
  ['sec-sim', '비슷한 종목', '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.8" cy="8" r="3.8"/><circle cx="10.2" cy="8" r="3.8"/></svg>'],
];
// 메뉴를 누르면 그 구역으로 부드럽게 이동, 스크롤하면 지금 보고 있는 구역에 표시가 따라감
const headH = () => (document.querySelector('.topbar')?.offsetHeight || 78) + (matchMedia('(max-width:960px)').matches ? (document.querySelector('.dside')?.offsetHeight || 0) : 0) + 14;
let spyLock = 0, spyAt = null;
function setDnav(id){
  const nav = document.querySelector('.dnav'); if (!nav || spyAt === id) return;
  spyAt = id;
  nav.querySelectorAll('button').forEach(b => { const on = b.dataset.v === id; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'true' : 'false'); });
  placeGliders();
}
function jumpTo(id){
  const el = document.getElementById(id); if (!el) return;
  setDnav(id); spyLock = Date.now() + 900;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - headH(), behavior: reduce ? 'auto' : 'smooth' });
}
function spy(reset){
  if (reset) spyAt = null;
  const nav = document.querySelector('.dnav'); if (!nav) return;
  if (!reset && Date.now() < spyLock) return;
  const line = headH() + 40;
  let cur = DNAV[0][0];
  for (const [id] of DNAV) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= line) cur = id; }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = DNAV[DNAV.length - 1][0];
  setDnav(cur);
}
let spyRaf = 0; window.addEventListener('scroll', () => { if (!spyRaf) spyRaf = requestAnimationFrame(() => { spyRaf = 0; spy(); }); }, { passive: true });

// 전체 종목: 시장·업종을 바꿀 때 화면 전체를 다시 그리지 않고 표만 갈아 끼움
// → 탭과 업종 목록은 그대로 남아서 선택 표시가 끊김 없이 부드럽게 옮겨 감
function swapStocks(){
  const grid = document.querySelector('.list-grid');
  if (!grid) { render(); return; }
  const v = Stocks(), tmp = document.createElement('div'); tmp.innerHTML = v.html;
  const nxt = tmp.querySelector('.list-grid > :last-child');
  nxt.classList.add('swap-in');
  grid.lastElementChild.replaceWith(nxt);
  const sync = (sel) => { const a = document.querySelectorAll(sel), b = tmp.querySelectorAll(sel); a.forEach((x, i) => { const y = b[i]; if (!y) return; x.classList.toggle('on', y.classList.contains('on')); x.setAttribute('aria-pressed', y.getAttribute('aria-pressed')); const sx = x.querySelector('small'), sy = y.querySelector('small'); if (sx && sy) sx.textContent = sy.textContent; }); };
  sync('.sectors > button'); sync('.seg[aria-label="시장"] > button');
  current = v; v.after && v.after(); placeGliders();
}

// 지금 화면에 보이는 종목만 주가를 받아서 칸을 채움
/* 장중 10초마다: 지금 화면에 보이는 종목만 다시 받아, 값이 바뀐 칸만 고쳐 그리고 잠깐 색으로 표시 (백엔드가 5초씩 모아 두므로 키움 호출은 접속자 수와 상관없음) */
async function liveQuotes(){
  if (!API || document.hidden) return;
  const cells = [...document.querySelectorAll('[data-p], [data-pp], [data-sum]')].filter(c => c.offsetParent);
  const codes = [...new Set(cells.map(c => c.dataset.p || c.dataset.pp || c.dataset.sum))].filter(c => BY[c]);
  if (!codes.length) return;
  const old = Object.fromEntries(codes.map(c => [c, BY[c].price]));
  if (!(await loadQuotes(codes))) return;
  for (const c of cells) {
    const code = c.dataset.p || c.dataset.pp || c.dataset.sum, s = BY[code];
    if (!s || s.price == null || s.price === old[code]) continue;
    if (c.dataset.p) c.innerHTML = priceCell(s);
    else if (c.dataset.pp) c.textContent = fmt(s.price) + '원';
    else c.innerHTML = `<span class="p">${fmt(s.price)}원</span>${chgTag(s.chg, true)}`;
    if (old[code] != null) { c.classList.remove('tick-up', 'tick-down'); void c.offsetWidth; c.classList.add(s.price > old[code] ? 'tick-up' : 'tick-down'); }
  }
}
setInterval(liveQuotes, 10000);

async function refreshQuotes(){
  const cells = [...document.querySelectorAll('[data-p], [data-pp]')];
  const need = [...new Set(cells.map(c => c.dataset.p || c.dataset.pp))].filter(c => BY[c] && BY[c].price == null);
  if (!need.length || !(await loadQuotes(need))) return;
  document.querySelectorAll('[data-p]').forEach(c => { const s = BY[c.dataset.p]; if (s) c.innerHTML = priceCell(s); });
  document.querySelectorAll('[data-pp]').forEach(c => { const s = BY[c.dataset.pp]; if (s && s.price != null) c.textContent = fmt(s.price) + '원'; });
  document.querySelectorAll('[data-sp]').forEach(c => { const s = BY[c.dataset.sp]; if (s && s.weekly) c.innerHTML = sparkCell(s); });
}
// 목록 '추이' 칸: 보이는 종목의 주가 선을 6개씩 나눠 받아서 그림 (전일 대비 오르면 빨강, 내리면 파랑)
async function refreshSparks(){
  const todo = [...new Set([...document.querySelectorAll('[data-sp]')].map(c => c.dataset.sp))].map(c => BY[c]).filter(s => s && !s.weekly && !s._noSeries);
  const paint = s => document.querySelectorAll(`[data-sp="${s.code}"]`).forEach(c => { c.innerHTML = sparkCell(s); });
  const worker = async () => { while (todo.length) { const s = todo.shift(); if (await loadSeries(s)) paint(s); } };
  await Promise.all(Array.from({ length: 6 }, worker));
}

// 탭·업종 목록의 선택 표시(glider): 이전 자리에서 새로 고른 버튼 자리로 미끄러짐
const glPos = new Map(); let glRoute = null;
function placeGliders(instant){
  const route = location.hash.replace(/-alt-\d+$/, '-alt');  // 같은 종목의 대체데이터끼리 오갈 때는 선택 표시가 미끄러지게
  if (glRoute !== route) { glPos.clear(); glRoute = route; instant = true; }
  const seen = {};
  document.querySelectorAll('.seg, .sectors, .vf-tabs, .alttabs, .dnav').forEach(g => {
    const base = g.className.split(' ')[0] + ':' + (g.getAttribute('aria-label') || '');
    const key = base + '#' + (seen[base] = (seen[base] || 0) + 1);
    const on = g.querySelector(':scope > button.on');
    let gl = g.querySelector(':scope > .glider');
    if (!on) { gl && gl.remove(); g.classList.remove('has-glider'); glPos.delete(key); return; }
    const to = { l: on.offsetLeft, t: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
    const from = glPos.get(key);
    if (!gl) { gl = document.createElement('span'); gl.className = 'glider'; gl.setAttribute('aria-hidden', 'true'); g.prepend(gl); }
    g.classList.add('has-glider');
    const set = p => { gl.style.left = p.l + 'px'; gl.style.top = p.t + 'px'; gl.style.width = p.w + 'px'; gl.style.height = p.h + 'px'; };
    if (instant || !from) { gl.classList.add('noanim'); set(to); void gl.offsetWidth; gl.classList.remove('noanim'); }
    else if (from.l !== to.l || from.t !== to.t || from.w !== to.w || !gl.style.width) { gl.classList.add('noanim'); set(from); void gl.offsetWidth; gl.classList.remove('noanim'); set(to); }
    glPos.set(key, to);
    // 가로로 넘치는 대체데이터 탭은 선택한 탭이 보이도록 스크롤
    if ((g.classList.contains('alttabs') || g.classList.contains('dnav')) && g.scrollWidth > g.clientWidth) g.scrollLeft = Math.max(0, on.offsetLeft - (g.clientWidth - on.offsetWidth) / 2);
  });
}

// 메뉴 밑 형광 바를 선택된 메뉴 아래로 옮김 (처음엔 애니메이션 없이 자리만 잡음)
let indReady = false, indAt = null;
function moveInd(){
  const ind = document.querySelector('.nav-ind'), a = document.querySelector('.nav a.on'); if (!ind) return;
  if (!indReady) ind.classList.add('noanim');
  ind.style.width = a ? a.offsetWidth + 'px' : '0';
  ind.style.left = a ? a.offsetLeft + 'px' : '0';
  if (!indReady) { void ind.offsetWidth; ind.classList.remove('noanim'); indReady = true; }
  else if (a && indAt !== a.dataset.nav) { ind.classList.remove('boing'); void ind.offsetWidth; ind.classList.add('boing'); }
  indAt = a ? a.dataset.nav : null;
}
let rT; window.addEventListener('resize', () => { placeGliders(true); const ind = document.querySelector('.nav-ind'); ind && ind.classList.add('noanim'); moveInd(); requestAnimationFrame(() => ind && ind.classList.remove('noanim')); });
window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => current.draw && current.draw(), 120); });

/* ============================================================
   1. 홈: 시장 지도의 빈칸이 채워지는 장면
   ============================================================ */
// 첫 화면 제목에서 '중소형주' 자리가 달력 넘기듯 위로 넘어가며 바뀌는 단어들
const ROLL_WORDS = ['중소형주', '대형주', '삼성전자', '코스닥 종목', '반도체주'];
function Home(){
  const ex = BY['002310'] || STOCKS.find(s => vfList(s).length) || STOCKS[0];  // 미리보기 카드용 예시 종목
  const exN = vfList(ex).length * 2;
  const exHit = vfList(ex).reduce((n, q) => n + vfHit(q).n, 0);
  const html = `
  <section class="hero wrap">
    <div>
      <h1 class="r1" aria-label="대체데이터로 미리 보는 중소형주 실적 예측">대체데이터로 미리 보는<br><span class="hl"><span class="roll" aria-hidden="true">${ROLL_WORDS.map((w, i) => `<span class="${i ? 'r-down' : 'r-in'}">${w}</span>`).join('')}</span> 실적 예측</span></h1>
      <p class="lead r2">수출, 물가, 검색량 데이터로 증권사 리포트가 없는 중소형주의 다음 분기 매출과 영업이익을 실적 발표 45일 전에 예측해요. 실적이 나오면 예측이 얼마나 맞았는지도 공개해요.</p>      <div class="search r3">
        <label for="q">종목 검색</label>
        <div class="box">${ICON.search}<input id="q" type="search" autocomplete="off" placeholder="종목명 또는 종목코드" aria-controls="suggest"></div>
        <ul class="suggest" id="suggest" hidden></ul>
      </div>
    </div>
    <div class="hero-vis r4">
      <div class="demo" role="img" aria-label="웹서비스 시연 영상이 들어갈 자리"><p>웹서비스 시연 영상 자리</p></div>
      <div class="float f1" aria-hidden="true"><small>${esc(ex.name)} ${ex.next.label} 매출 예측</small><b>${eok(ex.next.fRev)}</b><span class="${dirCls(ex.nextRevYoy)}">작년 같은 분기보다 ${pct(ex.nextRevYoy)}</span></div>
      <div class="float f2" aria-hidden="true"><small>노스트라 적중률 (최근 4분기)</small><b>${exHit}/${exN}</b><div class="dots">${Array.from({ length: exN }, (_, i) => `<i class="${i < exHit ? 'on' : ''}"></i>`).join('')}</div></div>
    </div>
  </section>`;
  return { html, after(){
    const q = document.getElementById('q'), ul = document.getElementById('suggest');
    bindSearch(q, ul);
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


/* ===== 종목 검색 (홈 검색창 + 상단바 검색창 공용) ===== */
// 검색: 글자 일부(예: 삼), 초성(예: ㄴㄹ), 종목코드 앞자리로 찾기
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const cho = t => [...t].map(ch => { const c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join('');
// 앞에서부터 한 글자씩 비교: 입력이 초성(ㄱ~ㅎ)이면 이름 글자의 초성과, 아니면 글자 그대로 비교
const prefix = (name, v) => [...v].every((ch, i) => { const n = name[i]; if (!n) return false; return /[ㄱ-ㅎ]/.test(ch) ? cho(n) === ch : n.toLowerCase() === ch.toLowerCase(); });   // 영문은 대소문자 구분 없이 (lg전자 → LG전자, 12-07)
const findStocks = v => { v = v.trim(); if (!v) return []; return STOCKS.filter(s => prefix(s.name, v) || s.code.startsWith(v.toUpperCase())).sort((a, b) => a.name.localeCompare(b.name, 'ko')).slice(0, 8); };
function bindSearch(q, ul, done){
  let sel = -1, list = [];
  const go = s => { location.hash = `#stock-${s.code}`; ul.hidden = true; done && done(); };
  const show = () => {
    const v = q.value.trim(); list = findStocks(v); sel = -1;
    if (!v) { ul.hidden = true; ul.innerHTML = ''; return; }
    ul.hidden = false;
    ul.innerHTML = list.length
      ? list.map((s, i) => `<li><button class="${i === sel ? 'sel' : ''}" data-act="go" data-v="#stock-${s.code}"><span class="nm">${logo(s)}<b>${esc(s.name)}</b></span><small>${s.sector} ${s.code}</small></button></li>`).join('')
      : `<li class="none">'${esc(v)}'에 맞는 종목이 없어요</li>`;
  };
  const paint = () => ul.querySelectorAll('button').forEach((b, i) => b.classList.toggle('sel', i === sel));
  q.addEventListener('input', show);
  q.addEventListener('focus', () => { if (q.value.trim()) show(); });
  q.addEventListener('blur', () => setTimeout(() => { ul.hidden = true; done && done(true); }, 150));
  ul.addEventListener('click', e => { if (e.target.closest('button')) { ul.hidden = true; done && done(); } });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' && list.length) { e.preventDefault(); sel = sel < 0 ? 0 : (sel + 1) % list.length; paint(); }
    else if (e.key === 'ArrowUp' && list.length) { e.preventDefault(); sel = sel < 0 ? list.length - 1 : (sel - 1 + list.length) % list.length; paint(); }
    else if (e.key === 'Escape') { ul.hidden = true; q.blur(); }
    else if (e.key === 'Enter' && !e.isComposing) { if (list[sel] || list[0]) go(list[sel] || list[0]); else toast('찾는 종목이 없어요. 종목명이나 6자리 코드로 검색해 보세요'); }
  });
}

/* ============================================================
   2. 전체 종목: '증권사 전망' 옆 '노스트라 전망'
   ============================================================ */
function Stocks(){
  const inMarket = STOCKS.filter(s => state.market === '전체' || s.market === state.market);
  const rows = inMarket.filter(s => state.sector === '전체' || s.sector === state.sector);
  const key = { price: s => s.price, chg: s => s.chg, mcap: s => s.mcap, rev: s => s.next.fRev, op: s => s.next.fOp, yoy: s => s.nextRevYoy }[state.sort.k];
  rows.sort((a, b) => { const x = key(a), y = key(b); return x == null ? 1 : y == null ? -1 : (x - y) * state.sort.d; });
  const count = sec => inMarket.filter(s => sec === '전체' || s.sector === sec).length;
  const q = STOCKS[0].next.label;
  const favs = store.get('fav', []);
  const html = `
  <div class="wrap page">
    <div class="list-grid">
      <aside class="lside">
        <h1 class="list-title">전체 종목</h1>
        <div class="seg" role="group" aria-label="시장">${['전체', '코스피', '코스닥'].map(m => `<button class="${state.market === m ? 'on' : ''}" data-act="market" data-v="${m}" aria-pressed="${state.market === m}">${m}</button>`).join('')}</div>
        <nav class="sectors" aria-label="업종">
          ${['전체', ...SECTORS].map(sec => `<button class="${state.sector === sec ? 'on' : ''}" data-act="sector" data-v="${sec}" aria-pressed="${state.sector === sec}">${sec}<small>${count(sec)}</small></button>`).join('')}
        </nav>
      </aside>
      <div class="tbl-wrap panel" style="padding:8px 16px">
        ${rows.length ? `<table class="tbl">
          <thead><tr>
            <th scope="col">종목</th>
            <th scope="col">${sortBtn(state.sort, 'price', '주가')}</th>
            <th class="gapc" aria-hidden="true"></th>
            <th scope="col"><i class="sw fill th-mark" aria-hidden="true"></i>${sortBtn(state.sort, 'rev', '예상 매출')}</th>
            <th scope="col"><i class="sw fill th-mark" aria-hidden="true"></i>${sortBtn(state.sort, 'op', '예상 영업이익')}</th>
            <th scope="col" class="th-help">${sortBtn(state.sort, 'yoy', '실적 전망')}<span class="help" tabindex="0" aria-label="실적 전망 설명">?<span class="tipbox" role="tooltip"><b>실적 전망이란?</b>다음 분기 노스트라 예상 매출을 <em>작년 같은 분기</em>와 비교한 결과예요.<span class="tiprow"><i class="up">개선</i>3% 이상 늘어날 것으로 예상</span><span class="tiprow"><i>유지</i>±3% 안쪽</span><span class="tiprow"><i class="down">부진</i>3% 이상 줄어들 것으로 예상</span>막대는 가운데 선을 기준으로 오른쪽은 증가, 왼쪽은 감소 폭이에요 (끝이 ±20%).</span></span></th>
            <th scope="col"><span class="sr">관심 종목</span></th>
          </tr></thead>
          <tbody>${rows.slice(0, state.max).map(s => `
            <tr data-act="go" data-v="#stock-${s.code}">
              <td><a class="co" href="#stock-${s.code}">${logo(s)}<span><b>${esc(s.name)}</b></span></a></td>
              <td data-p="${s.code}">${priceCell(s)}</td>
              <td class="gapc" aria-hidden="true"></td>
              <td><b class="fv">${eok(s.next.fRev)}</b><span class="sub ${dirCls(s.nextRevQoq)}">${pct(s.nextRevQoq)}</span></td>
              <td><b class="fv">${eok(s.next.fOp)}</b><span class="sub ${s.nextOpTxt ? (s.nextOpTxt === '흑자 전환' ? 'up' : 'down') : dirCls(s.nextOpQoq)}">${s.nextOpTxt || pct(s.nextOpQoq)}</span></td>
              <td>${verdictTag(s)}</td>
              <td><button class="heart-btn" data-act="favRow" data-v="${s.code}" aria-pressed="${favs.includes(s.code)}" aria-label="${esc(s.name)} 관심 종목${favs.includes(s.code) ? '에서 빼기' : '에 추가'}">${ICON.heart(favs.includes(s.code))}</button></td>
            </tr>`).join('')}
          </tbody>
        </table>${rows.length > state.max ? `<button class="btn more-rows" data-act="moreRows">${fmt(Math.min(100, rows.length - state.max))}개 더 보기 <small>(${fmt(state.max)} / ${fmt(rows.length)})</small></button>` : ''}` : `<p class="nores">이 시장에는 ${state.sector} 업종 종목이 없어요. 다른 업종을 골라 보세요.</p>`}
      </div>
    </div>
  </div>`;
  return { html, title: '전체 종목', after: () => { refreshQuotes(); } };
}

/* ============================================================
   3. 종목 상세
   ============================================================ */
function Detail(s){
  const fav = store.get('fav', []).includes(s.code);
  const alerts = store.get('alert:' + s.code, { alt: true, fc: true, act: false });
  const altKey = { hit: a => a.hit ?? -1, err: a => a.err ?? 999 }[state.altSort.k];
  const alts = [...s.alts].sort((a, b) => (altKey(a) - altKey(b)) * state.altSort.d);
  const sim = STOCKS.filter(x => x !== s && x.sector === s.sector).slice(0, 5);  // 같은 업종만 (발표 예정일은 공시된 값이 없어 순서에 쓰지 않음, 12-07)
  const nq = s.next;
  const pieces = [...s.alts].sort((a, b) => b.weight - a.weight);
  const html = `
  <div class="wrap page">
    <a class="back m-only" href="#stocks">${ICON.back}전체 종목</a>
    <div class="dlayout">
    <aside class="dside">
      <a class="back d-only" href="#stocks">${ICON.back}전체 종목</a>
      <nav class="dnav" aria-label="${esc(s.name)} 화면 메뉴">${DNAV.map(([id, label, ic], k) => `<button class="${k === 0 ? 'on' : ''}" data-act="jump" data-v="${id}">${ic}<span>${label}</span></button>`).join('')}</nav>
    </aside>
    <div class="dmain">

    <div class="sum2-h" id="sec-sum">
      <div>
        <div class="meta"><span>${s.code}</span><i></i><span>${s.market}</span><i></i><span>${s.sector}</span></div>
        <div class="nm"><h1>${esc(s.name)}</h1><button class="icon-btn" data-act="fav" aria-pressed="${fav}" aria-label="관심 종목${fav ? '에서 빼기' : '에 추가'}">${ICON.heart(fav)}</button></div>
      </div>
    </div>
    <section class="sum2" aria-label="종목 요약">
      <div class="sum2-g">
        <div class="sum2-c">
          <div class="sum2-k"><b>주가</b></div>
          <div class="sum2-p" data-sum="${s.code}">${s.price == null ? `<span class="p" style="color:var(--ink-3)">-</span><small style="color:var(--ink-3)">${s._noSeries ? '주가 정보를 받지 못했어요' : '주가를 불러오는 중'}</small>` : `<span class="p">${fmt(s.price)}원</span>${chgTag(s.chg, true)}`}</div>
          <div class="sum2-f"><span>${s.next.label} 예상 매출 <b>${eok(s.next.fRev)}원</b></span><span>예상 영업이익 <b>${eok(s.next.fOp)}원</b></span></div>
        </div>
        <div class="sum2-c">
          <div class="sum2-k"><b>적중률<span class="help" tabindex="0" aria-label="적중률 설명">?<span class="tipbox tip-r" role="tooltip">작년 같은 분기보다 실적이 늘지·줄지 <em>방향을 맞힌 비율</em>이에요. ${s.hitRevN ? `2021년 2분기부터 ${s.hitRevN}개 분기` : '전체 분기'} 기준, 매출·영업이익 각각 채점</span></span></b></div>
          ${[['매출', s.hitRev], ['영업이익', s.hitOp]].map(([k, v]) => `<div class="m2"><span>${k}</span><span class="ebar hit" aria-hidden="true"><i style="width:${v == null ? 0 : Math.min(100, v).toFixed(1)}%"></i></span><b>${v == null ? '-' : Math.round(v) + '%'}</b></div>`).join('')}
        </div>
        <div class="sum2-c">
          <div class="sum2-k"><b>오차율<span class="help" tabindex="0" aria-label="오차율 설명">?<span class="tipbox tip-r" role="tooltip">|예측 − 실제| ÷ |실제|의 <em>중앙값</em>이에요${s.errRevN ? ` (2021년 2분기부터 ${s.errRevN}개 분기)` : ''}. 막대가 짧을수록 정확 (끝 = 50%)</span></span></b></div>
          ${[['매출', s.errRev], ['영업이익', s.errOp]].map(([k, v]) => `<div class="m2"><span>${k}</span><span class="ebar" aria-hidden="true"><i class="${v != null && v <= 5 ? 'good' : ''}" style="width:${v == null ? 0 : Math.min(100, v / 50 * 100).toFixed(1)}%"></i></span><b>${v == null ? '-' : v.toFixed(1) + '%'}</b></div>`).join('')}
        </div>
      </div>
    </section>

    <div class="stack">
      <section class="panel" id="sec-verify" style="display:none" aria-hidden="true" aria-labelledby="vf-title">
        <div class="panel-head">
          <div><h2 id="vf-title">노스트라 예측과 실제 실적 비교</h2></div>
        </div>
        <div class="vf-bar">
        <div class="vf-tabs" role="group" aria-label="분기 선택">${vfTabs(s)}</div>
        <div class="vf-opts">
          <label class="vf-idx"><input type="checkbox" data-idx-toggle ${state.showIdx ? 'checked' : ''}><i class="sw idx" aria-hidden="true"></i>${idxOf(s)[1]} 지수 함께 보기</label>
          <span class="vf-lg"><i class="sw line" style="background:var(--ink)"></i>${esc(s.name)} 주가</span>
        </div>
        </div>
        <div class="chart" id="verifyChart"></div>
        <div class="vf-result" id="verifyResult"></div>
      </section>

      <!-- 노스트라 적중률 (새 구성): 예측 → 주가 흐름 → 실제 결과 순서. 접고 펼칠 수 있음 -->
      <!-- 적중률 다른 버전: 단계 표시를 차트 아래로, 예측·실제 수치를 바로 보이게 -->
      <section class="panel" id="sec-vf2" aria-labelledby="vf2-title">
        <div class="panel-head"><div><h2 id="vf2-title">예측 아카이브</h2></div></div>
        <div class="vf-bar">
        <div class="vf-tabs vf2-tabs" role="group" aria-label="분기 선택 2">${vfTabs(s)}</div>
        <div class="vf-opts">
          <label class="vf-idx"><input type="checkbox" data-idx-toggle ${state.showIdx ? 'checked' : ''}><i class="sw idx" aria-hidden="true"></i>${idxOf(s)[1]} 지수 함께 보기</label>
          <span class="vf-lg"><i class="sw line" style="background:var(--ink)"></i>${esc(s.name)} 주가</span>
        </div>
        </div>
        <div class="chart" id="vf2Chart"></div>
        <div class="vf2-steps" id="vf2Steps"></div>
        <div class="ai-box" id="vfAI" aria-live="polite"></div>
      </section>

      <!-- 삭제된 박스들: 렌더 코드가 id를 참조하므로 숨김 처리 -->
      <div class="gone" style="display:none" aria-hidden="true">
      <section class="panel" id="sec-pv" aria-labelledby="pv-title">
        <div class="panel-head">
          <div><h2 id="pv-title">노스트라 예측 돌아보기</h2><p>예측을 먼저 보고, 그 뒤 주가 흐름과 실제 결과를 확인해요</p></div>
          <button class="fold" data-act="fold3" aria-expanded="${state.pvOpen}" aria-controls="pvBody"><span class="fl">${state.pvOpen ? '접기' : '펼치기'}</span> <span class="chev" aria-hidden="true">▾</span></button>
        </div>
        <div id="pvBody"${state.pvOpen ? '' : ' hidden'}></div>
      </section>

      <!-- 예측 방향 vs 실제 방향: 작년 같은 분기를 가운데 선으로 두고, 예측·실제 막대가 같은 쪽이면 적중 -->
      <section class="panel" id="sec-compare" aria-labelledby="cmp-title"><div id="verifyCompare"></div></section>

      <!-- 분기별 예측 성적표: 한 줄 결론 + 전체 분기를 한눈에 (칸을 누르면 그 분기를 고름) -->
      <section class="panel" id="sec-score" aria-labelledby="sc-title"><div id="verifyScore"></div></section>

      <section class="panel" id="sec-price">
        <div class="panel-head">
          <div><h2>노스트라 적중률</h2><p>노스트라 예측 발표일부터 실제 실적 발표일까지를 예측 방향 색으로 표시해요</p></div>
          <button class="fold" data-act="fold" aria-expanded="${state.priceOpen}" aria-controls="priceBody"><span class="fl">${state.priceOpen ? '접기' : '펼치기'}</span> <span class="chev" aria-hidden="true">▾</span></button>
        </div>
        <div id="priceBody" ${state.priceOpen ? '' : 'hidden'}>
        <div class="panel-head" style="justify-content:flex-end;margin-top:-4px">
          <div class="seg" role="group" aria-label="기간">${['6M', '1Y', '3Y', 'ALL'].map(r => `<button class="${state.range === r ? 'on' : ''}" data-act="range" data-v="${r}" aria-pressed="${state.range === r}">${r}</button>`).join('')}</div>
        </div>
        <div class="legend">
          <span><i class="sw" style="background:var(--marker);border:1.5px solid var(--ink)"></i>노스트라 예측 공개</span>
          <span><i class="sw ring"></i>잠정실적 발표</span>
          <span><i class="sw" style="background:var(--ink);border-radius:50%"></i>실제 실적 발표</span>
          <span><i class="sw" style="background:var(--up);opacity:.3"></i>증가 예측 구간</span>
          <span><i class="sw" style="background:var(--down);opacity:.3"></i>감소 예측 구간</span>
          <span>진할수록 확신 높음</span>
        </div>
        <div class="chart" id="priceChart"><div class="tip"></div></div>
        </div>
      </section>
      </div>

      <section class="panel" id="sec-quarter">
        <div class="panel-head">
          <div><h2>분기별 실적 예측</h2></div>
        </div>
        <div class="legend">
          <span><i class="sw" style="background:var(--marker)"></i>노스트라 예측</span>
          <span><i class="sw" style="background:var(--ink-2)"></i>실제 실적</span>
          <span><i class="sw" style="border:1.5px dashed var(--ink-3)"></i>잠정실적</span>
        </div>
        <div id="qChart"></div>
      </section>

      <div class="gone" style="display:none" aria-hidden="true">
      <section class="panel" id="sec-quarter2">
        <div class="panel-head">
          <div><h2>분기별 실적 예측 <span class="alt-chip">차트로 보기</span></h2></div>
          <button class="fold" data-act="fold2" aria-expanded="${state.q2Open}" aria-controls="q2Body"><span class="fl">${state.q2Open ? '접기' : '펼치기'}</span> <span class="chev" aria-hidden="true">▾</span></button>
        </div>
        <div id="q2Body" ${state.q2Open ? '' : 'hidden'}>
          <div class="legend">
            <span><i class="sw" style="background:var(--marker)"></i>매출</span>
            <span><i class="sw" style="background:var(--ink-2)"></i>영업이익</span>
            <span><i class="sw line" style="background:var(--alt)"></i>예측 오차율 (매출·영업이익 평균)</span>
            <span><i class="sw" style="border:1.5px dashed var(--ink-3)"></i>다음 분기 노스트라 예측</span>
          </div>
          <div class="chart" id="q2Chart"><div class="tip"></div></div>
        </div>
      </section>
      </div>

      <div class="two">
        <section class="panel" id="sec-alt">
          <div class="panel-head"><div><h2>${esc(s.name)} 대체데이터</h2></div>${alts.length ? '' : '<!--'}<a class="more" href="#stock-${s.code}-alt-${alts[0]?.id}">더보기<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 L10.5 8 L6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a>${alts.length ? '' : '-->'}</div>
          ${alts.length ? '' : '<p class="note">이 종목에 연결된 대체데이터가 아직 없어요.</p>'}
          <div class="tbl-wrap mini"><table class="tbl">
            <thead><tr><th scope="col">대체데이터</th><th scope="col">최근 값</th><th scope="col">${sortBtn(state.altSort, 'hit', '적중률', 'altSort')}</th><th scope="col">${sortBtn(state.altSort, 'err', '오차율', 'altSort')}</th><th scope="col">추이</th></tr></thead>
            <tbody>${alts.map(a => `
              <tr data-act="go" data-v="#stock-${s.code}-alt-${a.id}">
                <td><a class="altnm" href="#stock-${s.code}-alt-${a.id}" title="${esc(a.name)}"><b>${esc(a.name)}</b></a></td>
                <td class="${dirCls(a.value)}">${pct(a.value)}</td>
                <td${a.short ? ` class="short" title="이력 적음 (${a.n}개 분기로 계산)"` : ''}>${a.hit == null ? '-' : a.hit + '%'}</td>
                <td${a.short ? ` class="short" title="이력 적음 (${a.n}개 분기로 계산)"` : ''}>${a.err == null ? '-' : a.err.toFixed(1) + '%p'}</td>
                <td>${spark(a.series.slice(-12), a.value >= 0 ? 'var(--up)' : 'var(--down)', 72, 24)}</td>
              </tr>`).join('')}
            </tbody>
          </table></div>
        </section>

        <section class="panel" id="sec-sim">
          <div class="panel-head"><div><h2 class="h2-help">${esc(s.name)}${wa(s.name)} 비슷한 종목 Top 5<span class="help help-lg" tabindex="0" aria-label="비슷한 종목 선정 기준">?<span class="tipbox tip-left" role="tooltip"><b>어떻게 골랐나요?</b><span class="tiprow"><i>①</i>${esc(s.name)}${wa(s.name)} <em>같은 업종(${esc(s.sector)})</em> 종목 중에서</span><span class="tiprow"><i>②</i>아직 실적 발표 전인 종목만 골라</span><span class="tiprow"><i>③</i>실적 발표가 <em>가장 빨리 다가오는 순</em>으로 5개를 보여줘요.</span>곧 발표되는 같은 업종 종목의 결과를 보면, 이 종목 실적 흐름도 미리 가늠해 볼 수 있어요.</span></span></h2></div></div>
          <div class="tbl-wrap mini"><table class="tbl">
            <thead><tr><th scope="col">기업명</th><th scope="col">주가</th><th scope="col">오차율</th><th scope="col">예측일</th></tr></thead>
            <tbody>${sim.map(x => `
              <tr data-act="go" data-v="#stock-${x.code}">
                <td><a class="co" href="#stock-${x.code}">${logo(x)}<span><b>${esc(x.name)}</b></span></a></td>
                <td data-pp="${x.code}">${x.price == null ? '-' : fmt(x.price) + '원'}</td>
                <td>${x.errRev == null ? '-' : x.errRev.toFixed(1) + '%'}</td>
                <td>${x.next.ours.getMonth() + 1}/${x.next.ours.getDate()}</td>
              </tr>`).join('')}
            </tbody>
          </table></div>
        </section>
      </div>
    </div>
  </div>
    </div>
  </div>`;
  const draw = () => { drawQuarter(s); if (state.q2Open) drawQuarter2(s); if (state.priceOpen) drawPrice(s); drawVerify(s); };
  const after = () => { draw(); refreshQuotes(); if (!s.prices && !s._noSeries) loadSeries(s).then(ok => { if (parse()[1] === s.code && parse()[2] !== 'alt') { if (ok) render(); else { s._noSeries = true; render(); } } }); };
  return { html, title: s.name, draw, after };
}

function bindHover(box, W, invert, info){
  const svg = box.querySelector('svg'), xh = svg.querySelector('.xh'), xd = svg.querySelector('.xd'), tip = box.querySelector('.tip');
  svg.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect(); const d = info(invert((e.clientX - r.left) / r.width * W)); if (!d) return;
    xh.setAttribute('x1', d.x); xh.setAttribute('x2', d.x); xh.setAttribute('visibility', 'visible');
    if (xd && d.y != null) { xd.setAttribute('cx', d.x); xd.setAttribute('cy', d.y); xd.setAttribute('visibility', 'visible'); }
    tip.innerHTML = d.html; tip.style.display = 'block';
    const left = d.x / W; tip.style.left = d.x + 'px'; tip.style.top = Math.max(0, (d.y ?? 40) - 12) + 'px';
    tip.style.transform = `translate(${left < 0.2 ? '8px' : left > 0.75 ? 'calc(-100% - 8px)' : '-50%'}, -100%)`;
  });
  svg.addEventListener('pointerleave', () => { xh.setAttribute('visibility', 'hidden'); xd && xd.setAttribute('visibility', 'hidden'); tip.style.display = 'none'; });
}

let qAnimKey = null, vAnimKey = null;  // 같은 차트를 다시 그릴 때는 애니메이션을 반복하지 않음
// 분기 실적별 예측 오차율 (차트로 보기): 막대 = 분기별 실제 매출·영업이익(왼쪽 축, 억),
// 선 = 그 분기 노스트라 예측 오차율(오른쪽 축, %). 맨 오른쪽 다음 분기는 예측값을 점선 막대로
function drawQuarter2(s){
  const box = document.getElementById('q2Chart'); if (!box) return;
  const past = s.qs.filter(q => q.ok).slice(-4), next = s.qs[s.qs.length - 1];
  const cols = next ? [...past, next] : past, n = cols.length;
  const W = Math.max(300, box.clientWidth), narrow = W < 560, H = narrow ? 260 : 320, L = narrow ? 46 : 60, R = narrow ? 36 : 48, T = 16, B = 34;
  const cw = (W - L - R) / n, bw = Math.min(54, cw * (narrow ? 0.3 : 0.28)), gap = narrow ? 4 : 8;
  const nice = v => { const p = Math.pow(10, Math.floor(Math.log10(v))); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
  const revOf = q => q.reported ? q.rev : q.fRev, opOf = q => q.reported ? q.op : q.fOp;
  const mxL = nice(Math.max(...cols.map(revOf)) * 1.05), errs = past.map(q => q.eRev ?? 0);   // 분기 매출 오차율 (백엔드 값)
  const mxR = Math.max(5, nice(Math.max(...errs) * 1.25));
  const yL = v => T + (1 - v / mxL) * (H - T - B), yR = v => T + (1 - v / mxR) * (H - T - B), base = H - B;
  let g = '';
  for (let k = 0; k <= 5; k++) {
    const yy = (T + (H - T - B) * k / 5).toFixed(1), vl = mxL * (1 - k / 5), vr = Math.round(mxR * (1 - k / 5) * 10) / 10;
    g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--pencil-soft)"/>
      <text x="${L - 8}" y="${+yy + 4}" class="ax" text-anchor="end">${Math.abs(vl) >= 10000 ? eok(vl) : fmt(Math.round(vl)) + (narrow ? '' : '억')}</text>
      <text x="${W - R + 8}" y="${+yy + 4}" class="ax">${vr % 1 ? vr.toFixed(1) : vr}%</text>`;
  }
  const shape = (x, top) => { const h = base - top, r = Math.min(4, h / 2, bw / 2); return `M${x.toFixed(1)} ${base}V${(top + r).toFixed(1)}Q${x.toFixed(1)} ${top.toFixed(1)} ${(x + r).toFixed(1)} ${top.toFixed(1)}H${(x + bw - r).toFixed(1)}Q${(x + bw).toFixed(1)} ${top.toFixed(1)} ${(x + bw).toFixed(1)} ${(top + r).toFixed(1)}V${base}Z`; };
  const pts = [];
  cols.forEach((q, k) => {
    const cx = L + cw * k + cw / 2, xr = cx - gap / 2 - bw, xo = cx + gap / 2;
    if (q.reported) {
      g += `<path d="${shape(xr, yL(q.rev))}" fill="var(--marker)"><title>${q.label} 매출 ${eok(q.rev)} (예측 ${eok(q.fRev)})</title></path>
        <path d="${shape(xo, yL(q.op))}" fill="var(--ink-2)"><title>${q.label} 영업이익 ${eok(q.op)} (예측 ${eok(q.fOp)})</title></path>`;
      pts.push([cx, yR(errs[k]), errs[k], q.label]);
    } else {
      g += `<path d="${shape(xr, yL(q.fRev))}" fill="none" stroke="var(--marker-ink)" stroke-width="1.5" stroke-dasharray="4 3"><title>${q.label} 매출 예측 ${eok(q.fRev)}</title></path>
        <path d="${shape(xo, yL(q.fOp))}" fill="none" stroke="var(--ink-3)" stroke-width="1.5" stroke-dasharray="4 3"><title>${q.label} 영업이익 예측 ${eok(q.fOp)}</title></path>
        <text x="${cx.toFixed(1)}" y="${(Math.min(yL(q.fRev), yL(q.fOp)) - 8).toFixed(1)}" class="qbl" text-anchor="middle">예측</text>`;
    }
    g += `<text x="${cx.toFixed(1)}" y="${H - 10}" class="ax" text-anchor="middle" style="font-weight:${q.reported ? 500 : 700}">${q.label}</text>`;
  });
  g += `<line x1="${L}" x2="${W - R}" y1="${base}" y2="${base}" stroke="var(--ink-3)" stroke-width="1.2"/>`;
  if (pts.length) {
    g += `<polyline points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" fill="none" stroke="var(--alt)" stroke-width="2.6" stroke-linejoin="round"/>`;
    g += pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="5" fill="var(--alt)"><title>${p[3]} 예측 오차율 ${p[2].toFixed(1)}%</title></circle>
      <text x="${p[0].toFixed(1)}" y="${(p[1] - 11).toFixed(1)}" class="qbv" text-anchor="middle" style="fill:var(--alt);paint-order:stroke;stroke:var(--paper);stroke-width:4px;stroke-linejoin:round">${p[2].toFixed(1)}%</text>`).join('');
  }
  box.innerHTML = `<div class="tip"></div><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.name)} 분기별 실제 매출과 영업이익 막대, 노스트라 예측 오차율 선">${g}</svg>`;
}

function drawQuarter(s){
  const box = document.getElementById('qChart'); if (!box) return;
  let anim = qAnimKey !== s.code, vis = [0, 0]; qAnimKey = s.code;
  // 분기마다 '노스트라 예측' 막대와 '실제' 막대를 나란히 → 두 막대 높이가 비슷할수록 잘 맞힌 것
  // 다음 분기는 실제 자리가 아직 비어 있음(잠정실적이 있으면 점선으로)
  // 한 화면에 4칸(지난 3개 + 다음 분기)씩 보이고, 왼쪽으로 밀면 더 지난 분기까지 볼 수 있음
  const allPast = s.qs.filter(q => q.ok), past = allPast.slice(-3), next = s.qs.find(q => !q.reported);
  const cols = next ? [...allPast, next] : allPast;
  const VW = Math.max(300, box.clientWidth), n = cols.length, colW = VW / Math.min(4, n), W = Math.round(colW * n), narrow = colW < 130;
  const H = narrow ? 230 : 242, T = 46, B = 44, ch = H - T - B, base = T + ch;
  const gap = narrow ? 10 : 6, bw = Math.min(46, colW * (narrow ? 0.28 : 0.3));
  // 분기 오차 칩 (12-07 팀 결정 변경): 매출·영업이익 모두 |예측 − 실제| ÷ |실제| × 100 (%). 실제가 0이면 없음
  const errOf = (key, q) => { const v = key === 'rev' ? q.eRev : q.eOp; return v == null ? null : { v, u: '%' }; };   // 분기 오차율: 백엔드 값
  const okErr = (key, e) => e.v <= (key === 'rev' ? 5 : 10);   // 진한 초록: 매출 5%·영업이익 10% 이하
  const v = x => narrow && Math.abs(x) < 10000 ? fmt(x) : eok(x);
  const nv = narrow ? ' style="font-size:10px"' : '';
  const row = (key, name, only) => {
    const K = key[0].toUpperCase() + key.slice(1);
    const A = q => q[key], F = q => q['f' + K], P = q => q['p' + K];
    // 막대 높이 기준: 지금 화면에 보이는 칸의 값 (넘기면 다시 맞춤). 적자면 0 선 아래로
    const vals = cols.slice(vis[0], vis[1] + 1).flatMap(q => [A(q) || 0, F(q) || 0, P(q) || 0]);
    const mx = Math.max(1, ...vals) * 1.08, mn = Math.min(0, ...vals) * 1.08;
    const y0 = T + ch * mx / (mx - mn);
    const y = val => y0 - ch * val / (mx - mn);
    // 막대: 위쪽 모서리만 둥글게, 바닥(기준선과 닿는 부분)은 직각
    const shape = (x, top) => { if (top > y0) return `M${x.toFixed(1)} ${y0.toFixed(1)}H${(x + bw).toFixed(1)}V${top.toFixed(1)}H${x.toFixed(1)}Z`; const h = y0 - top, r = Math.min(5, h / 2, bw / 2); return `M${x.toFixed(1)} ${y0.toFixed(1)}V${(top + r).toFixed(1)}Q${x.toFixed(1)} ${top.toFixed(1)} ${(x + r).toFixed(1)} ${top.toFixed(1)}H${(x + bw - r).toFixed(1)}Q${(x + bw).toFixed(1)} ${top.toFixed(1)} ${(x + bw).toFixed(1)} ${(top + r).toFixed(1)}V${y0.toFixed(1)}Z`; };
    const ly = val => (val < 0 ? y0 : y(val)) - 7;   // 값 글자: 적자 막대는 아래로 자라므로 기준선 바로 위에 (막대에 겹치지 않게, 12-07)
    const bar = (x, val, fill, extra, k, j) => `<path d="${shape(x, y(val))}" fill="${fill}"${extra}${anim && k >= vis[0] && k <= vis[1] ? ` class="grow" style="animation-delay:${Math.max(0, k - n + 4) * 90 + j * 60}ms"` : ''}/>`;
    let o = '';
    if (next) {
      const x0 = (n - 1) * colW + 4;
      o += `<rect x="${x0}" y="2" width="${colW - 8}" height="${H - 4}" rx="12" fill="var(--marker-soft)"/>
        <rect x="${(x0 + colW / 2 - 4 - 38).toFixed(1)}" y="10" width="76" height="20" rx="10" fill="var(--marker)"/>
        <text x="${(x0 + colW / 2 - 4).toFixed(1)}" y="24" class="qtag" text-anchor="middle">다음 분기</text>`;
    }
    cols.forEach((q, k) => {
      const cx = k * colW + colW / 2, xf = cx - gap / 2 - bw, xa = cx + gap / 2;
      const f = F(q), a = q.reported ? A(q) : P(q);
      // 예측 막대(연두)
      o += bar(xf, f, 'var(--marker)', '', k, 0);
      o += `<text x="${(xf + bw / 2).toFixed(1)}" y="${ly(f).toFixed(1)}" class="qbv f" text-anchor="middle"${nv}>${v(f)}</text>`;
      // 실제 막대(진회색) 또는 잠정(점선)
      if (q.reported) o += bar(xa, a, 'var(--ink-2)', '', k, 1);
      else if (a != null) o += `<path d="${shape(xa, y(a))}" fill="var(--paper)" stroke="var(--ink-3)" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      else o += `<path d="${shape(xa, base - ch * 0.5)}" fill="none" stroke="var(--pencil)" stroke-width="1.5" stroke-dasharray="4 3"/><text x="${(xa + bw / 2).toFixed(1)}" y="${(base - ch * 0.25 + 5).toFixed(1)}" class="qbv" text-anchor="middle" fill="var(--ink-3)">?</text>`;
      if (a != null) o += `<text x="${(xa + bw / 2).toFixed(1)}" y="${ly(a).toFixed(1)}" class="qbv" text-anchor="middle"${nv}>${v(a)}</text>`;
      // 막대 이름, 분기, 오차 칩
      o += `<text x="${(xf + bw / 2).toFixed(1)}" y="${base + 15}" class="qbl" text-anchor="middle">예측</text>
        <text x="${(xa + bw / 2).toFixed(1)}" y="${base + 15}" class="qbl" text-anchor="middle">${q.reported || a == null ? '실제' : '잠정'}</text>
        <text x="${cx}" y="${base + 34}" class="ql" text-anchor="middle">${q.label}</text>`;
    });
    // 기준선(0)은 막대 위에 그려서 막대 바닥을 가로지르는 선이 앞에 보이게
    o += `<line x1="0" x2="${W}" y1="${y0.toFixed(1)}" y2="${y0.toFixed(1)}" stroke="var(--ink-3)" stroke-width="1.5"/>`;
    if (only) return o;
    return `<div class="qrow"><div class="qrow-h"><b>${name}</b></div>
      <div class="vf-scroll q-scroll" tabindex="0" aria-label="좌우로 밀어서 지난 분기 보기"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.name)} ${name}: 분기마다 노스트라 예측과 실제 실적을 나란히 비교, 다음 분기는 예측만">${o}</svg></div></div>`;
  };
  const keep = box.dataset.code === s.code ? box.querySelector('.q-scroll')?.scrollLeft : null;
  box.dataset.code = s.code;
  const visOf = left => [Math.max(0, Math.floor(left / colW + 0.15)), Math.min(n - 1, Math.ceil((left + VW) / colW - 0.15) - 1)];
  vis = visOf(keep ?? (W - VW));
  box.innerHTML = row('rev', '매출') + row('op', '영업이익');
  // 처음엔 맨 오른쪽(최근 분기)부터. 매출·영업이익 두 줄은 같이 움직임
  const scs = [...box.querySelectorAll('.q-scroll')];
  let syncing = false, rT = 0;
  // 넘기고 멈추면 보이는 칸 기준으로 막대 높이를 다시 그림
  const rescale = left => { const nv = visOf(left); if (nv[0] === vis[0] && nv[1] === vis[1]) return; vis = nv; anim = false; const svgs = box.querySelectorAll('.q-scroll svg'); svgs[0].innerHTML = row('rev', '', true); svgs[1].innerHTML = row('op', '', true); };
  scs.forEach(sc => {
    sc.addEventListener('scroll', () => { clearTimeout(rT); rT = setTimeout(() => rescale(sc.scrollLeft), 120); }, { passive: true });
    sc.scrollLeft = keep ?? sc.scrollWidth;
    sc.addEventListener('scroll', () => { if (syncing) return; syncing = true; scs.forEach(o => { if (o !== sc) o.scrollLeft = sc.scrollLeft; }); requestAnimationFrame(() => { syncing = false; }); }, { passive: true });
    let dx = null, dl = 0;
    sc.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; dx = e.clientX; dl = sc.scrollLeft; sc.classList.add('dragging'); sc.setPointerCapture(e.pointerId); });
    sc.addEventListener('pointermove', e => { if (dx != null) sc.scrollLeft = dl - (e.clientX - dx); });
    const end = () => { dx = null; sc.classList.remove('dragging'); };
    sc.addEventListener('pointerup', end); sc.addEventListener('pointercancel', end);
  });
}

// ===== 예측 검증: 한 분기를 골라 '예측 발표 → 잠정실적 → 실제 실적' 순서를 주가 위에 직접 표시 (매출·영업이익 둘 다) =====
const vfList = s => s.qs.filter(q => q.ok && !q.late && q.hRev != null && q.hOp != null && q.prevRev != null && q.prevOp != null && nearest(q.ours) >= 8 && nearest(q.actual) < DATES.length).slice(-4).reverse();  // 최신 분기가 맨 앞
const vfAll = s => s.qs.filter(q => q.ok && !q.late && q.hRev != null && q.hOp != null && q.prevRev != null && q.prevOp != null && nearest(q.ours) >= 8 && nearest(q.actual) < DATES.length).reverse();  // 검증 차트용: 전체 분기 (최신이 맨 앞)
const vfDir = (s, q) => ({ pR: q.fRev >= q.prevRev, aR: q.rev >= q.prevRev, pO: q.fOp >= q.prevOp, aO: q.op >= q.prevOp });
const word = up => up ? '증가' : '감소';
// 적중은 백엔드 값 (c[30]·c[31]: 1 맞힘, 0 틀림). 화면은 방향(증가·감소) 표시만 vfDir로 그림
const vfHit = q => ({ r: q.hRev === 1, o: q.hOp === 1, n: (q.hRev === 1) + (q.hOp === 1) });
// 늦은 예측·채운 예측(c[33])은 그때 실제로 낸 예측이 아니라서 검증 화면에서 뺌 (vfList·vfAll)
function vfRate(s){
  const list = vfList(s); let hit = 0;
  list.forEach(q => { hit += q.hRev + q.hOp; });   // 적중: 백엔드 값
  return `${Math.round(hit / (list.length * 2) * 100)}% <small>(${hit}/${list.length * 2})</small>`;
}
function vfTabs(s){
  const list = vfAll(s); const cur = Math.min(state.vq ?? 0, list.length - 1);
  if (!list.length) return '';
  // 맨 왼쪽 연도 선택 (기본: 지금 고른 분기의 연도 = 처음엔 올해) → 옆에 그 연도의 1~4분기 버튼
  const nx = hasNext(s), onN = nx && isNextSel(),
    y = onN ? s.next.y : list[cur].y, years = [...new Set([...(nx ? [s.next.y] : []), ...list.map(q => q.y)])];
  const pick = `<label class="vf-pick on"><span class="sr">연도 선택</span><select data-vy-pick aria-label="연도 선택">${years.map(v => `<option value="${v}"${v === y ? ' selected' : ''}>${v}년</option>`).join('')}</select><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 L5 6.5 L8 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></label>`;
  const chips = list.map((q, i) => [q, i]).filter(([q]) => q.y === y).sort((m, n) => m[0].q - n[0].q)
    .map(([q, i]) => { const on = !onN && i === cur; return `<button class="vf-tab${on ? ' on' : ''}" data-act="vq" data-v="${i}" aria-pressed="${on}">${q.label}</button>`; }).join('');
  // 다음 분기 (실제 실적 발표 전): 예측만 있음
  const nchip = nx && s.next.y === y ? `<button class="vf-tab${onN ? ' on' : ''}" data-act="vqn" aria-pressed="${onN}">${s.next.label}</button>` : '';
  return pick + chips + nchip;
}
// 다음 분기 예측이 있으면 검증 박스에서 고를 수 있음 (처음엔 다음 분기가 선택됨)
const hasNext = s => !!(s.next && s.next.fRev != null && s.next.fOp != null && s.next.prevRev != null && s.next.prevOp != null);
const isNextSel = () => state.vqNext !== false;
// 코스피·코스닥 지수 (market.json: 네이버 금융 일별 종가) → DATES 날짜에 맞춰 둠. 처음 필요할 때 한 번만 받음
let MKTD = null, mktP = null;
function loadMarket(){
  if (!mktP) mktP = fetch('market.json').then(r => r.ok ? r.json() : null).then(j => {
    if (!j) return null;
    const map = sym => { const pts = (j[sym] || []).map(([d, v]) => [new Date(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6)), v]); let k = 0, cur = null; return DATES.map(dt => { while (k < pts.length && pts[k][0] <= dt) { cur = pts[k][1]; k++; } return cur; }); };
    return (MKTD = { KOSPI: map('KOSPI'), KOSDAQ: map('KOSDAQ') });
  }).catch(() => null);
  return mktP;
}
const idxOf = s => s.market === '코스닥' ? ['KOSDAQ', '코스닥'] : ['KOSPI', '코스피'];
// 예측과 실제 비교 박스: 매출·영업이익 각각 '작년 같은 분기 대비' 예측 막대와 실제 막대를 나란히
function renderCompare(s, q){
  const box = document.getElementById('verifyCompare'); if (!box) return;
  const d = vfDir(s, q), H_ = vfHit(q), hits = H_.n;
  const metric = (name, prev, f, act, pu, au) => {
    const rel = v => prev > 0 ? (v / prev - 1) * 100 : null;              // 작년이 흑자면 % 로
    const pv = rel(f), av = rel(act);
    // 막대 길이: 두 값 중 큰 쪽이 반 칸의 90%가 되게 (작년이 적자면 금액 차이로)
    const dp = pv ?? (f - prev), da = av ?? (act - prev), mx = Math.max(Math.abs(dp), Math.abs(da)) || 1;
    const bar = (v, up, kind) => { const w = Math.max(2, Math.abs(v) / mx * 90); return `<div class="cmp-track"><i class="cmp-mid"></i><b class="cmp-bar ${kind} ${up ? 'up' : 'down'}" style="${up ? 'left' : 'right'}:50%;width:${(w / 2).toFixed(1)}%"></b></div>`; };
    const val = (v, x, up) => `<span class="cmp-val ${up ? 'up' : 'down'}">${up ? '▲ 증가' : '▼ 감소'} <b>${v == null ? '' : pct(v)}</b><small>${eok(x)}</small></span>`;
    const hit = name === '매출' ? H_.r : H_.o;
    return `<div class="cmp-m">
      <div class="cmp-mh"><b>${name}</b><small>작년 같은 분기 ${eok(prev)} 기준</small><span class="cmp-chip ${hit ? 'ok' : 'ng'}">${hit ? '✓ 적중' : '✕ 빗나감'}</span></div>
      <div class="cmp-row"><span class="cmp-k">노스트라 예측<small>${md(DATES[nearest(q.ours)])}</small></span>${bar(dp, pu, 'pred')}${val(pv, f, pu)}</div>
      <div class="cmp-row"><span class="cmp-k">실제 실적<small>${md(DATES[Math.min(nearest(q.actual), DATES.length - 1)])}</small></span>${bar(da, au, 'act')}${val(av, act, au)}</div>
    </div>`;
  };
  box.innerHTML = `
    <div class="cmp-head">
      <div><h2 id="cmp-title">예측과 실제 비교 <span class="cmp-q">${q.label}</span></h2>
        <p>가운데 선이 작년 같은 분기예요. 막대가 <b class="up">오른쪽이면 증가</b>, <b class="down">왼쪽이면 감소</b>예요. 예측 막대와 실제 막대가 같은 쪽을 가리키면 적중이에요.</p></div>
      <div class="cmp-score ${hits === 2 ? 'ok' : ''}"><b>${hits}<small>/2</small></b><span>적중</span></div>
    </div>
    <div class="cmp-axis"><span>▼ 감소</span><span>작년 같은 분기</span><span>증가 ▲</span></div>
    ${metric('매출', q.prevRev, q.fRev, q.rev, d.pR, d.aR)}
    ${metric('영업이익', q.prevOp, q.fOp, q.op, d.pO, d.aO)}`;
}
// 분기별 예측 성적표
function renderScore(s, q){
  const box = document.getElementById('verifyScore'); if (!box) return;
  const list = vfAll(s), old = [...list].reverse();          // 왼쪽이 오래된 분기
  const R = list.map(vfHit);
  const nR = R.filter(h => h.r).length, nO = R.filter(h => h.o).length, N = list.length;
  const both = R.filter(h => h.n === 2).length;
  const years = [...new Set(old.map(o => o.y))];
  const cell = o => {
    const i = list.indexOf(o), { r, o: p } = vfHit(o), er = o.eRev;   // 적중·오차율: 백엔드 값
    const mk = ok => `<i class="sc-mk ${ok ? 'ok' : 'ng'}">${ok ? '✓' : '✕'}</i>`;
    return `<button class="sc-cell${o === q ? ' on' : ''}" data-act="vq" data-v="${i}" aria-pressed="${o === q}" title="${o.y}년 ${o.q}분기 · 매출 ${r ? '적중' : '빗나감'} · 영업이익 ${p ? '적중' : '빗나감'}${er == null ? '' : ` · 매출 오차 ${er.toFixed(1)}%`}"><span class="sc-q">${o.q}Q</span>${mk(r)}${mk(p)}</button>`;
  };
  const pctTxt = (n) => `${Math.round(n / N * 100)}%`;
  box.innerHTML = `
    <div class="sc-head">
      <h2 id="sc-title">분기별 예측 성적표</h2>
      <p>노스트라는 매 분기 실적 발표 전에 <b>매출과 영업이익이 작년 같은 분기보다 늘지, 줄지</b>를 예측해요. 실적이 나온 뒤 그 방향이 맞았으면 <b>적중</b>이에요.</p>
    </div>
    <div class="sc-sum">
      <div class="sc-big"><small>최근 ${N}개 분기</small><b>${both}<span>/${N}</span></b><em>두 가지 모두 맞힌 분기</em></div>
      <div class="sc-bars">
        ${[['매출', nR], ['영업이익', nO]].map(([k, n]) => `<div class="sc-br"><span>${k}</span><div class="sc-track"><i style="width:${(n / N * 100).toFixed(1)}%"></i></div><b>${n}/${N}</b><small>${pctTxt(n)}</small></div>`).join('')}
      </div>
    </div>
    <div class="sc-grid-wrap">
      <div class="sc-grid">
        <div class="sc-lab"><span></span><span>매출</span><span>영업이익</span></div>
        ${years.map(y => `<div class="sc-year"><div class="sc-y">${y}</div><div class="sc-cells">${old.filter(o => o.y === y).map(cell).join('')}</div></div>`).join('')}
      </div>
    </div>
    <p class="sc-foot"><i class="sc-mk ok">✓</i> 적중 <i class="sc-mk ng">✕</i> 빗나감 · 칸을 누르면 위 차트와 비교 박스가 그 분기로 바뀌어요.</p>`;
  const on = box.querySelector('.sc-cell.on'), wrap = box.querySelector('.sc-grid-wrap');
  if (on && wrap.scrollWidth > wrap.clientWidth) wrap.scrollLeft = on.offsetLeft - wrap.clientWidth / 2;
}
// 노스트라 예측 돌아보기: ① 예측 카드 → ② 그 분기 주가 흐름 (예측 구간 안에 예측 내용 표시) → ③ 실제 결과 카드
function renderPV(s, q){
  const box = document.getElementById('pvBody'); if (!box || box.hidden || !q) return;
  const d = vfDir(s, q), H_ = vfHit(q), hits = H_.n;
  const rel = (v, prev) => prev > 0 && v != null ? (v / prev - 1) * 100 : null;
  const dir = up => `<b class="pv-dir ${up ? 'up' : 'down'}">${up ? '▲ 증가' : '▼ 감소'}</b>`;
  const row = (name, up, v, amt, hit) => `<div class="pv-row"><span class="pv-k">${name}</span>${dir(up)}<span class="pv-n">${v == null ? '' : pct(v)}</span><small>${eok(amt)}</small>${hit == null ? '' : `<i class="pv-hit ${hit ? 'ok' : 'ng'}">${hit ? '✓ 적중' : '✕ 빗나감'}</i>`}</div>`;
  box.innerHTML = `
    <div class="pv-cards">
      <div class="pv-card pred">
        <div class="pv-ch"><span class="pv-step">1</span><b>노스트라 예측</b><small>${md(DATES[nearest(q.ours)])} · ${q.label}</small></div>
        ${row('매출', d.pR, rel(q.fRev, q.prevRev), q.fRev)}
        ${row('영업이익', d.pO, rel(q.fOp, q.prevOp), q.fOp)}
        <p class="pv-note">작년 같은 분기와 비교한 예측이에요</p>
      </div>
      <div class="pv-arrow" aria-hidden="true">→</div>
      <div class="pv-card res">
        <div class="pv-ch"><span class="pv-step">3</span><b>실제 결과</b><small>${md(DATES[Math.min(nearest(q.actual), DATES.length - 1)])} 발표</small><em class="pv-score ${hits === 2 ? 'ok' : ''}">${hits}/2 적중</em></div>
        ${row('매출', d.aR, rel(q.rev, q.prevRev), q.rev, H_.r)}
        ${row('영업이익', d.aO, rel(q.op, q.prevOp), q.op, H_.o)}
      </div>
    </div>
    <div class="pv-chart-h"><span class="pv-step">2</span><b>예측 이후 주가 흐름</b></div>
    <div class="chart" id="pvChart"></div>`;
  // 차트: 고른 분기 앞뒤 10거래일까지, 예측 구간 안에 '노스트라 예측: 매출 증가 ▲'를 직접 써서 색의 뜻을 알려 줌
  const el = document.getElementById('pvChart'), PR = s.prices || FLAT, hasP = !!s.prices;
  const a = nearest(q.ours), b = Math.min(nearest(q.actual), DATES.length - 1), c = q.prelim ? nearest(q.prelim) : null;
  const i0 = Math.max(0, a - 10), i1 = Math.min(DATES.length - 1, b + 10);
  const vs = PR.slice(i0, i1 + 1); let lo = Math.min(...vs), hi = Math.max(...vs); const pd = (hi - lo) * 0.12 || 1; lo -= pd; hi += pd;
  let step = 0;
  if (hasP) { const raw = (hi - lo) / 3, p10 = 10 ** Math.floor(Math.log10(raw)), f = raw / p10; step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p10; lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; }
  const L = hasP ? Math.max(56, String(fmt(hi)).length * 7.2 + 14) : 8, W = Math.max(300, el.clientWidth), H = W < 600 ? 250 : 270, R = 8, T = 50, B = 30;
  const x = i => L + (i - i0) / (i1 - i0) * (W - L - R), y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const col = d.pR ? 'var(--up)' : 'var(--down)';
  let g = '';
  if (hasP) for (let v = lo; v <= hi + step / 2; v += step) { const yy = y(v).toFixed(1); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--pencil-soft)"/><text x="${L - 8}" y="${+yy + 4}" class="ax" text-anchor="end">${fmt(v)}</text>`; }
  const xa = x(a), xb = x(b);
  g += `<rect x="${xa.toFixed(1)}" y="${T}" width="${(xb - xa).toFixed(1)}" height="${H - T - B}" fill="${col}" opacity="0.08"/>`;
  // 구간 위 띠: 예측 내용을 글로
  g += `<rect x="${xa.toFixed(1)}" y="${T - 26}" width="${(xb - xa).toFixed(1)}" height="22" rx="6" fill="${col}" opacity="0.14"/><text x="${((xa + xb) / 2).toFixed(1)}" y="${T - 11}" text-anchor="middle" font-size="12" font-weight="700" fill="${col}">노스트라 예측 구간 · ${bandDir('매출', d.pR)} · ${bandDir('영업이익', d.pO)}</text>`;
  let dd = ''; for (let i = i0; i <= i1; i++) dd += (i === i0 ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(PR[i]).toFixed(1);
  let dIn = ''; for (let i = a; i <= b; i++) dIn += (i === a ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(PR[i]).toFixed(1);
  g += `<path d="${dd}" fill="none" stroke="var(--pencil)" stroke-width="1.5"/><path d="${dIn}" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round"/>`;
  const marks = [[a, '예측', 'var(--marker)'], ...(c != null && c > a && c < b && (q.pRev != null || q.pOp != null) ? [[c, '잠정실적', 'var(--paper)']] : []), [b, '실제 발표', 'var(--ink)']];   // 잠정실적은 수치가 있을 때만
  marks.forEach(([i, t, fill]) => { const xi = x(i), yi = y(PR[i]); g += `<line x1="${xi.toFixed(1)}" x2="${xi.toFixed(1)}" y1="${T}" y2="${H - B}" stroke="var(--ink-3)" stroke-dasharray="3 3" opacity=".6"/><circle cx="${xi.toFixed(1)}" cy="${yi.toFixed(1)}" r="5.5" fill="${fill}" stroke="var(--ink)" stroke-width="${fill === 'var(--ink)' ? 0 : 2}"/><text x="${xi.toFixed(1)}" y="${H - 8}" class="ax" text-anchor="${i === a ? 'start' : i === b ? 'end' : 'middle'}" style="font-weight:600">${t} ${DATES[i].getMonth() + 1}/${DATES[i].getDate()}</text>`; });
  const pchg = s.prices ? (s.prices[b] / s.prices[a] - 1) * 100 : null;
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${q.label} 노스트라 예측 이후 주가 흐름">${g}</svg>${pchg == null ? '' : `<p class="pv-foot">예측일부터 실제 발표일까지 주가 <b class="${pchg >= 0 ? 'up' : 'down'}">${pct(pchg)}</b></p>`}`;
}
let vfOutside = null; document.addEventListener('pointerdown', e => vfOutside && vfOutside(e));   // 고정된 툴팁: 바깥을 누르면 닫힘
let vfLock = 0;   // 분기 버튼으로 이동하는 동안은 스크롤 위치로 분기를 바꾸지 않음
// 적중률 다른 버전: 고른 분기 앞뒤만 그린 차트 + 아래에 ①②③ 단계와 예측·실제 수치
function renderVF2(s, q){
  const el = document.getElementById('vf2Chart'), st = document.getElementById('vf2Steps'); if (!el || !st || !q) return;
  const d = vfDir(s, q), PR = s.prices || FLAT, hasP = !!s.prices;
  // 발표 전 분기(pend): 오늘 뒤로 평일 날짜를 이어 붙여 발표 예정일까지 그림 (주가는 회색 점선, 지수는 오늘에서 끊김)
  const N = DATES.length, pend = !q.reported, ext = [];
  // 12-07: 발표 예정일은 공시된 값이 없으면(지금은 늘 없음) 짐작하지 않고 그리지 않음 → 오늘까지만
  if (pend && q.actual) { const end = new Date(Math.max(+(q.actual || 0), +(q.prelim || 0), +DATES[N - 1]) + 30 * DAY); for (let t = new Date(+DATES[N - 1] + DAY); t <= end; t = new Date(+t + DAY)) if (t.getDay() % 6) ext.push(t); }
  const NN = N + ext.length, DT = i => i < N ? DATES[i] : ext[i - N], PY = i => PR[Math.min(i, N - 1)];
  const at = date => { const k = nearest(date); if (k !== Infinity) return Math.max(0, k); const j = ext.findIndex(t => t >= date); return j < 0 ? NN - 1 : N + j; };
  const a = at(q.ours), b = q.actual ? at(q.actual) : N - 1, c = q.prelim ? at(q.prelim) : null;
  // 처음 보이는 구간: 예측 20일 전 ~ 실제 발표 20일 후. 전체 기간을 그려 두고 양옆으로 스크롤 (보이는 구간에 맞춰 세로 눈금 다시 잡음)
  const w0 = Math.max(0, a - 20), w1 = Math.min(NN - 1, b + 20);
  const W = Math.max(300, el.clientWidth), R = 8, T = 30, B = 30, H = W < 600 ? 250 : 270;
  const L = hasP ? Math.max(56, String(fmt(Math.max(...PR))).length * 7.2 + 14) : 8, VW = W - L;
  const px = (VW - R) / Math.max(1, w1 - w0), FW = Math.ceil(px * (NN - 1)) + R + 4;
  const x = i => 4 + i * px;
  el.style.position = 'relative';
  el.innerHTML = `<div class="vf2-sc" style="margin-left:${L}px"><div class="vf2-in" style="width:${FW}px"></div></div><svg class="vf2-ax" width="${L}" height="${H}" aria-hidden="true"></svg>`;
  const sc = el.querySelector('.vf2-sc'), inner = el.querySelector('.vf2-in'), ax = el.querySelector('.vf2-ax');
  const IX = state.showIdx && MKTD ? MKTD[idxOf(s)[0]] : null;
  // ② 잠정실적은 잠정 수치가 있을 때만, ③ 실제 실적은 발표일(예정일 포함)이 있을 때만 (12-07 사용자 결정)
  const hasPre = c != null && c > a && (c < b || (pend && c <= b)) && (q.pRev != null || q.pOp != null), hasAct = !!q.actual;
  const marks = [[a, '노스트라 예측', 'var(--marker)'], ...(hasPre ? [[c, '잠정실적 발표', 'var(--paper)']] : []), ...(hasAct ? [[b, '실제 실적 발표', 'var(--ink)']] : [])];
  const paint = () => {
  const sl = sc.scrollLeft, i0 = Math.max(0, Math.floor((sl - 4) / px)), i1 = Math.min(NN - 1, Math.ceil((sl + VW) / px));
  let vs = PR.slice(Math.min(i0, N - 1), Math.min(i1, N - 1) + 1); if (!vs.length) vs = [PR[N - 1]]; let lo = Math.min(...vs), hi = Math.max(...vs); const pd = (hi - lo) * 0.12 || 1; lo -= pd; hi += pd;
  let step = 0;
  if (hasP) { const raw = (hi - lo) / 3, p10 = 10 ** Math.floor(Math.log10(raw)), f = raw / p10; step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p10; lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; }
  const y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let g = '', ga = '';
  if (hasP) for (let v = lo; v <= hi + step / 2; v += step) { const yy = y(v).toFixed(1); g += `<line x1="0" x2="${FW}" y1="${yy}" y2="${yy}" stroke="var(--pencil-soft)"/>`; ga += `<text x="${L - 8}" y="${+yy + 4}" class="ax" text-anchor="end">${fmt(v)}</text>`; }
  const xa = x(a), xb = x(b);
  g += `<rect x="${xa.toFixed(1)}" y="${T}" width="${(xb - xa).toFixed(1)}" height="${H - T - B}" fill="var(--marker-soft)"/>`;
  g += `<text x="${((xa + xb) / 2).toFixed(1)}" y="${T - 10}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">노스트라 예측 구간 · ${bandDir('매출', d.pR)} · ${bandDir('영업이익', d.pO)}</text>`;
  if (IX) {
    const iv = IX.slice(i0, i1 + 1).filter(v => v != null);
    if (iv.length) { let imn = Math.min(...iv), imx = Math.max(...iv); const ip = (imx - imn) * 0.12 || 1; imn -= ip; imx += ip;
      const yI = v => T + (1 - (v - imn) / (imx - imn)) * (H - T - B); let di = '', f0 = null, l0 = null;
      for (let i = 0; i < N; i++) { if (IX[i] == null) continue; di += (f0 == null ? 'M' : 'L') + x(i).toFixed(1) + ' ' + yI(IX[i]).toFixed(1); if (f0 == null) f0 = i; l0 = i; }
      g += `<path d="${di}L${x(l0).toFixed(1)} ${H - B}L${x(f0).toFixed(1)} ${H - B}Z" fill="var(--idx)" opacity=".06"/><path d="${di}" fill="none" stroke="var(--idx)" stroke-width="1.2" opacity=".4"/>`; }
  }
  let dd = ''; for (let i = 0; i < N; i++) dd += (i === 0 ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(PR[i]).toFixed(1);
  let dIn = ''; for (let i = a; i <= Math.min(b, N - 1); i++) dIn += (i === a ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(PR[i]).toFixed(1);
  g += `<path d="${dd}" fill="none" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="round"/><path d="${dIn}" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linejoin="round"/>`;
  // 아직 안 온 날: 마지막 주가에서 회색 점선 직선
  if (NN > N) { const yl = y(PR[N - 1]).toFixed(1); g += `<line x1="${x(N - 1).toFixed(1)}" x2="${x(NN - 1).toFixed(1)}" y1="${yl}" y2="${yl}" stroke="var(--ink-3)" stroke-width="1.8" stroke-dasharray="5 5"/>`; }
  marks.forEach(([i, , fill], n) => { const xi = x(i), yi = y(PY(i));
    g += `<line x1="${xi.toFixed(1)}" x2="${xi.toFixed(1)}" y1="${(yi + 7).toFixed(1)}" y2="${H - B - 20}" stroke="var(--ink-3)" stroke-dasharray="3 3"/><circle cx="${xi.toFixed(1)}" cy="${yi.toFixed(1)}" r="6" fill="${fill}" stroke="var(--ink)" stroke-width="${fill === 'var(--ink)' ? 0 : 2}"/><circle cx="${xi.toFixed(1)}" cy="${H - B - 11}" r="9" fill="${fill}" stroke="var(--ink)" stroke-width="${fill === 'var(--ink)' ? 0 : 1.5}"/><text x="${xi.toFixed(1)}" y="${H - B - 11}" dy=".36em" text-anchor="middle" font-size="11" font-weight="700" fill="${fill === 'var(--ink)' ? 'var(--paper)' : 'var(--ink)'}">${n + 1}</text>`; });
  // 아래 날짜: 달이 바뀌는 곳마다
  let lastX = -1e9;
  for (let i = 1; i < NN; i++) { if (DT(i).getMonth() === DT(i - 1).getMonth()) continue; const xi = x(i); if (xi - lastX < 64 || xi > FW - 24) continue; lastX = xi; g += `<line x1="${xi.toFixed(1)}" x2="${xi.toFixed(1)}" y1="${H - B}" y2="${H - B + 4}" stroke="var(--pencil)"/><text x="${xi.toFixed(1)}" y="${H - B + 18}" class="ax" text-anchor="middle">${ym(DT(i))}</text>`; }
  inner.innerHTML = `<svg width="${FW}" height="${H}" viewBox="0 0 ${FW} ${H}" role="img" aria-label="${q.label} 노스트라 예측과 실제 실적">${g}</svg>`;
  ax.innerHTML = ga;
  };
  const sl0 = Math.max(0, x(w0) - 4);
  inner.innerHTML = `<svg width="${FW}" height="${H}"></svg>`; sc.scrollLeft = sl0; paint();
  requestAnimationFrame(() => { if (Math.abs(sc.scrollLeft - sl0) > 2) { sc.scrollLeft = sl0; paint(); } });
  let raf = 0; sc.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); }, { passive: true });
  // 아래 단계 카드: 표시 바로 아래에 두되 겹치면 옆으로 밀어서 맞춤
  const relp = (v, prev) => prev > 0 && v != null ? (v / prev - 1) * 100 : null;
  const row = (name, up, v, amt, hit) => `<div class="vf2-r"><span class="vf2-k">${name}</span><b class="${up ? 'up' : 'down'}">${up ? '▲ 증가' : '▼ 감소'}</b><span class="vf2-p">${v == null ? '' : pct(v)}</span><b class="vf2-a">${eok(amt)}</b>${hit == null ? '' : `<i class="vf2-hit ${hit ? 'ok' : 'ng'}">${hit ? '✓' : '✕'}</i>`}</div>`;
  const pv = q.pRev != null || q.pOp != null ? row('매출', q.pRev >= q.prevRev, relp(q.pRev, q.prevRev), q.pRev) + row('영업이익', q.pOp >= q.prevOp, relp(q.pOp, q.prevOp), q.pOp) : '';
  const body = [
    row('매출', d.pR, relp(q.fRev, q.prevRev), q.fRev) + row('영업이익', d.pO, relp(q.fOp, q.prevOp), q.fOp),
    ...(hasPre ? [pv] : []),
    ...(hasAct ? [pend ? `<p class="vf2-note">아직 발표 전이에요${dday(DT(b)) > 0 ? ` · D-${dday(DT(b))}` : ''}</p>`
      : row('매출', d.aR, relp(q.rev, q.prevRev), q.rev) + row('영업이익', d.aO, relp(q.op, q.prevOp), q.op)] : [])
  ];
  // 같은 높이·같은 줄의 카드로 (차트 속 ①②③ 번호와 짝). 오늘 뒤 날짜는 '예정'
  st.className = 'vf2-steps n' + marks.length;
  const kind = ['pred', ...(hasPre ? ['pre'] : []), ...(hasAct ? ['act'] : [])];
  st.innerHTML = marks.map(([i, t], n) => `<div class="vf2-step ${kind[n]}"><div class="vf2-h"><span class="vf2-n">${n + 1}</span><b>${t}</b><small>${md(DT(i))}${i >= N ? ' 예정' : ''}</small></div>${body[n]}</div>`).join('');
  renderAI(s, q);
}
// ── AI 구간 분석 (12-07) ──────────────────────────────────────
// 형광색 구간(① 예측일 ~ ③ 실적 발표일, 발표 전이면 오늘)을 백엔드가 모은 근거(주가·지수·예측·대체데이터·뉴스·거시)로 AI가 요약.
// 그 구간 끝까지 공개된 자료만 씀. 숫자 칸은 AI가 아니라 백엔드 코드가 계산한 값, 글의 [번호]는 아래 근거 목록과 짝
const aiCache = new Map();
const AI_KIND = { price: '주가·지수', fundamental: '예측·실적', evidence: '대체데이터', news: '뉴스', macro: '거시경제' };
function renderAI(s, q){
  const box = document.getElementById('vfAI'); if (!box || !q) return;
  const fq = `${q.y}Q${q.q}`, key = s.code + ':' + fq;
  box.dataset.key = key;
  const show = j => { if (box.dataset.key === key) box.innerHTML = aiHTML(q, j); };
  const got = aiCache.get(key);
  if (got && !got.then) return show(got);
  box.innerHTML = `<div class="ai-head"><b class="ai-tag">AI 구간 분석</b><span class="ai-sub">${esc(q.label)} 형광색 구간의 주가·지수·실적·뉴스·거시 자료를 읽고 있어요 (처음 한 번은 1분 정도 걸려요)</span></div><div class="ai-load"><i></i><i></i><i></i></div>`;
  const p = got || fetch(`${API}/api/companies/${s.code}/analysis?fq=${fq}`)
    .then(r => r.json().catch(() => ({ error: '응답을 읽지 못했어요' }))).catch(() => ({ error: '서버에 연결하지 못했어요' }))
    .then(j => { aiCache.set(key, j); return j; });
  aiCache.set(key, p); p.then(show);
}
const aiPct = (v, d = 1) => v == null ? '–' : `${v > 0 ? '+' : ''}${(+v).toFixed(d)}%`;
const aiDay = d => d ? `${+d.slice(5, 7)}.${+d.slice(8, 10)}` : '';
function aiCurve(f){
  // 구간 누적 등락: 종목(진한 선)과 지수(파란 선)가 시작일 0%에서 어떻게 벌어졌는지. 두 선 사이 색 = 지수보다 앞섬(빨강)/뒤처짐(파랑)
  const C = f.curve || []; if (C.length < 2) return '';
  const W = 360, H = 168, L = 6, R = 92, T = 12, B = 22;
  const vals = C.flatMap(([, a, b]) => b == null ? [a] : [a, b]);
  let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals); const pad = (hi - lo) * .1 || 1; lo -= pad; hi += pad;
  const x = k => L + k / (C.length - 1) * (W - L - R), y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const line = i => C.map((r, k) => r[i] == null ? '' : `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(r[i]).toFixed(1)}`).join('');
  let band = '';
  for (let k = 1; k < C.length; k++) { const [, a0, b0] = C[k - 1], [, a1, b1] = C[k]; if (b0 == null || b1 == null) continue;
    band += `<path d="M${x(k - 1).toFixed(1)} ${y(a0).toFixed(1)}L${x(k).toFixed(1)} ${y(a1).toFixed(1)}L${x(k).toFixed(1)} ${y(b1).toFixed(1)}L${x(k - 1).toFixed(1)} ${y(b0).toFixed(1)}Z" fill="var(--${a0 + a1 >= b0 + b1 ? 'up' : 'down'})" opacity=".12"/>`; }
  const last = C[C.length - 1], n = C.length - 1;
  let ya = y(last[1]), yb = last[2] == null ? null : y(last[2]);
  if (yb != null && Math.abs(ya - yb) < 16) { const m = (ya + yb) / 2, s0 = ya <= yb ? -1 : 1; ya = m + s0 * 8; yb = m - s0 * 8; }
  const lab = (yy, txt, cls) => `<text x="${W - R + 8}" y="${(yy + 4).toFixed(1)}" class="ai-cl ${cls}">${txt}</text>`;
  return `<div class="ai-curve" data-curve='${esc(JSON.stringify(C))}'>
    <div class="ai-cap"><b>구간 누적 등락</b><span><i class="ai-sw stk"></i>종목 <i class="ai-sw idx"></i>${esc(f.idx_name || '지수')}</span></div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="구간 동안 종목 ${aiPct(f.ret)}, ${esc(f.idx_name || '지수')} ${aiPct(f.idx_ret)}">
      <line x1="${L}" x2="${W - R}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="var(--pencil)" stroke-dasharray="3 3"/>
      <text x="${L}" y="${(y(0) - 4).toFixed(1)}" class="ai-ax">0%</text>
      ${band}<path d="${line(2)}" fill="none" stroke="var(--idx)" stroke-width="1.6"/><path d="${line(1)}" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round"/>
      ${lab(ya, `종목 ${aiPct(last[1])}`, last[1] >= 0 ? 'up' : 'down')}${yb == null ? '' : lab(yb, `${esc(f.idx_name || '지수')} ${aiPct(last[2])}`, 'idx')}
      <text x="${L}" y="${H - 6}" class="ai-ax">${aiDay(C[0][0])}</text><text x="${x(n).toFixed(1)}" y="${H - 6}" class="ai-ax" text-anchor="end">${aiDay(last[0])}</text>
      <g class="ai-hv" style="display:none"><line y1="${T}" y2="${H - B}" stroke="var(--ink-3)"/><circle r="3.5" fill="var(--ink)"/><circle r="3" fill="var(--idx)"/></g>
      <rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent" class="ai-hit"/>
    </svg><div class="ai-tip" hidden></div></div>`;
}
function aiTiles(f){
  const rsiTxt = f.rsi_end == null ? '' : f.rsi_end >= 70 ? '과열 쪽' : f.rsi_end <= 30 ? '과매도 쪽' : '중립';
  const ma = f.ma20_above == null ? '' : `20일선 ${f.ma20_above ? '위' : '아래'} · 60일선 ${f.ma60_above == null ? '–' : f.ma60_above ? '위' : '아래'}`;
  const t = (k, v, sub, cls = '', tip = '') => `<div class="ai-t"${tip ? ` title="${tip}"` : ''}><small>${k}</small><b class="${cls}">${v}</b><span>${sub}</span></div>`;
  return `<div class="ai-tiles">
    ${t(`${esc(f.idx_name || '지수')} 대비`, f.excess == null ? '–' : `${f.excess > 0 ? '+' : ''}${(+f.excess).toFixed(1)}%p`, `종목 ${aiPct(f.ret)} · 지수 ${aiPct(f.idx_ret)}`, f.excess == null ? '' : f.excess >= 0 ? 'up' : 'down', '구간 동안 종목 등락률 − 지수 등락률')}
    ${t('베타', f.beta == null ? '–' : (+f.beta).toFixed(2), f.corr == null ? '' : `지수와 상관 ${(+f.corr).toFixed(2)}`, '', '지수가 1% 움직일 때 종목이 평균 몇 % 움직였는지 (구간 일간 등락으로 계산)')}
    ${t('RSI(14일)', f.rsi_end ?? '–', [rsiTxt, ma].filter(Boolean).join(' · '), '', '최근 14거래일 상승폭 비중. 70 이상 과열 쪽, 30 이하 과매도 쪽 신호')}
    ${t('최대 하락', f.mdd == null ? '–' : aiPct(f.mdd), f.vol == null ? '' : `연 변동성 ${(+f.vol).toFixed(0)}%`, f.mdd == null ? '' : 'down', '구간 안 고점 대비 가장 크게 내린 폭')}
  </div>`;
}
// 누적 등락 차트에 마우스를 올리면 그날 종목·지수 값
document.addEventListener('pointermove', e => {
  const hit = e.target.closest?.('.ai-hit'); const box = hit?.closest('.ai-curve');
  document.querySelectorAll('.ai-curve').forEach(b => { if (b !== box) { b.querySelector('.ai-hv').style.display = 'none'; b.querySelector('.ai-tip').hidden = true; } });
  if (!box) return;
  const C = JSON.parse(box.dataset.curve), svg = box.querySelector('svg'), r = hit.getBoundingClientRect(), vb = svg.viewBox.baseVal;
  const k = Math.max(0, Math.min(C.length - 1, Math.round((e.clientX - r.left) / r.width * (C.length - 1))));
  const hx = +hit.getAttribute('x') + k / (C.length - 1) * +hit.getAttribute('width');
  const ys = [...svg.querySelectorAll('path[d^="M"]')].slice(-2);   // 지수, 종목 선
  const yOf = (path, kk) => { const seg = path.getAttribute('d').split(/[ML]/).filter(Boolean)[kk]; return seg ? +seg.split(' ')[1] : null; };
  const hv = box.querySelector('.ai-hv'); hv.style.display = '';
  hv.querySelector('line').setAttribute('x1', hx); hv.querySelector('line').setAttribute('x2', hx);
  const [cs, ci] = hv.querySelectorAll('circle'); const yS = yOf(ys[1], k), yI = C[k][2] == null ? null : yOf(ys[0], k);
  cs.setAttribute('cx', hx); cs.setAttribute('cy', yS ?? -99); ci.setAttribute('cx', hx); ci.setAttribute('cy', yI ?? -99);
  const tip = box.querySelector('.ai-tip'); tip.hidden = false;
  tip.innerHTML = `<b>${aiDay(C[k][0])}</b> 종목 <span class="${C[k][1] >= 0 ? 'up' : 'down'}">${aiPct(C[k][1])}</span>${C[k][2] == null ? '' : ` · 지수 ${aiPct(C[k][2])}`}`;
  tip.style.left = `${Math.min(r.width - 150, Math.max(0, hx / vb.width * svg.getBoundingClientRect().width - 70))}px`;
});
function aiBody(j){
  // 조각 글을 이어 붙이고, 인용은 [번호] 칩으로. '## 제목' 줄로 단락을 나눔
  let txt = '';
  const chips = [];
  for (const sec of j.sections || []) {
    txt += sec.text;
    const ns = [...new Set((sec.cites || []).map(c => c.source))];
    if (ns.length) { chips.push((sec.cites || [])); txt += `\u0001${chips.length - 1}\u0002`; }
  }
  const chip = k => { const seen = new Set(); return chips[k].filter(c => !seen.has(c.source) && seen.add(c.source))
    .map(c => `<button type="button" class="ai-c" data-src="${c.source}" title="${esc((c.quote || '').trim().slice(0, 200))}">${c.source + 1}</button>`).join(''); };
  const parts = esc(txt).split(/^##\s*(.+)$/m);
  let html = '';
  if (parts[0].trim()) html += `<div class="ai-sec"><p>${parts[0].trim().replace(/\n+/g, '<br>')}</p></div>`;
  for (let i = 1; i < parts.length; i += 2) {
    const h = parts[i].trim(), body = (parts[i + 1] || '').trim().replace(/\n+/g, '<br>');
    html += `<div class="ai-sec${h.includes('한눈에') ? ' lead' : ''}"><h4>${h}</h4><p>${body}</p></div>`;
  }
  return html.replace(/\u0001(\d+)\u0002/g, (_, k) => chip(+k));
}
function aiHTML(q, j){
  const f = j.facts || {}, src = j.sources || [];
  if (!j.band_from) return `<div class="ai-head"><b class="ai-tag">AI 구간 분석</b></div><p class="note">${esc(j.error || 'AI 분석을 불러오지 못했어요')}</p>`;
  const head = `<div class="ai-head"><b class="ai-tag">AI 구간 분석</b><span class="ai-sub">${esc(q.label)} · ${aiDay(j.band_from)} ~ ${aiDay(j.band_to)} 사이에 공개된 자료 ${src.length}개만 근거로 썼어요 (그 뒤 일은 반영 안 함)</span></div>`;
  const body = j.sections?.length ? `<div class="ai-text">${aiBody(j)}</div>` : `<p class="note">${esc(j.error || 'AI 글이 아직 없어요')}${j.pending ? ' · 아래 숫자와 근거 목록은 백엔드가 계산한 값이에요' : ''}</p>`;
  const list = src.length ? `<details class="ai-srcs"${j.sections?.length ? '' : ' open'}><summary>근거 자료 ${src.length}개 · 뉴스 ${f.news ?? 0}건</summary><ol>${src.map((x, i) =>
    `<li id="aiSrc${i}"><span class="ai-k ${x.kind}">${AI_KIND[x.kind] || x.kind}</span>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>` : esc(x.title)}<small>${x.published_at ? aiDay(x.published_at) : ''}</small></li>`).join('')}</ol></details>` : '';
  const foot = `<p class="ai-foot">AI가 근거 자료를 요약한 글이에요. 투자 권유가 아니라 데이터 신호 설명이에요.${j.model ? ` · ${esc(j.model)} · ${esc(j.made_on || '')} 작성` : ''}</p>`;
  return head + `<div class="ai-top">${aiCurve(f)}${aiTiles(f)}</div>` + body + list + foot;
}
// [번호] 칩을 누르면 근거 목록을 펼치고 그 줄로 이동
document.addEventListener('click', e => {
  const c = e.target.closest?.('.ai-c'); if (!c) return;
  const li = document.getElementById('aiSrc' + c.dataset.src); if (!li) return;
  li.closest('details').open = true; li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  li.classList.remove('flash'); void li.offsetWidth; li.classList.add('flash');
});
// 예측 구간 띠 글자: 증가는 빨강, 감소는 파랑
// 띠 글자 폭 (글자 뒤 흰 바탕을 글자만큼만 깔려고)
let _mctx = null;
const bandW = d => { _mctx ||= document.createElement('canvas').getContext('2d'); _mctx.font = `700 12px ${getComputedStyle(document.body).fontFamily}`; return _mctx.measureText(`노스트라 예측 구간 · 매출 ${d.pR ? '증가 ▲' : '감소 ▼'} · 영업이익 ${d.pO ? '증가 ▲' : '감소 ▼'}`).width; };
const bandDir = (name, up) => `<tspan fill="var(--${up ? 'up' : 'down'})">${name} ${up ? '증가 ▲' : '감소 ▼'}</tspan>`;
function drawVerify(s, opt = {}){
  const box = document.getElementById('verifyChart'); if (!box) return;
  const list = vfAll(s); const q = list[Math.min(state.vq ?? 0, list.length - 1)];
  if (!q) { box.innerHTML = '<p class="note">검증할 수 있는 지난 분기가 아직 없어요.</p>'; document.getElementById('verifyResult').innerHTML = ''; return; }
  const PR = s.prices || FLAT;
  const dr = vfDir(s, q);
  renderCompare(s, q);
  renderScore(s, q);
  renderPV(s, q);
  renderVF2(s, isNextSel() && hasNext(s) ? s.next : q);
  const a = nearest(q.ours), b = Math.min(nearest(q.actual), DATES.length - 1), c = q.prelim ? nearest(q.prelim) : null;
  const i0 = Math.max(0, a - 10), i1 = Math.min(DATES.length - 1, b + 10);   // 처음 보이는 범위 (고른 분기)
  // 좌우로 스크롤할 수 있는 전체 범위: 가장 오래된 검증 분기부터 오늘까지
  const s0 = Math.max(0, nearest(list[list.length - 1].ours) - 10), s1 = DATES.length - 1;
  const hasP = !!s.prices;
  // 배경 지수 (체크했을 때만). 아직 안 받았으면 받고 나서 다시 그림
  if (state.showIdx && !MKTD) loadMarket().then(m => { if (m && document.getElementById('verifyChart')) drawVerify(s, { recenter: true }); });
  const IX = state.showIdx && MKTD ? MKTD[idxOf(s)[0]] : null;
  // 가격 눈금: 지금 화면에 보이는 구간의 최저·최고로 잡고, 1·2·2.5·5×10ⁿ 단위의 딱 떨어지는 숫자를 같은 간격으로
  const scaleOf = (j0, j1) => {
    const vs = PR.slice(Math.max(s0, j0), Math.min(s1, j1) + 1); let lo = Math.min(...vs), hi = Math.max(...vs); const pd = (hi - lo) * 0.12 || Math.abs(hi) * 0.05 || 1; lo -= pd; hi += pd;
    // 지수는 따로 축척: 보이는 구간의 최저~최고가 차트 높이에 맞게 (배경으로 흐름만 비교)
    let imn = 0, imx = 1;
    if (IX) { const iv = IX.slice(Math.max(s0, j0), Math.min(s1, j1) + 1).filter(v => v != null); if (iv.length) { imn = Math.min(...iv); imx = Math.max(...iv); const ip = (imx - imn) * 0.12 || imx * 0.02 || 1; imn -= ip; imx += ip; } }
    if (!hasP) return { mn: lo, mx: hi, step: 0, imn, imx };
    const raw = (hi - lo) / 3, p10 = 10 ** Math.floor(Math.log10(raw)), f = raw / p10;
    const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p10;
    return { mn: Math.floor(lo / step) * step, mx: Math.ceil(hi / step) * step, step, imn, imx };
  };
  let sc = scaleOf(i0, i1);
  const L = hasP ? Math.max(56, String(fmt(Math.max(...PR.slice(s0)) * 1.3)).length * 7.2 + 14) : 0;   // 왼쪽 가격 칸: 전체 기간 최고가 기준으로 고정 (분기를 바꿔도 폭이 같게)
  const BW = Math.max(300, box.clientWidth), H = BW < 600 ? 306 : 326, T = 104, B = 30, P = 10;   // 위쪽에 단계 글자 + 예측 구간 띠 자리
  const VW = BW - L;                                                     // 스크롤 칸의 보이는 폭
  // 거래일당 픽셀: 어느 분기를 골라도 같은 축척 (가장 긴 분기 구간이 한 화면에 들어가게) → 넘겨도 위치가 어긋나지 않음
  const WIN = Math.max(...list.map(o => Math.min(nearest(o.actual), DATES.length - 1) - nearest(o.ours) + 20));
  const pp = (VW - 2 * P) / Math.max(1, WIN);
  const W = Math.round((s1 - s0) * pp + 2 * P);
  const x = i => P + (i - s0) * pp;
  const col = dr.pR ? 'var(--up)' : 'var(--down)';  // 구간 색은 매출 예측 방향 기준
  const vKey = s.code + q.label; let vAnim = vAnimKey !== vKey; vAnimKey = vKey;
  const steps = [[a, '노스트라 예측', '', 'var(--marker)']];
  // 잠정실적: 수치가 있을 때만 ② 표시 (지금 백엔드에는 잠정실적 수치가 없어 표시 안 함, 12-07 사용자 결정)
  if (c != null && c > a && c < b && (q.pRev != null || q.pOp != null)) steps.push([c, '잠정실적 발표', '', 'var(--paper)']);
  steps.push([b, '실제 실적 발표', '', 'var(--ink)']);
  // 글자 위치: 각 표시 위 가운데에 두되, 서로 겹치면 옆으로 밀어서 맞춤
  const lw = steps.map(([, t1]) => t1.replace(/ /g, '').length * 13 + (t1.split(' ').length - 1) * 4), gapL = 8;
  const cx = steps.map(([i], n) => Math.max(lw[n] / 2, Math.min(W - lw[n] / 2, x(i))));
  // 겹치면 두 글자를 반씩 양쪽으로 벌림 (한쪽만 멀리 밀리지 않게)
  for (let k = 0; k < 8; k++) for (let n = 1; n < cx.length; n++) { const ov = cx[n - 1] + lw[n - 1] / 2 + gapL + lw[n] / 2 - cx[n]; if (ov > 0) { cx[n - 1] -= ov / 2; cx[n] += ov / 2; } }
  // 가격 눈금이 바뀌면 다시 그리는 부분 (가로 위치는 그대로)
  const paint = ({ mn, mx, step, imn, imx }) => {
    const y = v => T + (1 - (v - mn) / (mx - mn)) * (H - T - B);
    const yI = v => T + (1 - (v - imn) / (imx - imn)) * (H - T - B);
    let axis = '', g = '';
    if (hasP) for (let v = mn; v <= mx + step / 2; v += step) { const yy = y(v).toFixed(1); axis += `<text x="${L - 8}" y="${+yy + 4}" class="ax" text-anchor="end">${fmt(v)}</text>`; g += `<line x1="0" x2="${W}" y1="${yy}" y2="${yy}" stroke="var(--pencil-soft)"/>`; }
    // 다른 분기는 배경 없이 분기 이름만 (고른 분기만 색칠)
    list.forEach(o => { if (o === q) return; const oa = nearest(o.ours), ob = Math.min(nearest(o.actual), DATES.length - 1); g += `<text x="${((x(oa) + x(ob)) / 2).toFixed(1)}" y="${T + 16}" class="ax" text-anchor="middle">${o.label}</text>`; });
    g += `<rect x="${x(a).toFixed(1)}" y="${T}" width="${(x(b) - x(a)).toFixed(1)}" height="${H - T - B}" fill="var(--marker-soft)"/>`;   // 고른 분기 구간: 노스트라 초록
    // 배경 지수: 옅은 면 + 얇은 선 (주가보다 뒤에)
    if (IX) {
      let di = '', first = null, lastI = null;
      for (let i = s0; i <= s1; i++) { const v = IX[i]; if (v == null) continue; const yy = clamp(yI(v), T - 20, H - B + 20); di += (first == null ? 'M' : 'L') + x(i).toFixed(1) + ' ' + yy.toFixed(1); if (first == null) first = i; lastI = i; }
      if (first != null) g += `<path d="${di}L${x(lastI).toFixed(1)} ${H - B}L${x(first).toFixed(1)} ${H - B}Z" fill="var(--idx)" opacity=".06"/><path d="${di}" fill="none" stroke="var(--idx)" stroke-width="1.2" opacity=".4"/>`;
    }
    let d = ''; for (let i = s0; i <= s1; i++) d += (i === s0 ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(PR[i]).toFixed(1);
    let dIn = ''; for (let i = a; i <= b; i++) dIn += (i === a ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(PR[i]).toFixed(1);
    g += `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="round"/><path d="${dIn}" pathLength="1"${vAnim ? ' class="drawln"' : ''} fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linejoin="round"/>`;
    vAnim = false;
    const dots = [];
    steps.forEach(([i, t1, t2, fill], n) => {
      const xi = x(i), yi = y(PR[i]), tx = cx[n];
      // 예측(①·초록 점)과 실제 발표(③·검정 점)는 마우스를 올리거나 누르면 수치가 나옴
      const k = n === 0 ? 'pred' : n === steps.length - 1 ? 'act' : '';
      g += `<line x1="${xi.toFixed(1)}" x2="${xi.toFixed(1)}" y1="${t2 ? 82 : 64}" y2="${(yi - 8).toFixed(1)}" stroke="var(--ink-3)" stroke-dasharray="3 3"/>
        <g${k ? ` class="vf-hot" data-k="${k}" tabindex="0" role="button" aria-label="${t1} 수치 보기"` : ''}>${k ? `<rect x="${(Math.min(xi, tx - lw[n] / 2) - 6).toFixed(1)}" y="0" width="${(Math.max(xi, tx + lw[n] / 2) - Math.min(xi, tx - lw[n] / 2) + 12).toFixed(1)}" height="62" fill="transparent"/>` : ''}
        <circle cx="${xi.toFixed(1)}" cy="12" r="10" fill="var(--ink)"/><text x="${xi.toFixed(1)}" y="16.5" text-anchor="middle" font-size="12" font-weight="700" fill="var(--paper)">${n + 1}</text>
        <text class="${k ? 'vf-hl' : ''}" x="${tx.toFixed(1)}" y="38" text-anchor="middle" font-size="13" font-weight="700" fill="var(--ink)">${t1}</text>
        <text x="${tx.toFixed(1)}" y="55" text-anchor="middle" font-size="12" fill="var(--ink-2)">${md(DATES[i])}</text></g>`;
      // 점은 맨 위에 따로 (선·글자에 가리지 않게)
      dots.push(k ? `<g class="vf-hot vf-dot ${k}" data-k="${k}"><circle class="vf-ring" cx="${xi.toFixed(1)}" cy="${yi.toFixed(1)}" r="8"/><circle class="vf-ring r2" cx="${xi.toFixed(1)}" cy="${yi.toFixed(1)}" r="8"/><circle class="vf-core" cx="${xi.toFixed(1)}" cy="${yi.toFixed(1)}" r="8" fill="${fill}"/><circle cx="${xi.toFixed(1)}" cy="${yi.toFixed(1)}" r="18" fill="transparent"/></g>`
        : `<circle cx="${xi.toFixed(1)}" cy="${yi.toFixed(1)}" r="6" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>`);
    });
    // 고른 분기 구간 위 띠: 노스트라가 무엇을 예측했는지 글로 (점선 위에 덮도록 바탕을 깔고 그림)
    { const xa = x(a), xb = x(b), tw = bandW(dr);
      g += `<rect x="${((xa + xb) / 2 - tw / 2 - 6).toFixed(1)}" y="${T - 26}" width="${(tw + 12).toFixed(1)}" height="22" fill="var(--paper)"/><text x="${((xa + xb) / 2).toFixed(1)}" y="${T - 11}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">노스트라 예측 구간 · ${bandDir('매출', dr.pR)} · ${bandDir('영업이익', dr.pO)}</text>`; }
    // 아래 날짜: 달이 바뀌는 곳마다 (너무 붙으면 건너뜀)
    let lastX = -1e9;
    for (let i = s0 + 1; i <= s1; i++) { if (DATES[i].getMonth() === DATES[i - 1].getMonth()) continue; const xi = x(i); if (xi - lastX < 64 || xi > W - 24) continue; lastX = xi; g += `<line x1="${xi.toFixed(1)}" x2="${xi.toFixed(1)}" y1="${H - B}" y2="${H - B + 4}" stroke="var(--pencil)"/><text x="${xi.toFixed(1)}" y="${H - 8}" class="ax" text-anchor="middle">${ym(DATES[i])}</text>`; }
    g += dots.join('');
    const ax = box.querySelector('.vf-axis'), ch = box.querySelector('.vf-chart');
    if (ax) ax.innerHTML = axis; ch.innerHTML = g;
  };
  const sc0 = box.querySelector('.vf-scroll'), prevLeft = sc0 ? sc0.scrollLeft : null, sameStock = box.dataset.code === s.code;
  box.dataset.code = s.code;
  box.innerHTML = `<div class="vf-wrap"><div class="tip vf-tip" data-k="pred" role="tooltip"></div><div class="tip vf-tip" data-k="act" role="tooltip"></div>${hasP ? `<svg class="vf-axis" width="${L}" height="${H}" viewBox="0 0 ${L} ${H}" aria-hidden="true"></svg>` : ''}<div class="vf-scroll" tabindex="0" aria-label="좌우로 밀어서 다른 기간 보기"><svg class="vf-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${q.label}: ${md(DATES[a])} 노스트라 예측, ${md(DATES[b])} 실제 실적 발표"></svg></div></div>`;
  const scr = box.querySelector('.vf-scroll'), target = Math.max(0, x((i0 + i1) / 2) - VW / 2);   // 고른 분기를 가운데로
  // 스크롤하면 보이는 구간에 맞춰 가격 눈금을 다시 잡음
  const visScale = () => { const j0 = s0 + Math.floor((scr.scrollLeft - P) / pp), j1 = s0 + Math.ceil((scr.scrollLeft + VW - P) / pp); return scaleOf(j0, j1); };
  const same = (u, v) => u.mn === v.mn && u.mx === v.mx && u.step === v.step && Math.abs(u.imn - v.imn) < 1e-6 && Math.abs(u.imx - v.imx) < 1e-6;
  let rT = 0;
  scr.addEventListener('scroll', () => { clearTimeout(rT); rT = setTimeout(() => {
    const n = visScale(); if (!same(n, sc)) { sc = n; paint(sc); }
    // 넘겨서 다른 분기 구간이 화면 가운데에 오면 그 분기로 바꿈 (아래 적중 결과·위 버튼도 함께)
    if (Date.now() < vfLock) return;
    const ic = s0 + (scr.scrollLeft + VW / 2 - P) / pp;
    const k = list.findIndex(o => nearest(o.ours) - 5 <= ic && ic <= Math.min(nearest(o.actual), DATES.length - 1) + 5);
    if (k >= 0 && list[k] !== q) setVq(s, k, true);
  }, 120); }, { passive: true });
  // 고른 분기가 화면에 오도록 스크롤 (같은 종목에서 분기만 바꾸면 부드럽게 이동)
  if (opt.recenter) { scr.scrollLeft = target; sc = visScale(); paint(sc); vfLock = Date.now() + 400; }
  else if (opt.keep && prevLeft != null) { scr.scrollLeft = prevLeft; sc = visScale(); paint(sc); }
  else if (sameStock && prevLeft != null) { scr.scrollLeft = prevLeft; sc = visScale(); paint(sc); vfLock = Date.now() + 1200; requestAnimationFrame(() => scr.scrollTo({ left: target, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })); }
  else { scr.scrollLeft = target; paint(sc); }
  const sc_ = scr;
  // 마우스로 끌어서 좌우 이동
  let dragX = null, dragL = 0, downK = null, downX = 0;
  sc_.addEventListener('pointerdown', e => { downK = e.target.closest?.('.vf-hot')?.dataset.k || null; downX = e.clientX; if (e.pointerType !== 'mouse') return; dragX = e.clientX; dragL = sc_.scrollLeft; sc_.classList.add('dragging'); sc_.setPointerCapture(e.pointerId); });
  sc_.addEventListener('pointermove', e => { if (dragX != null) sc_.scrollLeft = dragL - (e.clientX - dragX); });
  const end = () => { dragX = null; sc_.classList.remove('dragging'); };
  sc_.addEventListener('pointerup', e => { const k = downK; downK = null; end(); if (k && Math.abs(e.clientX - downX) < 5) pinTip(k, e); });
  sc_.addEventListener('pointercancel', end);
  // 초록 구간에 마우스를 올리면 예측(방향+예측치)과 실제 실적을 한 번에 보여 줌
  const tips = { pred: box.querySelector('.vf-tip[data-k="pred"]'), act: box.querySelector('.vf-tip[data-k="act"]') };
  const relp = (v, prev) => prev > 0 && v != null ? (v / prev - 1) * 100 : null;
  const tr = (name, up, v, amt) => `<div class="vt-r"><span class="vt-k">${name}</span><b class="${up ? 'up' : 'down'}">${up ? '▲ 증가' : '▼ 감소'}</b><span>${v == null ? '' : pct(v)}</span><b>${eok(amt)}</b></div>`;
  const TIP = {
    pred: `<div class="vt-h">노스트라 예측 <small>${md(DATES[a])} · ${q.label}</small></div>${tr('매출', dr.pR, relp(q.fRev, q.prevRev), q.fRev)}${tr('영업이익', dr.pO, relp(q.fOp, q.prevOp), q.fOp)}`,
    act: `<div class="vt-h">실제 실적 <small>${md(DATES[b])} 발표</small></div>${tr('매출', dr.aR, relp(q.rev, q.prevRev), q.rev)}${tr('영업이익', dr.aO, relp(q.op, q.prevOp), q.op)}`
  };
  tips.pred.innerHTML = TIP.pred; tips.act.innerHTML = TIP.act;
  // 예측·실제 툴팁이 따로 있어서 둘 다 동시에 고정할 수 있음
  const pinned = new Set();
  const place = (k, cx_, cy_) => {
    const tip = tips[k], th = tip.offsetHeight, tw = tip.offsetWidth, L_ = cx_ - 16 - tw, R_ = cx_ + 16;
    const top_ = Math.max(8, Math.min(cy_ - th / 2, innerHeight - th - 8));
    // 예측(초록 점)은 왼쪽 → 차트를 가리지 않음
    if (k === 'pred') { tip.style.left = (L_ >= 8 ? L_ : R_) + 'px'; tip.style.top = top_ + 'px'; return; }
    // 실제(검정 점)는 오른쪽, 자리가 없으면 차트 아래로 (가격선을 덮지 않게)
    if (R_ + tw <= innerWidth - 8) { tip.style.left = R_ + 'px'; tip.style.top = top_ + 'px'; return; }
    const cb = sc_.getBoundingClientRect().bottom;
    tip.style.left = Math.max(8, Math.min(cx_ - tw + 24, innerWidth - tw - 8)) + 'px'; tip.style.top = (cb + 4) + 'px';
  };
  const mark = () => sc_.querySelectorAll('.vf-hot').forEach(h => h.classList.toggle('on', tips[h.dataset.k]?.style.display === 'block'));
  const show = (k, ex, ey) => { tips[k].style.display = 'block'; place(k, ex, ey); mark(); };
  const hide = k => { tips[k].style.display = 'none'; tips[k].classList.remove('pinned'); mark(); };
  const hideAll = () => { pinned.clear(); hide('pred'); hide('act'); };
  const dotAt = k => { const d = sc_.querySelector(`.vf-dot[data-k="${k}"] .vf-core`)?.getBoundingClientRect(); return d ? [k === 'pred' ? d.left : d.right, d.top + d.height / 2] : null; };
  // 누르면 그 자리에 고정 (다시 누르면 그것만 닫힘, 바깥을 누르면 모두 닫힘)
  const pinTip = (k, e) => { if (pinned.has(k)) { pinned.delete(k); hide(k); return; } pinned.add(k); const p = dotAt(k) || [e.clientX, e.clientY]; show(k, p[0], p[1]); tips[k].classList.add('pinned'); };
  sc_.addEventListener('pointermove', e => {
    const k = dragX != null ? null : e.target.closest?.('.vf-hot')?.dataset.k;
    ['pred', 'act'].forEach(t => { if (!pinned.has(t) && t !== k) hide(t); });
    if (k && !pinned.has(k)) show(k, e.clientX, e.clientY);
  });
  sc_.addEventListener('pointerleave', () => ['pred', 'act'].forEach(t => { if (!pinned.has(t)) hide(t); }));
  sc_.addEventListener('keydown', e => { const k = e.target.closest?.('.vf-hot')?.dataset.k; if (k && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const r = e.target.getBoundingClientRect(); pinTip(k, { clientX: r.right, clientY: r.top }); } });
  vfOutside = e => { if (pinned.size && !sc_.contains(e.target)) hideAll(); };
  sc_.addEventListener('scroll', () => { if (pinned.size) hideAll(); }, { passive: true });
  document.getElementById('verifyResult').innerHTML = '';
}

function drawPrice(s){
  const box = document.getElementById('priceChart'); if (!box) return;
  if (!s.prices) { box.innerHTML = `<p class="note">${s._noSeries ? '주가 정보를 받지 못해서 이 차트는 비워 둘게요. 백엔드가 켜져 있으면 주가가 함께 나와요.' : '주가를 불러오는 중이에요.'}</p>`; return; }
  const W = Math.max(300, box.clientWidth), H = W < 600 ? 240 : 320, L = 4, R = 60, T = 22, B = 30;
  const N = Math.min(DATES.length, { '6M': 126, '1Y': 252, '3Y': 756, 'ALL': 1000 }[state.range]);
  const i0 = DATES.length - N, i1 = DATES.length - 1;
  const vals = s.prices.slice(i0); let mn = Math.min(...vals), mx = Math.max(...vals); const pd = (mx - mn) * 0.08; mn -= pd; mx += pd;
  const x = i => L + (i - i0) / (N - 1) * (W - L - R), y = v => T + (1 - (v - mn) / (mx - mn)) * (H - T - B);
  let path = ''; for (let i = i0; i <= i1; i++) path += (i === i0 ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(s.prices[i]).toFixed(1);
  let grid = '';
  for (let k = 0; k <= 3; k++) { const v = mn + (mx - mn) * k / 3, yy = y(v).toFixed(1); grid += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--pencil-soft)"/><text x="${W - R + 8}" y="${+yy + 4}" class="ax">${fmt(v)}</text>`; }
  const ticks = W < 600 ? 3 : 5;
  for (let k = 0; k <= ticks; k++) { const i = Math.round(i0 + (N - 1) * k / ticks); grid += `<text x="${x(i).toFixed(1)}" y="${H - 8}" class="ax" text-anchor="${k === 0 ? 'start' : k === ticks ? 'end' : 'middle'}">${ym(DATES[i])}</text>`; }
  let bands = '', marks = ''; const ev = {};
  const addEv = (i, t) => (ev[i] = ev[i] || []).push(t);
  s.qs.forEach(q => {
    if (!q.reported) return;
    const a = nearest(q.ours), b = nearest(q.actual);
    if (b < i0 || a > i1) return;
    const xa = x(Math.max(a, i0)), xb = x(Math.min(b, i1)), w = Math.max(1, xb - xa);
    bands += `<rect x="${xa.toFixed(1)}" y="${T}" width="${w.toFixed(1)}" height="${H - T - B}" fill="${q.dirUp ? 'var(--up)' : 'var(--down)'}" opacity="${(0.08 + 0.22 * q.conf).toFixed(2)}"/>`;
    if (b <= i1) { marks += `<circle cx="${x(b).toFixed(1)}" cy="${y(s.prices[b]).toFixed(1)}" r="5.5" fill="var(--ink)" stroke="var(--paper)" stroke-width="1.5"/>`; addEv(b, `${q.label} 실제 실적 발표`); }
    if (q.prelim && (q.pRev != null || q.pOp != null)) { const c = nearest(q.prelim);   // 잠정실적은 수치가 있을 때만
      if (c >= i0 && c <= i1) { marks += `<circle cx="${x(c).toFixed(1)}" cy="${y(s.prices[c]).toFixed(1)}" r="5.5" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.5"/>`; addEv(c, `${q.label} 잠정실적 발표`); } }
    if (a >= i0) { marks += `<rect x="${(x(a) - 5).toFixed(1)}" y="${(y(s.prices[a]) - 5).toFixed(1)}" width="10" height="10" rx="1.5" fill="var(--marker)" stroke="var(--ink)" stroke-width="1.5"/>`; addEv(a, `${q.label} 노스트라 예측 공개: 매출 ${q.dirUp ? '증가' : '감소'}`); }
  });
  box.innerHTML = `<div class="tip"></div><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.name)} 주가와 예측이 채운 구간">${grid}${bands}<path d="${path}" fill="none" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="round"/>${marks}<line class="xh" y1="${T}" y2="${H - B}" stroke="var(--ink-3)" stroke-dasharray="3 3" visibility="hidden"/><circle class="xd" r="4" fill="var(--ink)" visibility="hidden"/></svg>`;
  bindHover(box, W, px => clamp(Math.round(i0 + (px - L) / (W - L - R) * (N - 1)), i0, i1), i => {
    const near = []; for (let k = i - 2; k <= i + 2; k++) if (ev[k]) near.push(...ev[k]);
    return { x: x(i), y: y(s.prices[i]), html: `<b>${DATES[i].getFullYear()}년 ${md(DATES[i])}</b><br>${fmt(s.prices[i])}원${near.map(t => `<br><span class="ev">${t}</span>`).join('')}` };
  });
}

/* ============================================================
   4. 대체데이터 상세
   ============================================================ */
function AltDetail(s, id){
  const a = s.alts.find(x => x.id === id) || s.alts[0];
  const html = `
  <div class="wrap page">
    <a class="back" href="#stock-${s.code}">${ICON.back}${esc(s.name)}</a>
    <div class="list-grid alt-layout">
      <!-- 왼쪽: 제목 + 대체데이터 목록 (전체 종목 화면처럼 고정), 오른쪽 차트 박스는 제목 높이에서 시작 -->
      <aside class="lside">
        <h1 class="list-title">${esc(s.name)} 대체데이터</h1>
        <nav class="sectors alt-list" aria-label="${esc(s.name)} 대체데이터 목록">${[...s.alts].sort((x, y) => (y.hit ?? -1) - (x.hit ?? -1)).map(x => `<button class="${x === a ? 'on' : ''}" data-act="go" data-v="#stock-${s.code}-alt-${x.id}" aria-current="${x === a ? 'page' : 'false'}" title="${esc(x.name)}"><span class="altnm">${esc(x.name)}</span><small>${x.hit == null ? '' : `${x.hit}%`}</small></button>`).join('')}</nav>
      </aside>
      <section class="panel">
        <!-- 차트 위: 지금 고른 대체데이터 설명 -->
        <div class="alt-info">
          <h2>${esc(a.name)}</h2>
          <dl class="alt-facts">
            <div><dt>출처</dt><dd>${esc(a.src)}</dd></div>
            <div><dt>단위</dt><dd>분기별, 작년 같은 분기 대비</dd></div>
            <div><dt class="dt-help">적중률<span class="help" tabindex="0" aria-label="적중률 설명">?<span class="tipbox tip-alt" role="tooltip">이 지표로 매출 증가율이 늘지·줄지를 <em>맞힌 비율</em></span></span></dt><dd>${a.hit == null ? '-' : a.hit + '%'}</dd></div>
            <div><dt>오차</dt><dd>${a.err == null ? '-' : a.err.toFixed(1) + '%p'}</dd></div>
          </dl>
        </div>
        <div class="panel-head">
          <div class="radios" role="group" aria-label="함께 볼 실적 (여러 개 선택 가능)">
            ${[['rev', '매출'], ['op', '영업이익']].map(([k, l]) => `<label><input type="checkbox" name="altShow" value="${k}" ${state.altShow[k] ? 'checked' : ''}>${l}</label>`).join('')}
          </div>
          <div class="seg" role="group" aria-label="기간">${['1Y', '3Y', '5Y', 'ALL'].map(r => `<button class="${state.altRange === r ? 'on' : ''}" data-act="altRange" data-v="${r}" aria-pressed="${state.altRange === r}">${r}</button>`).join('')}</div>
        </div>
        <div class="legend">
          <span><i class="sw line" style="background:var(--alt)"></i>${esc(a.name)} (전년 대비)</span>
          ${state.altShow.rev ? `<span><i class="sw line" style="background:var(--ink)"></i>실제 매출 (전년 대비, 분기)</span>` : ''}
          ${state.altShow.op ? `<span><i class="sw line" style="background:none;border-top:2px dashed var(--ink-3);height:0"></i>실제 영업이익 (전년 대비, 분기)</span>` : ''}
        </div>
        <div class="chart" id="altChart"><div class="tip"></div></div>
      </section>
    </div>
  </div>`;
  const draw = () => drawAlt(s, a);
  return { html, title: `${a.name} | ${s.name}`, draw, after: draw };
}

function drawAlt(s, a){
  // 가로축 = 분기(2018년~), 주황 선 = 대체데이터 전년 대비 %, 검은 선 = 실제 매출 전년 대비 %, 회색 점선 = 영업이익 전년 대비 %
  const box = document.getElementById('altChart'); if (!box) return;
  const W = Math.max(300, box.clientWidth), H = W < 600 ? 240 : 320, L = 4, R = 52, T = 12, B = 30;
  const N = QS.length, n = Math.min(N, { '1Y': 4, '3Y': 12, '5Y': 20, 'ALL': N }[state.altRange] || 12), m0 = N - n;
  const keys = ['rev', 'op'].filter(k => state.altShow[k]);
  const comps = { rev: s.yoyQs, op: s.opYoyQs };
  const clip = v => v == null ? null : clamp(v, -150, 300);   // 너무 튀는 값은 차트 밖으로 나가지 않게
  const vis = [...a.series.slice(m0), ...keys.flatMap(k => comps[k].slice(m0))].map(clip).filter(v => v != null);
  vis.push(0);
  let mn = Math.min(...vis), mx = Math.max(...vis); const pd = (mx - mn) * 0.1 || 5; mn -= pd; mx += pd;
  const x = i => L + (i - m0) / Math.max(1, n - 1) * (W - L - R), y = v => T + (1 - (clip(v) - mn) / (mx - mn)) * (H - T - B);
  let g = '';
  // 예측 구간(아직 실적이 안 나온 다음 분기)은 배경을 다르게 칠하고 '예측' 표시
  const fi = QS.findIndex(q => q.label === s.next.label);
  if (fi >= m0 && fi < N) {
    const fx = fi > m0 ? x(fi - 1) : L;   // 마지막 실적 분기부터 예측 분기까지
    g += `<rect x="${fx.toFixed(1)}" y="${T}" width="${(W - R - fx).toFixed(1)}" height="${H - T - B}" fill="var(--marker-soft)" opacity=".55"/><line x1="${fx.toFixed(1)}" x2="${fx.toFixed(1)}" y1="${T}" y2="${H - B}" stroke="var(--pencil)" stroke-dasharray="3 3"/><text x="${((fx + W - R) / 2).toFixed(1)}" y="${T + 14}" class="ax" text-anchor="middle" style="font-weight:700;fill:var(--ink-2)">예측</text>`;
  }
  // 눈금은 10·20·50 같은 깔끔한 간격으로 (4~6줄)
  const step = (r => { const p = Math.pow(10, Math.floor(Math.log10(r))), m = r / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; })((mx - mn) / 6);
  for (let v = Math.ceil(mn / step) * step; v <= mx; v += step) { const yy = y(v).toFixed(1); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--pencil-soft)"/><text x="${W - R + 8}" y="${+yy + 4}" class="ax">${pct(v, 0)}</text>`; }
  g += `<line x1="${L}" x2="${W - R}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="var(--pencil)"/>`;
  const ticks = Math.min(n - 1, W < 600 ? 3 : 6);
  for (let k = 0; k <= ticks; k++) { const i = Math.round(m0 + (n - 1) * k / ticks); g += `<text x="${x(i).toFixed(1)}" y="${H - 8}" class="ax" text-anchor="${k === 0 ? 'start' : k === ticks ? 'end' : 'middle'}">${QS[i].label}</text>`; }
  const path = vals => { let d = '', pen = false; for (let i = m0; i < N; i++) { const v = vals[i]; if (v == null) { pen = false; continue; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; } return d; };
  const compSvg = keys.map(key => {
    const cp = []; for (let i = m0; i < N; i++) if (comps[key][i] != null) cp.push([x(i), y(comps[key][i])]);
    if (!cp.length) return '';
    return key === 'rev'
      ? `<path d="${path(comps.rev)}" fill="none" stroke="var(--ink)" stroke-width="2"/>` + cp.map(p => `<rect x="${(p[0] - 3.5).toFixed(1)}" y="${(p[1] - 3.5).toFixed(1)}" width="7" height="7" fill="var(--ink)"/>`).join('')
      : `<path d="${path(comps.op)}" fill="none" stroke="var(--ink-3)" stroke-width="2" stroke-dasharray="5 4"/>` + cp.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="var(--paper)" stroke="var(--ink-3)" stroke-width="2"/>`).join('')
        // 적자가 낀 분기: % 대신 0 선 위에 표시
        + (s.opTurnQs || []).map((t, i) => i < m0 || !t ? '' : `<g><title>${QS[i].label} 영업이익 ${t}</title><path d="M${(x(i) - 4.5).toFixed(1)} ${y(0).toFixed(1)}l4.5 -4.5 4.5 4.5 -4.5 4.5z" fill="${t === '흑자 전환' ? 'var(--up)' : 'var(--down)'}"/><text x="${x(i).toFixed(1)}" y="${(y(0) + (t === '흑자 전환' ? -10 : 18)).toFixed(1)}" class="ax" text-anchor="middle" style="font-size:11px">${t}</text></g>`).join('');
  }).join('');
  box.innerHTML = `<div class="tip"></div><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(a.name)}와 ${esc(s.name)} 실제 실적 비교">${g}${compSvg}<path d="${path(a.series)}" fill="none" stroke="var(--alt)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/><line class="xh" y1="${T}" y2="${H - B}" stroke="var(--ink-3)" stroke-dasharray="3 3" visibility="hidden"/><circle class="xd" r="4.5" fill="var(--alt)" stroke="var(--paper)" stroke-width="2" visibility="hidden"/></svg>`;
  bindHover(box, W, px => clamp(Math.round(m0 + (px - L) / (W - L - R) * Math.max(1, n - 1)), m0, N - 1), i => {
    const rows = keys.map(key => `<br>실제 ${key === 'rev' ? '매출' : '영업이익'} ${comps[key][i] == null ? '빈칸' : pct(comps[key][i])}`).join('');
    return { x: x(i), y: a.series[i] == null ? null : y(a.series[i]), html: `<b>${QS[i].y}년 ${QS[i].q}분기</b><br>${esc(a.name)} ${a.series[i] == null ? '빈칸' : pct(a.series[i])}${rows}` };
  });
}

function NotFound(){ return { html: `<div class="wrap page"><h1>이 칸은 비어 있어요</h1><p class="lead">주소가 바뀌었거나 없는 종목이에요.</p><a class="btn dark" href="#stocks">전체 종목 보기</a></div>` }; }

/* ============================================================
   이벤트
   ============================================================ */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t) { if (state.pop && !e.target.closest('.pop')) { state.pop = false; render(); } return; }
  if (t.tagName === 'TR' && e.target.closest('a')) return;
  const v = t.dataset.v, s = byCode(parse()[1]);
  switch (t.dataset.act) {
    case 'go': location.hash = v; break;
    case 'market': state.market = v; state.max = 100; swapStocks(); break;
    case 'sector': state.sector = v; state.max = 100; swapStocks(); break;
    case 'moreRows': state.max += 100; swapStocks(); break;
    case 'sort': state.sort = state.sort.k === v ? { k: v, d: -state.sort.d } : { k: v, d: -1 }; render(); break;
    case 'altSort': state.altSort = state.altSort.k === v ? { k: v, d: -state.altSort.d } : { k: v, d: v === 'err' ? 1 : -1 }; render(); break;
    case 'range': state.range = v; t.parentElement.querySelectorAll('button').forEach(b => { const on = b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); drawPrice(s); break;
    case 'metric': state.metric = v; render(); break;
    case 'altRange': state.altRange = v; render(); break;
    case 'fold3': { state.pvOpen = !state.pvOpen; document.getElementById('pvBody').hidden = !state.pvOpen; t.setAttribute('aria-expanded', state.pvOpen); t.querySelector('.fl').textContent = state.pvOpen ? '접기' : '펼치기'; if (state.pvOpen) { const l = vfAll(s); renderPV(s, l[Math.min(state.vq ?? 0, l.length - 1)]); } break; }
    case 'fold2': { state.q2Open = !state.q2Open; document.getElementById('q2Body').hidden = !state.q2Open; t.setAttribute('aria-expanded', state.q2Open); t.querySelector('.fl').textContent = state.q2Open ? '접기' : '펼치기'; if (state.q2Open) drawQuarter2(s); break; }
    case 'fold': { state.priceOpen = !state.priceOpen; const body = document.getElementById('priceBody'); body.hidden = !state.priceOpen; t.setAttribute('aria-expanded', state.priceOpen); t.querySelector('.fl').textContent = state.priceOpen ? '접기' : '펼치기'; if (state.priceOpen) drawPrice(s); break; }
    case 'vq': setVq(s, +v); break;
    case 'vqn': setVq(s, state.vq ?? 0, false, true); break;
    case 'favRow': { const f = store.get('fav', []); const on = !f.includes(v); store.set('fav', on ? [...f, v] : f.filter(c => c !== v)); render(); const hb = document.querySelector(`.heart-btn[data-v="${v}"]`); if (hb && on) hb.classList.add('heart-pop'); toast(on ? '관심 종목에 추가했어요' : '관심 종목에서 뺐어요'); break; }
    case 'fav': { const f = store.get('fav', []); const on = !f.includes(s.code); store.set('fav', on ? [...f, s.code] : f.filter(c => c !== s.code)); render(); if (on) document.querySelectorAll('[data-act="fav"]').forEach(b => b.classList.add('heart-pop')); toast(on ? '관심 종목에 추가했어요' : '관심 종목에서 뺐어요'); break; }
    case 'pop': state.pop = !state.pop; render(); break;
    case 'saveAlert': { const p = document.querySelector('.pop'); const val = {}; p.querySelectorAll('input').forEach(i => val[i.name] = i.checked); store.set('alert:' + s.code, val); state.pop = false; render(); toast('알림 설정을 저장했어요'); break; }
    case 'theme': {
      const root = document.documentElement;
      const nowDark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      root.dataset.theme = nowDark ? 'light' : 'dark'; store.set('theme', root.dataset.theme);
      t.setAttribute('aria-checked', String(!nowDark));
      current.draw && current.draw(); break;
    }
    case 'tsearch': { const tb = document.querySelector('.topbar'), on = !tb.classList.contains('sopen'); tb.classList.toggle('sopen', on); t.setAttribute('aria-expanded', on); if (on) document.getElementById('tq').focus(); break; }
    case 'jump': jumpTo(v); break;
    case 'todo': toast(`${v} 칸은 다음 단계에서 채울 예정이에요`); break;
  }
  placeGliders();
});
// 검증 분기 바꾸기: 버튼과 '직접 선택' 둘 다 여기로
function setVq(s, i, keep, next = false){
  state.vq = i; state.vqNext = next;
  document.querySelectorAll('.vf-tabs').forEach(t => { t.innerHTML = vfTabs(s); });
  placeGliders(); drawVerify(s, { keep });   // keep: 스크롤해서 바꾼 경우 → 차트 위치는 그대로
}
document.addEventListener('change', e => { if (e.target.matches('[data-idx-toggle]')) { state.showIdx = e.target.checked; document.querySelectorAll('[data-idx-toggle]').forEach(c => { c.checked = state.showIdx; }); const s = byCode(parse()[1]); if (s) drawVerify(s, { keep: true }); } });
document.addEventListener('change', e => { if (e.target.matches('[data-vy-pick]')) { const m = location.hash.match(/^#stock-(\w+)/), s = m && byCode(m[1]); if (s) { const yv = +e.target.value; if (hasNext(s) && s.next.y === yv) { setVq(s, state.vq ?? 0, false, true); return; } const i = vfAll(s).findIndex(q => q.y === yv); if (i >= 0) setVq(s, i); } return; } });
document.addEventListener('change', e => { if (e.target.matches('[data-vq-pick]')) { const m = location.hash.match(/^#stock-(\w+)/), s = m && byCode(m[1]); if (s) setVq(s, +e.target.value); return; } });
document.addEventListener('change', e => { if (e.target.name === 'altShow') { state.altShow = { ...state.altShow, [e.target.value]: e.target.checked }; render(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && state.pop) { state.pop = false; render(); } });


// 로고: 처음 열 때 형광 칸이 한 바퀴, 마우스를 올리고 있는 동안 계속 돌고, 떼면 지금 바퀴를 마치고 제자리에서 멈춤
(function(){
  const logo = document.querySelector('.logo'), mark = logo && logo.querySelector('.mark');
  if (!mark) return;
  let hover = false;
  mark.classList.add('run');
  mark.addEventListener('animationiteration', () => { if (!hover) mark.classList.remove('run'); });
  logo.addEventListener('mouseenter', () => { hover = true; mark.classList.add('run'); });
  logo.addEventListener('mouseleave', () => { hover = false; });
})();

// 상단바 검색창: 고르면 입력을 비우고, 모바일에서는 검색 줄을 닫음
(function(){
  const tq = document.getElementById('tq'), tb = document.querySelector('.topbar');
  if (!tq) return;
  bindSearch(tq, document.getElementById('tsuggest'), blurOnly => {
    if (!blurOnly) tq.value = '';
    tb.classList.remove('sopen'); document.querySelector('.tsearch-btn')?.setAttribute('aria-expanded', 'false');
  });
})();

// 저장해 둔 화면 밝기(라이트/다크)가 있으면 먼저 적용
(function(){ const t = store.get('theme', null); if (t) document.documentElement.dataset.theme = t;
  const dark = t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.querySelector('.theme-btn')?.setAttribute('aria-checked', String(dark)); })();
render();

/* ── 로그인 · 관심 종목 · 카톡 알림 (12-07) ─────────────────────────
   로그인: 백엔드 /api/auth/oauth(카카오·구글, 수퍼베이스 로그인)로 이동 → 돌아오면 주소 뒤 #access_token=… 을 읽어 이 브라우저에 보관
   관심 종목(하트): 로그인했으면 백엔드 /api/watchlist 에도 저장 (예측·실적 알림 켬)
   카톡 알림: /api/kakao/connect 로 카카오 동의(나에게 보내기) → 돌아오면 #kakao=connected. 시험 메시지·끊기는 '내 알림'에서 */
const AUTH_KEY = 'nostra:auth';
const auth = {
  get(){ try { return JSON.parse(localStorage.getItem(AUTH_KEY)); } catch { return null; } },
  set(v){ if (v) localStorage.setItem(AUTH_KEY, JSON.stringify(v)); else localStorage.removeItem(AUTH_KEY); paintAuth(); },
};
const AUTH_BACK = 'nostra:back';
let authNote = null;
(() => {
  const h = new URLSearchParams(location.hash.slice(1));
  const back = sessionStorage.getItem(AUTH_BACK) || '#home';
  // 주소 뒤 토큰을 지우고 원래 보던 화면으로 (첫 화면은 이미 그려졌으므로 다시 그림)
  const clean = () => { history.replaceState(null, '', location.pathname + location.search + back); sessionStorage.removeItem(AUTH_BACK); render(); };
  if (h.get('access_token')) {
    localStorage.setItem(AUTH_KEY, JSON.stringify({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_at: Date.now() + (+h.get('expires_in') || 3600) * 1000 }));
    clean(); authNote = { msg: '로그인했어요', sync: true };
  } else if (h.get('kakao')) {
    const ok = h.get('kakao') === 'connected';
    clean(); authNote = { msg: ok ? '카톡 알림이 연결됐어요. 카톡 \'나와의 채팅\'에서 확인 메시지를 봐 주세요' : '카톡 연결 실패: ' + (h.get('why') || '다시 시도해 주세요'), open: true };
  } else if (h.get('error_description') || h.get('error')) {
    clean(); authNote = { msg: '로그인 실패: ' + (h.get('error_description') || h.get('error')).replace(/\+/g, ' ') };
  }
})();
async function api(path, init = {}){
  let a = auth.get();
  if (!a) throw new Error('로그인이 필요해요');
  if (a.expires_at - Date.now() < 60_000) {
    const r = await fetch(API + '/api/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: a.refresh_token }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) { auth.set(null); throw new Error('로그인이 만료됐어요. 다시 로그인해 주세요'); }
    a = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + j.expires_in * 1000 };
    localStorage.setItem(AUTH_KEY, JSON.stringify(a));
  }
  const r = await fetch(API + path, { ...init, headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers, Authorization: 'Bearer ' + a.access_token } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) auth.set(null);
  if (!r.ok) throw new Error(j.error || '요청에 실패했어요');
  return j;
}
function paintAuth(){
  const box = document.querySelector('header .auth'); if (!box) return;
  box.querySelectorAll('[data-act="todo"],[data-act="login"],[data-act="me"]').forEach(b => b.remove());
  box.insertAdjacentHTML('beforeend', auth.get()
    ? `<button class="btn me" data-act="me">내 알림</button>`
    : `<button class="btn me" data-act="login">로그인</button><button class="btn dark" data-act="login">회원가입</button>`);
}
async function loginWith(provider){
  sessionStorage.setItem(AUTH_BACK, location.hash || '#home');
  try {
    const r = await fetch(`${API}/api/auth/oauth?provider=${provider}&redirect_to=${encodeURIComponent(location.origin + location.pathname)}`);
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    location.href = j.url;
  } catch (e) { toast(e.message || '로그인 주소를 받지 못했어요'); }
}
const watchBody = () => ({ alert_alt: true, alert_pred: true, alert_real: true });
/** 로그인 직후: 이 브라우저에 하트한 종목을 내 관심 종목(백엔드)에 올림 */
async function syncFav(){
  const f = store.get('fav', []);
  await Promise.all(f.map(c => api(`/api/watchlist/${c}`, { method: 'PUT', body: JSON.stringify(watchBody()) }).catch(() => null)));
}
function dlg(id, html){
  let d = document.getElementById(id);
  if (!d) { d = document.createElement('dialog'); d.id = id; d.className = 'me-dlg'; document.body.appendChild(d); d.addEventListener('click', e => { if (e.target === d) d.close(); }); }
  d.innerHTML = html; if (!d.open) d.showModal(); return d;
}
function openLogin(){
  dlg('loginDlg', `<div class="me-h"><b>노스트라 로그인</b><button class="me-x" data-act="dlgClose" aria-label="닫기">✕</button></div>
    <p class="me-p">관심 종목을 저장하고, 새 실적 예측·잠정실적·실제 실적이 나오면 카톡으로 받아 볼 수 있어요.</p>
    <div class="me-col"><button class="btn kakao" data-act="loginWith" data-v="kakao">카카오로 시작하기</button><button class="btn" data-act="loginWith" data-v="google">구글로 시작하기</button></div>`);
}
async function openMe(){
  const d = dlg('meDlg', `<div class="me-h"><b>내 알림</b><button class="me-x" data-act="dlgClose" aria-label="닫기">✕</button></div><p class="me-p">불러오는 중…</p>`);
  let k = null, w = [];
  try { [k, w] = await Promise.all([api('/api/kakao/status'), api('/api/watchlist').then(j => j.watchlist || [])]); }
  catch (e) { d.innerHTML = `<div class="me-h"><b>내 알림</b><button class="me-x" data-act="dlgClose" aria-label="닫기">✕</button></div><p class="me-p">${esc(e.message)}</p>`; return; }
  const when = t => t ? new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const kakao = !k.ready ? `<p class="me-p">카톡 알림은 백엔드 설정(카카오 키) 뒤에 켤 수 있어요.</p>`
    : !k.connected ? `<p class="me-p">카톡 '나와의 채팅'으로 관심 종목 소식을 보내 드려요. 카카오에서 <b>카카오톡 메시지 전송</b>에 동의해 주세요.</p><button class="btn kakao" data-act="kconnect">카톡 알림 연결</button>`
    : `<p class="me-p">${k.can_send ? '✅ 연결됨' : '⚠️ ' + esc(k.last_error || '다시 연결이 필요해요')} · ${when(k.connected_at)} 연결${k.last_sent_at ? ` · 마지막 보냄 ${when(k.last_sent_at)}` : ''}</p>
       <div class="me-row"><button class="btn" data-act="ktest">시험 메시지 보내기</button>${k.can_send ? '' : '<button class="btn kakao" data-act="kconnect">다시 연결</button>'}<button class="btn ghost" data-act="kdisc">연결 끊기</button></div>`;
  const rows = w.length ? w.map(x => `<li><a href="#stock-${x.stock_code}" data-act="dlgClose">${esc(x.companies?.name || x.stock_code)}</a>
      <label><input type="checkbox" data-act="wtoggle" data-v="${x.stock_code}" data-k="alert_pred" ${x.alert_pred ? 'checked' : ''}>예측</label>
      <label><input type="checkbox" data-act="wtoggle" data-v="${x.stock_code}" data-k="alert_real" ${x.alert_real ? 'checked' : ''}>실적</label>
      <button class="me-x" data-act="wdel" data-v="${x.stock_code}" aria-label="${esc(x.companies?.name || x.stock_code)} 빼기">✕</button></li>`).join('')
    : '<li class="me-empty">종목 화면에서 ♡를 누르면 여기에 담겨요</li>';
  d.innerHTML = `<div class="me-h"><b>내 알림</b><button class="me-x" data-act="dlgClose" aria-label="닫기">✕</button></div>
    <section class="me-sec"><h4>카카오톡 알림</h4>${kakao}</section>
    <section class="me-sec"><h4>관심 종목 ${w.length}개</h4><ul class="me-list">${rows}</ul></section>
    <p class="me-foot">알림은 평일 9:10 · 13:10 · 20:40에 새 소식을 모아 보내요. 데이터 신호 안내이며 투자 권유가 아니에요.</p>
    <button class="btn ghost" data-act="logout">로그아웃</button>`;
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const v = t.dataset.v;
  try {
    switch (t.dataset.act) {
      case 'login': openLogin(); break;
      case 'loginWith': loginWith(v); break;
      case 'me': openMe(); break;
      case 'dlgClose': t.closest('dialog')?.close(); break;
      case 'logout': await api('/api/auth/logout', { method: 'POST' }).catch(() => null); auth.set(null); document.getElementById('meDlg')?.close(); toast('로그아웃했어요'); break;
      case 'kconnect': { sessionStorage.setItem(AUTH_BACK, location.hash || '#home'); const j = await api('/api/kakao/connect?back=' + encodeURIComponent(location.origin + location.pathname)); location.href = j.url; break; }
      case 'ktest': t.disabled = true; await api('/api/kakao/test', { method: 'POST' }); toast('보냈어요. 카톡 \'나와의 채팅\'을 확인해 주세요'); openMe(); break;
      case 'kdisc': if (!confirm('카톡 알림 연결을 끊을까요? (카카오 메시지 동의도 철회돼요)')) break; await api('/api/kakao/connect', { method: 'DELETE' }); toast('카톡 알림 연결을 끊었어요'); openMe(); break;
      case 'wdel': await api(`/api/watchlist/${v}`, { method: 'DELETE' }); store.set('fav', store.get('fav', []).filter(c => c !== v)); openMe(); render(); break;
      case 'fav': case 'favRow': {
        // 기존 하트 처리(로컬 저장)가 끝난 뒤, 로그인했으면 백엔드에도 같은 상태로
        if (!auth.get()) break;
        const code = t.dataset.act === 'favRow' ? v : (location.hash.match(/^#stock-(\w+)/) || [])[1]; if (!code) break;
        setTimeout(() => { const on = store.get('fav', []).includes(code);
          api(`/api/watchlist/${code}`, on ? { method: 'PUT', body: JSON.stringify(watchBody()) } : { method: 'DELETE' })
            .then(() => on && toast('관심 종목 알림을 켰어요 · 카톡을 연결하면 카톡으로도 알려 드려요')).catch(err => toast(err.message)); }, 0);
        break;
      }
    }
  } catch (err) { toast(err.message || '요청에 실패했어요'); t.disabled = false; }
});
document.addEventListener('change', async e => {
  const t = e.target; if (t.dataset?.act !== 'wtoggle') return;
  try { await api(`/api/watchlist/${t.dataset.v}`, { method: 'PUT', body: JSON.stringify({ [t.dataset.k]: t.checked }) }); toast('알림 설정을 저장했어요'); }
  catch (err) { t.checked = !t.checked; toast(err.message); }
});
paintAuth();
if (authNote) setTimeout(async () => { toast(authNote.msg); if (authNote.sync) await syncFav(); if (authNote.open && auth.get()) openMe(); }, 600);
