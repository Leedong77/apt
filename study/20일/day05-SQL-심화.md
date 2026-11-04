# 5일차: SQL 심화 (창 함수, 빠른 목록)

## 오늘의 목표
- **창 함수**(`ROW_NUMBER`, `MAX() OVER`)가 `GROUP BY`와 어떻게 다른지 말할 수 있다
- 신고가를 어떻게 계산하는지 말할 수 있다
- 목록 화면을 빠르게 한 "번호 먼저 고르기"를 말할 수 있다

## 열어 볼 파일
- `backend/src/main/resources/mapper/CollectMapper.xml` → `markNewHigh`, `insertLatestSales`
- `backend/src/main/resources/mapper/TradeMapper.xml` → `findSales` (검색어 없을 때)

## 따라 하기

### 1. 연습용 표로 창 함수 배우기 (1시간)
실제 데이터를 건드리지 않게 **연습용 DB**를 따로 만듭니다.

```sql
CREATE DATABASE IF NOT EXISTS practice;
USE practice;

CREATE TABLE deal (
  id INT PRIMARY KEY,
  apt VARCHAR(10),
  deal_date DATE,
  amount INT
);
INSERT INTO deal VALUES
 (1, 'A단지', '2024-01-10', 50000),
 (2, 'A단지', '2024-03-05', 52000),
 (3, 'A단지', '2024-05-20', 51000),
 (4, 'A단지', '2024-08-01', 55000),
 (5, 'B단지', '2024-02-11', 30000),
 (6, 'B단지', '2024-06-30', 33000);
```

**GROUP BY**: 묶음마다 **한 줄**로 줄어듭니다.
```sql
SELECT apt, MAX(amount) FROM deal GROUP BY apt;
```

**창 함수**: 줄 수는 **그대로**, 묶음 안에서 계산한 값을 옆에 붙입니다.
```sql
-- 단지마다 최신순 순위
SELECT apt, deal_date, amount,
       ROW_NUMBER() OVER (PARTITION BY apt ORDER BY deal_date DESC) AS rn
FROM deal;

-- 단지마다 가장 최근 거래만 (rn = 1) → insertLatestSales와 같은 원리
SELECT * FROM (
  SELECT apt, deal_date, amount,
         ROW_NUMBER() OVER (PARTITION BY apt ORDER BY deal_date DESC) AS rn
  FROM deal
) t WHERE t.rn = 1;

-- 거래마다 "나보다 앞선 거래들의 최고가" → markNewHigh와 같은 원리
SELECT apt, deal_date, amount,
       MAX(amount) OVER (PARTITION BY apt ORDER BY deal_date
                         ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS prev_max
FROM deal;
```
마지막 결과에서 `amount > prev_max`인 줄이 신고가입니다. 어느 거래인가요?

| 부분 | 뜻 |
|---|---|
| `PARTITION BY apt` | 단지별로 따로 계산 |
| `ORDER BY deal_date` | 날짜 순서로 줄 세움 |
| `ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING` | 맨 처음부터 **바로 앞 줄까지** (나는 빼고) |

### 2. 실제 SQL과 비교 (30분)
`CollectMapper.xml`의 `markNewHigh`를 열어서, 연습 SQL과 다른 점을 찾습니다.
- `PARTITION BY complex_id, FLOOR(exclu_area)` ← 단지 **와 평형**별로
- `WHERE canceled = 0` ← 해제된 거래는 빼고
- 바깥의 `UPDATE ... SET s.new_high = 1` ← 계산 결과로 표시하기

### 3. 번호 먼저 고르기 (1시간)
`TradeMapper.xml`의 `findSales` (검색어 없을 때)를 봅니다.

설명을 위해 줄인 모양입니다 (그대로 실행하는 SQL이 아님).
```
SELECT ... 모든 칸 ...
FROM ( SELECT s.id FROM apt_sale s ORDER BY s.deal_date DESC, s.id DESC LIMIT 20 OFFSET 0 ) picked
JOIN apt_sale s ON s.id = picked.id
JOIN apt_complex c ...
JOIN region g ...
```
- 안쪽: **색인(deal_date)만 보고** 번호 20개만 고릅니다. 표의 다른 칸을 읽지 않아서 빠릅니다.
- 바깥: 그 20개에만 나머지 칸과 단지 이름을 붙입니다.

만약 처음부터 400만 줄을 JOIN한 다음 정렬했다면? → JOIN을 400만 번 한 뒤에 20개만 씁니다.

## 직접 해 보기 (연습용 DB에서)
1. `deal` 표에서 단지마다 **가장 비싼 거래의 날짜**를 창 함수로 구해 보세요.
2. 단지마다 거래 금액의 **누적 합계**를 날짜순으로 구해 보세요. (힌트: `SUM(amount) OVER (...)`)

<details><summary>정답 보기</summary>

1.
```sql
SELECT * FROM (
  SELECT apt, deal_date, amount,
         ROW_NUMBER() OVER (PARTITION BY apt ORDER BY amount DESC) AS rn
  FROM deal
) t WHERE t.rn = 1;
```
2.
```sql
SELECT apt, deal_date, amount,
       SUM(amount) OVER (PARTITION BY apt ORDER BY deal_date) AS running_total
FROM deal;
```
</details>

## 스스로 확인
1. `GROUP BY`와 창 함수의 차이는?
2. 신고가는 어떤 기준이고, SQL에서 어떻게 계산하나요?
3. 목록 화면에서 "번호 먼저 고르기"를 한 이유는?

<details><summary>정답 보기</summary>

1. GROUP BY는 묶음마다 한 줄로 줄어들고, 창 함수는 줄 수는 그대로 두고 묶음 안에서 순위·최대값 같은 값을 줄마다 붙입니다.
2. 같은 단지·같은 평형에서 그 거래 전까지의 최고가보다 비싸면 신고가. `MAX() OVER (PARTITION BY 단지, 평형 ORDER BY 계약일 ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING)`로 앞선 최고가를 구하고 그보다 크면 표시. 해제된 거래는 뺍니다.
3. 400만 줄을 다 합친 뒤 정렬하면 느려서, 색인으로 이번 페이지 번호 20개만 먼저 고르고 그 20개에만 나머지를 붙였습니다.
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
