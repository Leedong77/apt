import { createContext, useContext, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";
import { readJson, writeJson } from "../utils/storage";

// 찜 목록을 담아 둘 공용 보관함
const FavoriteContext = createContext(null);

// 찜할 수 있는 단지의 최대 수 (서버가 한 번에 돌려주는 단지 수와 같은 값)
const MAX_FAVORITES = 300;

// 사용자마다 찜 목록을 따로 저장하기 위한 이름
function storageKey(username) {
  return "favorites:" + username;
}

// 브라우저에 저장해 둔 그 사람의 찜 목록을 읽습니다. 로그인하지 않았으면 빈 목록
function readSavedIds(username) {
  if (username === null) {
    return [];
  }
  const saved = readJson(storageKey(username), []);

  // 배열이 아니거나 번호가 아닌 값이 섞여 있으면 걸러냅니다
  return Array.isArray(saved) ? saved.filter((v) => typeof v === "number") : [];
}

// 찜 목록을 앱 전체에 나눠 주는 컴포넌트
export function FavoriteProvider({ children }) {
  const { user } = useAuth();
  const username = user ? user.username : null;

  // 지금 사용자가 저장해 둔 찜 목록. 사용자가 바뀔 때만 다시 읽습니다
  const savedIds = useMemo(() => readSavedIds(username), [username]);

  // 이번 접속에서 찜을 누른 결과: 누구의 목록인지와 번호 목록
  // 저장이 막힌 브라우저(시크릿 모드 등)에서도 이번 접속 동안은 찜이 동작하도록 따로 들고 있습니다
  const [changed, setChanged] = useState({ owner: null, ids: [] });

  // 지금 보여줄 찜 목록: 이 사용자가 이번 접속에서 찜을 눌렀으면 그 결과, 아니면 저장해 둔 목록
  // 사용자가 바뀌면 owner가 달라져서 저절로 새 사용자의 저장 목록을 씁니다
  const favorites = changed.owner === username && username !== null ? changed.ids : savedIds;

  // 이 단지가 찜돼 있는지 알려줍니다. complexId: 단지 번호
  function isFavorite(complexId) {
    return favorites.includes(complexId);
  }

  // 찜돼 있으면 빼고, 아니면 넣습니다
  function toggleFavorite(complexId) {
    if (username === null) {
      return;
    }

    const adding = !favorites.includes(complexId);
    if (adding && favorites.length >= MAX_FAVORITES) {
      alert(`관심 단지는 ${MAX_FAVORITES}곳까지 추가할 수 있습니다.`);
      return;
    }

    const next = adding
      ? favorites.concat(complexId)
      : favorites.filter((id) => id !== complexId);

    setChanged({ owner: username, ids: next });

    // [임시] 서버가 없어서 브라우저에 저장합니다. 서버를 연결하면 DB에 저장합니다.
    writeJson(storageKey(username), next);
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