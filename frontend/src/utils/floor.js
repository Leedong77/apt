// 이 층 이하를 저층으로 봅니다
export const LOW_FLOOR_MAX = 3;

// 국토교통부 자료에 층이 빠진 거래가 드물게 있습니다
function noFloor(floor) {
  return floor === null || floor === undefined;
}

// 층을 모르는 거래는 저층으로 보지 않습니다 (null <= 3은 true라서 그대로 비교하면 저층으로 잡힙니다)
export function isLowFloor(floor) {
  return !noFloor(floor) && floor <= LOW_FLOOR_MAX;
}

export function floorText(floor) {
  return noFloor(floor) ? "층 모름" : `${floor}층`;
}