import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { IS_DEMO } from "../api/tradeApi";
import "./Auth.css";

// 로그인 화면
function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);  // 비밀번호를 글자로 보여줄지
  const [error, setError] = useState("");                   // 화면에 보여줄 오류 문구
  const [sending, setSending] = useState(false);            // 서버의 답을 기다리는 중인지 (버튼을 두 번 누르지 않게)

  const { login } = useAuth();
  const navigate = useNavigate();  // 코드로 다른 화면으로 이동할 때 씁니다

  // 다른 화면에서 넘겨준 안내 문구가 있으면 꺼냅니다 (예: 회원가입 완료)
  const location = useLocation();
  const notice = location.state ? location.state.message : "";

  async function handleSubmit(e) {
    // 양식을 내면 페이지가 새로고침되는 기본 동작을 막습니다
    e.preventDefault();

    if (username.trim() === "" || password === "") {
      setError("아이디와 비밀번호를 입력해 주세요.");
      return;
    }

    // 서버에 아이디와 비밀번호를 보내 확인합니다
    setSending(true);
    setError("");
    try {
      await login(username.trim(), password);
      navigate("/");
    } catch (err) {
      // 401: 아이디가 없거나 비밀번호가 틀림. 어느 쪽인지는 일부러 알려주지 않습니다 (서버도 같은 답을 줍니다)
      setError(err.status === 401
        ? "아이디 또는 비밀번호가 맞지 않습니다."
        : "로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      setSending(false);
    }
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

          {/* 시연용에는 서버가 없어서 진짜 회원 확인을 하지 않습니다. 오해하지 않게 알려줍니다 */}
          {IS_DEMO && (
            <p className="auth-rules">
              시연용 화면이라 비밀번호를 확인하지 않고, 관심 단지는 이 브라우저에만 저장됩니다.
            </p>
          )}

          {error && <p className="error">{error}</p>}

          <button type="submit" className="auth-submit" disabled={sending}>
            {sending ? "확인 중입니다" : "로그인"}
          </button>

          <p className="auth-switch">
            아직 회원이 아니신가요? <Link to="/signup">회원가입</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default LoginPage;