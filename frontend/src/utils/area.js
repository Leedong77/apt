// 평형(전용면적)을 다루는 함수

// 1평은 3.3058㎡
const SQM_PER_PYEONG = 3.3058;

// ㎡를 평으로 바꿉니다 (소수 첫째 자리까지): 84.83 → 25.7
export function toPyeong(sqm) {
  return Math.round(sqm / SQM_PER_PYEONG * 10) / 10;
}

// 면적을 고른 단위에 맞는 글자로 만듭니다
// (84.83, "sqm") → "84.83㎡",  (84.83, "pyeong") → "25.7평"
export function formatArea(sqm, unit) {
  if (unit === "pyeong") {
    return toPyeong(sqm) + "평";
  }
  return sqm + "㎡";
}

// 전용면적을 평형 묶음으로 바꿉니다: 84.83 → 84
// 같은 평형이어도 타입에 따라 84.83, 84.97처럼 조금씩 달라서 소수점을 버리고 묶습니다
export function areaGroup(excluArea) {
  return Math.floor(excluArea);
}

// 거래 목록에 들어 있는 평형 묶음을 작은 것부터 중복 없이 돌려줍니다: [59, 84]
export function areaGroupsOf(trades) {
  const groups = [];

  trades.forEach((t) => {
    const g = areaGroup(t.excluArea);
    if (!groups.includes(g)) {
      groups.push(g);
    }
  });

  return groups.sort((a, b) => a - b);
}