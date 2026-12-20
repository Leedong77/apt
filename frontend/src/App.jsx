import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { fetchDataInfo, IS_DEMO } from "./api/tradeApi";
import { useAsync } from "./hooks/useAsync";
import Header from "./components/Header";
import ErrorBoundary from "./components/ErrorBoundary";
import { Loading } from "./components/StatusMessage";
import MapPage from "./pages/MapPage";
import "./App.css";
import "./Layout.css";

// 첫 화면(지도) 외의 페이지는 lazy 로딩합니다
// recharts처럼 큰 의존성이 초기 번들에서 빠져 첫 로딩이 가벼워집니다
const ListPage = lazy(() => import("./pages/ListPage"));
const DetailPage = lazy(() => import("./pages/DetailPage"));
const MarketPage = lazy(() => import("./pages/MarketPage"));
const CalcPage = lazy(() => import("./pages/CalcPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignupPage = lazy(() => import("./pages/SignupPage"));
const FavoritesPage = lazy(() => import("./pages/FavoritesPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

function App() {
  const location = useLocation();

  const { data: dataInfo, error: infoError } = useAsync(fetchDataInfo, []);

  // 응답을 정상적으로 받았을 때만 출처를 표시합니다
  const infoKnown = dataInfo !== null && infoError === "";

  // 시연용이면 데이터가 파일을 내보낸 날에 멈춰 있습니다
  const demo = infoKnown && dataInfo.demo === true;

  return (
    <>
      <Header
        badge={demo ? "시연용" : ""}
        badgeTitle={demo ? `${dataInfo.exportedAt}에 받아 둔 데이터로 동작합니다.` : ""}
      />

      {/* 페이지에서 오류가 나도 헤더는 유지되도록 페이지 영역만 ErrorBoundary로 감쌉니다 */}
      {/* key에 경로를 넣어서, 다른 페이지로 이동하면 오류 상태가 초기화됩니다 */}
      <ErrorBoundary key={location.pathname}>
        <Suspense fallback={<div className="container"><Loading /></div>}>
          <Routes>
            <Route path="/" element={<MapPage />} />
            <Route path="/list" element={<ListPage />} />
            <Route path="/market" element={<MarketPage />} />
            <Route path="/complex/:complexId" element={<DetailPage />} />
            <Route path="/favorites" element={<FavoritesPage />} />
            <Route path="/calc" element={<CalcPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={IS_DEMO ? <Navigate to="/login" replace /> : <SignupPage />} />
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
