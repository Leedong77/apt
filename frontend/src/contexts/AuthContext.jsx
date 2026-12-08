import { createContext, useContext, useEffect, useState } from "react";
import { fetchMe, login as loginApi, logout as logoutApi } from "../api/tradeApi";

const AuthContext = createContext(null);

// 로그인 정보는 서버 세션에 있습니다. 앱이 시작할 때 서버에 현재 로그인 사용자를 조회합니다
// (시연용에서는 localStorage에 저장한 아이디를 읽습니다. api/demoApi.js)
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  // 로그인 상태 조회가 끝났는지. 조회 전과 "로그인 안 함"을 구분해야
  // 관심 단지 화면이 "로그인하세요"를 잠깐 보여줬다가 바뀌는 일이 없습니다
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    fetchMe()
      .then((me) => setUser(me))
      .catch(() => setUser(null))  // 서버가 꺼져 있어도 "로그인 안 함"으로 계속 동작합니다
      .finally(() => setChecked(true));
  }, []);

  async function login(username, password) {
    const me = await loginApi(username, password);
    setUser(me);
  }

  // 서버 요청이 실패해도 화면은 로그아웃 상태로 바꿉니다 (사용자가 로그아웃을 눌렀으므로)
  async function logout() {
    try {
      await logoutApi();
    } catch {
      // 서버가 꺼져 있거나 세션이 이미 만료된 경우
    }
    setUser(null);
  }

  // 세션 만료 처리: 서버에는 이미 세션이 없으므로 화면만 로그아웃 상태로 바꿉니다
  // 2시간 동안 요청이 없거나 서버가 재시작되면 세션이 사라집니다
  // 로그인이 필요한 요청이 401을 받았을 때 호출합니다. 호출하지 않으면 화면에는 계속 로그인된 것처럼 보입니다
  function sessionExpired() {
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, checked, login, logout, sessionExpired }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
