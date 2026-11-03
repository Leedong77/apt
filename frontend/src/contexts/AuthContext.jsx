import { createContext, useContext, useState } from "react";
import { readJson, writeJson, removeSaved } from "../utils/storage";

// 로그인 정보를 담아 둘 공용 보관함
const AuthContext = createContext(null);

// 브라우저에 기억해 둔 로그인 정보를 읽습니다. 없거나 모양이 이상하면 null
function readSavedUser() {
  const saved = readJson("user", null);
  if (saved && typeof saved.username === "string") {
    return { username: saved.username };
  }
  return null;
}

// 로그인 상태를 앱 전체에 나눠 주는 컴포넌트
export function AuthProvider({ children }) {
  // 새로고침해도 로그인이 유지되도록, 브라우저에 기억해 둔 값을 먼저 읽습니다
  const [user, setUser] = useState(readSavedUser);

  // 로그인: 사용자 정보를 기억합니다 (비밀번호는 어디에도 저장하지 않습니다)
  function login(username) {
    const nextUser = { username: username };
    setUser(nextUser);
    writeJson("user", nextUser);
  }

  // 로그아웃: 기억해 둔 정보를 지웁니다
  function logout() {
    setUser(null);
    removeSaved("user");
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// 어느 컴포넌트에서든 로그인 상태를 꺼내 쓰는 함수
export function useAuth() {
  return useContext(AuthContext);
}