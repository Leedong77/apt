import { areaGroup } from "./area";

// 전세가율에 쓴 매매와 전세의 날짜가 이 일수보다 많이 떨어져 있으면 안내를 보여줍니다
export const JEONSE_GAP_WARN_DAYS = 90;

// 두 날짜 사이가 며칠인지 구합니다. 날짜는 "2024-09-08" 같은 글자입니다
function daysBetween(dateA, dateB) {
  const ms = Math.abs(new Date(dateA) - new Date(dateB));  // 두 날짜의 차이(밀리초)
  return Math.round(ms / (1000 * 60 * 60 * 24));           // 하루는 1000 × 60 × 60 × 24 밀리초
}

// 전세가율을 계산합니다: 같은 평형의 최근 전세 보증금 ÷ 최근 매매가 × 100
// sales, rents는 최신순으로 정렬된 배열이어야 합니다
export function calcJeonseRatio(sales, rents) {
  // 가장 최근 전세 거래를 찾습니다 (월세가 0이면 전세)
  const jeonse = rents.find((t) => t.monthlyRent === 0);
  if (!jeonse) return null;

  // 그 전세와 같은 평형 묶음의 가장 최근 매매 거래를 찾습니다
  const group = areaGroup(jeonse.excluArea);
  const sale = sales.find((t) => areaGroup(t.excluArea) === group);
  if (!sale) return null;

  return {
    ratio: (jeonse.deposit / sale.dealAmount * 100).toFixed(1),  // 소수 첫째 자리까지
    area: group,
    deposit: jeonse.deposit,
    salePrice: sale.dealAmount,
    // 어느 날짜의 거래끼리 비교했는지 같이 알려줍니다
    jeonseDate: jeonse.dealDate,
    saleDate: sale.dealDate,
    // 두 거래가 며칠 떨어져 있는지. 많이 떨어져 있으면 지금의 비율과 다를 수 있습니다
    gapDays: daysBetween(jeonse.dealDate, sale.dealDate)
  };
}