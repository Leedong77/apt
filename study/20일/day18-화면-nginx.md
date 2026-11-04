# 18일차: 화면까지 한 번에 (nginx)

## 오늘의 목표
- 화면(React)을 빌드해서 **nginx**로 보여줄 수 있다
- nginx가 **화면 파일**과 **/api 요청**을 한 주소에서 나눠 주는 원리를 말할 수 있다
- `docker compose up` 한 줄로 화면 + 서버 + DB가 모두 뜬다

## 1. 왜 nginx? (20분)
개발할 때는 Vite 개발 서버(5173)가 화면을 보여주고 `/api`를 8080으로 넘겨 줬습니다 (`vite.config.js`의 proxy). 배포할 때는 Vite 개발 서버를 쓰지 않습니다. 대신:
- `npm run build` → `dist` 폴더에 **완성된 파일**(html, js, css)이 나옴
- **nginx**: 그 파일들을 빠르게 보여주는 웹 서버. 그리고 `/api`로 오는 요청은 서버 컨테이너로 넘겨 줌

```
브라우저 ──▶ nginx (80)
              ├ /api/...  ──▶ backend:8080 ──▶ db:3306
              └ 나머지    ──▶ dist 폴더의 파일
```
화면과 서버가 **같은 주소**라서 세션 쿠키가 그대로 동작하고, CORS 설정도 필요 없습니다 (8일차, 01 문서 용어 사전).

## 2. 파일 세 개 (1시간)
### ① `frontend/nginx.conf`
```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;

    # /api로 시작하는 요청은 서버 컨테이너로 넘깁니다 ("backend"는 compose의 서비스 이름)
    location /api/ {
        proxy_pass http://backend:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # 빌드할 때마다 이름이 바뀌는 파일들이라 오래 저장해 둬도 됩니다
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # /complex/12 같은 주소도 index.html을 보여주고, 화면 주소 처리는 React Router가 합니다
    location / {
        add_header Cache-Control "no-cache";
        try_files $uri $uri/ /index.html;
    }
}
```

### ② `frontend/Dockerfile`
```dockerfile
# ---- 1단계: 화면 빌드 ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# 카카오맵 키는 빌드할 때 index.html에 들어갑니다 (%VITE_KAKAO_MAP_KEY%)
ARG VITE_KAKAO_MAP_KEY
ENV VITE_KAKAO_MAP_KEY=$VITE_KAKAO_MAP_KEY
RUN npm run build

# ---- 2단계: nginx로 보여주기 ----
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
```

### ③ `frontend/.dockerignore`
```
node_modules
dist
.env.local
public/demo
```

## 3. compose에 화면 추가 (30분)
`docker-compose.yml`의 `services:` 아래에 추가합니다.
```yaml
  # 화면 (nginx)
  frontend:
    build:
      context: ./frontend
      args:
        VITE_KAKAO_MAP_KEY: ${KAKAO_MAP_KEY}
    ports:
      - "80:80"
    depends_on:
      - backend
```
그리고 `backend`의 `ports: - "8081:8080"`은 **지웁니다.** 이제 서버는 nginx를 거쳐서만 부르면 되니까요 (밖에서 서버에 직접 못 오게).

## 4. 띄우고 확인 (40분)
```bash
docker compose up -d --build
docker compose ps
```
브라우저에서 **http://localhost** (포트 번호 없이)
- [ ] 지도가 보인다 (카카오 개발자 콘솔의 JavaScript 키 "사이트 도메인"에 `http://localhost`가 있어야 합니다)
- [ ] 단지 상세 화면에서 새로고침해도 화면이 나온다 (`try_files` 덕분)
- [ ] 회원가입 → 로그인 → 찜 → 관심 단지가 된다
- [ ] F12 Network에서 `/api/...` 요청이 같은 주소(localhost)로 간다

## 5. 커밋 (10분)
```bash
git add backend/Dockerfile backend/.dockerignore frontend/Dockerfile frontend/.dockerignore frontend/nginx.conf docker-compose.yml docker/ .env.example .gitignore
git status        # .env와 apt_trade.sql이 목록에 없는지 꼭 확인!
git commit -m "도커로 화면·서버·DB를 한 번에 실행 (docker compose)"
```

## 스스로 확인
1. 배포할 때 Vite 개발 서버 대신 nginx를 쓰는 이유는?
2. `try_files $uri $uri/ /index.html`이 없으면 어떤 문제가 생기나요?
3. 화면과 서버를 nginx로 같은 주소에 둔 장점은?

<details><summary>정답 보기</summary>

1. Vite 개발 서버는 개발용이라 느리고 무겁습니다. 빌드한 파일은 그냥 정적 파일이라 nginx 같은 웹 서버가 빠르게 보여줍니다. nginx는 /api를 서버로 넘기는 일도 합니다.
2. `/complex/12` 같은 주소는 실제 파일이 아니라 React Router가 만든 주소라서, 그 주소에서 새로고침하면 nginx가 파일을 못 찾아 404가 납니다. 없으면 index.html을 주면 React가 주소를 보고 화면을 그립니다.
3. 세션 쿠키와 CSRF 쿠키가 그대로 동작하고, 다른 주소끼리 부를 때 필요한 CORS 설정이 필요 없습니다. 서버를 밖에 직접 노출하지 않아도 됩니다.
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
