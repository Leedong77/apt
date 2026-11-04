# 19일차: 클라우드에 올리기 (선택)

> **선택 과제입니다.** 돈이 들 수 있고(무료 기간이 끝나면 매달 요금), 시간이 많이 걸릴 수 있습니다.
> 18일차까지만 해도 README에 "docker compose 한 줄로 실행"을 쓸 수 있어서 충분히 의미가 있습니다.
> 하기로 했다면, **요금과 무료 조건은 꼭 그 회사 사이트에서 직접 확인**하세요. 자주 바뀝니다.

## 오늘의 목표
- 클라우드 서버 한 대에 18일차의 docker compose를 그대로 띄운다
- 시연 사이트에서 **진짜 로그인**까지 되게 한다

## 1. 어디에 올리나 (30분)
| 선택지 | 특징 |
|---|---|
| **AWS Lightsail** | 월 정액, 화면이 단순해서 처음에 쉬움 |
| **AWS EC2** | 가장 많이 쓰임. 이력서에 "AWS EC2"라고 쓸 수 있음. 설정할 게 많음 |
| 학원에서 쓰는 곳 | 학원에서 배운 곳이 있으면 그걸로 |

**서버 크기**: MySQL(400만 건) + Spring + nginx를 한 대에 올리면 **메모리 2GB 이상**을 권합니다. 1GB짜리 무료 서버는 메모리가 모자라 꺼질 수 있습니다 (스왑 메모리를 붙이면 버틸 수는 있음).

## 2. 순서 (2시간)
### ① 서버 만들기
- 운영체제: **Ubuntu** (최신 LTS)
- 방화벽(보안 그룹): **22**(SSH, 내 IP만), **80**(HTTP, 모두) 열기. **3306은 열지 않습니다** (DB를 인터넷에 내놓지 않음)

### ② 접속해서 도커 설치
```bash
ssh -i 내키.pem ubuntu@서버IP
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER     # 이후 sudo 없이 docker (다시 접속해야 적용)
```

### ③ 코드 받기
```bash
git clone https://github.com/Leedong77/apt.git
cd apt
```
> 저장소가 비공개면 GitHub 토큰이 필요합니다. 지원 전에 공개로 바꿀 거라면 먼저 공개로 바꾸는 게 편합니다.

### ④ 비밀값 파일 만들기
```bash
cp .env.example .env
nano .env        # 값 채우기. 비밀번호는 내 컴퓨터와 다른, 길고 무작위인 값으로
```

### ⑤ 배포용으로 compose 손보기
`docker-compose.yml`에서 `db`의 `ports: - "3307:3306"`을 **지웁니다** (DB를 밖에 열지 않기).

### ⑥ 띄우기, 데이터 옮기기
```bash
docker compose up -d --build
```
내 컴퓨터에서 `apt_trade.sql`을 서버로 보냅니다 (내 컴퓨터 터미널):
```bash
scp -i 내키.pem apt_trade.sql ubuntu@서버IP:~/apt/
```
서버에서 17일차 ②번과 같이 넣습니다.

### ⑦ 카카오 지도 도메인
카카오 개발자 콘솔 → 내 애플리케이션 → 플랫폼 → Web → 사이트 도메인에 `http://서버IP` 추가.

### ⑧ 확인
브라우저에서 `http://서버IP` → 회원가입 → 로그인 → 찜.

## 3. https (도메인이 있을 때, 선택)
도메인을 사서 서버 IP에 연결하고, https 인증서(Let's Encrypt, 무료)를 붙이면 주소창에 자물쇠가 생깁니다. 그때는 **꼭** 서버 설정에 아래 한 줄을 추가합니다 (README "알아두실 점"에 적어 둔 그 줄).
```properties
server.servlet.session.cookie.secure=true
```
compose에서는 `backend`의 `environment`에 `SERVER_SERVLET_SESSION_COOKIE_SECURE: "true"`로 줄 수 있습니다.

## 4. 끝나면 꼭
- 요금 알림(Billing alert) 설정
- 안 쓸 때는 서버를 **중지**하거나 삭제 (켜 두기만 해도 요금이 나갈 수 있음)
- `.env`의 비밀번호는 어디에도 올리지 않기

## 스스로 확인
1. 방화벽에서 3306을 열지 않는 이유는?
2. 서버 크기를 메모리 2GB 이상으로 권한 이유는?
3. https로 바꾸면 세션 쿠키 설정에 무엇을 추가해야 하고, 왜?

<details><summary>정답 보기</summary>

1. DB를 인터넷에 직접 노출하면 비밀번호 대입 공격 대상이 됩니다. DB는 같은 compose 안의 서버만 부르면 되니 밖에 열 필요가 없습니다.
2. MySQL, 자바(Spring), nginx가 한 대에서 같이 돌고, 자바와 MySQL이 메모리를 많이 씁니다. 모자라면 운영체제가 프로그램을 강제로 끕니다.
3. `Secure` 설정. https 연결에서만 쿠키를 보내게 해서, 암호화되지 않은 연결로 세션 번호가 새는 걸 막습니다.
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
