# frontend

Nostra 웹 화면입니다. 빌드 없이 그대로 열리는 파일들이라 Vercel에서는 Framework Preset을 **Other**로 두면 됩니다.

| 파일 | 내용 |
|---|---|
| `index.html`, `style.css`, `app.js` | 화면 |
| `data.json` | 예측, 실제 실적, 대체데이터, 발표일 |

주가는 백엔드에서 받습니다. 배포한 뒤 `app.js`의 `API`에 Render 주소를 넣습니다.

로컬에서 보기: `npx serve .`
