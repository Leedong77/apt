import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { signup, IS_DEMO } from "../api/tradeApi";
import "./Auth.css";

// 입력값을 검사해서, 문제가 있으면 안내 문구를, 없으면 빈 글자를 돌려줍니다
function validate(username, password, passwordConfirm) {
  // 영문과 숫자만, 4~20자
  if (!/^[a-zA-Z0-9]{4,20}$/.test(username)) {
    return "아이디는 영문과 숫자로 4~20자여야 합니다.";
  }
  if (password.length < 8 || password.length > 64) {
    return "비밀번호는 8~64자여야 합니다.";
  }
  // 서버가 쓰는 BCrypt는 72바이트까지만 받습니다. 한글은 한 글자가 3바이트라 25자만 돼도 넘습니다
  // TextEncoder: 글자를 실제로 저장되는 바이트로 바꿔서 크기를 잽니다 (서버와 같은 기준)
  if (new TextEncoder().encode(password).length > 72) {
    return "비밀번호가 너무 깁니다. 한글은 24자까지 쓸 수 있습니다.";
  }
  if (password !== passwordConfirm) {
    return "비밀번호가 서로 다릅니다.";
  }
  return "";
}

// 회원가입 화면
function SignupPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);  // 비밀번호를 글자로 보여줄지
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);  // 서버의 답을 기다리는 중인지 (버튼을 두 번 누르지 않게)

  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();

    // 서버도 같은 검사를 하지만, 먼저 화면에서 걸러서 바로 안내합니다
    const message = validate(username, password, passwordConfirm);
    if (message !== "") {
      setError(message);
      return;
    }

    // 서버에 가입 정보를 보냅니다. 비밀번호는 서버가 BCrypt로 바꿔서 저장합니다
    setSending(true);
    setError("");
    try {
      await signup(username, password);
    } catch (err) {
      // 409: 같은 아이디가 이미 있음 (대소문자만 다른 아이디도 같은 아이디로 봅니다)
      if (err.status === 409) {
        setError("이미 사용 중인 아이디입니다.");
      } else if (err.status === 400) {
        setError("가입 조건을 다시 확인해 주세요.");
      } else {
        setError("가입하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      }
      setSending(false);
      return;
    }

    // 로그인 화면으로 이동하면서 안내 문구를 같이 넘깁니다
    navigate("/login", { state: { message: "가입이 완료됐습니다. 로그인해 주세요." } });
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>회원가입</h1>

        <form className="auth-form" onSubmit={handleSubmit}>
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

          <label>
            비밀번호 확인
            <input
              type={showPassword ? "text" : "password"}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
            />
          </label>

          {/* 입력하기 전에 조건이 먼저 보이게 합니다 */}
          <div className="auth-rules">
            <strong>가입 조건</strong>
            아이디는 영문과 숫자로 4~20자, 비밀번호는 8~64자여야 합니다.
          </div>

          {/* 시연용에는 서버가 없어서 진짜 회원 확인을 하지 않습니다. 오해하지 않게 알려줍니다 */}
          {IS_DEMO && (
            <p className="auth-rules">
              시연용 화면이라 가입 정보를 저장하지 않고, 관심 단지는 이 브라우저에만 저장됩니다.
            </p>
          )}

          {error && <p className="error">{error}</p>}

          <button type="submit" className="auth-submit" disabled={sending}>
            {sending ? "가입하는 중입니다" : "가입하기"}
          </button>

          <p className="auth-switch">
            이미 회원이신가요? <Link to="/login">로그인</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default SignupPage;