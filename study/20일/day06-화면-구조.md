# 6일차: 화면 구조 (React)

## 오늘의 목표
- 화면이 켜질 때 어떤 순서로 무엇이 감싸지는지 말할 수 있다
- **Context**, **라우터**, **창구 스위치(tradeApi)**를 왜 썼는지 말할 수 있다

## 열어 볼 파일
1. `frontend/src/main.jsx`
2. `frontend/src/App.jsx`
3. `frontend/src/contexts/UnitContext.jsx` (가장 간단한 Context부터)
4. `frontend/src/components/UnitToggle.jsx`
5. `frontend/src/api/tradeApi.js`, `serverApi.js`, `demoApi.js` (위쪽 주석과 함수 이름 위주)

## 따라 하기

### 1. 감싸는 순서 그리기 (30분)
`main.jsx`를 보고 공책에 상자 그림을 그립니다.
```
BrowserRouter
 └ AuthProvider
   └ FavoriteProvider
     └ UnitProvider
       └ App
```
질문: 왜 `FavoriteProvider`가 `AuthProvider` **안쪽**에 있어야 할까요? (주석에 답이 있습니다)

### 2. Context 이해하기: 면적 단위 (40분)
㎡/평 단위는 지도 카드, 상세 화면, 표 등 **여러 곳**에서 씁니다.
- Context 없이: App → MapPage → ComplexCard → ... 로 `unit`을 props로 몇 단계씩 넘겨야 함
- Context로: `UnitProvider`가 맨 위에서 한 번 만들고, 쓰는 곳에서 `useUnit()`으로 바로 꺼냄

`UnitContext.jsx`에서 찾아볼 것:
- `createContext` → 보관함 만들기
- `UnitProvider` → 보관함에 값 넣어서 아래로 나눠 주기
- `useUnit()` → 꺼내 쓰기
- `readSavedUnit`, `writeText` → 새로고침해도 단위가 유지되는 이유

### 3. 라우터 (30분)
`App.jsx`의 `<Route path="/complex/:complexId" element={<DetailPage />} />`
- 주소가 `/complex/12`면 `DetailPage`를 보여주고, `DetailPage`는 `useParams()`로 `12`를 꺼냅니다.
- `lazy(() => import("./pages/DetailPage"))`: 그 화면에 처음 들어갈 때 코드를 받습니다. 첫 화면이 가벼워집니다.
- `ErrorBoundary key={location.pathname}`: 한 화면에서 오류가 나도 메뉴는 살아 있고, 다른 화면으로 가면 풀립니다.

### 4. 창구 스위치 (50분)
`tradeApi.js`:
```js
export const IS_DEMO = import.meta.env.VITE_DEMO === "true";
const api = IS_DEMO ? demoApi : serverApi;
export const fetchComplexDetail = api.fetchComplexDetail;
```
`serverApi.js`와 `demoApi.js`에서 `fetchComplexDetail`을 각각 찾아 나란히 놓고 비교하세요.
- 무엇이 다른가요? (어디서 데이터를 가져오나)
- 무엇이 같은가요? (함수 이름, 돌려주는 모양, 없으면 null)

직접 확인:
```bash
npm run dev               # 서버 창구. 서버가 꺼져 있으면 지도에 오류가 납니다
npx vite --mode demo      # 시연용 창구. public/demo 파일이 있어야 데이터가 보입니다
```

## 직접 해 보기 (AI 없이)
1. 상세 화면 하나를 열고 "㎡/평" 버튼을 눌러 보세요. 같은 페이지의 표, 그래프 제목, 정보 카드가 **한 번에** 바뀌는 이유를 한 문장으로 쓰세요.
2. 새 화면을 만든다고 생각해 봅시다. `/about` 주소에 "소개" 화면을 보여주려면 `App.jsx`의 어디에 무엇을 추가해야 할까요? (실제로 만들어 보고, 확인한 뒤 지워도 됩니다)

<details><summary>정답 보기</summary>

1. 모두 `useUnit()`으로 **같은 Context 값**을 읽고 있어서, 값이 바뀌면 그 값을 쓰는 화면이 전부 다시 그려집니다.
2.
```jsx
// 1) 화면 파일: frontend/src/pages/AboutPage.jsx
function AboutPage() {
  return <div className="container"><h1>소개</h1></div>;
}
export default AboutPage;

// 2) App.jsx 위쪽
const AboutPage = lazy(() => import("./pages/AboutPage"));

// 3) <Routes> 안, path="*" 위에
<Route path="/about" element={<AboutPage />} />
```
메뉴에도 넣으려면 `Header.jsx`의 `<nav>`에 `<NavLink to="/about">소개</NavLink>`.
</details>

## 스스로 확인
1. Context는 어떤 문제를 해결하나요?
2. `tradeApi.js`가 없었다면 시연 사이트를 만들 때 무엇이 힘들었을까요?
3. `React.lazy`를 쓴 이유는?

<details><summary>정답 보기</summary>

1. 여러 화면이 같이 쓰는 값을 props로 여러 단계 넘기지 않고, 위에서 한 번 만들어 필요한 곳에서 바로 꺼내 쓰게 합니다.
2. 화면 곳곳에 "시연용이면 파일을, 아니면 서버를" 같은 if 문을 넣어야 했을 겁니다. 창구 하나로 모아서 화면 코드는 한 벌로 두 방식을 지원합니다.
3. 그래프 도구처럼 큰 코드가 첫 화면(지도)에 필요 없어서, 그 화면에 들어갈 때 받게 했습니다. 첫 화면 파일이 710KB → 285KB.
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
