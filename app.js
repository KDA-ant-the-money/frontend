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
                  매출 오차율, 시장, 매출이 늘어날 확률, 잠정실적까지 날수(rq), 정기보고서까지 날수(rq)]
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

// 주가 차트 날짜 격자: 2016-12-07부터 오늘까지 평일 (백엔드 일봉 10년치와 같은 범위)
const DATES = (() => { const a = [], start = new Date(2016, 11, 7); let d = new Date(TODAY); while (d >= start) { const w = d.getDay(); if (w !== 0 && w !== 6) a.unshift(new Date(d)); d = addDays(d, -1); } return a; })();
function nearest(date){ if (!date) return -1; if (date < DATES[0]) return -1; if (date > DATES[DATES.length - 1]) return Infinity; let lo = 0, hi = DATES.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (DATES[m] < date) lo = m + 1; else hi = m; } return lo; }
const FLAT = DATES.map(() => 1);   // 주가가 없을 때 차트 뼈대만 그리기 위한 평평한 선

const qInfo = s => { const y = +s.slice(0, 4), q = +s[5]; return { y, q, label: `${String(y).slice(2)}.${q}Q`, end: new Date(y, q * 3, 0) }; };
const QUARTERS = [...D.rq, D.fq].map(qInfo);
const QS = D.qs.map(qInfo);                       // 대체데이터 차트의 가로축 (분기)
const OFF = D.qs.indexOf(D.rq[0]);                // rq[0]이 qs에서 몇 번째인지
const fromEnd = (Q, days) => days == null ? null : addDays(Q.end, days);

const SRC = [[/ 값$/, '한국은행 생산자물가'], [/수출 단가$/, '관세청 수출입 (무게당 수출 금액)'], [/수출액$/, '관세청 수출입'], [/ (생산|출하)$/, '통계청 산업활동동향'], [/ 매출$/, '통계청 서비스업 동향'], [/./, '공공 통계']];

/* 대체데이터 하나로 매출 증가율을 맞혀 본 성적: 앞선 분기들로만 식을 세우고 다음 분기를 맞힘 (기존 화면과 같은 방법) */
function fit(yoy, v){
  const P = yoy.map((y, i) => [v[i], y]).filter(([a, b]) => a != null && b != null), E = [];
  for (let i = 8; i < P.length; i++) {
    const T = P.slice(0, i), mx = avg(T.map(t => t[0])), my = avg(T.map(t => t[1]));
    const sx = T.reduce((s, t) => s + (t[0] - mx) ** 2, 0), b = sx ? T.reduce((s, t) => s + (t[0] - mx) * (t[1] - my), 0) / sx : 0, h = my + b * (P[i][0] - mx);
    E.push([(h > 0) === (P[i][1] > 0), Math.abs(h - P[i][1])]);
  }
  return E.length < 8 ? { hit: null, err: null } : { hit: Math.round(E.filter(e => e[0]).length / E.length * 100), err: E.map(e => e[1]).sort((a, b) => a - b)[E.length >> 1] };
}

