// 층과 관련된 기준과 함수

// 이 층 이하를 저층으로 봅니다
export const LOW_FLOOR_MAX = 3;

// 저층 거래인지 알려줍니다
export function isLowFloor(floor) {
  return floor <= LOW_FLOOR_MAX;
}