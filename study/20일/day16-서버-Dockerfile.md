# 16일차: 서버 이미지 만들기 (Dockerfile)

## 오늘의 목표
- **Dockerfile**을 직접 쓰고, 한 줄 한 줄이 무엇인지 말할 수 있다
- **멀티 스테이지 빌드**가 무엇이고 왜 쓰는지 말할 수 있다
- 비밀값(DB 비밀번호)을 이미지에 넣지 않고 **환경 변수**로 주는 이유를 말할 수 있다

## 시작 전에
```bash
git checkout main
git checkout -b feature/docker
```
16~18일차는 이 브랜치에서 합니다. 다 되면 main에 합칩니다.

## 1. 먼저 손으로 해 보기 (20분)
도커가 할 일을 먼저 손으로 해 봅니다. `backend` 폴더에서:
```bash
./gradlew bootJar
ls build/libs          # backend-0.0.1-SNAPSHOT.jar
java -jar build/libs/backend-0.0.1-SNAPSHOT.jar
```
IntelliJ 없이 서버가 켜집니다. **jar 파일 하나 = 서버 전체**입니다. 도커는 이 과정을 상자 안에서 대신 해 줍니다.

## 2. Dockerfile 쓰기 (1시간)
`backend/Dockerfile`을 새로 만들고, **아래를 보고 한 줄씩 직접 칩니다** (복사 금지, 치면서 주석을 읽기).

```dockerfile
# ---- 1단계: 만들기 (JDK: 자바 코드를 jar로 만드는 도구가 든 이미지) ----
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app

# 라이브러리 목록부터 복사해서 미리 받아 둡니다
# 코드만 바뀌었을 때는 이 단계를 다시 하지 않아서(캐시) 다시 만들기가 빨라집니다
COPY gradlew settings.gradle build.gradle ./
COPY gradle gradle
RUN chmod +x gradlew && ./gradlew dependencies --no-daemon > /dev/null

# 코드를 복사하고 jar를 만듭니다. 테스트는 GitHub Actions에서 따로 돌리므로 여기서는 건너뜁니다
COPY src src
RUN ./gradlew bootJar --no-daemon -x test \
    && mv build/libs/$(ls build/libs | grep -v plain) app.jar

# ---- 2단계: 실행 (JRE: 실행만 하는 가벼운 이미지) ----
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/app.jar app.jar

# 이 컨테이너는 8080 문을 씁니다 (안내용)
EXPOSE 8080

# DB 주소, 아이디, 비밀번호는 여기에 적지 않습니다. 실행할 때 환경 변수로 받습니다 (17일차)
ENTRYPOINT ["java", "-jar", "app.jar"]
```

그리고 `backend/.dockerignore` (이미지에 넣지 않을 파일):
```
build
.gradle
.idea
*.iml
application-secret.properties
```

> **`application-secret.properties`를 꼭 빼세요.** 이미지는 다른 곳(클라우드, 도커 허브)으로 옮겨질 수 있어서, 이미지 안에 비밀번호가 들어가면 새어 나갑니다.

## 3. 한 줄씩 이해하기 (30분)
| 줄 | 뜻 |
|---|---|
| `FROM ... AS build` | 이 이미지에서 시작. 이름을 build로 |
| `WORKDIR /app` | 상자 안의 작업 폴더 |
| `COPY a b` | 내 컴퓨터의 a를 상자 안 b로 복사 |
| `RUN ...` | 상자 안에서 명령 실행 (이미지를 만들 때 한 번) |
| `COPY --from=build` | 1단계 상자에서 결과물만 꺼내 오기 |
| `ENTRYPOINT` | 컨테이너가 켜질 때 실행할 명령 |

**멀티 스테이지란?** 1단계(JDK, Gradle, 라이브러리 캐시)는 크고, 실행에는 필요 없습니다. 2단계에 jar만 옮겨 담아서 **최종 이미지가 가볍고**, 소스 코드도 들어가지 않습니다.

## 4. 만들고 실행하기 (40분)
`backend` 폴더에서:
```bash
docker build -t apt-backend .
docker images | grep apt-backend
```

DB 없이 켜 보기 (DB 연결은 첫 요청 때 하므로 서버는 켜집니다):
```bash
docker run --rm -p 8081:8080 apt-backend
```
다른 터미널에서:
```bash
curl http://localhost:8081/api/auth/me
```
`{"username":null}`이 오면 서버는 동작합니다. `/api/health`는 DB가 없으니 오류가 납니다. Ctrl+C로 끕니다.

## 스스로 확인
1. 멀티 스테이지 빌드를 쓰는 이유는?
2. `COPY build.gradle`을 `COPY src`보다 먼저 하는 이유는?
3. 비밀번호를 Dockerfile이나 이미지에 넣으면 안 되는 이유와, 대신 어떻게 주나요?

<details><summary>정답 보기</summary>

1. 만드는 도구(JDK, Gradle)는 크고 실행에는 필요 없어서, 결과물(jar)만 가벼운 실행용 이미지에 옮겨 담으려고. 최종 이미지가 작고 소스 코드도 안 들어갑니다.
2. 도커는 줄마다 결과를 캐시합니다. 라이브러리 목록(build.gradle)은 잘 안 바뀌니 먼저 받아 두면, 코드만 바꿨을 때 라이브러리를 다시 받지 않아 빠릅니다.
3. 이미지는 다른 곳으로 옮겨지고 누구나 안을 열어 볼 수 있어서 새어 나갑니다. 실행할 때 환경 변수(`-e`, compose의 `environment`, `.env` 파일)로 줍니다. Spring은 `SPRING_DATASOURCE_PASSWORD` 같은 환경 변수를 `spring.datasource.password` 설정으로 알아서 읽습니다.
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
