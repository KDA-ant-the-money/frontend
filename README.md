# frontend

Nostra 웹 화면입니다. 빌드 없이 그대로 열리는 파일들이라 Vercel에서는 Framework Preset을 **Other**로 두면 됩니다.

## 배포 주소

| | 주소 |
|---|---|
| 화면 (Vercel) | https://nostra-kda5.vercel.app/ |
| 백엔드 API (Render) | https://backend-uz3o.onrender.com |

`main`에 push하면 Vercel이 자동으로 다시 배포합니다. 다른 브랜치에 push하면 미리보기 주소가 따로 생깁니다.
`main`의 화면은 `design/sua` 시안입니다 (2026-12-07 합침).

| 파일 | 내용 |
|---|---|
| `index.html` | 화면 뼈대 (상단바, 본문 자리) |
| `style.css` | 디자인 (라이트·다크 모드 포함) |
| `app.js` | 화면 동작 + 백엔드에서 자료·주가 받기 |
| `data.json` | 백엔드를 못 읽을 때 쓰는 예비 자료 (예전 고정본, 1,920개 종목) |

## 화면

| 주소 | 화면 |
|---|---|
| `#home` | 첫 화면 (검색, 예시 종목 카드) |
| `#stocks` | 전체 종목 (시장·업종 필터, 100개씩 더 보기) |
| `#stock-종목코드` | 종목 상세 (요약, 노스트라 적중률, 분기별 예측 오차율, 대체데이터, 비슷한 종목) |
| `#stock-종목코드-alt-번호` | 대체데이터 상세 |

## 자료

예측·실제 실적·대체데이터·발표일은 백엔드 `/api/screen`에서 받습니다. 수퍼베이스의 최신 자료라 업종 묶음(약 20개), 새로 들어온 회사(2,458곳), 고친 실적이 들어 있습니다. 못 받으면 `data.json`을 대신 읽습니다.

## 주가

주가는 백엔드에서 받습니다. 못 받으면 주가 칸만 비고 나머지는 그대로 나옵니다.
자료와 주가 모두 아래 주소를 씁니다.

- 배포된 화면: Render 백엔드(`https://backend-uz3o.onrender.com`). 무료라 오래 쉬면 첫 응답이 1분쯤 걸립니다.
- 내 PC(`localhost`, `127.0.0.1`): 로컬 백엔드(`http://localhost:3000`)
- 내 PC에서 Render 주가로 보고 싶으면 주소 끝에 `?api=render`를 붙입니다. 예: `http://localhost:5000/?api=render#stocks`

## 로컬에서 보기

```bash
npx serve . -l 5000
```

브라우저에서 `http://localhost:5000`을 엽니다. 로컬 백엔드가 3000번을 쓰므로 화면은 다른 번호(5000)로 띄웁니다.

`index.html`을 더블클릭해서 열면 `data.json`을 못 읽어서 빈 화면이 나옵니다. 꼭 위 명령처럼 서버로 띄워서 봅니다.
