// 서버 API와 시연 API의 전환 지점: 화면은 항상 이 파일의 함수를 호출합니다.
//   serverApi: 서버를 호출합니다 (운영)
//   demoApi:   미리 내보낸 정적 파일을 읽습니다 (서버 없이 도는 시연용)
//
// VITE_DEMO 값으로 정합니다. 시연용으로 실행하거나 빌드할 때만 "true"입니다
//   평소:    npm run dev                 → 서버 API
//   시연용:  npx vite --mode demo        → 시연 API
import * as serverApi from "./serverApi";
import * as demoApi from "./demoApi";

// 화면이 시연용 안내 문구를 보여줄 때 씁니다
export const IS_DEMO = import.meta.env.VITE_DEMO === "true";

const api = IS_DEMO ? demoApi : serverApi;

export const fetchTrades = api.fetchTrades;
export const fetchComplexDetail = api.fetchComplexDetail;
export const fetchComplexSummaries = api.fetchComplexSummaries;
export const fetchComplexSummariesByIds = api.fetchComplexSummariesByIds;
export const searchComplexes = api.searchComplexes;
export const fetchRegions = api.fetchRegions;
export const fetchMarket = api.fetchMarket;
export const fetchDataInfo = api.fetchDataInfo;

export const fetchMe = api.fetchMe;
export const signup = api.signup;
export const login = api.login;
export const logout = api.logout;
export const fetchFavorites = api.fetchFavorites;
export const addFavorite = api.addFavorite;
export const removeFavorite = api.removeFavorite;
