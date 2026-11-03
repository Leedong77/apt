import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { readJson, writeJson } from "../utils/storage";

// 찜 목록을 담아 둘 공용 보관함
const FavoriteContext = createContext(null);

// 사용자마다 찜 목록을 따로 저장하기 위한 이름
function storageKey(username) {
  return "favorites:" + username;
}

// 찜 목록을 앱 전체에 나눠 주는 컴포넌트
export function FavoriteProvider({ children }) {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState([]);  // 찜한 단지의 번호 목록

  // 로그인한 사용자가 바뀔 때마다 그 사람의 찜 목록을 불러옵니다
  useEffect(() => {
    if (!user) {
      setFavorites([]);
      return;
    }

    const saved = readJson(storageKey(user.username), []);

    // 배열이 아니거나 번호가 아닌 값이 섞여 있으면 걸러냅니다
    const ids = Array.isArray(saved) ? saved.filter((v) => typeof v === "number") : [];
    setFavorites(ids);
  }, [user]);

  // 이 단지가 찜돼 있는지 알려줍니다. complexId: 단지 번호
  function isFavorite(complexId) {
    return favorites.includes(complexId);
  }

  // 찜돼 있으면 빼고, 아니면 넣습니다
  function toggleFavorite(complexId) {
    if (!user) {
      return;
    }

    const next = favorites.includes(complexId)
      ? favorites.filter((id) => id !== complexId)
      : favorites.concat(complexId);

    setFavorites(next);

    // [임시] 서버가 없어서 브라우저에 저장합니다. 서버를 연결하면 DB에 저장합니다.
    writeJson(storageKey(user.username), next);
  }

  return (
    <FavoriteContext.Provider value={{ favorites, isFavorite, toggleFavorite }}>
      {children}
    </FavoriteContext.Provider>
  );
}

// 어느 컴포넌트에서든 찜 목록을 꺼내 쓰는 함수
export function useFavorites() {
  return useContext(FavoriteContext);
}