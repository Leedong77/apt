# 매매 조회 SQL 비교

MySQL 8.4.11 로컬 DB에서 매매 4,491,438건, 전월세 1,957,564건, 단지 18,973곳을 보유한 상태로 측정했다. 아래 두 조회는 매매 데이터만 사용한다. 비교용 SQL은 같은 결과를 내도록 작성했다.

| SQL 실행 시간(ms) | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 중앙값 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 지도 · 요청 시 순위 계산 |94.1|114|90.3|81.5|77.5|79.5|78.8|81.5|
| 지도 · 요약 테이블 |3.40|4.72|4.06|4.14|3.24|4.49|3.54|4.06|
| 목록 · 조인 후 페이징 |32.2|47.1|34.6|30.3|29.6|36.9|35.4|34.6|
| 목록 · ID 선조회 |2.99|2.54|2.68|2.46|2.48|2.41|2.77|2.54|

## 재현 방법

1. 수집과 최근 거래 갱신이 끝난 DB에서 아래 쿼리로 좌표가 있는 단지 300곳을 고른다. 결과를 쉼표로 연결해 지도 쿼리 두 곳의 `IDS`에 넣는다.
2. 각 SELECT를 실행해 지도는 순서와 관계없이 1,107행, 목록은 순서까지 포함해 20행이 동일함을 확인했다. 데이터가 다르면 지도 결과 건수는 달라질 수 있다.
3. 각 쿼리 앞에 `EXPLAIN ANALYZE`를 붙인다. 위 표 순서로 한 번씩 예열하고 같은 순서를 7회 반복한다. 최상위 노드의 `actual time=a..b`에서 마지막 행까지 걸린 시간 b를 기록한다.

```sql
SELECT id FROM apt_complex WHERE lat IS NOT NULL AND lng IS NOT NULL ORDER BY id LIMIT 300;
```

단일 클라이언트에서 측정한 DB 실행 시간이다. 네트워크, 화면 렌더링, 수집 시 요약 테이블을 갱신하는 비용은 포함하지 않았다. 지도 표본은 ID순으로 고정했고 목록은 건너뛰는 행이 많은 500페이지를 골랐다. 다른 지역이나 첫 페이지에서도 같은 차이가 난다고 볼 수 없다.

## 지도에서 요청마다 평형별 최신 거래 계산

```sql
SELECT t.id, t.complex_id, c.apt_nm, CONCAT(g.sgg_nm, ' ', c.umd_nm), t.deal_date, t.deal_amount,
       TRUNCATE(t.exclu_area, 2), t.floor, t.dealing_type, t.canceled, t.new_high
FROM (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY complex_id, FLOOR(exclu_area)
        ORDER BY deal_date DESC, id DESC) AS rn
    FROM apt_sale WHERE canceled = 0 AND complex_id IN (IDS)
) ranked
JOIN apt_sale t ON t.id = ranked.id
JOIN apt_complex c ON c.id = t.complex_id
JOIN region g ON g.sgg_cd = c.sgg_cd
WHERE ranked.rn = 1;
```

## 지도에서 미리 저장한 거래 ID 조회

```sql
SELECT t.id, t.complex_id, c.apt_nm, CONCAT(g.sgg_nm, ' ', c.umd_nm), t.deal_date, t.deal_amount,
       TRUNCATE(t.exclu_area, 2), t.floor, t.dealing_type, t.canceled, t.new_high
FROM apt_latest_sale l
JOIN apt_sale t ON t.id = l.sale_id
JOIN apt_complex c ON c.id = l.complex_id
JOIN region g ON g.sgg_cd = c.sgg_cd
WHERE l.complex_id IN (IDS);
```

## 목록에서 조인 후 9,980행 건너뛰기

```sql
SELECT t.id, t.complex_id, c.apt_nm, CONCAT(g.sgg_nm, ' ', c.umd_nm), t.deal_date, t.deal_amount,
       TRUNCATE(t.exclu_area, 2), t.floor, t.dealing_type, t.canceled, t.new_high
FROM apt_sale t
JOIN apt_complex c ON c.id = t.complex_id
JOIN region g ON g.sgg_cd = c.sgg_cd
ORDER BY t.deal_date DESC, t.id DESC
LIMIT 20 OFFSET 9980;
```

## 목록에서 거래 ID 20개를 고른 뒤 조인

```sql
SELECT t.id, t.complex_id, c.apt_nm, CONCAT(g.sgg_nm, ' ', c.umd_nm), t.deal_date, t.deal_amount,
       TRUNCATE(t.exclu_area, 2), t.floor, t.dealing_type, t.canceled, t.new_high
FROM (SELECT id FROM apt_sale ORDER BY deal_date DESC, id DESC LIMIT 20 OFFSET 9980) picked
JOIN apt_sale t ON t.id = picked.id
JOIN apt_complex c ON c.id = t.complex_id
JOIN region g ON g.sgg_cd = c.sgg_cd
ORDER BY t.deal_date DESC, t.id DESC;
```

## 실행 계획 발췌

첫 번째 측정에서 일반 목록 쿼리는 조인 결과 10,000행 중 20행을 반환했다. ID를 먼저 고르면 인덱스를 읽는 범위는 남지만 상세 정보 조인은 20행으로 줄어든다.

```text
-> Limit/Offset: 20/9980 row(s)  (cost=2.24e+6 rows=20) (actual time=32.2..32.2 rows=20 loops=1)
    -> Nested loop inner join  (cost=2.24e+6 rows=10000) (actual time=0.711..32 rows=10000 loops=1)

-> Sort: t.deal_date DESC, t.id DESC  (actual time=2.97..2.99 rows=20 loops=1)
    -> Stream results  (cost=14674 rows=20) (actual time=2.43..2.53 rows=20 loops=1)
        -> Nested loop inner join  (cost=14674 rows=20) (actual time=2.42..2.5 rows=20 loops=1)
```
