import { IS_DEMO } from "../api/tradeApi";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

function Header({ badge = "", badgeTitle = "" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // 로그아웃하면 첫 화면으로 보냅니다 (관심 단지 화면에 이전 사용자의 내용이 남지 않도록)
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

      <div className="auth">
        {user ? (
          <>
            <span>{user.username}님</span>
            <button onClick={handleLogout}>로그아웃</button>
          </>
        ) : (
          <>
            <NavLink to="/login">{IS_DEMO ? "체험 로그인" : "로그인"}</NavLink>
            {!IS_DEMO && <NavLink to="/signup">회원가입</NavLink>}
          </>
        )}
      </div>
    </header>
  );
}

export default Header;
