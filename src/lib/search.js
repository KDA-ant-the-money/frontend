/* 검색: 글자 일부(예: 삼), 초성(예: ㄴㄹ), 종목코드 앞자리로 찾기 (app.js 397~402줄) */
import { STOCKS } from './data.js';
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export const cho = t => [...t].map(ch => { const c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join('');
// 앞에서부터 한 글자씩 비교: 입력이 초성(ㄱ~ㅎ)이면 이름 글자의 초성과, 아니면 글자 그대로 비교 (영문은 대소문자 구분 없이)
export const prefix = (name, v) => [...v].every((ch, i) => { const n = name[i]; if (!n) return false; return /[ㄱ-ㅎ]/.test(ch) ? cho(n) === ch : n.toLowerCase() === ch.toLowerCase(); });
export const findStocks = v => { v = v.trim(); if (!v) return []; return STOCKS.filter(s => prefix(s.name, v) || s.code.startsWith(v.toUpperCase())).sort((a, b) => a.name.localeCompare(b.name, 'ko')).slice(0, 8); };
