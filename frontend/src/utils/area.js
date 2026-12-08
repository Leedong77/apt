const SQM_PER_PYEONG = 3.3058;

export function toPyeong(sqm) {
  return Math.round(sqm / SQM_PER_PYEONG * 10) / 10;
}

// (84.83, "sqm") → "84.83㎡",  (84.83, "pyeong") → "25.7평"
export function formatArea(sqm, unit) {
  if (unit === "pyeong") {
    return toPyeong(sqm) + "평";
  }
  return sqm + "㎡";
}

// 전용면적을 평형 단위로 묶습니다: 84.83 → 84
// 같은 평형이어도 타입에 따라 84.83, 84.97처럼 조금씩 달라서 소수점을 버리고 묶습니다
export function areaGroup(excluArea) {
  return Math.floor(excluArea);
}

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