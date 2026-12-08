// 카카오 장소 검색으로 지하철역을 찾습니다
// 카카오 지도 SDK의 services 라이브러리를 씁니다 (index.html에서 libraries=services로 로드)
// 브라우저에서 카카오를 직접 호출하므로 서버가 없는 시연용에서도 똑같이 동작합니다

const MAX_STATIONS = 3;

// 실패해도 예외 없이 빈 목록을 돌려줍니다. 역 검색이 안 돼도 단지 검색은 계속 쓸 수 있어야 합니다
export function searchStations(keyword) {
  const word = keyword.trim();
  const empty = { keyword: word, items: [] };

  return new Promise((resolve) => {
    if (word === "" || !window.kakao || !window.kakao.maps) {
      resolve(empty);
      return;
    }

    window.kakao.maps.load(() => {
      const kakao = window.kakao;

      if (!kakao.maps.services) {
        resolve(empty);
        return;
      }

      const places = new kakao.maps.services.Places();

      places.keywordSearch(
        word,
        (data, status) => {
          // ZERO_RESULT와 ERROR 모두 빈 목록으로 처리합니다
          if (status !== kakao.maps.services.Status.OK) {
            resolve(empty);
            return;
          }

          // 카카오는 x에 경도, y에 위도를 문자열로 줍니다
          const items = data.slice(0, MAX_STATIONS).map((place) => ({
            id: place.id,
            name: place.place_name,
            address: place.road_address_name || place.address_name,
            lat: Number(place.y),
            lng: Number(place.x)
          }));

          resolve({ keyword: word, items: items });
        },
        // SW8: 카카오의 지하철역 카테고리 코드
        { category_group_code: "SW8", size: MAX_STATIONS }
      );
    });
  });
}