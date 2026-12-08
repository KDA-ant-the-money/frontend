/* 백엔드 주소: 내 PC에서 열면 로컬 백엔드, 배포된 화면은 Render 백엔드 (무료라 오래 쉬면 첫 응답이 1분쯤 걸림) */
/* 주소 끝에 ?api=render 를 붙이면 내 PC에서도 Render 백엔드 주가로 볼 수 있음 */
export const RENDER = 'https://backend-uz3o.onrender.com';
export const API = new URLSearchParams(location.search).get('api') === 'render' ? RENDER : (location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? 'http://localhost:3000' : RENDER;
