// 여러 화면이 같이 쓰는 계산·표시 함수

// 215000(만원)을 "21억 5,000만 원"으로 바꿉니다
export function formatPrice(amount) {
  const eok = Math.floor(amount / 10000);  // 억 단위
  const man = amount % 10000;              // 나머지 만원 단위

  if (eok > 0 && man > 0) {
    return `${eok}억 ${man.toLocaleString()}만 원`;
  }
  if (eok > 0) {
    return `${eok}억 원`;
  }
  return `${man.toLocaleString()}만 원`;
}

// 215000(만원)을 지도 표시용으로 짧게 "21.5억"으로 바꿉니다
export function formatShortPrice(amount) {
  // 1억 미만은 "5,000만"처럼 보여줍니다
  if (amount < 10000) {
    return amount.toLocaleString() + "만";
  }
  // 소수 첫째 자리까지 구하고, 끝이 .0이면 떼어냅니다 (9.0억 → 9억)
  const eok = amount / 10000;
  return parseFloat(eok.toFixed(1)) + "억";
}

// 전용면적 기준 평당가(만원)를 계산합니다
export function pricePerPyeong(amount, area) {
  const pyeong = area / 3.3058;
  return Math.round(amount / pyeong);
}

// 전월세 금액을 "전세 12억 원" 또는 "월세 5억 원 / 180만 원"으로 바꿉니다
export function formatRent(deposit, monthlyRent) {
  if (monthlyRent === 0) {
    return "전세 " + formatPrice(deposit);
  }
  return "월세 " + formatPrice(deposit) + " / " + monthlyRent.toLocaleString() + "만 원";
}