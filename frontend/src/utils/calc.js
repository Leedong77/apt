import { areaGroup } from "./area";

// 전세가율에 쓴 매매와 전세의 계약일이 이 일수보다 더 떨어져 있으면 안내를 보여줍니다
export const JEONSE_GAP_WARN_DAYS = 90;

function daysBetween(dateA, dateB) {
  const ms = Math.abs(new Date(dateA) - new Date(dateB));
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

// 전세가율: 같은 평형의 최근 전세 보증금 ÷ 최근 매매가 × 100
// sales, rents는 최신순이어야 합니다
export function calcJeonseRatio(sales, rents) {
  // 월세가 0이면 전세
  const jeonse = rents.find((t) => t.monthlyRent === 0);
  if (!jeonse) return null;

  const group = areaGroup(jeonse.excluArea);
  const sale = sales.find((t) => areaGroup(t.excluArea) === group);
  if (!sale) return null;

  return {
    ratio: (jeonse.deposit / sale.dealAmount * 100).toFixed(1),
    area: group,
    deposit: jeonse.deposit,
    salePrice: sale.dealAmount,
    jeonseDate: jeonse.dealDate,
    saleDate: sale.dealDate,
    // 두 거래의 간격(일). 크면 현재 비율과 다를 수 있습니다
    gapDays: daysBetween(jeonse.dealDate, sale.dealDate)
  };
}