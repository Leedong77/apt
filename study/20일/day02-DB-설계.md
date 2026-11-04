# 2일차: DB 표 설계

## 오늘의 목표
- 표 9개가 각각 무엇을 담는지, 서로 어떻게 이어지는지 말할 수 있다
- **기본 키, 외래 키, UNIQUE, 색인**이 무엇이고 왜 걸었는지 말할 수 있다

## 열어 볼 파일
- `schema.sql` (처음부터 끝까지 주석을 읽습니다)
- `README.md`의 "DB 표" 그림

## 따라 하기

### 1. 표 정리 (40분)
`schema.sql`을 읽으며 공책에 채웁니다.

| 표 | 한 줄이 뜻하는 것 | 기본 키 | 다른 표와의 연결 |
|---|---|---|---|
| apt_complex | 단지 하나 | id | |
| apt_sale | | | |
| apt_rent | | | |
| member | | | |
| favorite | | | |
| region | | | |
| collect_log | | | |
| apt_latest_sale | | | |
| apt_latest_rent | | | |

### 2. 용어 정리 (30분)
| 용어 | 뜻 | `schema.sql`에서 찾은 예 |
|---|---|---|
| 기본 키 (PRIMARY KEY) | 줄 하나를 콕 집는 이름표. 겹칠 수 없음 | `PRIMARY KEY (id)` |
| 외래 키 (FOREIGN KEY) | "이 값은 저 표에 꼭 있어야 한다"는 약속 | `fk_sale_complex` |
| UNIQUE | 겹치면 안 되는 칸 (기본 키는 아니지만) | |
| 색인 (KEY, INDEX) | 빨리 찾으려고 미리 정렬해 둔 목록 | |

### 3. MySQL에서 직접 물어보기 (1시간)
MySQL Workbench나 IntelliJ의 Database 창에서 `apt_trade`에 연결하고 쳐 봅니다. **SELECT만** 합니다(데이터를 바꾸지 않음).

```sql
-- 표마다 몇 줄?
SELECT COUNT(*) FROM apt_complex;
SELECT COUNT(*) FROM apt_sale;
SELECT COUNT(*) FROM apt_rent;

-- 단지 하나와 그 단지의 매매 거래 (두 표를 이어 붙이기 = JOIN)
SELECT c.apt_nm, s.deal_date, s.deal_amount, s.exclu_area, s.floor
FROM apt_sale s
JOIN apt_complex c ON c.id = s.complex_id
WHERE c.id = 1
ORDER BY s.deal_date DESC
LIMIT 10;

-- 단지에 지역 이름 붙이기
SELECT c.id, g.sgg_nm, c.umd_nm, c.apt_nm
FROM apt_complex c
JOIN region g ON g.sgg_cd = c.sgg_cd
LIMIT 10;

-- 회원과 찜 (회원가입·찜을 해 봤다면)
SELECT m.username, c.apt_nm
FROM favorite f
JOIN member m ON m.id = f.member_id
JOIN apt_complex c ON c.id = f.complex_id;
```

## 직접 해 보기
1. 강남구(`sgg_cd = '11680'`)에 단지가 몇 곳인지 세는 SQL을 직접 써 보세요.
2. `member` 표에서 `password_hash` 칸을 봅니다. 비밀번호가 그대로 보이나요?

<details><summary>정답 보기</summary>

1.
```sql
SELECT COUNT(*) FROM apt_complex WHERE sgg_cd = '11680';
```
2. `$2a$10$...`로 시작하는 60자 글자가 보입니다. BCrypt로 바꾼 값이라 원래 비밀번호로 되돌릴 수 없습니다 (8일차에 자세히).
</details>

## 스스로 확인
1. 단지와 매매 거래는 왜 한 표에 넣지 않고 두 표로 나눴나요?
2. `apt_complex`의 `UNIQUE KEY uk_complex (sgg_cd, umd_nm, jibun, apt_nm)`는 왜 걸었나요?
3. `favorite` 표의 기본 키가 `(member_id, complex_id)` 두 칸인 이유는?

<details><summary>정답 보기</summary>

1. 단지 하나에 거래가 수백~수천 건입니다. 한 표에 넣으면 단지 이름·주소가 거래마다 반복 저장되고, 단지 이름을 고치려면 수천 줄을 고쳐야 합니다. 나누면 단지 정보는 한 번만 저장하고 거래는 `complex_id`로 가리킵니다. (이렇게 중복을 없애는 것을 **정규화**라고 합니다.)
2. 국토부 자료에는 단지 고유 번호가 일정하지 않아서 "같은 구, 같은 동, 같은 지번, 같은 이름이면 같은 단지"로 봅니다. 수집할 때 같은 단지가 두 번 들어가지 않게 DB가 막아 줍니다.
3. "어느 회원이 어느 단지를 찜했다"는 짝 자체가 한 줄의 이름표이기 때문입니다. 같은 짝은 두 번 들어갈 수 없어서, 같은 단지를 두 번 찜하는 일이 DB에서 막힙니다. 회원과 단지는 **다대다** 관계(한 회원이 여러 단지, 한 단지를 여러 회원이)라서 가운데에 이런 표를 둡니다.
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
