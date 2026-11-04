import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

// 모든 화면 위쪽에 보이는 메뉴
// badge: 로고 옆에 보여줄 짧은 표시 (예: "시연용"). 비어 있으면 보여주지 않습니다
// badgeTitle: 표시에 마우스를 올렸을 때 나오는 설명
function Header({ badge = "", badgeTitle = "" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // 로그아웃하면 첫 화면으로 갑니다 (관심 단지 화면에 있었다면 남의 화면처럼 남지 않게)
  async function handleLogout() {
    await logout();
    navigate("/");
  }

  return (
    <header className="site-header">
      <Link to="/" className="logo">
        <img src="/favicon.svg" alt="" width="28" height="28" />
        <span>여기얼마<span className="logo-accent">집?</span></span>
      </Link>

      {badge && <span className="sample-badge" title={badgeTitle}>{badge}</span>}

      <nav>
        <NavLink to="/" end>지도</NavLink>
        <NavLink to="/list">목록</NavLink>
        <NavLink to="/market">시장 동향</NavLink>
        <NavLink to="/favorites">관심 단지</NavLink>
        <NavLink to="/calc">중개보수 계산기</NavLink>
      </nav>

      {/* 오른쪽 끝: 로그인 상태에 따라 다르게 보여줍니다 */}
      <div className="auth">
        {user ? (
          <>
            <span>{user.username}님</span>
            <button onClick={handleLogout}>로그아웃</button>
          </>
        ) : (
          <>
            <NavLink to="/login">로그인</NavLink>
            <NavLink to="/signup">회원가입</NavLink>
          </>
        )}
      </div>
    </header>
  );
}

export default Header;