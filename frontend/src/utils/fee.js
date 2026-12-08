// 주택 중개보수 상한요율표 (금액 단위: 만원)
// under: 이 금액 미만이면 해당 구간, rate: 상한요율(%), limit: 한도액(없으면 null)

// 매매·교환
const saleFeeTable = [
  { under: 5000,     rate: 0.6, limit: 25,   label: "5천만원 미만" },
  { under: 20000,    rate: 0.5, limit: 80,   label: "5천만원 이상 ~ 2억원 미만" },
  { under: 90000,    rate: 0.4, limit: null, label: "2억원 이상 ~ 9억원 미만" },
  { under: 120000,   rate: 0.5, limit: null, label: "9억원 이상 ~ 12억원 미만" },
  { under: 150000,   rate: 0.6, limit: null, label: "12억원 이상 ~ 15억원 미만" },
  { under: Infinity, rate: 0.7, limit: null, label: "15억원 이상" }
];

// 임대차 (전세·월세)
const rentFeeTable = [
  { under: 5000,     rate: 0.5, limit: 20,   label: "5천만원 미만" },
  { under: 10000,    rate: 0.4, limit: 30,   label: "5천만원 이상 ~ 1억원 미만" },
  { under: 60000,    rate: 0.3, limit: null, label: "1억원 이상 ~ 6억원 미만" },
  { under: 120000,   rate: 0.4, limit: null, label: "6억원 이상 ~ 12억원 미만" },
  { under: 150000,   rate: 0.5, limit: null, label: "12억원 이상 ~ 15억원 미만" },
  { under: Infinity, rate: 0.6, limit: null, label: "15억원 이상" }
];

// 월세의 환산 거래금액: 보증금 + 월세 × 100
// 합계가 5천만원 미만이면 보증금 + 월세 × 70
export function monthlyRentBase(deposit, monthlyRent) {
  const base = deposit + monthlyRent * 100;
  if (base < 5000) {
    return deposit + monthlyRent * 70;
  }
  return base;
}

export function calcFee(type, amount) {
  const table = type === "sale" ? saleFeeTable : rentFeeTable;

  const row = table.find((r) => amount < r.under);

  let fee = amount * 10000 * row.rate / 100;  // 원 단위

  if (row.limit !== null && fee > row.limit * 10000) {
    fee = row.limit * 10000;
  }

  return { label: row.label, rate: row.rate, fee: Math.round(fee) };
}