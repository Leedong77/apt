// 두 좌표 사이의 거리(m). 하버사인 공식
export function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;  // 지구 반지름(m)
  const toRad = (deg) => deg * Math.PI / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  return 2 * R * Math.asin(Math.sqrt(a));
}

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