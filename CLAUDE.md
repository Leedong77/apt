# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 개요

**여기얼마집?** — 서울·경기 아파트 실거래가 조회 서비스. 취업용 포트폴리오.

- 화면: React 19 + Vite (`frontend/`), 지도는 카카오맵 JavaScript SDK, 차트는 recharts
- 서버: Spring Boot 4 (Java 21) + MyBatis + MySQL 8.4 (`backend/`)
- DB 설계: `schema.sql` (DB `apt_trade`, 표: apt_complex, apt_sale, apt_rent, member, favorite, collect_log, region)
- 데이터: 서울 25개 구 + 경기 전체(지역 72곳), 매매 약 400만 건, 전월세 약 130만 건
- 시연용(Firebase): https://apt-trade-7710c.web.app

## 명령어

화면 (`frontend/` 폴더에서):

```bash
npm run dev                 # 개발 서버(5173). /api 요청은 localhost:8080 서버로 넘어감
npx vite --mode demo        # 서버 없이 public/demo 파일로 도는 시연 모드
npm run lint
npm test                    # 테스트 전체 (vitest run)
npx vitest run src/utils/calc.test.js   # 테스트 하나만
```

서버 (`backend/` 폴더에서). 평소엔 IntelliJ에서 켜고 끈다:

```bash
./gradlew bootRun
./gradlew test
./gradlew test --tests "com.apttrade.backend.collect.MolitXmlParserTest"
```

시연용 다시 올리기 (`frontend/` 폴더에서, 서버가 켜져 있어야 함):

```bash
node scripts/export-demo.mjs
npx vite build --mode demo
firebase deploy --only hosting
```

- 서버 코드를 고치면 IntelliJ에서 서버를 껐다 켜야 반영된다. 화면 코드는 저장만 하면 반영된다.

## 구조

### 화면의 데이터 창구 (서버 모드 / 시연 모드)

화면은 항상 `src/api/tradeApi.js`만 부른다. 이 파일이 `VITE_DEMO` 값(`.env.demo`에서 `true`)에 따라 둘 중 하나로 연결한다.

- `serverApi.js`: Spring Boot 서버의 `/api/...`에 요청
- `demoApi.js`: `public/demo/*.json`(export-demo.mjs가 서버에서 뽑아 둔 파일)을 읽어서 serverApi와 똑같은 모양으로 답함

그래서 **서버 API의 응답 모양을 바꾸거나 함수를 추가하면 `serverApi.js`, `demoApi.js`, `tradeApi.js`, `scripts/export-demo.mjs` 네 곳을 함께 맞춰야** 시연용이 깨지지 않는다. 두 창구의 상수(최대 단지 수 등)도 서버와 같은 값으로 맞춰 둔다.

카카오맵 키는 `index.html`에서 `%VITE_KAKAO_MAP_KEY%`로 들어간다 (`.env.local`).

### 화면 상태

- `contexts/AuthContext`, `FavoriteContext`: 로그인·찜은 아직 서버 없이 브라우저 저장소(`utils/storage.js`)에만 저장한다. DB에 member/favorite 표는 이미 있다.
- `contexts/UnitContext`: 면적 단위(㎡/평) 전환
- 계산 로직은 `utils/`에 모여 있고 테스트(`*.test.js`)도 거기 있다.

### 서버

기능별 패키지(`collect`, `complex`, `trade`, `market`, `geocode`, `health`)마다 Controller → Service → Mapper(인터페이스) 구조. SQL은 `src/main/resources/mapper/*.xml`. DB 칸 이름은 camelCase로 자동 변환된다.

- `collect`: 국토부 실거래 API(`MolitApiClient` + `MolitXmlParser`)에서 구·월 단위로 받아, 그 구·월 거래를 지우고 다시 넣는다. 넣은 뒤 신고가(`new_high`)와 단지별 최근 거래 표(`apt_latest_sale`, `apt_latest_rent`)를 그 구 단위로 다시 계산한다. 지도·관심 단지의 "최근 거래"는 이 표에 적힌 거래 번호로 꺼내므로, 거래를 DB에 직접 넣거나 지웠다면 `/api/collect/latest/refresh`로 다시 계산해야 지도와 맞는다. 긴 작업은 `CollectJobService`가 스레드 하나로 돌리고 `/api/collect/job`으로 진행 상황을 본다.
- `geocode`: 카카오로 단지 좌표(lat/lng)를 채운다.
- `collect`와 `geocode` 컨트롤러는 `apttrade.admin.enabled=true`일 때만 만들어진다 (`@ConditionalOnProperty`).
- DB 아이디·비밀번호·API 키는 `backend/application-secret.properties`(resources 밖)에서 읽는다. `spring.config.import=optional:file:./...`라서 서버를 `backend/` 폴더 기준으로 실행해야 읽힌다. 파일이 없어도 오류 없이 켜지므로, DB 연결이 안 되면 이 파일 위치부터 의심한다.

### 지역 코드

부천(41192/41194/41196), 화성(41591/41593/41595/41597)은 새 구 코드만 사용한다. 옛 시 단위 코드는 쓰지 않는다.

## 작업 규칙

- `application-secret.properties` 내용은 절대 출력하지 않는다.
- 수집(데이터 받기, `/api/collect/*` 실행)은 국토부 API 호출량과 DB를 바꾸므로 먼저 물어본다.
- 화면 안내 문구는 담백하게 쓴다 (예: "2020년부터 2026년까지의 거래").
- 코드 주석은 기존처럼 한국어로, 쉽게 읽히게 쓴다.
- 배포 서버에도 `application-secret.properties`를 jar 옆에 따로 둬야 한다. 배포 도메인이 바뀌면 카카오 JavaScript SDK 허용 도메인에 추가하고, `frontend/index.html`의 `og:url`·`og:image` 전체 주소도 바꾼다.
