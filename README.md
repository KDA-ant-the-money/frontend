# frontend

Nostra 웹 화면입니다. 빌드 없이 그대로 열리는 파일들이라 Vercel에서는 Framework Preset을 **Other**로 두면 됩니다.

| 파일 | 내용 |
|---|---|
| `index.html`, `style.css`, `app.js` | 화면 |
| `data.json` | 예측, 실제 실적, 대체데이터, 발표일 |
| `prices/` | 주가. 다시 내보낼 수 없는 자료라 저장소에 올리지 않습니다. 없으면 주가 선 없이 날짜만 나옵니다 |

로컬에서 보기: `npx serve .`
