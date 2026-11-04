# 12일차: 색인과 트랜잭션

## 오늘의 목표
- **EXPLAIN**으로 SQL이 색인을 타는지 확인할 수 있다
- 색인의 장단점과 "언제 안 타는지"를 말할 수 있다
- **트랜잭션**과 **ACID**를 이 프로젝트의 수집 예로 말할 수 있다

## 1. 색인이 뭔가 (20분)
책 뒤의 **찾아보기**와 같습니다. "ㅂ - BCrypt 132쪽"처럼 **정렬된 목록**이라, 책 전체를 넘기지 않고 바로 찾습니다.
- 장점: 찾기·정렬이 빨라짐
- 단점: 넣기·고치기가 느려짐(찾아보기도 고쳐야 하니까), 저장 공간을 씀
→ 그래서 **자주 쓰는 조회에만** 겁니다.

`schema.sql`에서 `apt_sale`의 색인 4개를 찾고, 각각 어떤 화면을 위한 것인지 주석에서 확인하세요.

## 2. EXPLAIN 실습 (1시간) ⭐
SQL 앞에 `EXPLAIN`을 붙이면 실행하지 않고 **어떻게 실행할지 계획**만 보여줍니다. (데이터는 바뀌지 않습니다)

```sql
USE apt_trade;

-- ① 한 단지의 거래를 최신순 (상세 화면)
EXPLAIN SELECT * FROM apt_sale WHERE complex_id = 1 ORDER BY deal_date DESC;

-- ② 한 구의 한 달 (수집, 시장 동향)
EXPLAIN SELECT COUNT(*) FROM apt_sale WHERE sgg_cd = '11680' AND deal_ym = '202409';

-- ③ 층으로 찾기 (색인 없음)
EXPLAIN SELECT * FROM apt_sale WHERE floor = 30;

-- ④ 색인이 있어도 못 타는 경우: 칸에 계산을 씌움
EXPLAIN SELECT * FROM apt_sale WHERE YEAR(deal_date) = 2024;
EXPLAIN SELECT * FROM apt_sale WHERE deal_date >= '2024-01-01' AND deal_date < '2025-01-01';
```

결과에서 볼 칸:
| 칸 | 뜻 | 좋은 값 / 나쁜 값 |
|---|---|---|
| `type` | 어떻게 찾나 | `ref`, `range` 좋음 / `ALL`(전부 훑기) 나쁨 |
| `key` | 쓴 색인 | 이름이 있으면 탄 것, `NULL`이면 안 탄 것 |
| `rows` | 대략 몇 줄을 읽을지 | 작을수록 좋음 |

④의 두 SQL은 뜻이 같은데 결과가 다릅니다. 왜일까요?

## 3. 트랜잭션 실습 (50분)
**연습용 DB**에서 합니다 (5일차의 `practice`).
```sql
USE practice;

-- 실패하는 경우: 지웠다가 되돌리기
START TRANSACTION;
DELETE FROM deal WHERE apt = 'A단지';
SELECT * FROM deal;          -- A단지가 사라짐
ROLLBACK;                    -- 되돌리기
SELECT * FROM deal;          -- A단지가 돌아옴!

-- 성공하는 경우
START TRANSACTION;
UPDATE deal SET amount = amount + 1000 WHERE id = 1;
COMMIT;                      -- 확정
SELECT * FROM deal WHERE id = 1;
```

이 프로젝트에서: `CollectService.collectSales()`의 `@Transactional`
```
① 그 구·그 달 거래 DELETE
② 새 거래 INSERT 수백 건    ← 여기서 오류가 나면?
③ collect_log 기록
```
`@Transactional`이 있으면 ②에서 오류가 났을 때 Spring이 **ROLLBACK**해서 ①에서 지운 것도 되돌아옵니다. 없으면? 거래가 **지워진 채로** 남습니다.

## 4. ACID (20분)
| 글자 | 뜻 | 수집으로 예를 들면 |
|---|---|---|
| **A**tomicity 원자성 | 전부 되거나 전부 안 되거나 | 지우기·넣기·기록이 한 묶음 |
| **C**onsistency 일관성 | 규칙(키, 제약)이 항상 지켜짐 | 없는 단지 번호로 거래가 들어가지 않음 (외래 키) |
| **I**solation 격리성 | 동시에 해도 서로 섞이지 않음 | 최근 거래 표를 다시 계산하는 동안에도 지도는 예전 값을 봄 |
| **D**urability 지속성 | 확정(COMMIT)되면 꺼져도 남음 | 저장된 거래는 서버가 꺼져도 남음 |

## 직접 해 보기
1. EXPLAIN ③의 `rows`와 ①의 `rows`를 비교해 적으세요.
2. 회원가입에서 "아이디가 있나 먼저 묻고 → 없으면 넣기"를 하지 않고 바로 넣은 이유를, 트랜잭션·동시성 관점에서 설명해 보세요. (`MemberService` 주석)

<details><summary>정답 보기 (실습 ④ 포함)</summary>

- ④: `YEAR(deal_date)`처럼 칸에 함수를 씌우면, 색인은 `deal_date` 값으로 정렬돼 있지 `YEAR()` 결과로 정렬된 게 아니라서 쓸 수 없습니다 → `type: ALL`. 범위(`>=`, `<`)로 쓰면 색인을 탑니다 → `type: range`.
1. ③은 수백만(표 전체), ①은 그 단지의 거래 수 정도.
2. 묻고 넣는 사이에 다른 사람이 같은 아이디로 가입할 수 있습니다(경쟁 상태). DB의 UNIQUE 키는 동시에 들어와도 하나만 받아 주니까, 바로 넣고 중복 오류가 나면 409로 답합니다.
</details>

## 스스로 확인
1. 색인의 장단점과, 색인이 있어도 못 타는 경우 하나는?
2. 트랜잭션이 무엇이고 이 프로젝트 어디에 썼나요?
3. ACID 중 하나를 골라 이 프로젝트 예로 설명해 보세요.

<details><summary>정답 보기</summary>

1. 장점: 찾기·정렬이 빠름. 단점: 넣기·고치기가 느려지고 공간을 씀. 칸에 함수를 씌우면(`YEAR(deal_date)`) 못 탑니다. `LIKE '%자이%'`처럼 앞에 %가 있어도 못 탑니다.
2. 여러 DB 작업을 전부 성공 또는 전부 취소로 묶는 것. 수집에서 "한 구·한 달 지우기 → 넣기 → 기록"을 묶어서, 중간에 실패하면 지운 것까지 되돌립니다.
3. (원자성) 수집 중 넣다가 실패하면 지운 것까지 되돌아가서, "지우기만 하고 못 넣은" 상태가 남지 않습니다.
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
