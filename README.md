# frontend

Nostra 웹 화면입니다. 2026-12-08부터 React(Vite)로 바꿨습니다 (옛 app.js 화면을 옮김). Vercel 빌드 설정은 `vercel.json`(npm run build → dist)에 있습니다.

```
npm install
npm run dev      # localhost:5173, API는 localhost:3000 (주소 뒤 ?api=render 면 Render)
npm run build    # dist/
```

## 배포 주소

| | 주소 |
|---|---|
| 화면 (Vercel) | https://nostra-kda5.vercel.app/ |
| 백엔드 API (Render) | https://backend-uz3o.onrender.com |

`main`에 push하면 Vercel이 자동으로 다시 배포합니다. 다른 브랜치에 push하면 미리보기 주소가 따로 생깁니다.
`main`의 화면은 `design/sua` 시안입니다 (2026-12-07 합침).

| 폴더 | 내용 |
|---|---|
| `src/pages` | 화면 (홈·전체 종목·종목 상세·대체데이터 상세) |
| `src/components` | 상단 바·검색·창·알림 |
| `src/lib` | 자료 읽기(data.js, /api/screen), 로그인, 차트, 형식 |
| `public` | style.css, ai-panel.css, sw.js(웹 푸시), manifest, market.json |
