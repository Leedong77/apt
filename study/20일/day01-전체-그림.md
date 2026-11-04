# 1일차: 전체 그림, 직접 실행

## 오늘의 목표
- 이 프로젝트가 **화면 / 서버 / DB** 세 조각이고, 각각 어느 폴더에 있는지 말할 수 있다
- 서버와 화면을 직접 켜고, 브라우저 개발자 도구에서 요청이 오가는 걸 눈으로 본다

## 열어 볼 파일
- `README.md` (main 브랜치): 구조도 그림
- `study/01-코드-해설.md`: 1장 "큰 그림"
- 폴더: `backend/src/main/java/com/apttrade/backend/`, `frontend/src/`

## 따라 하기

### 1. 폴더 구조 적어 보기 (30분)
IntelliJ 왼쪽 프로젝트 창을 펼치면서, 공책에 아래 표를 **직접** 채웁니다.

| 폴더 | 무엇이 들어 있나 (내 말로) |
|---|---|
| `backend/.../complex` | |
| `backend/.../trade` | |
| `backend/.../member` | |
| `backend/.../favorite` | |
| `backend/src/main/resources/mapper` | |
| `frontend/src/pages` | |
| `frontend/src/components` | |
| `frontend/src/api` | |
| `frontend/src/contexts` | |
| `frontend/src/utils` | |
| `schema.sql` | |

> 힌트: 파일 이름과 맨 위 주석만 읽어도 채울 수 있습니다.

### 2. 직접 켜기 (30분)
1. MySQL이 켜져 있는지 확인
2. IntelliJ에서 서버(`BackendApplication`) 실행 → 콘솔에 `Started BackendApplication`이 나오면 성공
3. 터미널에서 `frontend` 폴더로 가서 `npm run dev`
4. 브라우저에서 http://localhost:5173

### 3. 요청 눈으로 보기 (1시간)
1. 크롬에서 **F12** → **Network** 탭 → 위쪽 필터에서 **Fetch/XHR** 선택
2. 지도를 조금 움직여 봅니다
3. 목록에 새로 생긴 `complexes?swLat=...` 줄을 누릅니다
   - **Headers** 탭: `Request URL`, `Request Method`, `Status Code`를 찾아 공책에 적기
   - **Response** 탭: 서버가 돌려준 JSON. `complex`, `lastSale`, `lastJeonse`가 보이나요?
4. 다른 화면도 해 봅니다
   - 단지 하나 클릭 → `complexes/숫자` 요청
   - 목록 화면 → `trades?type=sale&...` 요청
   - 시장 동향 → `market?sggCd=...` 요청

### 4. 서버에 직접 물어보기 (30분)
브라우저 주소창에 직접 쳐 봅니다. 화면 없이 서버만 부르는 겁니다.
```
http://localhost:8080/api/health
http://localhost:8080/api/data-info
http://localhost:8080/api/regions
http://localhost:8080/api/trades?type=sale&page=1&size=3
http://localhost:8080/api/complexes/1
```

## 직접 해 보기
`/api/trades?type=sale&page=1&size=3`에서 `size`를 `1000`으로 바꿔 보세요. 몇 건이 오나요? 왜 그럴까요?
→ `backend/.../trade/TradeController.java`에서 이유를 찾아 보세요.

<details><summary>정답 보기</summary>

100건이 옵니다. `TradeController`의 `MAX_SIZE = 100` 때문입니다.
```java
int safeSize = Math.min(Math.max(size, 1), MAX_SIZE);
```
주소는 누구나 손으로 고칠 수 있어서, 서버가 범위를 바로잡습니다. "누가 size=1000000을 넣어도 서버가 버티도록" 막는 장치입니다.
</details>

## 스스로 확인 (소리 내어 답하기)
1. 화면(5173)에서 `/api/...`로 보낸 요청이 어떻게 서버(8080)에 도착하나요?
2. 서버의 답은 어떤 모양(형식)인가요?
3. 이 프로젝트의 세 조각과 각각 쓴 기술을 말해 보세요.

<details><summary>정답 보기</summary>

1. `frontend/vite.config.js`의 `proxy` 설정이 `/api`로 시작하는 요청을 `http://localhost:8080`으로 넘겨 줍니다. 그래서 브라우저 입장에서는 같은 주소(5173)에 보낸 것처럼 보입니다.
2. JSON입니다. 자바에서 돌려준 객체(record)를 Spring이 자동으로 JSON으로 바꿉니다.
3. 화면: React + Vite (지도는 카카오맵, 그래프는 recharts) / 서버: Spring Boot + MyBatis / DB: MySQL
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
