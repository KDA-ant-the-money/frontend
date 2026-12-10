/* ============================================================
   실제 데이터 (백엔드 /api/screen) → 화면이 쓰는 모양으로 바꿈  (app.js 1~129줄 그대로)
   화면은 숫자를 계산하지 않고 백엔드 값을 읽기만 함 (백엔드 docs/SCREEN_FIELDS.md)
   ============================================================ */
import { API } from './env.js';
import { DAY, TODAY, addDays, clamp } from './format.js';
import { toast } from './bus.js';

// 12-08: 지난번 받은 자료가 이 브라우저에 있으면 그걸로 바로 그리고, 새 자료는 뒤에서 받아 다음부터 씀 (바뀌었으면 안내)
const SCREEN = API + '/api/screen', SCACHE = 'nostra-screen-v1';
// 12-10: 실패하면 안내문 없이 잠시 뒤 다시 받음 (서버가 깨어나는 중이어도 '불러오는 중'만 보이다 저절로 뜸)
const getScreen = (n = 0) => fetch(SCREEN).then(r => { if (!r.ok) throw 0; return r; }).catch(e => n < 20 ? new Promise(ok => setTimeout(ok, Math.min(1000 * 2 ** n, 5000))).then(() => getScreen(n + 1)) : Promise.reject(e));
const screenFresh = getScreen().then(async r => { if (!r.ok) throw 0; const t = await r.text(); if (self.caches) caches.open(SCACHE).then(k => k.put(SCREEN, new Response(t, { headers: { 'Content-Type': 'application/json' } }))).catch(() => {}); return t; });
const screenOld = self.caches ? await caches.open(SCACHE).then(k => k.match(SCREEN)).then(r => r ? r.text() : null).catch(() => null) : null;
export const D = JSON.parse(screenOld || await screenFresh);
if (screenOld) screenFresh.then(t => { if (t !== screenOld) setTimeout(() => toast('새 자료를 받았어요. 새로고침하면 보여요'), 800); }).catch(() => {});

export const DATES = (() => { const a = []; let d = new Date(TODAY); while (a.length < 1000) { const w = d.getDay(); if (w !== 0 && w !== 6) a.unshift(new Date(d)); d = addDays(d, -1); } return a; })();
export function nearest(date){ if (!date) return -1; if (date < DATES[0]) return -1; if (date > DATES[DATES.length - 1]) return Infinity; let lo = 0, hi = DATES.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (DATES[m] < date) lo = m + 1; else hi = m; } return lo; }
export const FLAT = DATES.map(() => 1);   // 주가가 없을 때 차트 뼈대만 그리기 위한 평평한 선

export const qInfo = s => { const y = +s.slice(0, 4), q = +s[5]; return { y, q, label: `${String(y).slice(2)}.${q}Q`, end: new Date(y, q * 3, 0) }; };
export const QUARTERS = [...D.rq, D.fq].map(qInfo);
export const QS = D.qs.map(qInfo);                       // 대체데이터 차트의 가로축 (분기)
const OFF = D.qs.indexOf(D.rq[0]);                       // rq[0]이 qs에서 몇 번째인지
const fromEnd = (Q, days) => days == null ? null : addDays(Q.end, days);
// 예측일 'YYYY-MM-DD'를 그 나라 자정으로 읽음. new Date('2026-11-18')은 UTC 자정(한국 오전 9시)이라 차트가 다음 거래일(11-19)로 잡았음 (12-09)
const day = v => v ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T00:00' : v) : null;

const SRC = [[/ 값$/, '한국은행 생산자물가'], [/수출 단가$/, '관세청 수출입 (무게당 수출 금액)'], [/수출액$/, '관세청 수출입'], [/ (생산|출하)$/, '통계청 산업활동동향'], [/ 매출$/, '통계청 서비스업 동향'], [/./, '공공 통계']];

