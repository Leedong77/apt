import { lazy, Suspense } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { fetchDataInfo } from "./api/tradeApi";
import { useAsync } from "./hooks/useAsync";
import Header from "./components/Header";
import ErrorBoundary from "./components/ErrorBoundary";
import { Loading } from "./components/StatusMessage";
import MapPage from "./pages/MapPage";
import "./App.css";
import "./Layout.css";

// 첫 화면(지도)이 아닌 화면은 그 화면에 들어갈 때 불러옵니다
// 그래프 도구(recharts)처럼 큰 코드가 첫 화면 파일에 섞이지 않아서, 처음 열 때 받을 양이 줄어듭니다
const ListPage = lazy(() => import("./pages/ListPage"));
const DetailPage = lazy(() => import("./pages/DetailPage"));
const MarketPage = lazy(() => import("./pages/MarketPage"));
const CalcPage = lazy(() => import("./pages/CalcPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignupPage = lazy(() => import("./pages/SignupPage"));
const FavoritesPage = lazy(() => import("./pages/FavoritesPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

function App() {
  // 지금 보고 있는 주소
  const location = useLocation();

  // 창구에 데이터가 언제까지 반영됐는지 물어봅니다
  const { data: dataInfo, error: infoError } = useAsync(fetchDataInfo, []);

  // 답을 제대로 받았을 때만 출처를 말합니다
  const infoKnown = dataInfo !== null && infoError === "";

  // 서버 없이 도는 시연용인지. 시연용이면 데이터가 파일을 뽑은 날에 멈춰 있습니다
  const demo = infoKnown && dataInfo.demo === true;

  return (
    <>
      {/* 메뉴는 어느 화면에서나 보입니다. 시연용이면 로고 옆에 표시를 답니다 */}
      <Header
        badge={demo ? "시연용" : ""}
        badgeTitle={demo ? `${dataInfo.exportedAt}에 받아 둔 데이터로 동작합니다.` : ""}
      />

      {/* 안쪽 화면에서 오류가 나도 메뉴는 살아 있도록, 화면 부분만 안전망으로 감쌉니다 */}
      {/* key에 주소를 넣어서, 다른 화면으로 이동하면 오류 상태가 풀리고 새로 시작합니다 */}
      <ErrorBoundary key={location.pathname}>
        {/* 화면 코드를 받는 동안에는 "불러오는 중"을 보여줍니다 */}
        <Suspense fallback={<div className="container"><Loading /></div>}>
          <Routes>
            <Route path="/" element={<MapPage />} />
            <Route path="/list" element={<ListPage />} />
            <Route path="/market" element={<MarketPage />} />
            <Route path="/complex/:complexId" element={<DetailPage />} />
            <Route path="/favorites" element={<FavoritesPage />} />
            <Route path="/calc" element={<CalcPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            {/* 위의 어느 주소에도 해당하지 않으면 이 화면을 보여줍니다 */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>

      <footer className="site-footer">
        {infoKnown && (
          <span>
            자료: 국토교통부 실거래가 공개시스템, {dataInfo.latestDealDate} 계약분까지 반영
            <br />
          </span>
        )}
        {demo && (
          <span>
            시연용 화면입니다. {dataInfo.exportedAt}에 받아 둔 데이터를 보여주며, 그 뒤의 거래는 반영되지 않습니다.
            <br />
          </span>
        )}
        포트폴리오용 서비스이며 정보의 정확성을 보증하지 않습니다.
      </footer>
    </>
  );
}

export default App;