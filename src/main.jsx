import { createRoot } from 'react-dom/client';
import { store } from './lib/format.js';
import { toast } from './lib/bus.js';
import { readAuthHash, syncFav, pullFav, auth, sendKakaoPending } from './lib/auth.js';
import { dlgBus } from './lib/bus.js';
import { render } from './lib/state.js';

// 로그인·카톡 연결에서 돌아왔으면 주소 뒤 토큰을 먼저 읽고 지움
const authNote = readAuthHash();
// 저장해 둔 화면 밝기(라이트/다크)가 있으면 먼저 적용
{ const t = store.get('theme', null); if (t) document.documentElement.dataset.theme = t; }

// 화면 자료(/api/screen)를 받은 뒤에 그림 (data.js의 top-level await, 원본과 같음)
const { default: App } = await import('./App.jsx');
const root = document.getElementById('root');
root.style.display = 'contents';   // 원본처럼 header·main이 body 바로 아래 있는 것과 같은 배치
createRoot(root).render(<App/>);
// 첫 그리기 = 원본 render() (after까지)
queueMicrotask(() => render());

// 이미 로그인해 있으면 열 때마다 서버 관심 종목으로 하트를 맞춤 (로그인 직후는 syncFav가 함)
if (auth.get() && !authNote?.sync) pullFav();
if (authNote?.pending) setTimeout(() => sendKakaoPending(), 600);
else if (authNote) setTimeout(async () => { toast(authNote.msg); if (authNote.sync) await syncFav(); if (authNote.open && auth.get()) dlgBus.emit('me'); }, 600);