export function buildStock(x){
  const [code, name, sector, yoy, sIdx, ra, rp, oa, op, conf, n, err, market, prob, first, rep, gErr = null, gN = 0, oErr = null, oN = 0, rHit = null, rHitN = 0, oHit = null, oHitN = 0,
    rYoy = null, oYoy = null, oTxt = null, outlook = null, qeR = [], qeO = [], qhR = [], qhO = [], altS = [], lateQ = [], preQ = [], asofC = null, basis = null, listedOn = null, years = null] = x;   // preQ(34): [...rq, fq] 분기마다 [잠정 매출, 잠정 영업이익, 잠정 공시일까지 날수(분기말 기준)]
  const last = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return a[i]; return null; };
  const qs = D.rq.map((rq, i) => {
    const Q = QUARTERS[i], y = yoy[OFF + i];
    const prevRev = ra[i] != null && y != null && y > -100 ? ra[i] / (1 + y / 100) : (i >= 4 ? ra[i - 4] : null);
    const prevOp = i >= 4 ? oa[i - 4] : null;
    const q = {
      ...Q, reported: ra[i] != null,
      rev: ra[i], op: oa[i], fRev: rp[i], fOp: op[i], pRev: preQ[i]?.[0] ?? null, pOp: preQ[i]?.[1] ?? null,
      ours: day(D.asofs[i]), prelim: fromEnd(Q, preQ[i]?.[2] ?? first[i]),
      actual: fromEnd(Q, rep[i] ?? first[i]),
      conf: conf[i] == null ? 0.6 : clamp(Math.abs(conf[i]) / 100, 0.3, 0.97),
      _rev: ra[i], _op: oa[i], prevRev, prevOp,
      eRev: qeR[i] ?? null, eOp: qeO[i] ?? null, hRev: qhR[i] ?? null, hOp: qhO[i] ?? null, late: lateQ[i] === 1,
    };
    q.ok = q.rev != null && q.op != null && q.fRev != null && q.fOp != null;
    q.dirUp = q.fRev != null && prevRev != null ? q.fRev >= prevRev : (y ?? 0) >= 0;
    return q;
  });
  // 다음 분기: 아직 발표 전
  const NQ = QUARTERS[QUARTERS.length - 1], k = D.rq.length - 4;
  const next = { ...NQ, reported: false, ok: false, rev: null, op: null, fRev: n[0], fOp: n[4], pRev: preQ[D.rq.length]?.[0] ?? null, pOp: preQ[D.rq.length]?.[1] ?? null,
    ours: day(asofC || D.asof), prelim: fromEnd(NQ, preQ[D.rq.length]?.[2] ?? null), actual: null,
    conf: 0.6, _rev: null, _op: null, prevRev: n[3], prevOp: oa[k] };
  next.dirUp = n[3] > 0 ? n[0] >= n[3] : true;
  qs.push(next);

  const s = {
    name, code, market, sector, basis, listedOn, price: null,   // basis(36): 'CFS' 연결 · 'OFS' 별도 · null 모름 / listedOn(37): 첫 거래일(신규 상장), 오래 상장이면 null
 chg: null, prices: null, qs, next,
    last: [...qs].reverse().find(q => q.reported) || next,
    errRev: gErr, errRevN: gN, errOp: oErr, errOpN: oN, hitRev: rHit, hitRevN: rHitN, hitOp: oHit, hitOpN: oHitN, prob, outlook,
    nextRevQoq: rYoy, nextOpQoq: oYoy, nextOpTxt: oTxt || '', nextRevYoy: rYoy,
    yoyQs: yoy,
    // years(38, 12-10): 백엔드가 계산한 연도별 [연도, 실제 매출, 예측 매출, 실제 영업이익, 예측 영업이익, 올해 전망 1, 매출 오차율, 영업이익 오차율, late 섞임 1]. 옛 자료(38번 없음)면 null
    years: Array.isArray(years) ? years.map(([y, rev, fRev, op, fOp, cur, eRev, eOp, late]) => ({ y, rev, fRev, op, fOp, cur: cur === 1, eRev, eOp, late: late === 1 })) : null,
    opYoyQs: QS.map((_, j) => { const i = j - OFF; return i >= 4 && oa[i] != null && oa[i - 4] ? Math.max(-300, Math.min(300, (oa[i] - oa[i - 4]) / Math.abs(oa[i - 4]) * 100)) : null; }),   // 12-08: 적자가 낀 분기도 값으로 (±300에서 자름)
    opTurnQs: QS.map((_, j) => { const i = j - OFF; if (i < 4 || oa[i] == null || oa[i - 4] == null || (oa[i] > 0 && oa[i - 4] > 0)) return null; return oa[i - 4] > 0 ? '적자 전환' : oa[i] > 0 ? '흑자 전환' : '적자 지속'; }),
    revQs: QS.map((_, j) => { const i = j - OFF; return i >= 0 && i < ra.length ? ra[i] : null; }),
  };
  s.alts = sIdx.map((si, j) => {
    const [aname, series] = D.s[si], [hit = null, err = null, an = 0, short = 0] = altS[j] || [], value = last(series);
    return { id: String(j + 1), name: aname, series, value, hit, err, n: an, short: short === 1, weight: null, src: SRC.find(r => r[0].test(aname))[1], cycle: '분기' };
  });
  return s;
}
export const STOCKS = D.c.map(buildStock);
export const BY = Object.fromEntries(STOCKS.map(s => [s.code, s]));
export const byCode = c => BY[c];
// 업종: 종목 수가 많은 순
export const SECTORS = Object.entries(STOCKS.reduce((m, s) => (m[s.sector] = (m[s.sector] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]).map(e => e[0]);

/* ---- 주가: 지금 가격은 여러 종목을 한 번에, 주가 선은 종목 화면을 열 때 ---- */
// trend: 주 수를 주면 목록 주가 선 칸용 주봉(s.trend, 한 주에 값 하나)도 같이 받음 (12-09: 종목마다 10년 일봉 전체를 받던 것 → 100개씩 한 번에)
export async function loadQuotes(codes, trend){
  if (!API || !codes.length) return false;
  let got = false;
  for (let i = 0; i < codes.length; i += 100) {
    const part = codes.slice(i, i + 100);
    const r = await fetch(API + '/api/prices?codes=' + part + (trend ? '&trend=' + trend : '')).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    Object.entries(r).forEach(([c, q]) => { const s = BY[c]; if (s && q && q.price != null) { s.price = q.price; s.chg = q.rate; got = true; } });
    if (trend) part.forEach(c => { const s = BY[c]; if (!s || !r[c]) return;   // 응답에 없으면(서버가 깨는 중 등) 다음에 다시 받음
      const t = (r[c].trend || []).filter(v => v != null); if (t.length > 1) s.trend = t; else s._noTrend = true; got = true; });
  }
  return got;
}
export async function loadSeries(s){
  if (!API || s.prices || s._loading) return false;
  s._loading = true;
  const P = await fetch(API + '/api/prices/' + s.code).then(r => r.ok ? r.json() : []).catch(() => []);
  s._loading = false;
  if (!Array.isArray(P) || !P.length) { s._noSeries = true; return false; }
  const pts = P.map(([d, v]) => [new Date(d + 'T00:00'), +v])   // 'YYYY-MM-DD'만 넘기면 UTC 자정으로 읽혀 하루씩 밀렸음 (12-08)
    .filter(p => !isNaN(p[1])).sort((a, b) => a[0] - b[0]);
  if (!pts.length) { s._noSeries = true; return false; }
  s.weekly = pts.map(p => p[1]);
  let j = 0, cur = pts[0][1];
  s.prices = DATES.map(d => { while (j < pts.length && pts[j][0] <= d) { cur = pts[j][1]; j++; } return cur; });
  if (s.price == null) { s.price = pts[pts.length - 1][1]; if (pts.length > 1) s.chg = (pts[pts.length - 1][1] / pts[pts.length - 2][1] - 1) * 100; }
  return true;
}
export { DAY };
