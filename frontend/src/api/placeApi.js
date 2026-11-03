// 카카오 장소 검색으로 지하철역을 찾는 창구
// 카카오 지도 도구의 services 기능을 씁니다 (index.html에서 libraries=services로 불러옵니다)
// 화면에서 바로 카카오에 묻기 때문에, 서버가 없는 시연용에서도 똑같이 동작합니다

// 검색 결과로 보여줄 역의 최대 수
const MAX_STATIONS = 3;

// 이름으로 지하철역을 찾습니다. 예: "판교" → 판교역 신분당선, 판교역 경강선
// 돌려주는 값: { keyword: 찾은 검색어, items: [{ id, name, address, lat, lng }, ...] }
//
// 실패해도 오류를 내지 않고 빈 목록을 돌려줍니다
// 역 검색이 안 되더라도 단지 검색은 계속 쓸 수 있어야 하기 때문입니다
export function searchStations(keyword) {
  const word = keyword.trim();
  const empty = { keyword: word, items: [] };

  return new Promise((resolve) => {
    // 검색어가 없거나 카카오 지도 도구를 못 불러왔으면 바로 빈 목록
    if (word === "" || !window.kakao || !window.kakao.maps) {
      resolve(empty);
      return;
    }

    window.kakao.maps.load(() => {
      const kakao = window.kakao;

      // services 기능을 못 불러왔으면 빈 목록
      if (!kakao.maps.services) {
        resolve(empty);
        return;
      }

      const places = new kakao.maps.services.Places();

      places.keywordSearch(
        word,
        (data, status) => {
          // 결과가 없거나(ZERO_RESULT) 오류면 빈 목록
          if (status !== kakao.maps.services.Status.OK) {
            resolve(empty);
            return;
          }

          // 카카오는 x에 경도, y에 위도를 글자로 담아 줍니다
          const items = data.slice(0, MAX_STATIONS).map((place) => ({
            id: place.id,
            name: place.place_name,
            address: place.road_address_name || place.address_name,
            lat: Number(place.y),
            lng: Number(place.x)
          }));

          resolve({ keyword: word, items: items });
        },
        // SW8: 카카오가 정한 "지하철역" 분류 코드. 역만 찾게 합니다
        { category_group_code: "SW8", size: MAX_STATIONS }
      );
    });
  });
}