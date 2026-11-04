# 15일차: 도커 기초, MySQL을 컨테이너로 띄우기

> 학원에서 도커를 배운 뒤에 하세요. 아직이면 3주차 내용을 먼저 해도 됩니다.

## 오늘의 목표
- **이미지, 컨테이너, 볼륨, 포트 연결**을 말할 수 있다
- 내 컴퓨터의 MySQL과 별개로, 도커로 MySQL을 띄우고 `schema.sql`로 표를 만든다

## 준비
- Docker Desktop 설치 (윈도우는 WSL2 사용 설정이 함께 나옵니다)
- 터미널에서 확인:
```bash
docker --version
docker compose version
```

## 1. 네 가지 용어 (30분)
| 용어 | 비유 | 이 프로젝트에서 |
|---|---|---|
| **이미지** | 설치 CD. 프로그램과 필요한 것을 통째로 담은 틀 | `mysql:8.4`, 우리 서버 이미지 |
| **컨테이너** | CD로 설치해서 **실행 중인** 프로그램 하나 | 돌고 있는 MySQL |
| **볼륨** | 컨테이너 밖의 외장 하드. 컨테이너를 지워도 남음 | DB 데이터 |
| **포트 연결** | 컨테이너 안의 문을 내 컴퓨터의 문에 이어 붙이기 | `3307:3306` |

**왜 도커?** "내 컴퓨터에서는 되는데요"가 사라집니다. MySQL 버전, 자바 버전, 설정을 파일로 적어 두면 어느 컴퓨터(학원, 집, 클라우드)에서든 **똑같이** 뜹니다.

## 2. MySQL 컨테이너 하나 띄우기 (40분)
내 컴퓨터 MySQL이 3306을 쓰고 있으니 **3307**로 연결합니다.

```bash
docker run -d --name apt-db-test -p 3307:3306 -e MYSQL_ROOT_PASSWORD=test1234 mysql:8.4
```
| 부분 | 뜻 |
|---|---|
| `-d` | 뒤에서 실행 |
| `--name apt-db-test` | 컨테이너 이름 |
| `-p 3307:3306` | 내 컴퓨터 3307 → 컨테이너 3306 |
| `-e MYSQL_ROOT_PASSWORD=...` | 환경 변수로 root 비밀번호 전달 |
| `mysql:8.4` | 쓸 이미지 |

확인:
```bash
docker ps                      # 실행 중인 컨테이너 목록
docker logs apt-db-test        # 로그. "ready for connections"가 나오면 준비 끝
```

## 3. 컨테이너 안으로 들어가 보기 (30분)
```bash
docker exec -it apt-db-test mysql -uroot -ptest1234 --default-character-set=utf8mb4
```
MySQL 안에서:
```sql
SELECT VERSION();
SHOW DATABASES;
exit
```
> `--default-character-set=utf8mb4`: 한글이 깨지지 않게 하는 설정입니다. 빼면 `schema.sql`의 한글 지역 이름을 넣다가 "Data too long" 오류가 날 수 있습니다 (03 문서 "검토하다 발견한 함정").

## 4. schema.sql 넣기 (30분)
`apt` 폴더에서:
```bash
docker cp schema.sql apt-db-test:/tmp/schema.sql
docker exec apt-db-test sh -c "mysql -uroot -ptest1234 --default-character-set=utf8mb4 < /tmp/schema.sql"
docker exec apt-db-test mysql -uroot -ptest1234 -e "USE apt_trade; SHOW TABLES; SELECT COUNT(*) FROM region;"
```
→ 표 9개, 지역 72곳이 나오면 성공.

> **윈도우 주의**: PowerShell에서는 `docker exec ... < 파일`처럼 `<`를 바로 쓸 수 없습니다. 그래서 위처럼 **파일을 컨테이너에 복사(`docker cp`)한 뒤 컨테이너 안에서** 넣습니다.

## 5. 지우고 다시 만들기 (20분)
```bash
docker stop apt-db-test
docker rm apt-db-test
docker run -d --name apt-db-test -p 3307:3306 -e MYSQL_ROOT_PASSWORD=test1234 mysql:8.4
docker exec apt-db-test mysql -uroot -ptest1234 -e "SHOW DATABASES;"
```
`apt_trade`가 **사라졌습니다.** 컨테이너를 지우면 안의 데이터도 지워지기 때문입니다. → 그래서 **볼륨**이 필요합니다 (17일차).

정리:
```bash
docker rm -f apt-db-test
```

## 스스로 확인
1. 이미지와 컨테이너의 차이는?
2. `-p 3307:3306`에서 앞 숫자와 뒤 숫자는 각각 무엇?
3. 컨테이너를 지웠더니 데이터가 사라졌습니다. 어떻게 해야 남나요?

<details><summary>정답 보기</summary>

1. 이미지는 실행할 수 있는 틀(설치 CD), 컨테이너는 그 틀로 실행한 것. 이미지 하나로 컨테이너를 여러 개 띄울 수 있습니다.
2. 앞은 내 컴퓨터의 포트, 뒤는 컨테이너 안의 포트.
3. 볼륨(`-v 이름:/var/lib/mysql`)을 연결하면 데이터가 컨테이너 밖에 저장돼서, 컨테이너를 지우고 다시 만들어도 남습니다.
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
