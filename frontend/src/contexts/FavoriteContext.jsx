import { createContext, useContext, useState } from "react";
import { useAuth } from "./AuthContext";
import { useAsync } from "../hooks/useAsync";
import { fetchFavorites, addFavorite, removeFavorite } from "../api/tradeApi";

const FavoriteContext = createContext(null);

// 찜할 수 있는 단지 수 상한 (서버의 FavoriteService와 같은 값)
const MAX_FAVORITES = 300;

// 찜은 서버 DB(favorite 테이블)에 저장하므로 다른 기기에서 로그인해도 같은 목록이 보입니다
// (시연용에서는 localStorage에 저장합니다. api/demoApi.js)
export function FavoriteProvider({ children }) {
  const { user, checked, sessionExpired } = useAuth();
  const username = user ? user.username : null;

  // 로그인하지 않았으면 서버를 호출하지 않고 빈 목록을 씁니다
  // 401이면 세션 만료입니다. 화면을 로그아웃 상태로 바꾸고 빈 목록을 돌려줍니다
  // 그래야 관심 단지 화면이 "불러오지 못했습니다" 대신 "로그인 후 이용할 수 있습니다"를 보여줍니다
  function loadFavorites() {
    if (!username) {
      return Promise.resolve([]);
    }
    return fetchFavorites().catch((e) => {
      if (e.status === 401) {
        sessionExpired();
        return [];
      }
      throw e;
    });
  }

  const { data: loaded, loading, error, retry } = useAsync(loadFavorites, [username]);

  // 낙관적 업데이트: 하트를 누른 결과를 서버 응답 전에 바로 반영하려고 따로 둡니다
  // base: 어느 목록을 받은 뒤의 변경인지. 목록을 새로 받으면(다른 사용자로 로그인 등) 이 값은 무시합니다
  const [changed, setChanged] = useState({ base: null, ids: [] });

  // 화면에 보여줄 찜 목록
  //   로딩 중이면 빈 목록 (이전 사용자의 목록이 잠깐이라도 보이면 안 됩니다)
  //   받은 뒤에 하트를 눌렀으면 그 결과, 아니면 받은 목록 그대로
  let favorites = [];
  if (!loading && loaded) {
    favorites = changed.base === loaded ? changed.ids : loaded;
  }

  // 찜 목록을 쓸 수 있는 상태인지 (관심 단지 화면의 로딩 표시에 씁니다)
  const ready = checked && !loading && error === "";

  function isFavorite(complexId) {
    return favorites.includes(complexId);
  }

  function toggleFavorite(complexId) {
    if (username === null || !ready) {
      return;
    }

    const adding = !favorites.includes(complexId);
    if (adding && favorites.length >= MAX_FAVORITES) {
      alert(`관심 단지는 ${MAX_FAVORITES}곳까지 추가할 수 있습니다.`);
      return;
    }

    // 1) 화면에 먼저 반영합니다
    const next = adding
      ? favorites.concat(complexId)
      : favorites.filter((id) => id !== complexId);
    setChanged({ base: loaded, ids: next });

    // 2) 서버에 저장합니다. 실패하면 이 단지만 되돌립니다
    //    (그사이 다른 단지의 하트를 눌렀을 수 있어서 목록 전체를 이전 값으로 덮지 않습니다)
    const request = adding ? addFavorite(complexId) : removeFavorite(complexId);
    request.catch((e) => {
      setChanged((prev) => ({
        base: prev.base,
        ids: adding ? prev.ids.filter((id) => id !== complexId) : prev.ids.concat(complexId)
      }));
      if (e.status === 401) {
        // 세션 만료: 안내하고 화면도 로그아웃 상태로 바꿉니다
        alert("로그인이 끝났습니다. 다시 로그인해 주세요.");
        sessionExpired();
      } else {
        alert("관심 단지를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      }
    });
  }

  return (
    <FavoriteContext.Provider value={{ favorites, ready, error, retry, isFavorite, toggleFavorite }}>
      {children}
    </FavoriteContext.Provider>
  );
}

export function useFavorites() {
  return useContext(FavoriteContext);
}
