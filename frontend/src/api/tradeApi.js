// 데이터 창구의 스위치: 화면은 데이터가 필요할 때 이 파일의 함수에게 요청합니다.
// 실제로 답하는 창구는 둘 중 하나입니다.
//   serverApi: 켜져 있는 서버에 묻습니다 (정식 서비스)
//   demoApi:   미리 뽑아 둔 파일을 읽습니다 (서버 없이 도는 시연용)
//
// 어느 쪽을 쓸지는 VITE_DEMO 값으로 정합니다. 시연용으로 실행하거나 빌드할 때만 "true"가 됩니다
//   평소:    npm run dev                 → 서버에 묻기
//   시연용:  npx vite --mode demo        → 파일 읽기
import * as serverApi from "./serverApi";
import * as demoApi from "./demoApi";

const api = import.meta.env.VITE_DEMO === "true" ? demoApi : serverApi;

export const fetchTrades = api.fetchTrades;
export const fetchComplexDetail = api.fetchComplexDetail;
export const fetchComplexSummaries = api.fetchComplexSummaries;
export const fetchComplexSummariesByIds = api.fetchComplexSummariesByIds;
export const searchComplexes = api.searchComplexes;
export const fetchRegions = api.fetchRegions;
export const fetchMarket = api.fetchMarket;
export const fetchDataInfo = api.fetchDataInfo;