function buildStock(x){
  const [code, name, sector, yoy, sIdx, ra, rp, oa, op, conf, n, err, market, prob, first, rep] = x;
  const last = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return a[i]; return null; };
  const qs = D.rq.map((rq, i) => {
    const Q = QUARTERS[i], y = yoy[OFF + i];
    const prevRev = ra[i] != null && y != null && y > -100 ? ra[i] / (1 + y / 100) : (i >= 4 ? ra[i - 4] : null);
    const prevOp = i >= 4 ? oa[i - 4] : null;
    const q = {
      ...Q, reported: ra[i] != null,
      rev: ra[i], op: oa[i], fRev: rp[i], fOp: op[i], pRev: null, pOp: null,
      ours: new Date(D.asofs[i]), prelim: fromEnd(Q, first[i]), actual: fromEnd(Q, rep[i] ?? first[i]),
      conf: conf[i] == null ? 0.6 : clamp(Math.abs(conf[i]) / 100, 0.3, 0.97),
      _rev: ra[i], _op: oa[i], prevRev, prevOp,
    };
    q.ok = q.rev != null && q.op != null && q.fRev != null && q.fOp != null;
    q.dirUp = q.fRev != null && prevRev != null ? q.fRev >= prevRev : (y ?? 0) >= 0;
    return q;
  });
  // 다음 분기: 발표일은 작년 같은 분기에 걸린 날수로 짐작
  const NQ = QUARTERS[QUARTERS.length - 1], k = D.rq.length - 4;
  const next = { ...NQ, reported: false, ok: false, rev: null, op: null, fRev: n[0], fOp: n[4], pRev: null, pOp: null,
    ours: new Date(D.asof), prelim: fromEnd(NQ, first[k]), actual: fromEnd(NQ, rep[k] ?? first[k]), conf: 0.6, _rev: null, _op: null, prevRev: n[3], prevOp: oa[k] };
  next.dirUp = n[3] > 0 ? n[0] >= n[3] : true;
  qs.push(next);

  // 적중률: 예측이 작년 같은 분기보다 늘지 줄지를 맞힌 비율 / 오차율: 매출은 data.json 값, 영업이익은 매출 대비 오차
  const rh = [], oh = [], oe = [];
  qs.forEach(q => {
    if (!q.reported) return;
    if (q.fRev != null && q.prevRev != null) rh.push((q.fRev >= q.prevRev) === (q.rev >= q.prevRev));
    if (q.fOp != null && q.op != null) { if (q.prevOp != null) oh.push((q.fOp >= q.prevOp) === (q.op >= q.prevOp)); if (q.rev > 0) oe.push(Math.abs(q.fOp - q.op) / q.rev * 100); }
  });
  const rate = h => h.length ? h.filter(Boolean).length / h.length * 100 : null;
  const lastRev = last(ra), lastOp = last(oa);
  const s = {
    name, code, market, sector, price: null, chg: null, prices: null, qs, next,
    last: [...qs].reverse().find(q => q.reported) || next,
    errRev: err, errOp: avg(oe), hitRev: rate(rh), hitOp: rate(oh), prob,
    nextRevQoq: lastRev > 0 ? (n[0] / lastRev - 1) * 100 : null,
    nextOpQoq: lastOp > 0 && n[4] > 0 ? (n[4] / lastOp - 1) * 100 : null,
    // 직전 분기나 다음 분기가 적자면 비율 대신 말로 (기존 화면과 같은 규칙)
    nextOpTxt: lastOp == null || n[4] == null ? '' : lastOp > 0 ? (n[4] <= 0 ? '적자 전환' : '') : n[4] > 0 ? '흑자 전환' : '적자 지속',
    nextRevYoy: n[3] > 0 ? (n[0] / n[3] - 1) * 100 : null,   // 작년 같은 분기 대비 (계절 영향 제거)
    upcoming: next.prelim || next.actual,
    yoyQs: yoy,
    // 영업이익 전년 대비 %는 두 분기 모두 흑자일 때만. 어느 쪽이 적자면 %가 뜻이 없어서 말(흑자 전환·적자 전환·적자 지속)로
    opYoyQs: QS.map((_, j) => { const i = j - OFF; return i >= 4 && oa[i] > 0 && oa[i - 4] > 0 ? (oa[i] / oa[i - 4] - 1) * 100 : null; }),
    opTurnQs: QS.map((_, j) => { const i = j - OFF; if (i < 4 || oa[i] == null || oa[i - 4] == null || (oa[i] > 0 && oa[i - 4] > 0)) return null; return oa[i - 4] > 0 ? '적자 전환' : oa[i] > 0 ? '흑자 전환' : '적자 지속'; }),
    revQs: QS.map((_, j) => { const i = j - OFF; return i >= 0 && i < ra.length ? ra[i] : null; }),
  };
  s.alts = sIdx.map((si, j) => {
    const [aname, series] = D.s[si], f = fit(yoy, series), value = last(series);
    return { id: String(j + 1), name: aname, series, value, hit: f.hit, err: f.err, weight: null, src: SRC.find(r => r[0].test(aname))[1], cycle: '분기' };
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
  // 목록 '추이' 칸용: 백엔드 주가가 일봉이라 주마다 마지막 값만 (월요일에 바뀌는 주 번호)
  s.weekly = pts.filter((p, i) => i === pts.length - 1 || Math.floor((pts[i + 1][0] / DAY + 3) / 7) !== Math.floor((p[0] / DAY + 3) / 7)).map(p => p[1]);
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
const verdict = s => { const v = s.nextRevYoy; if (v == null) return ['-', '', '알 수 없을']; return v >= 3 ? ['개선', 'up', '늘어날'] : v > -3 ? ['유지', 'flat', '비슷할'] : ['부진', 'down', '줄어들']; };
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
const state = { market: '전체', sector: '전체', sort: { k: 'rev', d: -1 }, range: '6M', metric: 'rev', altSort: { k: 'hit', d: -1 }, altRange: '3Y', vq: null, priceOpen: false, q2Open: false, altShow: { rev: true, op: false }, max: 100, pop: false };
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
  document.getElementById('app').innerHTML = view.html;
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
  ['sec-verify', '노스트라 적중률', '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6"/><path d="M5.3 8.2 L7.2 10 L10.8 6"/></svg>'],
  ['sec-price', '주가와 예측 구간', '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12 L6 7 L9 9.5 L14 3.5"/><path d="M2 14 H14"/></svg>'],
  ['sec-quarter', '분기별 예측 오차율', '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14 V8 M8 14 V3 M13 14 V6"/></svg>'],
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
  const exHit = vfList(ex).reduce((n, q) => { const d = vfDir(ex, q); return n + (d.pR === d.aR) + (d.pO === d.aO); }, 0);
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
const prefix = (name, v) => [...v].every((ch, i) => { const n = name[i]; if (!n) return false; return /[ㄱ-ㅎ]/.test(ch) ? cho(n) === ch : n === ch; });
const findStocks = v => { v = v.trim(); if (!v) return []; return STOCKS.filter(s => prefix(s.name, v) || s.code.startsWith(v)).sort((a, b) => a.name.localeCompare(b.name, 'ko')).slice(0, 8); };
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
    <div class="list-head">
      <h1>전체 종목</h1>
    </div>
    <div class="list-grid">
      <aside class="lside">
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
            <th scope="col">추이</th>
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
              <td data-sp="${s.code}">${sparkCell(s)}</td>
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
  return { html, title: '전체 종목', after: () => { refreshQuotes(); refreshSparks(); } };
}

/* ============================================================
   3. 종목 상세
   ============================================================ */
function Detail(s){
  const fav = store.get('fav', []).includes(s.code);
  const alerts = store.get('alert:' + s.code, { alt: true, fc: true, act: false });
  const altKey = { hit: a => a.hit ?? -1, err: a => a.err ?? 999 }[state.altSort.k];
  const alts = [...s.alts].sort((a, b) => (altKey(a) - altKey(b)) * state.altSort.d);
  const sim = STOCKS.filter(x => x !== s && x.sector === s.sector && x.upcoming && x.upcoming > TODAY).sort((a, b) => a.upcoming - b.upcoming).slice(0, 5);  // 같은 업종만, 실적 발표 빠른 순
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
        </div>
        <div class="sum2-c">
          <div class="sum2-k"><b>적중률</b><small>최근 8개 분기, 방향을 맞힌 횟수</small></div>
          ${[['매출', s.hitRev], ['영업이익', s.hitOp]].map(([k, v]) => { const n = v == null ? 0 : Math.round(v / 100 * 8); return `<div class="m2"><span>${k}</span><span class="dots8" aria-label="8번 중 ${n}번">${Array.from({ length: 8 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><b>${v == null ? '-' : Math.round(v) + '%'}</b></div>`; }).join('')}
        </div>
        <div class="sum2-c">
          <div class="sum2-k"><b>오차율</b><small>예측과 실제의 차이, 짧을수록 정확</small></div>
          ${[['매출', s.errRev], ['영업이익', s.errOp]].map(([k, v]) => `<div class="m2"><span>${k}</span><span class="ebar" aria-hidden="true"><i class="${v != null && v <= 5 ? 'good' : ''}" style="width:${v == null ? 0 : Math.min(100, v / 20 * 100).toFixed(1)}%"></i></span><b>${v == null ? '-' : v.toFixed(1) + '%'}</b></div>`).join('')}
        </div>
      </div>
    </section>

    <div class="stack">
      <section class="panel" id="sec-verify" aria-labelledby="vf-title">
        <div class="panel-head">
          <div><h2 id="vf-title">노스트라 적중률</h2></div>
        </div>
        <div class="vf-tabs" role="group" aria-label="분기 선택" id="vfTabs">${vfTabs(s)}</div>
        <div class="vf-stage" tabindex="0" role="group" aria-label="분기 넘기기 (좌우로 쓸거나 방향키)">
          <button class="vf-arw prev" data-act="vqstep" data-v="1" aria-label="지난 분기 보기"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3 L5 8 L10 13"/></svg></button>
          <div class="chart" id="verifyChart"></div>
          <button class="vf-arw next" data-act="vqstep" data-v="-1" aria-label="다음 분기 보기"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3 L11 8 L6 13"/></svg></button>
        </div>
        <div class="vf-result" id="verifyResult"></div>
      </section>

      <section class="panel" id="sec-price">
        <div class="panel-head">
          <div><h2>노스트라 적중률</h2><p>노스트라 예측 발표일부터 실제 실적 발표일까지를 예측 방향 색으로 표시해요</p></div>
          <button class="fold" data-act="fold" aria-expanded="${state.priceOpen}" aria-controls="priceBody"><span class="fl">${state.priceOpen ? '접기' : '펼치기'}</span> <span class="chev" aria-hidden="true">▾</span></button>
        </div>
        <div id="priceBody" ${state.priceOpen ? '' : 'hidden'}>
        <div class="panel-head" style="justify-content:flex-end;margin-top:-4px">
          <div class="seg" role="group" aria-label="기간">${['6M', '1Y', '3Y', '5Y', 'ALL'].map(r => `<button class="${state.range === r ? 'on' : ''}" data-act="range" data-v="${r}" aria-pressed="${state.range === r}">${r}</button>`).join('')}</div>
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

      <section class="panel" id="sec-quarter">
        <div class="panel-head">
          <div><h2>분기 실적별 예측 오차율</h2></div>
        </div>
        <div class="legend">
          <span><i class="sw" style="background:var(--marker)"></i>노스트라 예측</span>
          <span><i class="sw" style="background:var(--ink-2)"></i>실제 실적</span>
          <span><i class="sw" style="border:1.5px dashed var(--ink-3)"></i>잠정실적</span>
        </div>
        <div id="qChart"></div>
      </section>

      <section class="panel" id="sec-quarter2">
        <div class="panel-head">
          <div><h2>분기 실적별 예측 오차율 <span class="alt-chip">차트로 보기</span></h2></div>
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
                <td>${a.hit == null ? '-' : a.hit + '%'}</td>
                <td>${a.err == null ? '-' : a.err.toFixed(1) + '%p'}</td>
                <td>${spark(a.series.slice(-12), a.value >= 0 ? 'var(--up)' : 'var(--down)', 72, 24)}</td>
              </tr>`).join('')}
            </tbody>
          </table></div>
        </section>

        <section class="panel" id="sec-sim">
          <div class="panel-head"><div><h2 class="h2-help">${esc(s.name)}${wa(s.name)} 비슷한 종목 Top 5<span class="help help-lg" tabindex="0" aria-label="비슷한 종목 선정 기준">?<span class="tipbox tip-left" role="tooltip"><b>어떻게 골랐나요?</b><span class="tiprow"><i>①</i>${esc(s.name)}${wa(s.name)} <em>같은 업종(${esc(s.sector)})</em> 종목 중에서</span><span class="tiprow"><i>②</i>아직 실적 발표 전인 종목만 골라</span><span class="tiprow"><i>③</i>실적 발표가 <em>가장 빨리 다가오는 순</em>으로 5개를 보여줘요.</span>곧 발표되는 같은 업종 종목의 결과를 보면, 이 종목 실적 흐름도 미리 가늠해 볼 수 있어요.</span></span></h2></div></div>
          <div class="tbl-wrap mini"><table class="tbl">
            <thead><tr><th scope="col">기업명</th><th scope="col">주가</th><th scope="col">오차율</th><th scope="col">예측일</th><th scope="col">실적 발표</th></tr></thead>
            <tbody>${sim.map(x => `
              <tr data-act="go" data-v="#stock-${x.code}">
                <td><a class="co" href="#stock-${x.code}">${logo(x)}<span><b>${esc(x.name)}</b></span></a></td>
                <td data-pp="${x.code}">${x.price == null ? '-' : fmt(x.price) + '원'}</td>
                <td>${x.errRev == null ? '-' : x.errRev.toFixed(1) + '%'}</td>
                <td>${x.next.ours.getMonth() + 1}/${x.next.ours.getDate()}</td>
                <td class="dday">D-${dday(x.upcoming)}</td>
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
  const err = (a, f) => Math.abs(a - f) / Math.abs(a) * 100;
  const opErr = q => Math.abs(q.op - q.fOp) / Math.abs(q.rev) * 100;   // 영업이익은 매출 대비 차이(%p)
  const revOf = q => q.reported ? q.rev : q.fRev, opOf = q => q.reported ? q.op : q.fOp;
  const mxL = nice(Math.max(...cols.map(revOf)) * 1.05), errs = past.map(q => (err(q.rev, q.fRev) + opErr(q)) / 2);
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
  const anim = qAnimKey !== s.code; qAnimKey = s.code;
  // 분기마다 '노스트라 예측' 막대와 '실제' 막대를 나란히 → 두 막대 높이가 비슷할수록 잘 맞힌 것
  // 다음 분기는 실제 자리가 아직 비어 있음(잠정실적이 있으면 점선으로)
  const past = s.qs.filter(q => q.ok).slice(-3), next = s.qs[s.qs.length - 1];
  const cols = next ? [...past, next] : past;
  const W = Math.max(300, box.clientWidth), n = cols.length, colW = W / n, narrow = colW < 130;
  const H = narrow ? 250 : 262, T = 46, B = 64, ch = H - T - B, base = T + ch;
  const gap = narrow ? 10 : 6, bw = Math.min(46, colW * (narrow ? 0.28 : 0.3));
  const err = (a, f) => Math.abs(a - f) / Math.abs(a) * 100;
  // 영업이익 오차는 매출 대비 차이(%p): 실제 이익이 0에 가까우면 % 오차가 수백 %로 튀어서 (상단 요약과 같은 기준)
  const errOf = (key, q, a, f) => key === 'op' ? Math.abs(a - f) / Math.abs(q.rev) * 100 : err(a, f);
  const v = x => narrow && Math.abs(x) < 10000 ? fmt(x) : eok(x);
  const nv = narrow ? ' style="font-size:10px"' : '';
  const row = (key, name) => {
    const K = key[0].toUpperCase() + key.slice(1);
    const A = q => q[key], F = q => q['f' + K], P = q => q['p' + K];
    const vals = cols.flatMap(q => [A(q) || 0, F(q) || 0, P(q) || 0]);
    const mx = Math.max(1, ...vals) * 1.08, mn = Math.min(0, ...vals) * 1.08;   // 적자면 0 선 아래로
    const y0 = T + ch * mx / (mx - mn);
    const y = val => y0 - ch * val / (mx - mn);
    // 막대: 위쪽 모서리만 둥글게, 바닥(기준선과 닿는 부분)은 직각
    const shape = (x, top) => { if (top > y0) return `M${x.toFixed(1)} ${y0.toFixed(1)}H${(x + bw).toFixed(1)}V${top.toFixed(1)}H${x.toFixed(1)}Z`; const h = y0 - top, r = Math.min(5, h / 2, bw / 2); return `M${x.toFixed(1)} ${y0.toFixed(1)}V${(top + r).toFixed(1)}Q${x.toFixed(1)} ${top.toFixed(1)} ${(x + r).toFixed(1)} ${top.toFixed(1)}H${(x + bw - r).toFixed(1)}Q${(x + bw).toFixed(1)} ${top.toFixed(1)} ${(x + bw).toFixed(1)} ${(top + r).toFixed(1)}V${y0.toFixed(1)}Z`; };
    const bar = (x, val, fill, extra, k, j) => `<path d="${shape(x, y(val))}" fill="${fill}"${extra}${anim ? ` class="grow" style="animation-delay:${k * 90 + j * 60}ms"` : ''}/>`;
    let o = '';
    if (next) {
      const x0 = (n - 1) * colW + 4;
      o += `<rect x="${x0}" y="2" width="${colW - 8}" height="${H - 4}" rx="12" fill="var(--marker-soft)"/>
        <rect x="${(x0 + colW / 2 - 4 - 38).toFixed(1)}" y="10" width="76" height="20" rx="10" fill="var(--marker)"/>
        <text x="${(x0 + colW / 2 - 4).toFixed(1)}" y="24" class="qtag" text-anchor="middle">${dday(next.actual) > 0 ? `발표 D-${dday(next.actual)}` : '다음 분기'}</text>`;
    }
    cols.forEach((q, k) => {
      const cx = k * colW + colW / 2, xf = cx - gap / 2 - bw, xa = cx + gap / 2;
      const f = F(q), a = q.reported ? A(q) : P(q);
      // 예측 막대(연두)
      o += bar(xf, f, 'var(--marker)', '', k, 0);
      o += `<text x="${(xf + bw / 2).toFixed(1)}" y="${(y(f) - 7).toFixed(1)}" class="qbv f" text-anchor="middle"${nv}>${v(f)}</text>`;
      // 실제 막대(진회색) 또는 잠정(점선)
      if (q.reported) o += bar(xa, a, 'var(--ink-2)', '', k, 1);
      else if (a != null) o += `<path d="${shape(xa, y(a))}" fill="var(--paper)" stroke="var(--ink-3)" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      else o += `<path d="${shape(xa, base - ch * 0.5)}" fill="none" stroke="var(--pencil)" stroke-width="1.5" stroke-dasharray="4 3"/><text x="${(xa + bw / 2).toFixed(1)}" y="${(base - ch * 0.25 + 5).toFixed(1)}" class="qbv" text-anchor="middle" fill="var(--ink-3)">?</text>`;
      if (a != null) o += `<text x="${(xa + bw / 2).toFixed(1)}" y="${(y(a) - 7).toFixed(1)}" class="qbv" text-anchor="middle"${nv}>${v(a)}</text>`;
      // 막대 이름, 분기, 오차 칩
      o += `<text x="${(xf + bw / 2).toFixed(1)}" y="${base + 15}" class="qbl" text-anchor="middle">예측</text>
        <text x="${(xa + bw / 2).toFixed(1)}" y="${base + 15}" class="qbl" text-anchor="middle">${q.reported || a == null ? '실제' : '잠정'}</text>
        <text x="${cx}" y="${base + 34}" class="ql" text-anchor="middle">${q.label}</text>`;
      if (q.reported) {
        const e = errOf(key, q, a, f), good = e <= (key === 'op' ? 1 : 5);
        // 둥근 칩 없이 글자만: 매출 5%·영업이익 1%p 이하는 진한 초록, 아니면 회색
        o += `<text x="${cx}" y="${base + 54}" class="qchip" text-anchor="middle" fill="${good ? 'var(--marker-ink)' : 'var(--ink-3)'}">오차 ${e.toFixed(1)}${key === 'op' ? '%p' : '%'}</text>`;
      }
    });
    // 기준선은 막대 위에 그려서 막대 바닥을 가로지르는 선이 앞에 보이게
    o += `<line x1="0" x2="${W}" y1="${y0.toFixed(1)}" y2="${y0.toFixed(1)}" stroke="var(--ink-3)" stroke-width="1.5"/>`;
    const avg = past.length ? past.reduce((t, q) => t + errOf(key, q, A(q), F(q)), 0) / past.length : null;
    return `<div class="qrow"><div class="qrow-h"><b>${name}</b><span>${avg == null ? '과거 예측이 없어 오차는 아직 계산하지 않아요' : `지난 ${past.length}개 분기 평균 오차 <em>${avg.toFixed(1)}${key === 'op' ? '%p' : '%'}</em>`}${key === 'op' && avg != null ? ' <small title="영업이익은 0에 가까울 때 % 오차가 크게 튀어서, 예측과 실제의 차이를 실제 매출로 나눈 값(%p)으로 봐요">매출 대비</small>' : ''}</span></div>
      <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.name)} ${name}: 분기마다 노스트라 예측과 실제 실적을 나란히 비교, 다음 분기는 예측만">${o}</svg></div>`;
  };
  box.innerHTML = row('rev', '매출') + row('op', '영업이익');
}

// ===== 예측 검증: 한 분기를 골라 '예측 발표 → 잠정실적 → 실제 실적' 순서를 주가 위에 직접 표시 (매출·영업이익 둘 다) =====
const vfAll = s => s.qs.filter(q => q.ok && q.prevRev != null && q.prevOp != null && nearest(q.ours) >= 8 && nearest(q.actual) < DATES.length).reverse();  // 검증 가능한 분기 전체, 최신이 맨 앞
const vfList = s => vfAll(s).slice(0, 4);   // 적중률은 최근 4분기 기준
const VF_FIXED = 3;                          // 탭에 고정으로 두는 최근 분기 수
/* state.vq는 분기 이름('26.3Q'). 목록이 바뀌어도 고른 분기가 유지되도록 번호 대신 이름으로 둡니다 */
const vfIdx = s => { const all = vfAll(s), i = all.findIndex(q => q.label === state.vq); return i < 0 ? 0 : i; };
const vfDir = (s, q) => ({ pR: q.fRev >= q.prevRev, aR: q.rev >= q.prevRev, pO: q.fOp >= q.prevOp, aO: q.op >= q.prevOp });
const word = up => up ? '증가' : '감소';
/* 축 눈금: 값이 딱 떨어지는 간격(1·2·2.5·5 ×10^k)을 골라, 종목 주가대에 맞는 단위가 나오게 함 */
function niceStep(span, want){
  const raw = span / Math.max(1, want), k = Math.pow(10, Math.floor(Math.log10(raw))), u = raw / k;
  return (u <= 1 ? 1 : u <= 2 ? 2 : u <= 2.5 ? 2.5 : u <= 5 ? 5 : 10) * k;
}
function vfRate(s){
  const list = vfList(s); let hit = 0;
  list.forEach(q => { const d = vfDir(s, q); hit += (d.pR === d.aR) + (d.pO === d.aO); });
  return `${Math.round(hit / (list.length * 2) * 100)}% <small>(${hit}/${list.length * 2})</small>`;
}
function vfTabs(s){
  const all = vfAll(s), i = vfIdx(s), cur = all[i];
  if (!cur) return '';
  const tab = (q, k) => { const d = vfDir(s, q), n = (d.pR === d.aR) + (d.pO === d.aO);
    return `<button class="vf-tab${k === i ? ' on' : ''}" data-act="vq" data-v="${q.label}" aria-pressed="${k === i}">${q.label}<span class="${n === 2 ? 'ok' : 'ng'}">${n}/2 적중</span></button>`; };
  /* 고정 탭 오른쪽에 연도·분기 드롭다운. 지금 보고 있는 분기를 늘 그대로 비춥니다 */
  const years = [...new Set(all.map(q => q.y))].sort((a, b) => b - a);
  const qsOf = y => all.filter(q => q.y === y).map(q => q.q).sort((a, b) => a - b);
  const sel = (key, label, opts) => `<label class="vf-sel"><span>${label}</span><span class="vf-selwrap"><select data-sel="${key}" aria-label="${label} 선택">${opts}</select></span></label>`;
  return `${all.slice(0, VF_FIXED).map(tab).join('')}
    <span class="vf-picker">
      ${sel('vqy', '연도', years.map(y => `<option value="${y}"${y === cur.y ? ' selected' : ''}>${y}년</option>`).join(''))}
      ${sel('vqq', '분기', qsOf(cur.y).map(n => `<option value="${n}"${n === cur.q ? ' selected' : ''}>${n}분기</option>`).join(''))}
    </span>`;
}
function vfRefresh(s){ const bar = document.getElementById('vfTabs'); if (bar) bar.innerHTML = vfTabs(s); placeGliders(); drawVerify(s); }   /* 탭을 다시 그리면 선택 표시(glider)도 다시 올려 둡니다 */
/* 한 칸 옮기기: d가 -1이면 더 최근 분기, +1이면 더 지난 분기 (목록이 최신순이라 방향이 반대) */
function vfStep(s, d){ const all = vfAll(s), i = vfIdx(s) + d; if (i < 0 || i >= all.length) return; state.vq = all[i].label; vfRefresh(s); }
function drawVerify(s){
  const box = document.getElementById('verifyChart'); if (!box) return;
  const all = vfAll(s), vi = vfIdx(s), q = all[vi];
  const arw = (sel, off) => { const b = document.querySelector(sel); if (b) b.disabled = vi + off < 0 || vi + off >= all.length; };
  arw('.vf-arw.prev', 1); arw('.vf-arw.next', -1);
  const stage = box.closest('.vf-stage');   // 넘기기 단추가 금액 축 글자를 가리지 않게
  if (!q) { box.innerHTML = '<p class="note">검증할 수 있는 지난 분기가 아직 없어요.</p>'; document.getElementById('verifyResult').innerHTML = ''; return; }
  const PR = s.prices || FLAT;
  const dr = vfDir(s, q);
  const a = nearest(q.ours), b = Math.min(nearest(q.actual), DATES.length - 1), c = q.prelim ? nearest(q.prelim) : null;
  const i0 = Math.max(0, a - 10), i1 = Math.min(DATES.length - 1, b + 10);
  const hasP = !!s.prices;                   // 주가를 못 받았으면 금액 축을 그리지 않음
  const W = Math.max(300, box.clientWidth), H = W < 600 ? 280 : 300, R = 8, T = 78, B = 30;
  const vals = PR.slice(i0, i1 + 1); let mn = Math.min(...vals), mx = Math.max(...vals); const pd = (mx - mn) * 0.12 || 1; mn -= pd; mx += pd;
  /* 눈금 간격의 배수로 위아래를 넓혀, 가로선이 딱 떨어지는 금액에 걸리게 함 */
  let step = 0, yTicks = [];
  if (hasP) {
    step = niceStep(mx - mn, W < 600 ? 3 : 4);
    mn = Math.floor(mn / step) * step; mx = Math.ceil(mx / step) * step;
    for (let v = mn; v <= mx + step / 2; v += step) yTicks.push(v);
  }
  /* 축 자리는 가장 긴 금액 글자에 맞춰 잡습니다. 좁은 화면에서 '190,000'이 잘리지 않게 */
  const L = hasP ? Math.min(90, Math.max(...yTicks.map(v => fmt(v).length)) * 7 + 24) : 8;
  const x = i => L + (i - i0) / (i1 - i0) * (W - L - R), y = v => T + (1 - (v - mn) / (mx - mn)) * (H - T - B);
  const col = dr.pR ? 'var(--up)' : 'var(--down)';  // 구간 색은 매출 예측 방향 기준
  /* 가로축 눈금: 달이 바뀌는 날. 좁으면 몇 달씩 건너뜁니다 */
  const months = []; for (let i = i0 + 1; i <= i1; i++) if (DATES[i].getMonth() !== DATES[i - 1].getMonth()) months.push(i);
  const mStride = Math.ceil(months.length / (W < 600 ? 3 : 6)) || 1;
  const mTicks = months.length >= 2 ? months.filter((_, n) => !(n % mStride)) : [];
  let g = '';
  if (hasP) {
    /* 단위는 맨 위 눈금에만 붙입니다. 따로 적으면 발표일 글자와 겹쳐요 */
    yTicks.forEach((v, n) => {
      const yy = y(v).toFixed(1);
      g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--pencil-soft)"/><text x="${L - 8}" y="${+yy + 4}" class="ax" text-anchor="end">${fmt(v)}${n === yTicks.length - 1 ? '원' : ''}</text>`;
    });
    mTicks.forEach(i => { const xi = x(i).toFixed(1); g += `<line x1="${xi}" x2="${xi}" y1="${T}" y2="${H - B}" stroke="var(--pencil-soft)"/>`; });
  }
  g += `<rect x="${x(a).toFixed(1)}" y="${T}" width="${(x(b) - x(a)).toFixed(1)}" height="${H - T - B}" fill="${col}" opacity="0.1"/>`;
  let d = ''; for (let i = i0; i <= i1; i++) d += (i === i0 ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(PR[i]).toFixed(1);
  let dIn = ''; for (let i = a; i <= b; i++) dIn += (i === a ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(PR[i]).toFixed(1);
  const vKey = s.code + q.label, vAnim = vAnimKey !== vKey; vAnimKey = vKey;
  g += `<path d="${d}" fill="none" stroke="var(--pencil)" stroke-width="1.5"/><path d="${dIn}" pathLength="1"${vAnim ? ' class="drawln"' : ''} fill="none" stroke="${col}" stroke-width="2.6" stroke-linejoin="round"/>`;
  const steps = [[a, '노스트라 예측', '', 'var(--marker)']];
  if (c != null && c > a && c < b) steps.push([c, '잠정실적 발표', '', 'var(--paper)']);
  steps.push([b, '실제 실적 발표', '', 'var(--ink)']);
  // 글자 위치: 각 표시 위 가운데에 두되, 서로 겹치거나 화면 밖으로 나가면 옆으로 밀어서 맞춤
  const lw = steps.map(([, t1]) => t1.length * 13 + 4), gapL = 10;
  const cx = steps.map(([i], n) => Math.max(L + lw[n] / 2, Math.min(W - lw[n] / 2, x(i))));
  for (let n = 1; n < cx.length; n++) cx[n] = Math.max(cx[n], cx[n - 1] + lw[n - 1] / 2 + gapL + lw[n] / 2);
  for (let n = cx.length - 1; n >= 0; n--) { cx[n] = Math.min(cx[n], W - lw[n] / 2); if (n < cx.length - 1) cx[n] = Math.min(cx[n], cx[n + 1] - lw[n + 1] / 2 - gapL - lw[n] / 2); }
  steps.forEach(([i, t1, t2, fill], n) => {
    const xi = x(i), yi = y(PR[i]);
    const anchor = 'middle', tx = cx[n];
    g += `<line x1="${xi.toFixed(1)}" x2="${xi.toFixed(1)}" y1="${t2 ? 82 : 64}" y2="${(yi - 8).toFixed(1)}" stroke="var(--ink-3)" stroke-dasharray="3 3"/>
      ${fill === 'var(--paper)' ? `<circle cx="${xi.toFixed(1)}" cy="${yi.toFixed(1)}" r="6" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>` : `<circle class="stepdot" cx="${xi.toFixed(1)}" cy="${yi.toFixed(1)}" r="6" fill="${fill}"/>`}
      <circle cx="${xi.toFixed(1)}" cy="12" r="10" fill="var(--ink)"/><text x="${xi.toFixed(1)}" y="16.5" text-anchor="middle" font-size="12" font-weight="700" fill="var(--paper)">${n + 1}</text>
      <text x="${tx.toFixed(1)}" y="38" text-anchor="${anchor}" font-size="13" font-weight="700" fill="var(--ink)">${t1}</text>
      <text x="${tx.toFixed(1)}" y="55" text-anchor="${anchor}" font-size="12" fill="var(--ink-2)">${md(DATES[i])}</text>
      ${t2 ? `<text x="${xi.toFixed(1)}" y="72" text-anchor="${anchor}" font-size="12" fill="var(--ink-2)">${t2}</text>` : ''}`;
  });
  if (mTicks.length) {
    mTicks.forEach(i => { const tx = Math.max(L + 16, Math.min(W - R - 16, x(i)));
      g += `<text x="${tx.toFixed(1)}" y="${H - 8}" class="ax" text-anchor="middle">${ym(DATES[i])}</text>`; });
  } else {
    g += `<text x="${L}" y="${H - 8}" class="ax">${ym(DATES[i0])}</text><text x="${W - R}" y="${H - 8}" class="ax" text-anchor="end">${ym(DATES[i1])}</text>`;
  }
  stage && stage.style.setProperty('--plotL', L + 'px');
  box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${q.label}: ${md(DATES[a])} 노스트라 예측, ${md(DATES[b])} 실제 실적 발표">${g}</svg>`;
  const pchg = s.prices ? (s.prices[b] / s.prices[a] - 1) * 100 : null;
  /* 맞혔는지부터 눈에 들어오게: 큰 점수 한 줄 + 항목별 카드(예측 = 실제 / 예측 ≠ 실제) */
  const TICK = '<svg width="13" height="13" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.2 6.3 L4.9 9 L9.8 3.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CROSS = '<svg width="13" height="13" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3 L9 9 M9 3 L3 9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const arrow = up => up ? '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 10 L6 2 M2.6 5.4 L6 2 L9.4 5.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2 L6 10 M2.6 6.6 L6 10 L9.4 6.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const slot = (cap, up) => `<span class="vf-slot"><small>${cap}</small><b class="${up ? 'up' : 'down'}">${arrow(up)}${word(up)}</b></span>`;
  const card = (name, pu, au) => { const hit = pu === au; return `<li class="vf-card ${hit ? 'ok' : 'ng'}">
      <div class="vf-card-top"><b>${name}</b><span class="vf-badge">${hit ? TICK : CROSS}${hit ? '적중' : '빗나감'}</span></div>
      <div class="vf-card-row">${slot('노스트라 예측', pu)}<span class="vf-eq" aria-hidden="true">${hit ? '=' : '≠'}</span>${slot('실제 실적', au)}</div>
    </li>`; };
  const nHit = (dr.pR === dr.aR) + (dr.pO === dr.aO);
  const headline = nHit === 2 ? '매출과 영업이익, 방향을 둘 다 맞혔어요' : nHit === 1 ? '둘 중 하나만 맞혔어요' : '둘 다 빗나갔어요';
  const lead = Math.max(0, Math.round((q.actual - q.ours) / 86400000));
  // 영업이익 오차는 매출 대비 차이(%p) — 실제 이익이 0 근처면 % 오차가 크게 튀어서
  const row = (name, f, act, rev) => `<tr><th scope="row">${name}</th><td>${eok(f)}</td><td>${eok(act)}</td><td>${rev ? (Math.abs(f - act) / Math.abs(rev) * 100).toFixed(1) + '%p' : (Math.abs(f / act - 1) * 100).toFixed(1) + '%'}</td></tr>`;
  document.getElementById('verifyResult').innerHTML = `
    <div class="vf-verdict ${nHit === 2 ? 'ok' : nHit === 1 ? 'mix' : 'ng'}" role="status">
      <span class="vf-score"><b>${nHit}</b><i>/2</i></span>
      <div class="vf-say"><b>${headline}</b>
        <p>${q.label} 매출과 영업이익이 <b>작년 같은 분기보다</b> 늘지 줄지를, 실제 발표보다 <b>${lead}일 먼저</b> 내놓은 예측입니다.</p></div>
    </div>
    <ul class="vf-cards">${card('매출', dr.pR, dr.aR)}${card('영업이익', dr.pO, dr.aO)}</ul>
    <details class="vf-more"><summary>숫자 자세히 보기 <span class="chev" aria-hidden="true">▾</span></summary>
      <div class="tbl-wrap"><table class="vf-tbl"><thead><tr><th></th><th scope="col">예측</th><th scope="col">실제</th><th scope="col">오차</th></tr></thead>
      <tbody>${row('매출', q.fRev, q.rev)}${row('영업이익', q.fOp, q.op, q.rev)}</tbody></table></div>
      <p class="vf-foot">${pchg == null ? '' : `예측일부터 실적 발표일까지 주가 <b class="${pchg >= 0 ? 'up' : 'down'}">${pct(pchg)}</b>.`}</p>
    </details>`;
}

function drawPrice(s){
  const box = document.getElementById('priceChart'); if (!box) return;
  if (!s.prices) { box.innerHTML = `<p class="note">${s._noSeries ? '주가 정보를 받지 못해서 이 차트는 비워 둘게요. 백엔드가 켜져 있으면 주가가 함께 나와요.' : '주가를 불러오는 중이에요.'}</p>`; return; }
  const W = Math.max(300, box.clientWidth), H = W < 600 ? 240 : 320, L = 4, R = 60, T = 22, B = 30;
  const N = Math.min(DATES.length, { '6M': 126, '1Y': 252, '3Y': 756, '5Y': 1260, 'ALL': DATES.length }[state.range]);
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
    if (q.prelim) { const c = nearest(q.prelim); if (c >= i0 && c <= i1) { marks += `<circle cx="${x(c).toFixed(1)}" cy="${y(s.prices[c]).toFixed(1)}" r="5.5" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.5"/>`; addEv(c, `${q.label} 잠정실적 발표`); } }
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
  const lastV = a.value, share = a.weight;
  const html = `
  <div class="wrap page">
    <a class="back" href="#stock-${s.code}">${ICON.back}${esc(s.name)}</a>
    <div class="alt-title"><h1>${esc(s.name)} 대체데이터</h1></div>
    <nav class="alttabs" aria-label="${esc(s.name)} 대체데이터 목록">${[...s.alts].sort((x, y) => (y.hit ?? -1) - (x.hit ?? -1)).map(x => `<button class="${x === a ? 'on' : ''}" data-act="go" data-v="#stock-${s.code}-alt-${x.id}" aria-current="${x === a ? 'page' : 'false'}">${esc(x.name)}<small>${x.hit == null ? '' : `적중 ${x.hit}%`}</small></button>`).join('')}</nav>
    <div class="alt-grid">
      <section class="panel">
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
      <aside class="panel desc">
        <h2 style="margin-bottom:16px">대체데이터 설명</h2>
        <dl>
          <dt>출처</dt><dd>${esc(a.src)}</dd>
          <dt>단위</dt><dd>분기별, 작년 같은 분기 대비</dd>
          <dt>적중률</dt><dd>${a.hit == null ? '-' : a.hit + '%'}</dd>
          <dt>오차</dt><dd>${a.err == null ? '-' : a.err.toFixed(1) + '%p'}</dd>
        </dl>
        ${share == null ? '<!--' : ''}<div class="share">
          <small>${s.next.label} 매출 예측에 반영되는 비중</small>
          <div class="track" role="img" aria-label="${share}%"><i style="width:calc(${share}% + 3px)"></i></div>
          <small style="margin:6px 0 0">${share}%</small>
        </div>${share == null ? '-->' : ''}
        <div class="ai">
          <h3><svg class="ai-ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 2.5 C10.6 7.6 12.4 9.4 17.5 10 C12.4 10.6 10.6 12.4 10 17.5 C9.4 12.4 7.6 10.6 2.5 10 C7.6 9.4 9.4 7.6 10 2.5 Z" fill="var(--marker)" stroke="var(--marker-ink)" stroke-width="1.4" stroke-linejoin="round"/><path d="M18.5 14 C18.8 16.2 19.8 17.2 22 17.5 C19.8 17.8 18.8 18.8 18.5 21 C18.2 18.8 17.2 17.8 15 17.5 C17.2 17.2 18.2 16.2 18.5 14 Z" fill="var(--marker)" stroke="var(--marker-ink)" stroke-width="1.2" stroke-linejoin="round"/></svg>AI 설명 <small>예시 문구</small></h3>
          <p>${lastV == null ? `${esc(a.name)}은 아직 최근 값이 없어요.` : `가장 최근 분기 ${esc(a.name)}은 작년 같은 분기보다 ${Math.abs(lastV).toFixed(1)}% ${lastV >= 0 ? '늘었어요' : '줄었어요'}.`} ${a.hit == null ? '비교할 분기가 부족해서 적중률은 아직 계산하지 않았어요.' : `이 데이터만으로 과거 분기의 ${esc(s.name)} 매출이 늘지 줄지를 맞혀 보니 ${a.hit}% 맞혔어요.`}</p>
        </div>
      </aside>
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
    case 'fold2': { state.q2Open = !state.q2Open; document.getElementById('q2Body').hidden = !state.q2Open; t.setAttribute('aria-expanded', state.q2Open); t.querySelector('.fl').textContent = state.q2Open ? '접기' : '펼치기'; if (state.q2Open) drawQuarter2(s); break; }
    case 'fold': { state.priceOpen = !state.priceOpen; const body = document.getElementById('priceBody'); body.hidden = !state.priceOpen; t.setAttribute('aria-expanded', state.priceOpen); t.querySelector('.fl').textContent = state.priceOpen ? '접기' : '펼치기'; if (state.priceOpen) drawPrice(s); break; }
    case 'vq': state.vq = v; vfRefresh(s); break;
    case 'vqstep': vfStep(s, +v); break;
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
document.addEventListener('change', e => {
  if (e.target.name === 'altShow') { state.altShow = { ...state.altShow, [e.target.value]: e.target.checked }; render(); return; }
  const key = e.target.dataset && e.target.dataset.sel;
  if (key !== 'vqy' && key !== 'vqq') return;
  const s = byCode(parse()[1]); if (!s) return;
  const box = e.target.closest('.vf-picker'), all = vfAll(s);
  const y = +box.querySelector('[data-sel="vqy"]').value;
  const have = all.filter(q => q.y === y); if (!have.length) return;
  let n = +box.querySelector('[data-sel="vqq"]').value;
  /* 연도를 바꾸면 그 해에 실제로 있는 분기로 맞춥니다 */
  if (key === 'vqy' || !have.some(q => q.q === n)) n = have[0].q;   /* 목록이 최신순이라 맨 앞이 그 해의 마지막 분기 */
  const hit = all.find(q => q.y === y && q.q === n);
  if (hit) { state.vq = hit.label; vfRefresh(s); }
});

/* 차트 위에서 옆으로 스크롤하거나 쓸어넘기면 분기가 바뀝니다. 세로 스크롤은 건드리지 않습니다 */
let vfWheelAt = 0;
document.addEventListener('wheel', e => {
  const st = e.target.closest && e.target.closest('.vf-stage'); if (!st) return;
  if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
  e.preventDefault();
  const now = performance.now(); if (now - vfWheelAt < 320) return;
  const s = byCode(parse()[1]); if (!s) return;
  vfWheelAt = now; vfStep(s, e.deltaX > 0 ? -1 : 1);
}, { passive: false });
let vfTouchAt = null;
document.addEventListener('touchstart', e => { const st = e.target.closest && e.target.closest('.vf-stage'); vfTouchAt = st && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
document.addEventListener('touchend', e => {
  if (!vfTouchAt) return;
  const t = e.changedTouches[0], dx = t.clientX - vfTouchAt.x, dy = t.clientY - vfTouchAt.y; vfTouchAt = null;
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
  const s = byCode(parse()[1]); if (s) vfStep(s, dx < 0 ? -1 : 1);
}, { passive: true });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && state.pop) { state.pop = false; render(); return; }
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  if (!(e.target.closest && e.target.closest('.vf-stage'))) return;
  const s = byCode(parse()[1]); if (!s) return;
  e.preventDefault(); vfStep(s, e.key === 'ArrowRight' ? -1 : 1);
});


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
