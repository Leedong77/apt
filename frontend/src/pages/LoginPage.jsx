import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import "./Auth.css";

// 로그인 화면
function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);  // 비밀번호를 글자로 보여줄지
  const [error, setError] = useState("");                   // 화면에 보여줄 오류 문구

  const { login } = useAuth();
  const navigate = useNavigate();  // 코드로 다른 화면으로 이동할 때 씁니다

  // 다른 화면에서 넘겨준 안내 문구가 있으면 꺼냅니다 (예: 회원가입 완료)
  const location = useLocation();
  const notice = location.state ? location.state.message : "";

  function handleSubmit(e) {
    // 양식을 내면 페이지가 새로고침되는 기본 동작을 막습니다
    e.preventDefault();

    if (username.trim() === "" || password === "") {
      setError("아이디와 비밀번호를 입력해 주세요.");
      return;
    }

    // [임시] 서버가 없어서 확인 없이 로그인 처리합니다.
    // 서버를 연결하면 여기서 아이디와 비밀번호를 서버에 보내 확인합니다.
    login(username.trim());
    navigate("/");
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>로그인</h1>

        <form className="auth-form" onSubmit={handleSubmit}>
          {notice && <p className="success">{notice}</p>}

          <label>
            아이디
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} />
          </label>

          <label>
            비밀번호
            <span className="password-field">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? "숨기기" : "보기"}
              </button>
            </span>
          </label>

          {error && <p className="error">{error}</p>}

          <button type="submit" className="auth-submit">로그인</button>

          <p className="auth-switch">
            아직 회원이 아니신가요? <Link to="/signup">회원가입</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default LoginPage;