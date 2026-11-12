import { createContext, useContext, useState } from "react";
import { useAuth } from "./AuthContext";
import { useAsync } from "../hooks/useAsync";
import { fetchFavorites, addFavorite, removeFavorite } from "../api/tradeApi";

// 찜 목록을 담아 둘 공용 보관함
const FavoriteContext = createContext(null);

// 찜할 수 있는 단지의 최대 수 (서버의 FavoriteService와 같은 값)
const MAX_FAVORITES = 300;

// 찜 목록을 앱 전체에 나눠 주는 컴포넌트
// 찜은 서버의 DB(favorite 표)에 저장합니다. 그래서 다른 기기에서 로그인해도 같은 찜 목록이 보입니다
// (시연용에서는 서버 대신 이 브라우저에 저장합니다. api/demoApi.js)
export function FavoriteProvider({ children }) {
  const { user, checked, sessionExpired } = useAuth();
  const username = user ? user.username : null;

  // 찜 목록을 받아옵니다. 로그인하지 않았으면 서버에 묻지 않고 빈 목록입니다
  // 401(로그인 필요)이 오면 세션이 끝난 것입니다. 화면을 로그아웃 상태로 바꾸고 빈 목록으로 답합니다
  // 그러면 관심 단지 화면이 "불러오지 못했습니다" 대신 "로그인 후 이용할 수 있습니다"를 보여줍니다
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

  // 로그인한 사람이 바뀔 때마다 서버에서 찜 목록을 받아옵니다
  const { data: loaded, loading, error, retry } = useAsync(loadFavorites, [username]);

  // 하트를 누른 결과를 서버의 답을 기다리지 않고 바로 보여주기 위해 따로 들고 있습니다
  // base: 어느 목록을 받아온 뒤에 누른 것인지. 목록을 새로 받아오면(다른 사람으로 로그인 등) 이 값은 더 이상 쓰지 않습니다
  const [changed, setChanged] = useState({ base: null, ids: [] });

  // 지금 보여줄 찜 목록
  //   받아오는 중이면 빈 목록 (예전 사람의 목록이 잠깐이라도 보이면 안 되기 때문입니다)
  //   받아온 뒤에 하트를 눌렀으면 그 결과, 아니면 받아온 목록 그대로
  let favorites = [];
  if (!loading && loaded) {
    favorites = changed.base === loaded ? changed.ids : loaded;
  }

  // 찜 목록을 다 받아서 쓸 수 있는 상태인지 (관심 단지 화면이 "불러오는 중"을 보여줄 때 씁니다)
  const ready = checked && !loading && error === "";

  // 이 단지가 찜돼 있는지 알려줍니다. complexId: 단지 번호
  function isFavorite(complexId) {
    return favorites.includes(complexId);
  }

  // 찜돼 있으면 빼고, 아니면 넣습니다
  function toggleFavorite(complexId) {
    if (username === null || !ready) {
      return;
    }

    const adding = !favorites.includes(complexId);
    if (adding && favorites.length >= MAX_FAVORITES) {
      alert(`관심 단지는 ${MAX_FAVORITES}곳까지 추가할 수 있습니다.`);
      return;
    }

    // 1) 화면에는 바로 반영합니다
    const next = adding
      ? favorites.concat(complexId)
      : favorites.filter((id) => id !== complexId);
    setChanged({ base: loaded, ids: next });

    // 2) 서버에 저장합니다. 실패하면 이 단지만 원래대로 되돌립니다
    //    (그사이 다른 단지의 하트를 눌렀을 수 있어서, 목록 전체를 예전 것으로 덮지 않습니다)
    const request = adding ? addFavorite(complexId) : removeFavorite(complexId);
    request.catch((e) => {
      setChanged((prev) => ({
        base: prev.base,
        ids: adding ? prev.ids.filter((id) => id !== complexId) : prev.ids.concat(complexId)
      }));
      if (e.status === 401) {
        // 세션이 끝난 경우: 알려주고, 화면도 로그아웃 상태로 바꿉니다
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

// 어느 컴포넌트에서든 찜 목록을 꺼내 쓰는 함수
export function useFavorites() {
  return useContext(FavoriteContext);
}
