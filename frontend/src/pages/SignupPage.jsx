import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Auth.css";

// 입력값을 검사해서, 문제가 있으면 안내 문구를, 없으면 빈 글자를 돌려줍니다
function validate(username, password, passwordConfirm) {
  // 영문과 숫자만, 4~20자
  if (!/^[a-zA-Z0-9]{4,20}$/.test(username)) {
    return "아이디는 영문과 숫자로 4~20자여야 합니다.";
  }
  if (password.length < 8) {
    return "비밀번호는 8자 이상이어야 합니다.";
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

  const navigate = useNavigate();

  function handleSubmit(e) {
    e.preventDefault();

    const message = validate(username, password, passwordConfirm);
    if (message !== "") {
      setError(message);
      return;
    }

    // [임시] 서버가 없어서 저장 없이 완료 처리합니다.
    // 서버를 연결하면 여기서 가입 정보를 서버에 보내 저장합니다.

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
            아이디는 영문과 숫자로 4~20자, 비밀번호는 8자 이상이어야 합니다.
          </div>

          {error && <p className="error">{error}</p>}

          <button type="submit" className="auth-submit">가입하기</button>

          <p className="auth-switch">
            이미 회원이신가요? <Link to="/login">로그인</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default SignupPage;