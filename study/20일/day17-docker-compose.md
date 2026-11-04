# 17일차: DB와 서버를 한 번에 (docker-compose)

## 오늘의 목표
- **docker-compose.yml**로 여러 컨테이너를 한 번에 띄울 수 있다
- 컨테이너끼리 **이름으로** 부르는 원리를 말할 수 있다
- **볼륨**으로 DB 데이터를 남기고, 내 컴퓨터의 데이터를 옮길 수 있다

## 1. 파일 세 개 만들기 (1시간)
`feature/docker` 브랜치에서, `apt` 폴더(맨 위)에 만듭니다. 한 줄씩 직접 칩니다.

### ① `docker/initdb/01-schema.sh`
MySQL 컨테이너가 **처음** 켜질 때 한 번 실행되는 스크립트입니다.
```sh
#!/bin/sh
# DB 컨테이너가 처음 만들어질 때 한 번 실행됩니다 (데이터 볼륨이 비어 있을 때만)
# 한글이 깨지지 않게 utf8mb4로 schema.sql을 넣습니다
mysql --default-character-set=utf8mb4 -uroot -p"$MYSQL_ROOT_PASSWORD" < /schema/schema.sql
```

### ② `.env.example` (GitHub에 올리는 견본)
```
# 이 파일을 복사해서 .env를 만들고 값을 채웁니다. .env는 GitHub에 올리지 않습니다
DB_ROOT_PASSWORD=
DB_USER=apt
DB_PASSWORD=
KAKAO_MAP_KEY=
```
그리고 `.env.example`을 복사해 `.env`를 만들고 값을 채웁니다. **`.gitignore`에 `.env`를 꼭 추가하세요.**
```
# 도커 실행용 비밀값
.env
```

### ③ `docker-compose.yml`
```yaml
# 실행: docker compose up -d --build
services:
  # MySQL
  db:
    image: mysql:8.4
    environment:
      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}   # .env에서 읽음
      MYSQL_DATABASE: apt_trade                  # 처음 켜질 때 이 DB를 만들고
      MYSQL_USER: ${DB_USER}                     # 이 사용자에게
      MYSQL_PASSWORD: ${DB_PASSWORD}             # 권한을 줌
      TZ: Asia/Seoul
    command: ["--character-set-server=utf8mb4", "--collation-server=utf8mb4_0900_ai_ci"]
    volumes:
      - db-data:/var/lib/mysql                          # 데이터는 볼륨에 (컨테이너를 지워도 남음)
      - ./docker/initdb:/docker-entrypoint-initdb.d:ro  # 처음 켜질 때 실행할 스크립트
      - ./schema.sql:/schema/schema.sql:ro
    ports:
      - "3307:3306"   # 내 컴퓨터에서 Workbench로 보려고 (배포할 때는 지웁니다)
    healthcheck:      # "DB가 준비됐나"를 5초마다 확인
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost", "-uroot", "-p${DB_ROOT_PASSWORD}"]
      interval: 5s
      retries: 30

  # Spring Boot 서버
  backend:
    build: ./backend            # backend/Dockerfile로 이미지를 만듦
    environment:
      # 주소의 "db"는 위의 서비스 이름. 같은 compose 안에서는 이름으로 서로를 찾습니다
      SPRING_DATASOURCE_URL: jdbc:mysql://db:3306/apt_trade?serverTimezone=Asia/Seoul&characterEncoding=UTF-8
      SPRING_DATASOURCE_USERNAME: ${DB_USER}
      SPRING_DATASOURCE_PASSWORD: ${DB_PASSWORD}
    ports:
      - "8081:8080"   # 확인용. 18일차에 nginx를 붙이면 지웁니다
    depends_on:
      db:
        condition: service_healthy   # DB가 준비된 뒤에 켜기

volumes:
  db-data:
```

## 2. 띄우기 (30분)
```bash
docker compose up -d --build
docker compose ps
docker compose logs -f backend      # Ctrl+C로 로그 보기만 끝냄 (서버는 계속 돔)
```
확인:
```bash
curl http://localhost:8081/api/health
```
`{"status":"ok","complexCount":0}`이면 **서버 → DB 연결 성공**. 아직 데이터가 없어서 0입니다.

## 3. 내 컴퓨터의 데이터 옮기기 (1시간)
내 컴퓨터 MySQL의 400만 건을 컨테이너 DB로 옮깁니다. 파일이 크고(수백 MB~1GB) 시간이 좀 걸립니다.

**① 내 컴퓨터 DB를 파일로 뽑기** (`apt` 폴더에서)
```bash
mysqldump -uroot -p --default-character-set=utf8mb4 --single-transaction --no-create-db apt_trade --result-file=apt_trade.sql
```
> `--result-file`을 쓰는 이유: 윈도우 PowerShell에서 `> 파일`로 저장하면 글자 방식이 바뀌어 한글이 깨질 수 있습니다.

**② 컨테이너로 복사해서 넣기**
```bash
docker compose cp apt_trade.sql db:/tmp/apt_trade.sql
docker compose exec db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" --default-character-set=utf8mb4 apt_trade < /tmp/apt_trade.sql'
```

**③ 확인**
```bash
curl http://localhost:8081/api/health
```
`complexCount`가 내 컴퓨터와 같으면 성공. `apt_trade.sql`은 GitHub에 올리지 않게 `.gitignore`에 `*.sql`이 아니라 **`apt_trade.sql`**만 추가하세요 (`schema.sql`은 올려야 하니까요).

## 4. 볼륨 확인 (20분)
```bash
docker compose down          # 컨테이너 지우기 (볼륨은 남음)
docker compose up -d
curl http://localhost:8081/api/health
```
데이터가 그대로 있습니다. 볼륨까지 지우려면 `docker compose down -v` (**주의: 데이터가 사라짐**).

## 스스로 확인
1. 서버 설정의 DB 주소가 `localhost`가 아니라 `db`인 이유는?
2. `depends_on`의 `condition: service_healthy`는 왜 필요한가요?
3. `.env`와 `.env.example`을 나눈 이유는?

<details><summary>정답 보기</summary>

1. 컨테이너마다 자기만의 `localhost`가 있어서, 서버 컨테이너의 localhost에는 DB가 없습니다. compose는 서비스 이름(`db`)으로 서로를 찾게 해 줍니다.
2. MySQL은 켜지는 데 시간이 걸려서, 준비되기 전에 서버가 연결하면 실패할 수 있습니다. healthcheck로 준비를 확인한 뒤 서버를 켭니다.
3. `.env`에는 진짜 비밀번호가 있어서 올리면 안 되고, `.env.example`은 "어떤 값이 필요한지" 알려주는 견본이라 올립니다. 받은 사람이 복사해서 채웁니다.
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
