// 좌표와 거리 계산 함수

// 두 좌표 사이의 거리를 미터로 계산합니다 (지구가 둥근 것을 반영한 공식)
export function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;  // 지구 반지름(m)
  const toRad = (deg) => deg * Math.PI / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  return 2 * R * Math.asin(Math.sqrt(a));
}

// 주어진 좌표에서 가장 가까운 단지와 그 거리(m)를 찾습니다
export function findNearest(lat, lng, complexes) {
  let nearest = null;
  let minDistance = Infinity;

  complexes.forEach((c) => {
    const d = distanceMeters(lat, lng, c.lat, c.lng);
    if (d < minDistance) {
      minDistance = d;
      nearest = c;
    }
  });

  return { complex: nearest, distance: Math.round(minDistance) };
}