# 7일차: 화면이 데이터를 받는 법 (useAsync)

## 오늘의 목표
- `useState`, `useEffect`가 무엇인지 말할 수 있다
- `useAsync`가 **늦게 도착한 답을 버리는** 원리를 말할 수 있다
- 지도를 움직였을 때 화면 쪽에서 일어나는 일을 순서대로 말할 수 있다

## 열어 볼 파일
1. `frontend/src/hooks/useAsync.js` (짧습니다. 한 줄씩)
2. `frontend/src/pages/ListPage.jsx` (useAsync를 쓰는 가장 쉬운 화면)
3. `frontend/src/pages/MapPage.jsx` → `handleIdle`, `useAsync(... fetchComplexSummaries ...)`, `listFresh`

## 따라 하기

### 1. React 기본 두 가지 (30분)
| | 뜻 | 예 |
|---|---|---|
| `useState` | 화면이 기억하는 값. 바꾸면(`setXxx`) 화면이 다시 그려짐 | `const [page, setPage] = useState(1);` |
| `useEffect` | 화면이 그려진 **뒤에** 할 일 (서버 요청, 지도 만들기 등). 두 번째 칸의 값이 바뀔 때마다 다시 실행 | `useEffect(() => {...}, [key]);` |

### 2. useAsync 한 줄씩 (1시간)
```js
const key = JSON.stringify([...deps, retryCount]);           // ① 지금 조건의 이름표
const [result, setResult] = useState({ key: null, data: null, error: "" });

useEffect(() => {
  let outdated = false;                                       // ② 이 요청이 낡았는지
  load().then((data) => {
    if (!outdated) setResult({ key: key, data: data, error: "" });   // ③ 낡지 않았을 때만 저장
  });
  return () => { outdated = true; };                          // ④ 조건이 바뀌면 "낡았음" 표시
}, [key]);

const current = result.key === key;                           // ⑤ 지금 조건의 답이 왔나
return { data: result.data, loading: !current, ... };
```

**늦게 온 답 이야기**: 목록에서 1페이지 → 2페이지를 빠르게 누름
1. 1페이지 요청 출발 (key = `[..., 1]`)
2. 2페이지로 바뀜 → ④ 1페이지 요청에 `outdated = true` → 2페이지 요청 출발
3. 2페이지 답 도착 → 저장
4. **1페이지 답이 늦게 도착** → `outdated`가 true라서 **버림** ✅

이게 없으면 화면은 2페이지인데 표에는 1페이지 내용이 보일 수 있습니다.

### 3. ListPage에서 쓰는 모습 (30분)
```js
const { data, error, retry } = useAsync(
  () => fetchTrades({ type: tab, keyword, sort, page, size: PAGE_SIZE }),
  [tab, keyword, sort, page]
);
const fresh = ready && data.keyword === keyword && data.sort === sort && data.page === page;
```
- 새 답을 기다리는 동안에는 예전 표를 **흐리게**(`stale`) 보여줍니다. 표가 사라졌다 나타나며 깜빡이지 않게요.

### 4. 지도 화면 흐름 (30분)
`MapPage.jsx`에서 순서대로 찾아 표시합니다.
1. 지도가 멈춤 → `handleIdle` → `setBounds(새 범위)`
2. `boundsKey`가 바뀜 → `useAsync`가 `fetchComplexSummaries(bounds)` 요청
3. 답이 옴 → `summaries`가 바뀜 → 지도 위 가격 표시를 새로 만드는 `useEffect` 실행
4. `listFresh`: 받은 답의 범위가 지금 지도 범위와 같은지. 다르면 목록을 흐리게

## 직접 해 보기
1. 크롬 F12 → Network 탭 → 위쪽 "No throttling"을 **"Slow 3G"**로 바꾸고 목록 화면에서 페이지를 빠르게 여러 번 눌러 보세요. 표가 어떻게 보이나요? 마지막으로 누른 페이지의 내용이 나오나요?
2. 지도 검색창에 글자를 빠르게 치면, 글자마다 요청이 나가나요? Network 탭으로 확인하고, 그 이유가 되는 코드를 `MapPage.jsx`에서 찾으세요.

<details><summary>정답 보기</summary>

1. 기다리는 동안 예전 표가 흐리게 보이다가, 마지막으로 누른 페이지의 내용으로 바뀝니다. 중간 페이지의 답이 늦게 와도 버려집니다.
2. 안 나갑니다. 치다가 0.2초 멈췄을 때만 나갑니다 (디바운스).
```js
useEffect(() => {
  const timer = setTimeout(() => setSearchWord(keyword.trim()), 200);
  return () => clearTimeout(timer);   // 0.2초 안에 또 치면 예약 취소
}, [keyword]);
```
</details>

## 스스로 확인
1. `useEffect`의 `return () => {...}`은 언제 실행되나요?
2. 늦게 도착한 답을 어떻게 버리나요?
3. 디바운스는 무엇이고 왜 썼나요?

<details><summary>정답 보기</summary>

1. 조건(두 번째 칸의 값)이 바뀌어 effect가 다시 실행되기 직전, 또는 화면이 사라질 때. 정리(cleanup) 함수라고 합니다.
2. 요청마다 `outdated` 표시를 두고, 조건이 바뀌면 정리 함수에서 `outdated = true`로 바꿉니다. 답이 왔을 때 `outdated`면 저장하지 않습니다. 또 답마다 이름표(key)를 붙여 지금 조건의 답인지 확인합니다.
3. 입력이 잠깐 멈췄을 때만 실행하는 것. 글자 하나마다 서버에 요청하지 않으려고 썼습니다.
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
