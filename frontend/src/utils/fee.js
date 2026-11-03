// 주택 중개보수 상한요율표 (금액 단위: 만원)
// under: 이 금액 미만이면 이 줄에 해당, rate: 상한요율(%), limit: 한도액(없으면 null)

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

// 월세를 거래금액으로 환산합니다: 보증금 + 월세 × 100
// 그 합계가 5천만원 미만이면 보증금 + 월세 × 70으로 계산합니다
export function monthlyRentBase(deposit, monthlyRent) {
  const base = deposit + monthlyRent * 100;
  if (base < 5000) {
    return deposit + monthlyRent * 70;
  }
  return base;
}

// 중개보수 상한액을 계산합니다
// type: "sale"(매매) 또는 "rent"(임대차), amount: 거래금액(만원)
export function calcFee(type, amount) {
  const table = type === "sale" ? saleFeeTable : rentFeeTable;

  // 표를 위에서부터 보면서 처음으로 맞는 구간을 찾습니다
  const row = table.find((r) => amount < r.under);

  let fee = amount * 10000 * row.rate / 100;  // 원 단위로 계산

  // 한도액이 있는 구간이면 한도를 넘지 않게 합니다
  if (row.limit !== null && fee > row.limit * 10000) {
    fee = row.limit * 10000;
  }

  return { label: row.label, rate: row.rate, fee: Math.round(fee) };
}