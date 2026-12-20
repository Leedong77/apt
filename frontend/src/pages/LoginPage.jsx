import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { IS_DEMO } from "../api/tradeApi";
import "./Auth.css";

function LoginPage() {
  const [username, setUsername] = useState(IS_DEMO ? "방문자" : "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);            // 중복 제출 방지

  const { login } = useAuth();
  const navigate = useNavigate();

  const location = useLocation();
  const notice = location.state ? location.state.message : "";

  async function handleSubmit(e) {
    e.preventDefault();

    if (username.trim() === "" || (!IS_DEMO && password === "")) {
      setError(IS_DEMO ? "별명을 입력해 주세요." : "아이디와 비밀번호를 입력해 주세요.");
      return;
    }

    setSending(true);
    setError("");
    try {
      await login(username.trim(), password);
      navigate("/");
    } catch (err) {
      // 401: 아이디가 없거나 비밀번호가 틀림. 어느 쪽인지는 알려주지 않습니다 (서버 응답도 같습니다)
      setError(err.status === 401
        ? "아이디 또는 비밀번호가 맞지 않습니다."
        : "로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      setSending(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>{IS_DEMO ? "체험 로그인" : "로그인"}</h1>

        <form className="auth-form" onSubmit={handleSubmit}>
          {notice && <p className="success">{notice}</p>}

          <label>
            {IS_DEMO ? "별명" : "아이디"}
            <input type="text" autoComplete={IS_DEMO ? "off" : "username"} maxLength={IS_DEMO ? 20 : undefined} value={username} onChange={(e) => setUsername(e.target.value)} />
          </label>

          {!IS_DEMO && (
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
          )}

          {/* 시연용은 실제 인증을 하지 않으므로 오해하지 않도록 안내합니다 */}
          {IS_DEMO && (
            <p className="auth-rules">
              가입 없이 바로 체험할 수 있습니다. 관심 단지는 이 브라우저에만 저장되며 같은 별명을 쓰면 목록을 공유합니다.
            </p>
          )}

          {error && <p className="error">{error}</p>}

          <button type="submit" className="auth-submit" disabled={sending}>
            {sending ? "확인 중입니다" : IS_DEMO ? "체험 시작" : "로그인"}
          </button>

          {!IS_DEMO && (
            <p className="auth-switch">
              아직 회원이 아니신가요? <Link to="/signup">회원가입</Link>
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

export default LoginPage;
