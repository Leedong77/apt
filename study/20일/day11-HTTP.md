# 11일차: HTTP (프로젝트로 배우기)

## 오늘의 목표
- HTTP 요청과 응답이 어떻게 생겼는지 말할 수 있다
- GET, POST, PUT, DELETE와 상태 번호(200, 201, 204, 400, 401, 403, 404, 409, 500)를 이 프로젝트의 예로 말할 수 있다
- REST가 무엇인지 말할 수 있다

## 1. 요청과 응답의 생김새 (30분)
F12 → Network → `login` 요청을 열고 아래와 짝지어 보세요.

```
POST /api/auth/login HTTP/1.1          ← 요청 줄: 메서드, 주소, 버전
Host: localhost:5173                    ← 머리말(헤더)들
Content-Type: application/json
Cookie: XSRF-TOKEN=abc...
X-XSRF-TOKEN: abc...
                                        ← 빈 줄
{"username":"tester","password":"..."}  ← 본문(바디)
```
```
HTTP/1.1 200                            ← 상태 줄: 상태 번호
Set-Cookie: JSESSIONID=...; HttpOnly; SameSite=Lax
Content-Type: application/json

{"username":"tester"}
```

## 2. 메서드 (40분)
README의 API 표를 보며 채웁니다.

| 메서드 | 뜻 | 이 프로젝트의 예 | 같은 요청을 두 번 보내면? |
|---|---|---|---|
| GET | 조회 (바꾸지 않음) | `GET /api/trades` | 결과 같음 |
| POST | 새로 만들기, 처리 요청 | | |
| PUT | 이 자리에 이것을 두기 | | |
| DELETE | 지우기 | | |

**멱등(idempotent)**: 여러 번 보내도 결과가 같은 것. GET, PUT, DELETE는 멱등이고, POST는 아닐 수 있습니다.
→ 찜하기를 POST가 아니라 **PUT**으로 만든 이유: 하트를 두 번 눌러도, 요청이 두 번 가도 찜은 하나입니다.

질문: `/api/collect/...`(관리용 수집)는 데이터를 바꾸는데 **GET**입니다. 왜 그렇게 했고, 무엇이 문제일 수 있나요? (`CollectController` 맨 위 주석)

## 3. 상태 번호 (40분)
직접 만들어 보면서 확인합니다.

| 번호 | 뜻 | 이 프로젝트에서 만드는 법 |
|---|---|---|
| 200 OK | 성공 | 아무 조회 |
| 201 Created | 만들어짐 | 회원가입 성공 |
| 204 No Content | 성공, 돌려줄 내용 없음 | 찜하기, 로그아웃 |
| 400 Bad Request | 요청이 잘못됨 | `/api/trades?type=abc` |
| 401 Unauthorized | 로그인 필요 / 로그인 실패 | 로그아웃 상태로 `/api/favorites` |
| 403 Forbidden | 거절 (권한, CSRF) | CSRF 머리말 없이 POST |
| 404 Not Found | 없음 | `/api/complexes/99999999` |
| 409 Conflict | 충돌 | 이미 있는 아이디로 가입 |
| 500 Internal Server Error | 서버 내부 오류 | (예전 버그: 아주 큰 페이지 번호) |

> 앞자리로 외우기: **2xx 성공, 4xx 요청한 쪽 잘못, 5xx 서버 잘못**

## 4. REST (30분)
**주소는 "무엇(자원)"**, **메서드는 "어떻게(동작)"**로 나누는 설계 방식입니다.

| 좋은 예 (이 프로젝트) | 나쁜 예 |
|---|---|
| `PUT /api/favorites/12` | `GET /api/addFavorite?id=12` |
| `DELETE /api/favorites/12` | `POST /api/deleteFavorite` |
| `GET /api/complexes/12` | `GET /api/getComplexDetail?id=12` |

## 5. 쿠키와 상태 없음(stateless) (20분)
HTTP는 **요청끼리 서로를 기억하지 않습니다**(stateless). 그래서 로그인 상태를 유지하려면 요청마다 "나 누구"를 보내야 하고, 그게 쿠키(세션 번호)입니다. (8일차와 연결)

## 직접 해 보기
1. 위 상태 번호 표의 400, 401, 403, 404, 409를 **직접** 하나씩 만들어 보고 Network 탭에서 확인하세요.
2. `CollectController` 주석의 "GET을 쓰는 이유"를 읽고, 이게 공개 서버였다면 어떤 문제가 생길 수 있는지 적어 보세요.

<details><summary>정답 보기</summary>

2. 관리자가 브라우저 주소창으로 바로 실행하려고 GET으로 열었고, 공개 서버에는 이 주소가 아예 없게(`@ConditionalOnProperty`) 막아 두었습니다. 공개 서버였다면, GET은 링크·이미지 주소만으로도 요청이 나가서, 누가 그 주소를 이미지로 심어 두면 관리자 브라우저가 수집을 실행해 버릴 수 있습니다 (CSRF는 보통 GET을 검사하지 않음). 데이터를 바꾸는 요청은 POST/PUT/DELETE로 하는 게 원칙입니다.
</details>

## 스스로 확인
1. 401과 403의 차이는?
2. PUT과 POST의 차이, 찜하기에 PUT을 쓴 이유는?
3. HTTP가 stateless라는 게 무슨 뜻이고, 로그인은 어떻게 유지하나요?

<details><summary>정답 보기</summary>

1. 401은 "누구인지 모름(로그인 필요/실패)", 403은 "누구인지는 알지만(또는 상관없이) 허락하지 않음". 이 프로젝트에서 CSRF 확인값이 틀리면 403.
2. PUT은 "이 자리에 이것을 둔다"라서 여러 번 해도 결과가 같고(멱등), POST는 보통 "새로 만든다"라서 두 번 하면 두 개가 생길 수 있습니다. 하트를 여러 번 눌러도 찜이 하나만 남게 PUT을 썼습니다.
3. 요청끼리 서로 기억하지 않는다는 뜻. 서버가 세션에 로그인 정보를 저장하고, 브라우저가 요청마다 세션 번호 쿠키를 보내서 유지합니다.
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
