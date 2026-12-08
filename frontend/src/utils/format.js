// 215000(만원) → "21억 5,000만 원"
export function formatPrice(amount) {
  const eok = Math.floor(amount / 10000);
  const man = amount % 10000;

  if (eok > 0 && man > 0) {
    return `${eok}억 ${man.toLocaleString()}만 원`;
  }
  if (eok > 0) {
    return `${eok}억 원`;
  }
  return `${man.toLocaleString()}만 원`;
}

// 지도 마커용 축약: 215000(만원) → "21.5억"
export function formatShortPrice(amount) {
  if (amount < 10000) {
    return amount.toLocaleString() + "만";
  }
  // 소수 첫째 자리까지 구하고, 끝이 .0이면 뗍니다 (9.0억 → 9억)
  const eok = amount / 10000;
  return parseFloat(eok.toFixed(1)) + "억";
}

export function pricePerPyeong(amount, area) {
  const pyeong = area / 3.3058;
  return Math.round(amount / pyeong);
}

// "전세 12억 원" 또는 "월세 5억 원 / 180만 원"
export function formatRent(deposit, monthlyRent) {
  if (monthlyRent === 0) {
    return "전세 " + formatPrice(deposit);
  }
  return "월세 " + formatPrice(deposit) + " / " + monthlyRent.toLocaleString() + "만 원";
}