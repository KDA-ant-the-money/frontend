/* ============================================================
   포맷 & 공통 조각 (app.js에서 그대로 옮김)
   ============================================================ */
export const DAY = 864e5;
export const TODAY = new Date(); TODAY.setHours(0, 0, 0, 0);
export const addDays = (d, n) => new Date(d.getTime() + n * DAY);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;

export const fmt = n => n == null || isNaN(n) ? '-' : Math.round(n).toLocaleString('ko-KR');
export const eok = n => { if (n == null || isNaN(n)) return '-'; const a = Math.abs(n); return a >= 10000 ? (n / 10000).toFixed(a >= 100000 ? 1 : 2) + '조' : fmt(n) + '억'; };
export const pct = (v, d = 1) => v == null || isNaN(v) ? '-' : (v > 0 ? '+' : '') + v.toFixed(d) + '%';
export const dirCls = v => v > 0 ? 'up' : v < 0 ? 'down' : '';
// 받침 있으면 '과', 없으면 '와' (한울가스와 / 누리제지와 / 삼원케미칼과)
export const wa = w => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c <= 11171 && c % 28 ? '과' : '와'; };
export const md = d => `${d.getMonth() + 1}월 ${d.getDate()}일`;
export const ym = d => `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, '0')}`;
export const dday = d => d ? Math.ceil((d - TODAY) / DAY) : null;
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const store = {
  get(k, d){ try { const v = localStorage.getItem('nostra:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v){ try { localStorage.setItem('nostra:' + k, JSON.stringify(v)); } catch (e) {} },
};
// 실적 전망: 이번 분기 매출을 작년 같은 분기와 비교해 개선 / 유지 / 부진 세 단계로
export const verdict = s => { const o = s.outlook; if (o == null) return ['-', '', '알 수 없을']; return o === '개선' ? ['개선', 'up', '늘어날'] : o === '유지' ? ['유지', 'flat', '비슷할'] : ['부진', 'down', '줄어들']; };
export const hits8 = s => Math.round(s.hitRev / 100 * 8);
// 작은 추이 선: 경로 문자열만 계산 (그리는 것은 <Spark> 또는 spark())
export const sparkD = (vals, w = 96, h = 28) => { vals = (vals || []).filter(v => v != null && !isNaN(v)); if (vals.length < 2) return null; const mn = Math.min(...vals), mx = Math.max(...vals); return vals.map((v, i) => (i ? 'L' : 'M') + (i / (vals.length - 1) * w).toFixed(1) + ' ' + (h - 2 - (v - mn) / ((mx - mn) || 1) * (h - 4)).toFixed(1)).join(''); };
export const spark = (vals, color, w = 96, h = 28) => { const d = sparkD(vals, w, h); return d ? `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="${color}" stroke-width="1.6"/></svg>` : ''; };
// 실적 기준 (12-08): 자회사 실적까지 합친 연결, 이 회사만의 별도. 모르면 표시 안 함
export const BASIS = { CFS: ['연결', '자회사 실적까지 합친 연결 재무제표 기준이에요'], OFS: ['별도', '자회사 없이 이 회사만의 별도 재무제표 기준이에요'] };
// 데이터 부족 (12-08 사용자: 신규 상장 회사 등 이력이 짧을 때 '-' 대신 '데이터 부족'): 판정한 분기가 MIN_N개 미만이면 비율을 내지 않음
export const MIN_N = 4;
export const fewData = (v, n) => v == null || (n != null && n < MIN_N);
/** 첫 거래일이 3년 안이면 '2025년 11월 상장'과 설명 */
export const listedLabel = d => {
  if (!d) return null;
  const t = new Date(d + 'T00:00'), m = Math.round((Date.now() - t) / (30.44 * 864e5));
  if (m > 36) return null;
  return [`${t.getFullYear()}년 ${t.getMonth() + 1}월 상장`, `상장한 지 ${m < 1 ? '1개월이 안' : `${m}개월`}이라 과거 실적·주가 자료가 적어요. 적중률·오차율은 실적 발표가 ${MIN_N}번 넘게 쌓여야 계산해요`];
};
// '(연결)' 글자를 붙이면 뜻을 몰라서 (12-08 사용자) 이름에 점선 밑줄만, 마우스를 올리면 '연결 실적 · 설명'
export const RL = (s, k) => BASIS[s.basis] ? `<span class="bs-k" tabindex="0" title="${BASIS[s.basis][0]} 실적 · ${BASIS[s.basis][1]}">${k}</span>` : k;
export const HATCH = id => `<defs><pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="8" fill="var(--marker)"/><rect x="4" width="4" height="8" fill="var(--paper)"/></pattern></defs>`;
