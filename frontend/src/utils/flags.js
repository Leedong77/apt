import { isLowFloor, LOW_FLOOR_MAX } from "./floor";

// 거래에 붙이는 표시의 이름과 설명
export const FLAGS = {
  newHigh: {
    label: "신고가",
    help: "2006년 이후 같은 평형의 최고가를 넘긴 거래입니다."
  },
  low: {
    label: "저층",
    // 저층의 기준(몇 층 이하인지)은 floor.js에 한 번만 적어 두고 여기서 가져다 씁니다
    help: `${LOW_FLOOR_MAX}층 이하 거래입니다. 다른 층보다 낮게 거래되는 편입니다.`
  },
  direct: {
    label: "직거래",
    help: "중개사 없이 당사자끼리 한 거래입니다. 가족 간 거래가 섞여 있어 시세와 다를 수 있습니다."
  },
  canceled: {
    label: "해제",
    help: "신고 후 계약이 취소된 거래입니다. 가격 계산에서 뺍니다."
  },
  renewal: {
    label: "갱신",
    help: "기존 세입자가 계약을 연장한 거래입니다. 신규 계약보다 낮은 경우가 많습니다."
  }
};

// 매매 거래 한 건에 붙을 표시 목록을 돌려줍니다 (예: ["newHigh"], ["direct", "low"])
export function saleFlags(t) {
  const keys = [];
  if (t.newHigh) keys.push("newHigh");
  if (t.canceled) keys.push("canceled");
  if (t.dealingType === "직거래") keys.push("direct");
  if (isLowFloor(t.floor)) keys.push("low");
  return keys;
}

// 전월세 거래 한 건에 붙을 표시 목록을 돌려줍니다 (예: ["renewal"])
export function rentFlags(t) {
  const keys = [];
  if (t.contractType === "갱신") keys.push("renewal");
  if (isLowFloor(t.floor)) keys.push("low");
  return keys;
}