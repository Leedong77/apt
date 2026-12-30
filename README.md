# 여기얼마집?

[![CI](https://github.com/Leedong77/apt/actions/workflows/ci.yml/badge.svg)](https://github.com/Leedong77/apt/actions/workflows/ci.yml)

서울·경기 아파트의 매매·전월세 실거래가를 지도와 단지별 그래프로 보는 서비스입니다.

**[지도 열기](https://apt-trade-7710c.web.app/) · [종로청계힐스테이트 거래 추이](https://apt-trade-7710c.web.app/complex/1) · [시장 동향](https://apt-trade-7710c.web.app/market)**

**개인 프로젝트 · 서울·경기 아파트 실거래 조회 서비스**

공인중개사로 일하면서 주변 단지의 최근 거래 가격을 비교하려면 아파트마다 상세 화면을 열어야 했습니다. 여러 단지의 가격 차이를 지도에서 바로 볼 수 있도록 조회 지역과 조건, 화면에 표시할 정보를 정했습니다.

데이터 수집과 조회 SQL을 포함한 구현에는 Claude Code와 Codex를 활용했습니다. 아래 표는 두 가지 매매 조회 방식의 로컬 MySQL 측정 기록입니다.<br>
2026.10.07 ~ 2026.11.12 최초 개발 · 2026.12 데이터 및 좌표 보완

## 매매 약 449만 건 환경에서 비교한 두 가지 조회 방식

| 조회 조건 | 비교 방식 | 적용한 방식 | SQL 실행 시간 중앙값 |
|---|---|---|---:|
| 지도 300개 단지의 평형별 최근 매매 | 요청마다 순위 계산 | 수집 시 최신 거래 ID 저장 | **81.5 → 4.06 ms** |
| 검색어 없는 매매 최신순 500페이지, 20건 | 조인 후 페이징 | ID 20개를 먼저 선택해 조인 | **34.6 → 2.54 ms** |

표의 수치는 로컬 MySQL 8.4.11에서 두 방식의 결과가 일치하는지 확인하고 각 쿼리를 예열한 뒤 7회 측정한 중앙값입니다. [비교 SQL과 실행 계획, 회차별 측정값](docs/query-performance.md)

## 시연 데이터

| 2026년 12월 20일 시연 데이터 | 범위 |
|---|---|
| 국토교통부 실거래가 공개 API | 서울 25개 구와 경기 47개 시·군·구 |
| 단지 | 전체 18,973곳 중 좌표가 있는 18,707곳을 지도에 표시 |
| 수집 기간 | 매매 2006년부터, 전월세 2023년 11월부터 |
| 최신 계약일 | 매매 12월 19일, 전월세 12월 18일 |
| 거래 내역 | 단지별 상세는 수집한 전체 내역, [목록](https://apt-trade-7710c.web.app/list)은 매매·전월세 각각 최근 2,000건 |

Firebase 시연 사이트는 미리 생성한 JSON을 읽습니다. **체험 로그인**은 별명만 사용하며, 같은 브라우저에서 같은 별명을 쓰면 관심 단지를 공유합니다. 서버 모드에서는 Spring Security 세션으로 인증하고 회원별 관심 단지를 MySQL에 저장합니다.

![지도 화면](docs/images/map.jpg)
![단지 상세 - 매매·전세 추이](docs/images/detail.jpg)
![시장 동향](docs/images/market.jpg)

## 주요 기능

| 화면 | 할 수 있는 것 |
|---|---|
| 지도 | 지도에 보이는 단지들의 최근 매매가·전세가·월세를 가격 표시로 보여줍니다. 평당가에 따라 색이 진해지고, 신고가는 빨간 점으로 표시합니다. 지역·단지명·지하철역으로 검색합니다 |
| 단지 상세 | 평형별 최근 거래, 전세가율, 매매·전세 추이 그래프(전체/최근 3년), 거래량, 월세 거래, 거래 내역 표. 저층·직거래·갱신 계약을 빼고 볼 수 있습니다. 작은 지도와 로드뷰 |
| 실거래 목록 | 전체 거래를 최신순·금액순으로 보고, 단지명으로 검색합니다 |
| 시장 동향 | 지역별 월별 거래량(36개월), 작년 같은 기간 대비 증감, 최근 신고가, 전세가율 높은 단지 |
| 중개보수 계산기 | 매매·전세·월세의 중개보수 상한액 (2021년 개정 요율표) |
| 회원·관심 단지 | 회원가입·로그인(세션), 관심 단지를 DB에 저장해 어느 기기에서나 같은 목록 |

## 기술

| 구분 | 기술 | 고른 이유 |
|---|---|---|
| 화면 | React 19, Vite, React Router | 지도·검색·그래프가 한 화면에서 함께 바뀌는 구조라 컴포넌트 단위로 상태를 나누기 좋음 |
| 지도 | 카카오맵 JavaScript SDK | 국내 주소·로드뷰·지하철역 검색을 함께 쓸 수 있음 |
| 그래프 | recharts | React 컴포넌트로 바로 쓰는 그래프 도구 |
| 서버 | Spring Boot 4 (Java 21) | 수집 작업과 조회 API를 분리하고 저장 단계에 트랜잭션을 적용 |
| DB 연결 | MyBatis | 거래 조회 조건과 조인 순서를 매퍼 XML에서 SQL로 관리 |
| DB | MySQL 8.4 | 윈도 함수(ROW_NUMBER, MAX OVER)로 신고가·최근 거래를 SQL 한 번에 계산 |
| 로그인 | Spring Security, BCrypt | 세션 방식. 화면과 서버가 같은 주소라 쿠키가 자연스럽고, 로그아웃하면 서버에서 바로 끊을 수 있음 |
| 시연 배포 | Firebase Hosting | 서버 없이 정적 파일만으로 시연 |
| 테스트 | JUnit 5, Spring Security Test, Testcontainers, Vitest | 로그인·권한은 mock Mapper로, SQL은 MySQL 8.4 컨테이너에서, 화면은 계산 함수 위주로 시험 |

## 구조

```mermaid
flowchart LR
    subgraph FE["화면 (React)"]
        pages["pages / components"] --> tradeApi["api/tradeApi.js<br/>(API 전환)"]
        tradeApi -->|평소| serverApi["serverApi.js"]
        tradeApi -->|시연용| demoApi["demoApi.js"]
    end

    serverApi -->|"/api/..."| controller
    demoApi --> demoFiles[("public/demo/*.json<br/>(미리 뽑아 둔 파일)")]

    subgraph BE["서버 (Spring Boot)"]
        security["Spring Security<br/>세션·CSRF"] --> controller["Controller"]
        controller --> service["Service"] --> mapper["Mapper (MyBatis)"]
        job["수집 작업<br/>CollectJobService"] --> molit["국토교통부 API"]
        job --> kakao["카카오 좌표 API"]
    end

    mapper --> db[("MySQL")]
    job --> db
```

- 화면은 항상 `tradeApi.js`만 부릅니다. 이 파일이 실행 방식에 따라 서버를 호출하는 모듈과 파일을 읽는 모듈 중 하나로 연결합니다. 두 모듈은 같은 이름, 같은 모양으로 응답하기 때문에 화면 코드는 차이를 모릅니다.
- 서버는 기능별 패키지(`collect`, `complex`, `trade`, `market`, `geocode`, `member`, `favorite`)마다 Controller → Service → Mapper로 나눴습니다.
- 수집·좌표 API는 기본적으로 등록되지 않습니다. 활성화하면 지정한 회원만 진행 상황 조회와 작업 실행이 가능하고, POST 요청에는 CSRF 토큰도 필요합니다.

### DB 테이블

```mermaid
erDiagram
    region ||--o{ apt_complex : "sgg_cd"
    apt_complex ||--o{ apt_sale : "단지의 매매"
    apt_complex ||--o{ apt_rent : "단지의 전월세"
    apt_complex ||--o{ apt_latest_sale : "평형별 최근 매매"
    apt_complex ||--o{ apt_latest_rent : "최근 전세·월세"
    member ||--o{ favorite : "찜"
    apt_complex ||--o{ favorite : "찜된 단지"

    apt_complex {
        bigint id PK
        char sgg_cd
        varchar umd_nm
        varchar jibun
        varchar apt_nm
        decimal lat
        decimal lng
    }
    apt_sale {
        bigint id PK
        bigint complex_id FK
        date deal_date
        int deal_amount
        decimal exclu_area
        tinyint canceled
        tinyint new_high
    }
    apt_rent {
        bigint id PK
        bigint complex_id FK
        date deal_date
        int deposit
        int monthly_rent
        varchar contract_type
    }
    apt_latest_sale {
        bigint complex_id PK
        int area_group PK
        bigint sale_id
    }
    apt_latest_rent {
        bigint complex_id PK
        char rent_kind PK
        bigint rent_id
    }
    member {
        bigint id PK
        varchar username UK
        varchar password_hash
    }
    favorite {
        bigint member_id PK
        bigint complex_id PK
    }
    region {
        char sgg_cd PK
        varchar sido_nm
        varchar sgg_nm
    }
    collect_log {
        bigint id PK
        varchar trade_type
        char sgg_cd
        char deal_ym
        int row_count
    }
```

전체 설계와 인덱스는 [`schema.sql`](schema.sql)에 있습니다.

## 고민하고 해결한 것

### 1. 400만 건에서 지도를 빠르게: "단지별 최근 거래" 테이블
지도에 단지 300곳이 보이면, 단지마다 "가장 최근 매매·전세·월세"를 골라야 합니다. 처음에는 요청마다 그 단지들의 거래 전체를 줄 세워(`ROW_NUMBER`) 골랐는데, 거래가 400만 건이 되자 지도를 움직일 때마다 느려졌습니다.

수집할 때 미리 계산해서 `apt_latest_sale`, `apt_latest_rent` 테이블에 "어느 거래가 최근인지" 번호만 적어 두고, 지도는 그 번호로 바로 꺼내도록 바꿨습니다. 거래 내용은 거래 테이블에만 있어서 같은 정보를 두 번 들고 있지 않습니다. 구 하나를 받을 때마다 그 구의 행만 지우고 다시 계산하며, 지우기와 넣기를 한 트랜잭션으로 묶어서 이 테이블을 다시 계산하는 동안에는 지도에 예전 값이 보입니다. 최근 달 거래를 다시 받으면 거래 번호가 새로 매겨져서 이 테이블이 지워진 번호를 가리키게 되는데, 이때는 그 달에 거래가 있던 단지의 최근 거래를 같은 트랜잭션에서 다시 계산합니다. 그래서 재수집 중에도 가격이 지도에서 빠지지 않습니다.

### 2. 목록 화면의 정렬: 번호만 먼저 고르기
검색어 없이 최신순으로 500페이지를 조회할 때 MySQL은 조인 결과 10,000행에서 앞의 9,980행을 건너뛰었습니다. 인덱스에서 거래 ID 20개를 먼저 고르면 단지명과 지역명을 붙이는 조인은 20행에만 필요합니다. 여전히 뒤쪽 페이지일수록 건너뛸 항목이 늘어나므로 500페이지까지로 제한했습니다.

### 3. 신고가 계산: 윈도 함수
"같은 단지·같은 평형에서 앞선 거래들의 최고가보다 비싸게 팔린 거래"를 신고가로 봅니다. 거래마다 앞선 거래를 다시 찾는 대신 `MAX(...) OVER (PARTITION BY 단지, 평형 ORDER BY 계약일 ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING)`으로 한 번에 계산합니다. 해제된 거래는 비교에서 뺍니다.

### 4. 실거래 신고의 시차
실거래는 계약 후 30일 안에 신고하면 되고, 해제 신고는 더 늦게 들어옵니다. 그래서
- 수집 작업은 최근 3개월은 이미 받았어도 항상 다시 받습니다 (그 구·그 달을 지우고 다시 넣기).
- 시장 동향의 "작년 대비"는 신고가 덜 끝난 지난달·이번 달을 빼고 두 달 전에서 끝나는 3개월로 비교합니다. 안 그러면 언제나 "작년보다 줄었다"로 나옵니다.
- 그래프에서 최근 두 달은 연한 색으로 칠하고 "신고가 덜 끝나 적게 나온다"고 적었습니다.

### 5. 늦게 도착한 응답 버리기
검색어를 빠르게 바꾸거나 지도를 연달아 움직이면, 앞서 보낸 요청의 응답이 나중에 도착할 수 있습니다. 데이터를 불러오는 공통 도구(`useAsync`)가 요청마다 요청 ID를 붙이고, 지금 조건의 요청 ID와 다른 응답은 버립니다. 응답에 "어느 조건에 대한 응답인지"를 같이 실어서, 예전 목록은 흐리게 보여주고 지도와 목록이 다른 곳을 가리키지 않게 했습니다.

### 6. 로그인 보안
- 비밀번호는 BCrypt로 바꾼 값만 저장합니다. BCrypt는 72바이트까지만 받아서, 글자 수(64자)와 따로 바이트 수(한글은 한 글자가 3바이트)도 확인합니다.
- 없는 아이디와 틀린 비밀번호에 같은 응답(401)을 줍니다. 다르게 응답하면 가입된 아이디를 알아낼 수 있습니다.
- 로그인할 때 세션 번호를 새로 바꿉니다 (세션 고정 공격 방지). 세션에는 비밀번호 해시를 넣지 않습니다.
- 세션 쿠키는 `HttpOnly`(자바스크립트로 못 읽음), `SameSite=Lax`이고, 데이터를 바꾸는 요청은 CSRF 확인값(`XSRF-TOKEN` 쿠키 → `X-XSRF-TOKEN` 헤더)이 맞아야 받습니다.
- 찜 주소는 회원 번호를 받지 않고 로그인 정보에서 꺼내서, 남의 찜은 볼 수도 바꿀 수도 없습니다.
- 서버는 오류의 자세한 내용(예: DB 오류 문구)을 응답에 싣지 않고, 화면은 상태 번호(401, 409 등)로 안내 문구를 고릅니다. 오류 응답은 ProblemDetail 형식(`status`, `detail`)으로 통일했습니다.

### 7. 외부 API를 믿지 않기
- 국토교통부 응답에 금액·면적·날짜가 빈 칸이거나 말이 안 되는 값(2월 30일)이 섞여 있어도, 그 거래만 건너뛰고 나머지는 저장합니다. 한 건 때문에 한 구의 한 달 치가 통째로 빠지지 않게 했습니다.
- 연속 5번 실패하면(하루 요청 한도 초과 등) 수집 작업이 스스로 멈추고, 다시 시작하면 받은 달은 건너뛰고 남은 것만 받습니다 (`collect_log`).
- API 조회는 트랜잭션 밖에서 끝낸 뒤, 저장만 한 트랜잭션으로 합니다(500건씩 묶어 INSERT). 조회가 실패하면 기존 데이터는 그대로 남고, 응답을 기다리는 동안 DB 커넥션을 잡고 있지 않습니다.
- XML을 읽을 때 외부 파일을 끌어오는 내용(XXE)을 막는 설정을 켰습니다.

### 8. 주소가 바뀌거나 지번이 없는 단지

지번만으로 찾지 못한 370건 중 36건은 동일 국토부 단지번호와 주소 정보를 대조해 보완했습니다. 카카오 도로명주소·건물명과 아파트 검색 결과를 교차 확인해 68건을 추가했습니다. 남은 266건은 위치를 확정하지 못해 지도 표시에서 제외했습니다.

[좌표 검색 코드](backend/src/main/java/com/apttrade/backend/geocode/KakaoGeocoder.java)는 지번, 건물번호가 있는 도로명주소, 단지명 순으로 검색합니다. 단지명이 같은 다른 동의 아파트나 단지 번호가 다른 건물은 자동 연결하지 않습니다. 수집 후 빈 좌표만 다시 조회합니다.

## 실행

JDK 21, MySQL 8.4, Node.js 22 기준입니다. 아래 명령은 Bash 기준이며 Windows PowerShell에서는 `./gradlew` 대신 `.\gradlew.bat`를 사용합니다.

### 서버 (`backend/`)
1. MySQL 8.4에서 `schema.sql`을 실행해 DB와 테이블을 만듭니다.
2. `backend/application-secret.properties`를 만들고 DB 아이디·비밀번호와 API 키를 적습니다. 이 파일은 GitHub에 올리지 않습니다.
   ```properties
   spring.datasource.username=...
   spring.datasource.password=...
   # 아래 설정은 로컬에서 거래 수집과 좌표 조회를 실행하는 경우에만 추가합니다.
   server.address=127.0.0.1
   molit.service-key=...
   kakao.rest-key=...
   ```
3. `backend/`에서 `./gradlew bootRun`으로 서버를 시작합니다. 새 DB에는 지역 정보만 있으므로 지도와 거래 목록을 채우려면 아래 수집 절차가 필요합니다.

### 로컬에서 데이터 수집하기

1. 아래 안내대로 프런트엔드를 실행하고 로컬 화면에서 회원가입합니다. MySQL에서 `SELECT id, username FROM member WHERE username = '본인아이디';`로 본인 계정의 번호를 확인합니다.
2. `backend/application-secret.properties`에 다음 설정을 추가하고 서버를 재시작합니다. 회원 번호가 없거나 0이면 누구도 수집할 수 없습니다. DB를 다시 만들 때는 기존 관리자 설정을 제거하고 회원 번호를 다시 확인하세요.

   ```properties
   apttrade.admin.enabled=true
   apttrade.admin.member-id=본인_회원번호
   ```

3. 로컬 화면에서 해당 계정으로 로그인한 다음 같은 탭의 개발자 도구 콘솔에서 실행합니다. 처음에는 시작 월을 이번 달로 지정해 전체 기간 수집을 피합니다. 지역은 서울·경기 전체이며 외부 API 호출량이 발생합니다.

   ```js
   const token = document.cookie.split('; ').find(v => v.startsWith('XSRF-TOKEN=')).split('=')[1]
   const now = new Date()
   const month = String(now.getFullYear()) + String(now.getMonth() + 1).padStart(2, '0')
   const response = await fetch(`/api/collect/job/start?saleFrom=${month}&rentFrom=${month}`, {
     method: 'POST', headers: { 'X-XSRF-TOKEN': decodeURIComponent(token) }
   })
   console.log(response.status, await response.text())
   // 진행 상황 확인
   console.log(await fetch('/api/collect/job').then(r => r.json()))
   ```

4. 전체 기간을 수집하려면 시작 주소에서 물음표 이후를 제거합니다(매매 2006년 1월, 전월세 2023년 11월부터). 수집 완료 후 관리 설정 두 줄을 제거하고 서버를 재시작합니다.

### 화면 (`frontend/`)
`frontend/.env.local`에 `VITE_KAKAO_MAP_KEY=발급받은_JavaScript_키`를 설정하고 카카오 앱의 허용 도메인에 `http://localhost:5173`을 등록합니다.
```bash
npm ci
npm run dev            # http://localhost:5173, /api 요청은 8080 서버로 넘어갑니다
```

시연용 데이터는 저장소에 포함하지 않습니다. 거래가 있는 로컬 서버를 실행한 뒤 `frontend/`에서 아래 순서로 생성합니다. 첫 명령은 기존 `public/demo`를 교체합니다.

```bash
node scripts/export-demo.mjs
npm run build -- --mode demo
npm run preview -- --port 5173
```

### 테스트
```bash
(cd backend && ./gradlew test)        # 로컬 DB와 비밀 파일 없이 실행합니다. SQL 테스트는 Docker가 있으면 MySQL 컨테이너에서 돌고, 없으면 건너뜁니다
(cd frontend && npm test && npm run lint)
```
GitHub에 올릴 때마다 GitHub Actions가 위 테스트를 자동으로 돌립니다.

## API

| 주소 | 설명 |
|---|---|
| `GET /api/complexes?swLat=&swLng=&neLat=&neLng=` | 지도 범위 안의 단지 요약 (최대 300곳) |
| `GET /api/complexes?ids=1,2,3` | 번호로 고른 단지 요약 |
| `GET /api/complexes/{id}` | 단지 정보와 모든 거래 |
| `GET /api/complexes/search?keyword=` | 단지 검색 ("오포 대성"처럼 지역을 섞어도 찾음) |
| `GET /api/trades?type=sale&keyword=&sort=&page=&size=` | 실거래 목록 |
| `GET /api/market?sggCd=11680` | 지역 시장 동향 |
| `GET /api/regions`, `GET /api/data-info` | 지역 목록, 데이터 기준일 |
| `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | 회원 |
| `GET /api/favorites`, `PUT·DELETE /api/favorites/{id}` | 관심 단지 (로그인 필요) |

## 알고 있는 한계
- 시연 사이트는 서버가 없어서 데이터가 파일을 뽑은 날에 멈춰 있고, 목록 화면은 최근 2,000건 안에서만 찾습니다.
- 로그인 시도 횟수 제한은 없습니다.
- 지도를 넓게 보면 단지가 300곳까지만 표시됩니다.
- 최근 달을 다시 수집한 뒤 그 구의 신고가 재계산이 끝날 때까지(구마다 몇 초)는 신고가 표시(빨간 점)가 빠져 있습니다. 가격은 계속 보입니다.
- 단지명 검색은 `LIKE '%검색어%'`라 인덱스를 타지 못합니다. 그래서 검색어를 2글자 이상으로 제한했습니다.
