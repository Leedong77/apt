// 거래 목록을 다루는 함수

// 한 단지의 거래만 골라 최신순으로 정렬해 돌려줍니다. complexId: 단지 번호
export function tradesOf(trades, complexId) {
  return trades
    .filter((t) => t.complexId === complexId)
    .sort((a, b) => b.dealDate.localeCompare(a.dealDate));
}

// 한 단지의 가장 최근 거래 한 건을 찾습니다 (없으면 undefined)
export function latestTrade(trades, complexId) {
  return tradesOf(trades, complexId)[0];
}

// 한 단지의 매매 거래 중 해제되지 않은 것만 최신순으로 돌려줍니다
// 해제된 거래는 실제로 이뤄진 거래가 아니라서 시세를 볼 때는 뺍니다
export function validSalesOf(saleTrades, complexId) {
  return tradesOf(saleTrades, complexId).filter((t) => !t.canceled);
}