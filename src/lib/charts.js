/* ============================================================
   차트 (손으로 그린 SVG) — app.js 669~1393줄, 1439~1479줄을 그대로 옮김
   React는 차트 상자(빈 div)만 만들고, 안쪽 SVG는 원본처럼 이 함수들이 문자열로 그려 넣음
   (스크롤할 때마다 눈금을 다시 잡는 등 원본 동작을 한 줄도 바꾸지 않으려고)
   ============================================================ */
import { API } from './env.js';
import { DAY, TODAY, clamp, fmt, eok, pct, md, ym, dday, esc, RL } from './format.js';
import { D, DATES, nearest, FLAT, QS } from './data.js';
import { state, soft, current } from './state.js';
import { placeGliders, headH } from './ui.js';
import { AUTH_KEY, kakaoConnectThenSend } from './auth.js';
import { toast, dlgBus } from './bus.js';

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
  const W = Math.max(220, box.clientWidth), narrow = W < 560, H = narrow ? 260 : 320, L = narrow ? 46 : 60, R = narrow ? 36 : 48, T = 16, B = 34;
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
  let anim = qAnimKey !== s.code + (state.qMode || 'q'), vis = [0, 0]; qAnimKey = s.code + (state.qMode || 'q');
  // 분기마다 '노스트라 예측' 막대와 '실제' 막대를 나란히 → 두 막대 높이가 비슷할수록 잘 맞힌 것
  // 다음 분기는 실제 자리가 아직 비어 있음(잠정실적이 있으면 점선으로)
  // 한 화면에 4칸(지난 3개 + 다음 분기)씩 보이고, 왼쪽으로 밀면 더 지난 분기까지 볼 수 있음
  // 12-08 점검: 매출·영업이익을 따로 판정 (둘 중 하나라도 예측·실제가 있으면 그 분기를 보여 주고, 빈 쪽은 '-')
  // 다음 분기는 첫 미발표 분기가 아니라 대상 분기(s.next = API의 fq). 예전엔 실적이 빈 옛 분기(21.4Q 등)가 잡혔음
  const cmp = (q, a, f) => q.reported && q[a] != null && q[f] != null;
  // 연도별 (12-10): 같은 해 네 분기를 더한 연간 실적. 지난해는 네 분기 예측 합 vs 네 분기 실적 합(네 분기가 다 있을 때만)
  // 올해(다음 분기가 든 해)는 발표된 분기 실적 + 다음 분기 노스트라 예측 = 연간 전망 (실제 자리는 아직 비어 있음)
  const yearly = state.qMode === 'y', mode = yearly ? 'y' : 'q';
  // 12-10: 백엔드 /api/screen 38번 years를 그대로 씀 (DB 원값 기준 계산). 옛 자료라 years가 없을 때만 아래처럼 분기 값을 더함
  const yearCols = () => s.years ? s.years.map(c => ({ y: c.y, label: `${c.y}년`, reported: !c.cur, ok: false, rev: c.rev, op: c.op, fRev: c.fRev, fOp: c.fOp, pRev: null, pOp: null, eRev: c.eRev, eOp: c.eOp, late: c.late, cur: c.cur || undefined })) : yearColsLocal();
  const yearColsLocal = () => {
    const ys = [...new Set(s.qs.map(q => q.y))].sort((a, b) => a - b), out = [];
    const sum = (qs, k) => qs.every(q => q[k] != null) ? qs.reduce((t, q) => t + q[k], 0) : null;
    ys.forEach(y => {
      const qs = s.qs.filter(q => q.y === y);
      if (qs.length !== 4) return;
      const label = `${y}년`;
      if (s.next && qs.includes(s.next)) {
        const done = qs.filter(q => q !== s.next);
        if (!done.every(q => q.reported)) return;
        const tot = k => { const a = sum(done, k), f = s.next['f' + k[0].toUpperCase() + k.slice(1)]; return a == null || f == null ? null : a + f; };
        out.push({ y, label, reported: false, ok: false, rev: null, op: null, fRev: tot('rev'), fOp: tot('op'), pRev: null, pOp: null, cur: true });
        return;
      }
      if (!qs.every(q => q.reported)) return;
      const col = { y, label, reported: true, rev: sum(qs, 'rev'), op: sum(qs, 'op'), fRev: sum(qs, 'fRev'), fOp: sum(qs, 'fOp'), pRev: null, pOp: null };
      if (cmp(col, 'rev', 'fRev') || cmp(col, 'op', 'fOp')) out.push(col);
    });
    return out;
  };
  let allPast, next;
  if (yearly) { const yc = yearCols(); next = yc.find(c => c.cur) || null; allPast = yc.filter(c => !c.cur); }
  else { allPast = s.qs.filter(q => q !== s.next && (cmp(q, 'rev', 'fRev') || cmp(q, 'op', 'fOp'))); next = s.next; }
  const cols = next ? [...allPast, next] : allPast;
  const VW = Math.max(220, box.clientWidth), n = cols.length, colW = VW / Math.min(4, n), W = Math.round(colW * n), narrow = colW < 130;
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
      const x0 = (n - 1) * colW + 4, tw = Math.min(76, colW - 16);   // '다음 분기' 알약은 연두 틀 안에 (좁은 폰에서 틀보다 넓어 삐져나왔음, 12-08)
      o += `<rect x="${x0}" y="2" width="${colW - 8}" height="${H - 4}" rx="12" fill="var(--marker-soft)"/>
        <rect x="${(x0 + colW / 2 - 4 - tw / 2).toFixed(1)}" y="10" width="${tw.toFixed(1)}" height="20" rx="10" fill="var(--marker)"/>
        <text x="${(x0 + colW / 2 - 4).toFixed(1)}" y="24" class="qtag" text-anchor="middle">${yearly ? '올해 전망' : '다음 분기'}</text>`;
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
    // 좁은 화면은 1조 미만 값에서 '억'을 빼고 숫자만 쓰므로 단위를 제목 옆에 적음 (12-09: 폰에서 '300'만 보여 단위를 알 수 없었음)
    return `<div class="qrow"><div class="qrow-h"><b>${name}</b>${narrow ? '<small class="qunit">단위 억원</small>' : ''}</div>
      <div class="vf-scroll q-scroll" tabindex="0" aria-label="${yearly ? '좌우로 밀어서 지난해 보기' : '좌우로 밀어서 지난 분기 보기'}"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.name)} ${name}: ${yearly ? '해마다 노스트라 예측 합과 연간 실적을 나란히 비교, 올해는 연간 전망만' : '분기마다 노스트라 예측과 실제 실적을 나란히 비교, 다음 분기는 예측만'}">${o}</svg></div></div>`;
  };
  if (!cols.length) { box.dataset.code = s.code + mode; box.innerHTML = `<p class="note">${yearly ? '네 분기 실적이 모두 나온 해가 아직 없어 연간 실적을 보여 줄 수 없어요.' : '보여 줄 분기 실적이 아직 없어요.'}</p>`; return; }
  const keep = box.dataset.code === s.code + mode ? box.querySelector('.q-scroll')?.scrollLeft : null;   // 분기별↔연도별을 바꾸면 맨 오른쪽(최근)부터
  box.dataset.code = s.code + mode;
  const visOf = left => [Math.max(0, Math.floor(left / colW + 0.15)), Math.min(n - 1, Math.ceil((left + VW) / colW - 0.15) - 1)];
  vis = visOf(keep ?? (W - VW));
  box.innerHTML = row('rev', '매출') + row('op', '영업이익');
  // 처음엔 맨 오른쪽(최근 분기)부터. 매출·영업이익 두 줄은 같이 움직임
  const scs = [...box.querySelectorAll('.q-scroll')];
  let syncing = false, rT = 0;
  // 넘기고 멈추면 보이는 칸 기준으로 막대 높이를 다시 그림
  // React판: 상자(#qChart)는 다시 그려도 같은 요소라, 앞서 그린 (이미 빠진) 스크롤의 늦은 scroll 타이머가 새 막대를 덮지 않게 막음
  const rescale = left => { if (!scs[0]?.isConnected) return; const nv = visOf(left); if (nv[0] === vis[0] && nv[1] === vis[1]) return; vis = nv; anim = false; const svgs = box.querySelectorAll('.q-scroll svg'); svgs[0].innerHTML = row('rev', '', true); svgs[1].innerHTML = row('op', '', true); };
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
// 다음 분기 예측이 있으면 검증 박스에서 고를 수 있음 (처음엔 다음 분기가 선택됨)
const hasNext = s => !!(s.next && s.next.fRev != null && s.next.fOp != null && s.next.prevRev != null && s.next.prevOp != null);
const isNextSel = () => state.vqNext !== false;
// 코스피·코스닥 지수 (market.json: 네이버 금융 일별 종가) → DATES 날짜에 맞춰 둠. 처음 필요할 때 한 번만 받음
let MKTD = null, mktP = null;
function loadMarket(){
  // 12-08: 지수도 백엔드(수퍼베이스 스토리지)에서 받아 AI 분석과 같은 값을 씀. 못 받으면 예전 market.json
  if (!mktP) mktP = fetch(API + '/api/prices/index').then(r => r.ok ? r.json() : Promise.reject()).catch(() => fetch('market.json').then(r => r.ok ? r.json() : null)).then(j => {
    if (!j) return null;
    const map = sym => { const pts = (j[sym] || []).map(([d, v]) => { const t = String(d).replace(/-/g, ''); return [new Date(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8)), v]; }); let k = 0, cur = null; return DATES.map(dt => { while (k < pts.length && pts[k][0] <= dt) { cur = pts[k][1]; k++; } return cur; }); };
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
  const L = hasP ? Math.max(56, String(fmt(hi)).length * 7.2 + 14) : 8, W = Math.max(220, el.clientWidth), H = W < 600 ? 250 : 270, R = 8, T = 50, B = 30;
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
// 처음 보이는 가로 위치 고정 (12-08 아이폰): iOS 사파리는 화면 밖에서 막 만든 가로 스크롤 칸에 준 scrollLeft를
// 값으로는 기억해도 실제로는 맨 왼쪽에 그려 두는 일이 있어, 예측 구간이 안 보이고 옆으로 넘겨야 보였음.
// → 레이아웃이 잡힌 뒤와 칸이 처음 화면에 들어올 때 한 번 더 넣음 (사용자가 먼저 밀었으면 건드리지 않음)
function pinScroll(sc, left, after){
  let touched = false;
  ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(t => sc.addEventListener(t, () => { touched = true; }, { passive: true, once: true }));
  const put = () => { if (touched || !sc.isConnected || state.aiSel) return;   // AI 구간을 골라 둔 채 다시 그릴 때는 renderAI가 그 구간으로 맞춤
    void sc.scrollWidth; sc.scrollLeft = Math.max(0, left - 1); sc.scrollLeft = left; after && after(); };
  requestAnimationFrame(put); setTimeout(put, 300);
  if (typeof IntersectionObserver === 'function') { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); requestAnimationFrame(put); } }); io.observe(sc); }
}
// 적중률 다른 버전: 고른 분기 앞뒤만 그린 차트 + 아래에 ①②③ 단계와 예측·실제 수치
function renderVF2(s, q){
  const el = document.getElementById('vf2Chart'), st = document.getElementById('vf2Steps'); if (!el || !st || !q) return;
  const d = vfDir(s, q), PR = s.prices || FLAT, hasP = !!s.prices;
  // 발표 전 분기(pend): 오늘 뒤로 평일 날짜를 이어 붙여 발표 예정일까지 그림 (주가는 회색 점선, 지수는 오늘에서 끊김)
  const N = DATES.length, pend = !q.reported, ext = [];
  // 12-07: 발표 예정일은 공시된 값이 없으면(지금은 늘 없음) 짐작하지 않고 그리지 않음 → 오늘까지만
  // 12-08: 발표일이 없으면 날짜를 짐작하지 않되, 지난 분기처럼 ①이 왼쪽에 오도록 예측일 뒤 석 달 자리를 비워 두고 ②③은 '?'로
  const tbd = pend && !q.actual;
  if (tbd) { const end = new Date(+q.ours + 92 * DAY); for (let t = new Date(+DATES[N - 1] + DAY); t <= end; t = new Date(+t + DAY)) if (t.getDay() % 6) ext.push(t); }
  if (pend && q.actual) { const end = new Date(Math.max(+(q.actual || 0), +(q.prelim || 0), +DATES[N - 1]) + 30 * DAY); for (let t = new Date(+DATES[N - 1] + DAY); t <= end; t = new Date(+t + DAY)) if (t.getDay() % 6) ext.push(t); }
  const NN = N + ext.length, DT = i => i < N ? DATES[i] : ext[i - N], PY = i => PR[Math.min(i, N - 1)];
  const at = date => { const k = nearest(date); if (k !== Infinity) return Math.max(0, k); const j = ext.findIndex(t => t >= date); return j < 0 ? NN - 1 : N + j; };
  const a = at(q.ours), b = q.actual ? at(q.actual) : tbd && ext.length ? NN - 1 : N - 1, c = q.prelim ? at(q.prelim) : null;
  // 처음 보이는 구간: 예측 20일 전 ~ 실제 발표 20일 후. 전체 기간을 그려 두고 양옆으로 스크롤 (보이는 구간에 맞춰 세로 눈금 다시 잡음)
  const w0 = Math.max(0, a - 20), w1 = Math.min(NN - 1, b + 20);
  // 차트 최소 폭 300 → 220 (12-09): 320px 폰에서 상자 폭(약 250)보다 넓게 그려져 오른쪽이 잘렸음. 다른 차트도 같이 바꿈
  const W = Math.max(220, el.clientWidth), R = 8, T = 30, B = 30, H = W < 600 ? 250 : 270;
  const L = hasP ? Math.max(56, String(fmt(Math.max(...PR))).length * 7.2 + 14) : 8, VW = W - L;
  const px = (VW - R) / Math.max(1, w1 - w0), FW = Math.ceil(px * (NN - 1)) + R + 4;
  const x = i => 4 + i * px;
  el.style.position = 'relative';
  el.innerHTML = `<div class="vf2-sc" style="margin-left:${L}px"><div class="vf2-in" style="width:${FW}px"></div></div><svg class="vf2-ax" width="${L}" height="${H}" aria-hidden="true"></svg>`;
  const sc = el.querySelector('.vf2-sc'), inner = el.querySelector('.vf2-in'), ax = el.querySelector('.vf2-ax');
  el._vf2 = { sc, x, px, a, b, N, DT, PR, hasP, L, H, T, B, FW };   // AI 분석이 이 차트 위에 구간 고르기를 붙일 때 씀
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
  // 제목이 보이는 폭보다 길면(폰) 짧게 줄이고, 가운데를 보이는 구간 안으로 당겨 양끝이 잘리지 않게 (12-09)
  { const short = bandW(d) > VW - 12, tw = short ? bandW(d, true) : bandW(d), cx = Math.min(Math.max((xa + xb) / 2, sl + tw / 2 + 6), sl + VW - R - tw / 2 - 2);
    g += `<text x="${cx.toFixed(1)}" y="${T - 10}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">${short ? '예측 구간' : '노스트라 예측 구간'} · ${bandDir('매출', d.pR, short)} · ${bandDir('영업이익', d.pO, short)}</text>`; }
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
    g += `<line x1="${xi.toFixed(1)}" x2="${xi.toFixed(1)}" y1="${(yi + 7).toFixed(1)}" y2="${H - B - 20}" stroke="var(--ink-3)" stroke-dasharray="3 3"/><circle cx="${xi.toFixed(1)}" cy="${yi.toFixed(1)}" r="6" fill="${fill}" stroke="var(--ink)" stroke-width="${fill === 'var(--ink)' ? 0 : 2}"/><circle cx="${xi.toFixed(1)}" cy="${H - B - 11}" r="9" fill="${fill}" stroke="var(--ink)" stroke-width="${fill === 'var(--ink)' ? 0 : 1.5}"/><text x="${xi.toFixed(1)}" y="${H - B - 11}" dy=".36em" text-anchor="middle" font-size="11" font-weight="700" fill="${fill === 'var(--ink)' ? 'var(--paper)' : fill === 'var(--marker)' ? 'var(--on-marker)' : 'var(--ink)'}">${n + 1}</text>`; });
  // 발표 전 ②③: 날짜를 모르므로 오늘 뒤 빈 자리에 '?'만 (위치는 날짜가 아님)
  if (tbd && ext.length) { const xs = [N + ext.length * .35, N + ext.length * .75].map(v => x(Math.round(v)));
    g += `<rect x="${x(N - 1).toFixed(1)}" y="${T}" width="${(x(NN - 1) - x(N - 1)).toFixed(1)}" height="${H - T - B}" fill="url(#vf2Hatch)"/><defs><pattern id="vf2Hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="var(--pencil-soft)" stroke-width="1.5"/></pattern></defs>`;
    g += `<text x="${((x(N - 1) + x(NN - 1)) / 2).toFixed(1)}" y="${((T + H - B) / 2 - 6).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--ink-3)">잠정·실제 실적 발표 전</text>`;
    xs.forEach(xi => { g += `<circle cx="${xi.toFixed(1)}" cy="${H - B - 11}" r="9" fill="var(--paper)" stroke="var(--ink-3)" stroke-width="1.5" stroke-dasharray="3 2"/><text x="${xi.toFixed(1)}" y="${H - B - 11}" dy=".36em" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink-3)">?</text>`; }); }
  // 아래 날짜: 달이 바뀌는 곳마다
  let lastX = -1e9;
  for (let i = 1; i < NN; i++) { if (DT(i).getMonth() === DT(i - 1).getMonth()) continue; const xi = x(i); if (xi - lastX < 64 || xi > FW - 24) continue; lastX = xi; g += `<line x1="${xi.toFixed(1)}" x2="${xi.toFixed(1)}" y1="${H - B}" y2="${H - B + 4}" stroke="var(--pencil)"/><text x="${xi.toFixed(1)}" y="${H - B + 18}" class="ax" text-anchor="middle">${ym(DT(i))}</text>`; }
  inner.innerHTML = `<svg width="${FW}" height="${H}" viewBox="0 0 ${FW} ${H}" role="img" aria-label="${q.label} 노스트라 예측과 실제 실적">${g}</svg>`;
  ax.innerHTML = ga;
  };
  const sl0 = Math.max(0, x(w0) - 4);
  inner.innerHTML = `<svg width="${FW}" height="${H}"></svg>`; sc.scrollLeft = sl0; paint();
  pinScroll(sc, sl0, paint);
  let raf = 0; sc.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); }, { passive: true });
  // 아래 단계 카드: 표시 바로 아래에 두되 겹치면 옆으로 밀어서 맞춤
  const relp = (v, prev) => prev > 0 && v != null ? (v / prev - 1) * 100 : null;
  const row = (name, up, v, amt, hit) => `<div class="vf2-r"><span class="vf2-k">${name}</span><b class="${up ? 'up' : 'down'}">${up ? '▲ 증가' : '▼ 감소'}</b><span class="vf2-p">${v == null ? '' : pct(v)}</span><b class="vf2-a">${eok(amt)}</b>${hit == null ? '' : `<i class="vf2-hit ${hit ? 'ok' : 'ng'}">${hit ? '✓' : '✕'}</i>`}</div>`;
  const pv = q.pRev != null || q.pOp != null ? row(RL(s, '매출'), q.pRev >= q.prevRev, relp(q.pRev, q.prevRev), q.pRev) + row(RL(s, '영업이익'), q.pOp >= q.prevOp, relp(q.pOp, q.prevOp), q.pOp) : '';
  const body = [
    row(RL(s, '매출'), d.pR, relp(q.fRev, q.prevRev), q.fRev) + row(RL(s, '영업이익'), d.pO, relp(q.fOp, q.prevOp), q.fOp),
    ...(hasPre ? [pv] : []),
    ...(hasAct ? [pend ? `<p class="vf2-note">아직 발표 전이에요${dday(DT(b)) > 0 ? ` · D-${dday(DT(b))}` : ''}</p>`
      // 확정 실적이 잠정과 같으면 숫자를 또 적지 않고 한 줄로 (12-08)
      : hasPre && eok(q.pRev) === eok(q.rev) && eok(q.pOp) === eok(q.op) ? `<p class="vf2-note">잠정실적과 같아요<br><small>매출·영업이익 모두 ②와 같은 값으로 확정됐어요</small></p>`
      : row(RL(s, '매출'), d.aR, relp(q.rev, q.prevRev), q.rev) + row(RL(s, '영업이익'), d.aO, relp(q.op, q.prevOp), q.op)] : [])
  ];
  // 같은 높이·같은 줄의 카드로 (차트 속 ①②③ 번호와 짝). 오늘 뒤 날짜는 '예정'
  st.className = 'vf2-steps n' + (marks.length + (tbd && ext.length ? 2 : 0));
  const kind = ['pred', ...(hasPre ? ['pre'] : []), ...(hasAct ? ['act'] : [])];
  st.innerHTML = marks.map(([i, t], n) => `<div class="vf2-step ${kind[n]}"><div class="vf2-h"><span class="vf2-n">${n + 1}</span><b>${t}</b><small>${md(DT(i))}${i >= N ? ' 예정' : ''}</small></div>${body[n]}</div>`).join('')
    + (tbd && ext.length ? ['잠정실적 발표', '실제 실적 발표'].map(t => `<div class="vf2-step pend"><div class="vf2-h"><span class="vf2-n">?</span><b>${t}</b><small>날짜 미정</small></div><p class="vf2-note">아직 발표 전이에요</p></div>`).join('') : '');
}
// ===== AI 분석 (12-08 시안): 예측 아카이브의 주가 선 차트에서 구간을 골라 AI에게 물음 =====
// 'AI 분석'을 켜면 선 차트 위에서 시작점·끝점을 차례로 클릭해 구간을 고름 (예측 구간 안을 누르면 그 구간을 통째로 고름)
// 이동평균·볼린저·거래량 같은 지표는 화면에 그리지 않고 AI 판단 근거로만 씀 (12-08 사용자 결정)
// 백엔드: GET /api/companies/{code}/analysis?fq= (예측 구간 종합 분석), POST .../analysis/ask (고른 구간 질문)
const AI_CACHE = new Map();
const AI_TONE = { up: 'var(--up)', down: 'var(--down)', mixed: 'var(--ink-2)', neutral: 'var(--ink-3)', none: 'var(--pencil)' };
const AI_KIND = { price: '주가', index: '지수', peers: '업종', fundamental: '재무', earnings: '실적', evidence: '예측 근거', disclosure: '공시', news: '뉴스', macro: '거시경제' };
const AI_MODES = [['explain', '이 가격 변동 설명해 줘'], ['events', '이 움직임 뒤의 이벤트 찾기'], ['technical', '이 구간의 기술적 분석하기']];
// 질문 칩 아래 한 줄 설명 (12-08 디자인 고도화)
const AI_DESC = { band: '예측·실적·뉴스 한 번에', explain: '등락과 크게 움직인 날', events: '뉴스·공시·경제지표', technical: '추세·모멘텀·거래량' };
const AI_LOAD = `<div class="ai-load" aria-live="polite"><i></i>AI가 이 구간 자료를 모으고 있어요</div>`;
const SPARK = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3C10 7.4 13.6 11 18 11C13.6 11 10 14.6 10 19C10 14.6 6.4 11 2 11C6.4 11 10 7.4 10 3Z M18.5 2C18.5 3.7 19.8 5 21.5 5C19.8 5 18.5 6.3 18.5 8C18.5 6.3 17.2 5 15.5 5C17.2 5 18.5 3.7 18.5 2Z" fill="currentColor"/></svg>';   // 12-09: AI 단추와 같은 반짝임
const ASK_FORM = `<form class="ai-ask"><input name="q" maxlength="200" autocomplete="off" placeholder="이 구간에 대해 질문하기..." aria-label="이 구간에 대해 질문하기"><button type="submit" aria-label="질문 보내기" disabled><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button></form>`;
const aiTok = () => { try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null')?.access_token || null; } catch { return null; } };
const aiIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const aiMd = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
// 응답 본문이 있으면 (AI가 꺼져 숫자·근거만 온 pending 포함) 그대로 씀
function aiFetch(k, url, init){
  if (!AI_CACHE.has(k)) AI_CACHE.set(k, fetch(url, init)
    .then(async r => { const j = await r.text().then(x => JSON.parse(x.replaceAll('대체데이터', '대체 데이터'))).catch(() => ({}));   // 화면 표기는 '대체 데이터'로 띄어 씀 (12-11)
      if (!j.view) throw new Error(j.error || 'AI 분석을 불러오지 못했어요'); return j; })
    .catch(e => { AI_CACHE.delete(k); throw e; }));
  return AI_CACHE.get(k);
}
const loadAI = (code, fq) => { const t = aiTok(); return aiFetch(`${code}:${fq}`, `${API}/api/companies/${code}/analysis?fq=${fq}`, { headers: t ? { Authorization: 'Bearer ' + t } : {} }); };
const askAI = (code, fq, sel, mode, question) => { const t = aiTok();
  return aiFetch(`${code}:${fq}:${sel.from}:${sel.to}:${mode}:${question || ''}`, `${API}/api/companies/${code}/analysis/ask`,
    { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify({ fq, from: sel.from, to: sel.to, mode, question }) }); };
// AI 답을 내 카톡 '나와의 채팅'으로 (백엔드 POST /api/kakao/analysis). 예측 구간 종합 분석은 저장된 분석을, 나머지는 저장된 답 번호(ask_id)를 보냄
// → 카톡 버튼이 그 답의 HTML 리포트(/api/report/코드?ask=번호)를 엶. 같은 구간·질문을 고른 사람은 같은 답 (12-08)
async function sendKakao(btn, code, fq, mode, title, si, v){
  const t = aiTok();
  if (!t) { toast('로그인하면 카톡으로 보낼 수 있어요'); dlgBus.emit('login'); return; }
  btn.disabled = true; const label = btn.textContent; btn.textContent = '보내는 중…';
  try {
    const init = { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' } };
    if (mode !== 'band') init.body = JSON.stringify(v.id ? { ask_id: v.id } : { title, headline: v.view.headline.text, points: (v.view.key_points || []).map(k => k.text), from: si.from, to: si.to });
    const r = await fetch(`${API}/api/kakao/analysis?code=${code}&fq=${fq}`, init);
    const j = await r.json().catch(() => ({}));
    if (r.ok) toast('카톡 나와의 채팅으로 보냈어요');
    else if (r.status === 404 && /연결/.test(j.error || '')) { toast('카톡 메시지 전송에 동의하면 이 리포트를 바로 보내 드려요'); await kakaoConnectThenSend(`/api/kakao/analysis?code=${code}&fq=${fq}`, init.body); return; }
    else toast(j.error || '카톡으로 보내지 못했어요');
  } catch { toast('카톡으로 보내지 못했어요'); }
  btn.textContent = label; btn.disabled = false;
}
const aiCite = (l, src) => (l?.cites || []).filter(n => src[n]).map(n => `<a class="ai-cite" href="#ai-src-${n}" title="${esc(src[n].title)}">${n + 1}</a>`).join('');
const aiTag = (tag, tone) => tag ? `<span class="ai-tag" style="--tc:${AI_TONE[tone] || 'var(--ink-3)'}">${esc(tag)}</span>` : '';

// 차트(renderVF2)를 다시 그릴 때마다 불림: 선 차트 위에 구간 고르기를 붙이고, 아래 카드를 그림
function renderAI(s, q){
  const box = document.getElementById('aiBox'), el = document.getElementById('vf2Chart'), V = el?._vf2;
  if (!box || !q || !V) return;
  const fq = `${q.y}Q${q.q}`;
  if (box.dataset.fq !== fq) { state.aiSel = null; state.aiAsk = null; }   // 분기를 바꾸면 고른 구간은 지움
  box.dataset.fq = fq;
  // React판 (12-08 요청): 팝업 대신 오른쪽 패널(1200px 이상) / 아래 시트(그보다 좁을 때). 패널 칸(#aiPanel)은 Detail에 하나 있음
  box.innerHTML = '';
  const panel = document.getElementById('aiPanel'); if (!panel) return;
  panel.innerHTML = `<div class="ai-pop" id="aiPop"></div>`;
  const pop = panel.querySelector('#aiPop');
  const { sc, x, px, a, N, DT, PR, hasP, L, H, T, B, FW } = V, b = Math.min(V.b, N - 1);
  // 패널 열기·닫기. 넓은 화면에서는 본문 폭이 패널만큼 줄어드니 차트를 다시 그림 (고른 구간·답은 state.aiSel·aiAsk로 이어짐)
  const isOpen = () => panel.classList.contains('open');
  const setPanel = on => {
    const side = innerWidth >= 1200, was = isOpen(), wasSide = panel.classList.contains('side');
    panel.classList.toggle('open', on); panel.classList.toggle('side', side); panel.classList.toggle('sheet', !side);
    panel.setAttribute('aria-hidden', on ? 'false' : 'true');
    document.body.classList.toggle('ai-side-open', on && side); document.body.classList.toggle('ai-sheet-open', on && !side);
    if ((on !== was && (side || wasSide)) || (on && was && side !== wasSide)) requestAnimationFrame(() => { current.draw && current.draw(); placeGliders(true); });
    return was;
  };
  // 겹쳐 그리는 칸 (차트와 같이 옆으로 밀림) + 안내 문구
  sc.classList.add('ai-on');
  sc.insertAdjacentHTML('beforeend', `<div class="ai-selo" style="width:${FW}px;top:${T}px;height:${H - T - B}px"></div>`);
  el.insertAdjacentHTML('beforeend', `<div class="ai-guide" id="aiGuide"></div>`);
  const selo = sc.querySelector('.ai-selo'), guide = el.querySelector('#aiGuide');
  const day = i => aiIso(DT(i));
  let start = null, hover = null, sel = null, restoring = false;
  const drawSel = () => {
    const pair = sel || (start != null ? [Math.min(start, hover ?? start), Math.max(start, hover ?? start)] : null);
    if (!pair) { selo.innerHTML = ''; return; }
    const xa = x(pair[0]), xb = x(pair[1]);
    selo.innerHTML = `<i class="ai-shade" style="left:${xa}px;width:${Math.max(0, xb - xa)}px"></i><i class="ai-edge" style="left:${xa}px"></i>${pair[1] !== pair[0] ? `<i class="ai-edge" style="left:${xb}px"></i>` : ''}${sel ? '' : `<i class="ai-dot" style="left:${xa}px"></i>`}`;
  };
  const setGuide = () => {
    guide.hidden = !!sel;
    guide.innerHTML = start == null ? '클릭하여 범위의 시작점과 끝점을 설정하세요<small>노스트라 예측 구간은 한 번만 누르면 돼요</small>' : `${aiMd(day(start))}부터 · 끝점을 클릭하세요<small>Esc로 취소</small>`;
  };
  const info = (i0, i1) => ({ from: day(i0), to: day(i1), n: i1 - i0 + 1, ch: hasP ? (PR[i1] / PR[i0] - 1) * 100 : null, i0, i1, band: i0 === a && i1 === b });
  const ask = (si, mode, question) => {
    const my = state.aiAsk = { sel: si, mode, question };
    const title = mode === 'question' ? question : mode === 'band' ? '예측 구간 종합 분석' : AI_MODES.find(m => m[0] === mode)[1];
    pop.classList.add('ans');
    pop.innerHTML = `${popHead(si)}<div class="ai-scroll"><div class="ai-qh"><span class="ai-qbadge">${SPARK}${esc(title)}</span><button class="ai-back ai-kakao" type="button" disabled>카톡으로 보내기</button></div><div class="ai-pop-body">${AI_LOAD}</div></div>${ASK_FORM}`;   // React판: 머리 · (스크롤) 답 · 맨 아래 입력칸
    setPanel(true);
    pop.querySelector('.ai-x').onclick = closeSel;
    // '다른 질문' 대신 '카톡으로 보내기' (12-08 사용자). 다른 질문은 맨 아래 입력칸·차트에서 구간 다시 고르기로 할 수 있음
    const kb = pop.querySelector('.ai-kakao');
    let answer = null;
    kb.onclick = () => answer && sendKakao(kb, s.code, fq, mode, title, si, answer);
    bindAsk(si);
    const body = pop.querySelector('.ai-pop-body');
    (mode === 'band' ? loadAI(s.code, fq) : askAI(s.code, fq, si, mode, question)).then(r => { if (state.aiAsk !== my) return; body.innerHTML = aiCardHTML(r, mode === 'band' ? null : { title, sel: si, inPop: true }); if (r.view?.headline) { answer = r; kb.disabled = false; } })
      .catch(e => { if (state.aiAsk === my) body.innerHTML = `<p class="note">${esc(e.message)}</p>`; });
  };
  const popHead = si => `<div class="ai-pop-h"><b>${aiMd(si.from)} ~ ${aiMd(si.to)}</b><small>${si.n}거래일${si.ch == null ? '' : ` · <em class="${si.ch >= 0 ? 'up' : 'down'}">${pct(si.ch)}</em>`}</small><button class="ai-x" type="button" aria-label="고른 구간 지우기">×</button></div>`;
  const openPop = si => {
    pop.classList.remove('ans');
    // React판: 질문 단추는 작은 칩(줄바꿈), 입력칸은 패널 맨 아래
    pop.innerHTML = `
      ${popHead(si)}
      <div class="ai-scroll"><p class="ai-lbl">이 구간에 물어보기</p><div class="ai-chips">${(si.band ? [['band', '노스트라 예측 구간 종합 분석'], ...AI_MODES] : AI_MODES).map(([m, t]) => `<button class="ai-q${m === 'band' ? ' main' : ''}" type="button" data-mode="${m}">${SPARK}<span><b>${t}</b><small>${AI_DESC[m]}</small></span></button>`).join('')}</div><p class="ai-hint">차트에서 다른 날을 누르면 구간을 다시 고를 수 있어요</p></div>
      ${ASK_FORM}`;
    const was = setPanel(true);
    // 아래 시트로 처음 열 때: 차트 위쪽이 시트에 가리지 않게 차트를 상단 줄 바로 아래로 올림
    if (!was && !restoring && innerWidth < 1200) requestAnimationFrame(() => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - headH(), behavior: 'smooth' }));   // headH: 상단 줄 + (좁은 화면) 위쪽 가로 메뉴
    pop.querySelector('.ai-x').onclick = closeSel;
    pop.querySelectorAll('.ai-q').forEach(bt => { bt.onclick = () => ask(si, bt.dataset.mode); });
    bindAsk(si);
  };
  const bindAsk = si => {
    const f = pop.querySelector('.ai-ask'), inp = f.q, send = f.querySelector('button');
    inp.oninput = () => { send.disabled = inp.value.trim().length < 2; };
    f.onsubmit = e => { e.preventDefault(); const v = inp.value.trim(); if (v.length >= 2) ask(si, 'question', v); };
  };
  // X·Esc: 패널 닫고 고른 구간도 지움 (바깥 클릭으로는 닫지 않음)
  const closeSel = () => { sel = null; state.aiSel = null; state.aiAsk = null; setPanel(false); drawSel(); setGuide(); };
  const choose = (i0, i1) => { sel = [i0, i1]; start = hover = null; const si = info(i0, i1); state.aiSel = si; drawSel(); setGuide(); openPop(si); };
  // 차트 위 위치 → 날짜 칸 (오늘 뒤 빈 날은 고를 수 없음)
  const at = e => { const r = sc.getBoundingClientRect(); return Math.max(0, Math.min(N - 1, Math.round((e.clientX - r.left + sc.scrollLeft - 4) / px))); };
  let downX = null;
  sc.onpointerdown = e => { downX = e.clientX; };
  sc.onclick = e => {
    if (downX != null && Math.abs(e.clientX - downX) > 6) return;   // 밀어서 넘긴 것은 클릭이 아님
    const i = at(e);
    if (start == null) {
      if (i >= a && i <= b && b > a) { choose(a, b); return; }    // 예측 구간 안: 통째로
      sel = null; state.aiSel = null; start = hover = i; drawSel(); setGuide(); return;   // 패널은 열어 둔 채 다음 구간을 기다림
    }
    if (i === start) return;
    choose(Math.min(start, i), Math.max(start, i));
  };
  sc.onpointermove = e => { if (start == null || e.pointerType !== 'mouse') return; hover = at(e); drawSel(); };
  if (!window._aiEsc) { window._aiEsc = true; document.addEventListener('keydown', e => { if (e.key === 'Escape') document.getElementById('vf2Chart')?._aiCancel?.(); }); }
  el._aiClose = null;
  if (!window._aiOut) { window._aiOut = true; document.addEventListener('pointerdown', e => document.getElementById('vf2Chart')?._aiClose?.(e.target)); }
  el._aiCancel = () => { if (start != null) { start = hover = null; drawSel(); setGuide(); } else if (isOpen()) closeSel(); };
  // 다시 그릴 때: 고른 구간·답은 그대로
  if (state.aiSel) { const i0 = Math.max(0, nearest(new Date(state.aiSel.from + 'T00:00'))), i1 = Math.min(N - 1, nearest(new Date(state.aiSel.to + 'T00:00'))); if (i1 > i0) { sel = [i0, i1]; drawSel(); } }
  setGuide();
  const keep = state.aiAsk;
  restoring = true;
  if (sel) {
    if (keep) ask(info(sel[0], sel[1]), keep.mode, keep.question); else openPop(info(sel[0], sel[1]));
    // 패널 때문에 차트가 좁아져도 고른 구간이 보이게
    const xa = x(sel[0]), xb = x(sel[1]); if (xa < sc.scrollLeft || xb > sc.scrollLeft + sc.clientWidth) sc.scrollLeft = Math.max(0, (xa + xb) / 2 - sc.clientWidth / 2);
  }
  restoring = false;
  if (!sel && start == null && isOpen()) setPanel(false);
}
// 카드: 결론·숫자 칸·핵심 세 가지·칸별 정리·근거. q가 있으면 고른 구간 질문의 답
// ── AI 답변 그림 (12-08 사용자: "표나 시각적으로") ─────────────────────
// 숫자는 전부 서버가 계산한 j.viz 그대로 (AI가 쓴 숫자 아님). 글은 AI 답변이 근거와 함께 따로 보여 줌
const VZ_CAUSE = { news: '기사', report: '리포트', dart: '공시', us: '미국 발표', lockup: '보호예수', react: '시황 기사' };
const vzMd = d => (d || '').slice(5).replace('-', '/');
function vizCurve(z){
  const C = z.curve || []; if (C.length < 2) return '';
  const W = 420, H = 180, L = 42, R = 10, T = 16, B = 24;
  const vals = C.flatMap(([, a, b]) => b == null ? [a] : [a, b]);
  let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals); const pd = (hi - lo) * 0.1 || 1; lo -= pd; hi += pd;
  const x = i => L + i / (C.length - 1) * (W - L - R), y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ix = d => { const i = C.findIndex(([dd]) => dd >= d); return i < 0 ? C.length - 1 : i; };
  const line = k => C.map((r, i) => r[k] == null ? '' : `${i && C[i - 1][k] != null ? 'L' : 'M'}${x(i).toFixed(1)},${y(r[k]).toFixed(1)}`).join('');
  const step = (hi - lo) / 3, p10 = 10 ** Math.floor(Math.log10(step)), f = step / p10, st = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p10;
  let grid = ''; for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="vz-g${Math.abs(v) < 1e-9 ? ' z' : ''}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" class="vz-ax">${v > 0 ? '+' : ''}${+v.toFixed(1)}%</text>`;
  const last = C[C.length - 1];
  const mv = (z.moves || []).map((m, n) => { const i = ix(m.day), v = C[i][1]; return `<g class="vz-pt" data-vm="${n}" tabindex="0" role="button" aria-label="${vzMd(m.day)} ${pct(m.ret)} 원인 후보 보기"><circle cx="${x(i)}" cy="${y(v)}" r="14" fill="transparent"/><circle cx="${x(i)}" cy="${y(v)}" r="6" class="${m.ret >= 0 ? 'up' : 'down'}"/><text x="${x(i)}" y="${y(v) + (m.ret >= 0 ? -11 : 19)}" text-anchor="middle" class="vz-pl">${n + 1}</text></g>`; }).join('');
  const lk = (z.lockups || []).filter(o => o.d >= C[0][0] && o.d <= last[0]).map(o => { const i = ix(o.d); return `<g class="vz-lk"><path d="M${x(i)},${H - B + 2} l5,8 h-10z"/><title>${vzMd(o.d)} 보호예수 해제 ${esc(o.text)}${o.pct == null ? '' : ` (발행주식의 ${o.pct}%)`}</title></g>`; }).join('');
  const ticks = [0, Math.floor((C.length - 1) / 2), C.length - 1].map((i, n) => `<text x="${x(i)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][n]}" class="vz-ax">${vzMd(C[i][0])}</text>`).join('');
  return `<figure class="vz-box"><figcaption><b>주가 흐름</b><span class="vz-key"><i class="k-me"></i>이 종목 ${pct(last[1])}${last[2] == null ? '' : `<i class="k-ix"></i>${esc(z.idx_name || '지수')} ${pct(last[2])}`}${(z.lockups || []).length ? '<i class="k-lk"></i>보호예수 해제' : ''}</span></figcaption>
    <svg viewBox="0 0 ${W} ${H}" class="vz-svg" role="img" aria-label="구간 누적 등락 그래프">${grid}<path d="${line(2)}" class="vz-ix"/><path d="${line(1)}" class="vz-me"/>${lk}${mv}${ticks}</svg>
    ${(z.moves || []).length ? `<p class="vz-hint">번호 점을 누르면 그날 원인 후보가 열려요</p>` : ''}</figure>`;
}
function vizMoves(z){
  const M = z.moves || []; if (!M.length) return '';
  return `<div class="vz-mvs">${M.map((m, n) => `<details class="vz-mv" data-vmd="${n}"${n === 0 ? ' open' : ''}><summary><span class="vz-n ${m.ret >= 0 ? 'up' : 'down'}">${n + 1}</span><b>${m.n > 1 ? `${vzMd(m.prev)}~${vzMd(m.day)}` : vzMd(m.day)}</b><b class="${m.ret >= 0 ? 'up' : 'down'}">${pct(m.ret)}</b><small>시장 감안 ${pct(m.abn)}p · ${esc(m.cls)}</small><i class="chev" aria-hidden="true">▾</i></summary>
    ${m.causes.length ? `<ul>${m.causes.map(c => `<li><span class="vz-ct t-${c.type}">${VZ_CAUSE[c.type] || c.type}</span>${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.text)}</a>` : esc(c.text)}<small>${esc(c.date)}${c.note ? ` · ${esc(c.note)}` : ''}</small></li>`).join('')}</ul>` : '<p class="vz-none">이 시간대에 확인된 소식이 없어요</p>'}</details>`).join('')}
    <p class="vz-hint">시간이 맞는 소식일 뿐, 원인이라고 단정할 수는 없어요</p></div>`;
}
function vizForecast(z){
  const F = z.forecast; if (!F) return '';
  const E = v => v == null ? null : v / 1e8;
  const rows = F.rows.map(r => { const items = [['작년 같은 분기', E(r.ly), 'ly'], ['노스트라 예측', E(r.pred), 'pred'], ['잠정실적', E(r.prelim), 'pre'], ['실제 실적', E(r.actual), 'act']].filter(([, v]) => v != null);
    if (!items.length) return '';
    const mx = Math.max(...items.map(([, v]) => Math.abs(v))) || 1;
    return `<div class="vz-fr"><p class="vz-fk">${r.k}</p>${items.map(([k, v, c]) => `<div class="vz-bar"><span>${k}</span><span class="vz-track"><i class="b-${c}${v < 0 ? ' neg' : ''}" style="width:${Math.max(1.5, Math.abs(v) / mx * 100).toFixed(1)}%"></i></span><b>${eok(v)}</b></div>`).join('')}</div>`; }).join('');
  if (!rows) return '';
  const done = F.rows.some(r => r.actual != null);
  return `<figure class="vz-box"><figcaption><b>${esc(F.fq.replace(/^20(\d\d)Q/, '$1.') )}Q 예측과 실적</b><span class="vz-key">${done ? '실적 발표 끝' : '실적 발표 전 · 예측과 작년만'}</span></figcaption>${rows}</figure>`;
}
function vizPeers(z){
  const P = z.peers; if (!P || !P.list.length) return '';
  const mx = Math.max(...P.list.map(r => Math.abs(r.ret)), 1);
  return `<figure class="vz-box"><figcaption><b>같은 업종과 비교</b><span class="vz-key">${esc(P.group)} ${P.n}곳${P.me ? ` 중 <em>${P.me.rank}위</em>` : ''} · 중앙값 ${pct(P.median)}</span></figcaption>
    <div class="vz-peers">${P.list.map((r, i) => `${i && r.rank - P.list[i - 1].rank > 1 ? '<p class="vz-gap">⋯</p>' : ''}<div class="vz-pr${r.me ? ' me' : ''}"><span class="vz-pn"><small>${r.rank}</small>${esc(r.name)}</span><span class="vz-dv"><i class="${r.ret >= 0 ? 'up' : 'down'}" style="width:${(Math.abs(r.ret) / mx * 50).toFixed(1)}%;${r.ret >= 0 ? 'left:50%' : `right:50%`}"></i></span><b class="${r.ret >= 0 ? 'up' : 'down'}">${pct(r.ret)}</b></div>`).join('')}</div>
    <p class="vz-hint">많이 오른 5곳·많이 내린 2곳과 이 종목. 주 단위 종가로 잰 근사값이에요</p></figure>`;
}
function vizHTML(z){
  if (!z) return '';
  const parts = [vizCurve(z), vizMoves(z), vizForecast(z), vizPeers(z)].filter(Boolean);
  return parts.length ? `<p class="ai-lbl">한눈에 보기</p><div class="vz">${parts.join('')}</div>` : '';
}
// 그래프의 번호 점을 누르면 그 움직임 칸을 열고 보여 줌
if (typeof document !== 'undefined' && !window.__vzBound) {
  window.__vzBound = true;
  const go = e => { const p = e.target.closest?.('[data-vm]'); if (!p) return; const box = p.closest('.vz'); const d = box?.querySelector(`[data-vmd="${p.dataset.vm}"]`); if (!d) return; box.querySelectorAll('.vz-mv').forEach(x => { x.open = x === d; }); d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); d.classList.remove('flash'); void d.offsetWidth; d.classList.add('flash'); };
  document.addEventListener('click', go);
  document.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { if (e.target.closest?.('[data-vm]')) { e.preventDefault(); go(e); } } });
}
function aiCardHTML(j, q){
  const v = j.view || { headline: null, key_points: [], sections: [] }, f = j.facts || {}, src = j.sources || [];
  const num = (x, fn) => x == null ? '-' : fn(x);
  const cells = [
    ['구간 등락', num(f.ret, pct), f.ret == null ? '' : f.ret >= 0 ? 'up' : 'down', `${(j.band_from || '').slice(5).replace('-', '/')} ~ ${(j.band_to || '').slice(5).replace('-', '/')}`],
    [`${f.idx_name || '지수'} 대비`, num(f.excess, x => pct(x) + 'p'), f.excess == null ? '' : f.excess >= 0 ? 'up' : 'down', f.idx_ret == null ? '' : `${f.idx_name || '지수'} ${pct(f.idx_ret)}`],
    ['RSI(14)', num(f.rsi_end, x => x.toFixed(0)), '', f.rsi_end == null ? '' : f.rsi_end >= 70 ? '과열 구간' : f.rsi_end <= 30 ? '침체 구간' : '중간 구간'],
    ['거래량', num(f.vol_ratio, x => x.toFixed(1) + '배'), '', '구간 앞 60거래일 대비'],
  ];
  const hasText = !!(v.headline || v.sections.length);
  return `
    ${q && !q.inPop ? `<div class="ai-qh"><span class="ai-qbadge">${SPARK}${esc(q.title)}</span><small>${aiMd(q.sel.from)} ~ ${aiMd(q.sel.to)}</small><button class="ai-back" type="button" data-ai-back>예측 구간 종합 분석 보기</button></div>` : ''}
    <div class="ai-head" style="--tc:${hasText && v.headline ? AI_TONE[v.headline.tone] || 'var(--ink-3)' : 'var(--pencil)'}">
      <span class="ai-k">${q ? 'AI 답변' : 'AI 종합 분석 · 노스트라 예측 구간'}</span>${hasText && v.headline ? aiTag(v.headline.tag, v.headline.tone) : ''}
      ${hasText && v.headline ? `<p class="ai-hl">${esc(v.headline.text)}${aiCite(v.headline, src)}</p>` : `<p class="ai-hl muted">${esc(j.error || 'AI 글을 준비하고 있어요')}. 아래 숫자와 근거는 코드가 계산한 값이에요.</p>`}
    </div>
    <div class="ai-cells">${cells.map(([k, val, cls, sub]) => `<div class="ai-cell"><small>${k}</small><b class="${cls}">${val}</b><em>${sub}</em></div>`).join('')}</div>
    ${vizHTML(j.viz)}
    ${v.key_points.length ? `<p class="ai-lbl">핵심 세 가지</p><ol class="ai-keys">${v.key_points.map(l => `<li>${esc(l.text)}${aiCite(l, src)}</li>`).join('')}</ol>` : ''}
    ${v.sections.length ? `<p class="ai-lbl">갈래별 정리</p><div class="ai-secs">${v.sections.map((x, i) => `<details class="ai-sec" style="--tc:${AI_TONE[x.tone] || 'var(--ink-3)'}"${i === 0 ? ' open' : ''}><summary><b>${esc(x.title)}</b>${aiTag(x.tag, x.tone)}<span class="ai-sum">${x.summary ? esc(x.summary.text) : ''}</span><i class="chev" aria-hidden="true">▾</i></summary>${x.bullets.length ? `<ul>${x.bullets.map(l => `<li>${esc(l.text)}${aiCite(l, src)}</li>`).join('')}</ul>` : ''}</details>`).join('')}</div>` : ''}
    <details class="ai-src"><summary>근거 ${src.length}개 보기</summary><ol>${src.map((x, n) => `<li id="ai-src-${n}"><span class="ai-sk">${AI_KIND[x.kind] || x.kind}</span>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>` : esc(x.title)}${x.published_at ? `<small>${esc(x.published_at.slice(0, 10))}</small>` : ''}</li>`).join('')}</ol></details>
    <p class="ai-foot">${j.made_on ? `${esc(j.made_on)} 작성 · ` : ''}구간 끝(${esc(j.band_to || '-')})까지 공개된 자료만 썼어요 · 데이터 신호를 정리한 것이며 투자 권유가 아니에요</p>`;
}
// 예측 구간 띠 글자: 증가는 빨강, 감소는 파랑
// 띠 글자 폭 (글자 뒤 흰 바탕을 글자만큼만 깔려고)
let _mctx = null;
// short: 폰처럼 좁을 때 쓰는 짧은 제목 ('예측 구간 · 매출 ▲ · 영업이익 ▲')
const bandW = (d, short) => { _mctx ||= document.createElement('canvas').getContext('2d'); _mctx.font = `700 12px ${getComputedStyle(document.body).fontFamily}`; const w = up => short ? (up ? '▲' : '▼') : (up ? '증가 ▲' : '감소 ▼'); return _mctx.measureText(`${short ? '' : '노스트라 '}예측 구간 · 매출 ${w(d.pR)} · 영업이익 ${w(d.pO)}`).width; };
const bandDir = (name, up, short) => `<tspan fill="var(--${up ? 'up' : 'down'})">${name} ${short ? (up ? '▲' : '▼') : (up ? '증가 ▲' : '감소 ▼')}</tspan>`;
function drawVerify(s, opt = {}){
  const box = document.getElementById('verifyChart'); if (!box) return;
  const list = vfAll(s); const q = list[Math.min(state.vq ?? 0, list.length - 1)];
  if (!q) { box.innerHTML = '<p class="note">검증할 수 있는 지난 분기가 아직 없어요.</p>'; document.getElementById('verifyResult').innerHTML = '';
    // 예측 아카이브: 예전엔 여기서 그냥 끝나 상자가 빈 채로 보였음(새로 상장한 60곳). 다음 분기 예측이 다 있으면 그것만 그리고, 없으면 안내 (12-09)
    if (hasNext(s)) renderVF2(s, s.next);
    else { const c2 = document.getElementById('vf2Chart'), st2 = document.getElementById('vf2Steps'); if (c2) c2.innerHTML = '<p class="note">아직 예측 기록이 없어요. 매출·영업이익 예측과 직전 실적이 모두 쌓이면 여기에 보여요.</p>'; if (st2) st2.innerHTML = ''; }
    return; }
  const PR = s.prices || FLAT;
  const dr = vfDir(s, q);
  renderCompare(s, q);
  renderScore(s, q);
  renderPV(s, q);
  renderVF2(s, isNextSel() && hasNext(s) ? s.next : q);
  if (state.ai) renderAI(s, isNextSel() && hasNext(s) ? s.next : q);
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
  const BW = Math.max(220, box.clientWidth), H = BW < 600 ? 306 : 326, T = 104, B = 30, P = 10;   // 위쪽에 단계 글자 + 예측 구간 띠 자리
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
    if (!scr.isConnected) return;   // React판: 다시 그려 빠진 예전 스크롤의 늦은 타이머는 무시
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
  const W = Math.max(220, box.clientWidth), H = W < 600 ? 240 : 320, L = 4, R = 60, T = 22, B = 30;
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

// 12-09 대체데이터 차트의 예측 점선: 아직 실적이 안 나온 분기의 노스트라 예측을 전년 대비 %로 (QS 칸 순서)
// 매출 = 예측 매출 ÷ 작년 같은 분기 매출 − 1, 영업이익 = (예측 − 작년) ÷ |작년| (±300에서 자름, 실제 영업이익 선과 같은 규칙)
function altForecast(s){
  const byQ = new Map(s.qs.map(q => [q.label, q]));
  const f = { rev: QS.map(() => null), op: QS.map(() => null) };
  QS.forEach((Q, j) => {
    const q = byQ.get(Q.label); if (!q || q.reported || s.yoyQs[j] != null) return;
    if (q.fRev != null && q.prevRev > 0) f.rev[j] = (q.fRev / q.prevRev - 1) * 100;
    if (q.fOp != null && q.prevOp) f.op[j] = clamp((q.fOp - q.prevOp) / Math.abs(q.prevOp) * 100, -300, 300);
  });
  f.has = { rev: f.rev.some(v => v != null), op: f.op.some(v => v != null) };
  return f;
}

function drawAlt(s, a){
  // 가로축 = 분기(2018년~), 주황 선 = 대체데이터 전년 대비 %, 검은 선 = 실제 매출 전년 대비 %, 회색 선 = 영업이익 전년 대비 % (12-09: 점선 → 실선, 점선은 예측)
  const box = document.getElementById('altChart'); if (!box) return;
  const W = Math.max(220, box.clientWidth), H = W < 600 ? 240 : 320, L = 4, R = 52, T = 12, B = 30;
  const N = QS.length, n = Math.min(N, { '1Y': 4, '3Y': 12, '5Y': 20, 'ALL': N }[state.altRange] || 12), m0 = N - n;
  const keys = ['rev', 'op'].filter(k => state.altShow[k]);
  const comps = { rev: s.yoyQs, op: s.opYoyQs }, fc = altForecast(s);
  const clip = v => v == null ? null : clamp(v, -150, 300);   // 너무 튀는 값은 차트 밖으로 나가지 않게
  const vis = [...a.series.slice(m0), ...keys.flatMap(k => [...comps[k].slice(m0), ...fc[k].slice(m0)])].map(clip).filter(v => v != null);
  vis.push(0);
  let mn = Math.min(...vis), mx = Math.max(...vis); const pd = (mx - mn) * 0.1 || 5; mn -= pd; mx += pd;
  const x = i => L + (i - m0) / Math.max(1, n - 1) * (W - L - R), y = v => T + (1 - (clip(v) - mn) / (mx - mn)) * (H - T - B);
  let g = '';
  // 예측 구간 배경·'예측' 글자는 뺌 (12-08 사용자: 대체데이터 화면엔 예측이 없어 헷갈림). 마지막 분기는 대체데이터만 먼저 나온 칸
  // 눈금은 10·20·50 같은 깔끔한 간격으로 (4~6줄)
  const step = (r => { const p = Math.pow(10, Math.floor(Math.log10(r))), m = r / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; })((mx - mn) / 6);
  for (let v = Math.ceil(mn / step) * step; v <= mx; v += step) { const yy = y(v).toFixed(1); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--pencil-soft)"/><text x="${W - R + 8}" y="${+yy + 4}" class="ax">${pct(v, 0)}</text>`; }
  g += `<line x1="${L}" x2="${W - R}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="var(--pencil)"/>`;
  // 분기 눈금은 같은 간격으로 (12-08 사용자: 2분기씩 가다 중간에 연속으로 나옴). 맨 오른쪽 분기부터 거꾸로 step칸마다
  const qstep = Math.max(1, Math.ceil((n - 1) / (W < 600 ? 3 : 6)));
  for (let i = N - 1; i >= m0; i -= qstep) g += `<text x="${x(i).toFixed(1)}" y="${H - 8}" class="ax" text-anchor="${i === N - 1 ? 'end' : i === m0 ? 'start' : 'middle'}">${QS[i].label}</text>`;
  const path = vals => { let d = '', pen = false; for (let i = m0; i < N; i++) { const v = vals[i]; if (v == null) { pen = false; continue; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; } return d; };
  const compSvg = keys.map(key => {
    const cp = []; for (let i = m0; i < N; i++) if (comps[key][i] != null) cp.push([x(i), y(comps[key][i])]);
    if (!cp.length) return '';
    return key === 'rev'
      ? `<path d="${path(comps.rev)}" fill="none" stroke="var(--ink)" stroke-width="2"/>` + cp.map(p => `<rect x="${(p[0] - 3.5).toFixed(1)}" y="${(p[1] - 3.5).toFixed(1)}" width="7" height="7" fill="var(--ink)"/>`).join('')
      : `<path d="${path(comps.op)}" fill="none" stroke="var(--ink-3)" stroke-width="2"/>` + cp.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="var(--paper)" stroke="var(--ink-3)" stroke-width="2"/>`).join('');
  }).join('') + keys.map(key => {
    // 예측 점선: 마지막 실제 점에서 예측 점까지 동그란 점선으로 잇고, 예측 점은 속이 빈 모양
    const pts = []; for (let i = m0; i < N; i++) if (fc[key][i] != null) pts.push(i);
    if (!pts.length) return '';
    let j0 = pts[0] - 1; while (j0 >= m0 && comps[key][j0] == null) j0--;
    const seq = (j0 >= m0 ? [[j0, comps[key][j0]]] : []).concat(pts.map(i => [i, fc[key][i]]));
    const d = seq.map(([i, v], k) => (k ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
    const c = key === 'rev' ? 'var(--ink)' : 'var(--ink-3)';
    return `<path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="0.1 5" stroke-linecap="round"/>` + pts.map(i => key === 'rev'
      ? `<rect x="${(x(i) - 4).toFixed(1)}" y="${(y(fc.rev[i]) - 4).toFixed(1)}" width="8" height="8" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>`
      : `<circle cx="${x(i).toFixed(1)}" cy="${y(fc.op[i]).toFixed(1)}" r="4" fill="var(--ink-3)" stroke="var(--paper)" stroke-width="1.5"/>`).join('');
  }).join('');
  box.innerHTML = `<div class="tip"></div><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(a.name)}와 ${esc(s.name)} 실제 실적 비교">${g}${compSvg}<path d="${path(a.series)}" fill="none" stroke="var(--alt-line)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/><line class="xh" y1="${T}" y2="${H - B}" stroke="var(--ink-3)" stroke-dasharray="3 3" visibility="hidden"/><circle class="xd" r="4.5" fill="var(--alt-line)" stroke="var(--paper)" stroke-width="2" visibility="hidden"/></svg>`;
  bindHover(box, W, px => clamp(Math.round(m0 + (px - L) / (W - L - R) * Math.max(1, n - 1)), m0, N - 1), i => {
    const rows = keys.map(key => { const nm = key === 'rev' ? '매출' : '영업이익';
      return comps[key][i] == null && fc[key][i] != null ? `<br>노스트라 예측 ${nm} ${pct(fc[key][i])}` : `<br>실제 ${nm} ${comps[key][i] == null ? '빈칸' : pct(comps[key][i])}`; }).join('');
    return { x: x(i), y: a.series[i] == null ? null : y(a.series[i]), html: `<b>${QS[i].y}년 ${QS[i].q}분기</b><br>${esc(a.name)} ${a.series[i] == null ? '빈칸' : pct(a.series[i])}${rows}` };
  });
}

// 검증 분기 바꾸기: 버튼과 '직접 선택' 둘 다 여기로 (원본 setVq: 탭 innerHTML 대신 React로 탭을 다시 그림)
function setVq(s, i, keep, next = false){
  state.vq = i; state.vqNext = next;
  soft();
  placeGliders(); drawVerify(s, { keep });   // keep: 스크롤해서 바꾼 경우 → 차트 위치는 그대로
}

// AI 끄기·다른 화면으로 갈 때 패널을 닫음
function closeAIPanel(){
  state.aiSel = null; state.aiAsk = null;
  const p = document.getElementById('aiPanel'); if (p) { p.classList.remove('open'); p.setAttribute('aria-hidden', 'true'); }
  document.body.classList.remove('ai-side-open', 'ai-sheet-open');
}
export { altForecast, closeAIPanel, bindHover, drawQuarter2, drawQuarter, vfList, vfAll, vfDir, vfHit, vfRate, hasNext, isNextSel, loadMarket, idxOf, renderCompare, renderScore, renderPV, renderVF2, renderAI, aiCardHTML, drawVerify, drawPrice, drawAlt, setVq, bandW, bandDir };
