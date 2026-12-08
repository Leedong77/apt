export function tradesOf(trades, complexId) {
  return trades
    .filter((t) => t.complexId === complexId)
    .sort((a, b) => b.dealDate.localeCompare(a.dealDate));
}

export function latestTrade(trades, complexId) {
  return tradesOf(trades, complexId)[0];
}

// 한 단지의 매매 중 해제되지 않은 거래만 최신순으로 돌려줍니다
// 해제된 거래는 성사된 거래가 아니므로 시세를 볼 때는 뺍니다
export function validSalesOf(saleTrades, complexId) {
  return tradesOf(saleTrades, complexId).filter((t) => !t.canceled);
}