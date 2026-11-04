// 층과 관련된 기준과 함수

// 이 층 이하를 저층으로 봅니다
export const LOW_FLOOR_MAX = 3;

// 층이 비어 있는지 알려줍니다. 국토교통부 자료에 층이 빠진 거래가 드물게 있습니다
function noFloor(floor) {
  return floor === null || floor === undefined;
}

// 저층 거래인지 알려줍니다
// 층을 모르는 거래는 저층으로 보지 않습니다 (null <= 3은 자바스크립트에서 true가 되어 저층으로 잘못 걸립니다)
export function isLowFloor(floor) {
  return !noFloor(floor) && floor <= LOW_FLOOR_MAX;
}

// 층을 "5층"처럼 보여줍니다. 층을 모르면 "층 모름"
export function floorText(floor) {
  return noFloor(floor) ? "층 모름" : `${floor}층`;
}