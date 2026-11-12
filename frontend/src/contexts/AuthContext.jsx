import { createContext, useContext, useEffect, useState } from "react";
import { fetchMe, login as loginApi, logout as logoutApi } from "../api/tradeApi";

// 로그인 정보를 담아 둘 공용 보관함
const AuthContext = createContext(null);

// 로그인 상태를 앱 전체에 나눠 주는 컴포넌트
// 로그인 정보는 서버의 세션에 있습니다. 화면은 처음 열릴 때 서버에 "지금 누구로 로그인돼 있나"를 물어봅니다
// (시연용에서는 서버 대신 브라우저에 기억해 둔 아이디를 읽습니다. api/demoApi.js)
export function AuthProvider({ children }) {
  // 로그인한 사용자 ({ username }) 또는 null
  const [user, setUser] = useState(null);

  // 서버에 로그인 상태를 물어봤는지. 묻기 전에는 "로그인 안 함"과 구분해야
  // 관심 단지 화면이 "로그인하세요"를 잠깐 보여줬다가 바뀌는 일이 없습니다
  const [checked, setChecked] = useState(false);

  // 화면이 처음 열릴 때 한 번 물어봅니다
  useEffect(() => {
    fetchMe()
      .then((me) => setUser(me))
      .catch(() => setUser(null))  // 서버가 꺼져 있어도 화면은 "로그인 안 함"으로 계속 씁니다
      .finally(() => setChecked(true));
  }, []);

  // 로그인: 서버가 아이디와 비밀번호를 확인합니다. 틀리면 오류를 던지고, 로그인 화면이 안내를 보여줍니다
  async function login(username, password) {
    const me = await loginApi(username, password);
    setUser(me);
  }

  // 로그아웃: 서버의 세션을 지웁니다
  // 서버 요청이 실패해도 화면에서는 로그아웃 상태로 바꿉니다 (사용자가 로그아웃을 눌렀으니까요)
  async function logout() {
    try {
      await logoutApi();
    } catch {
      // 서버가 꺼져 있거나 세션이 이미 끝났어도 화면은 로그아웃 상태로 둡니다
    }
    setUser(null);
  }

  // 세션이 끝났을 때: 서버에는 이미 로그인 기록이 없으므로 화면만 로그아웃 상태로 바꿉니다
  // 오래 가만히 있었거나(2시간) 서버가 다시 켜지면 세션이 사라집니다
  // 로그인이 필요한 요청이 401로 돌아왔을 때 부릅니다. 안 그러면 화면에는 계속 로그인된 것처럼 보입니다
  function sessionExpired() {
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, checked, login, logout, sessionExpired }}>
      {children}
    </AuthContext.Provider>
  );
}

// 어느 컴포넌트에서든 로그인 상태를 꺼내 쓰는 함수
export function useAuth() {
  return useContext(AuthContext);
}
