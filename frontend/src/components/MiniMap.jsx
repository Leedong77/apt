import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";

// 단지 대표 좌표에서 이 반경(m) 안의 로드뷰를 찾습니다
// 대표 좌표가 단지 안쪽이라서 도로 위의 로드뷰까지 거리가 있을 수 있습니다
const ROADVIEW_RADIUS = 150;

// 단지 상세 화면 전용이라서 단지 번호는 URL(/complex/1)에서 직접 읽습니다
// 단지가 바뀌면 상세 화면이 key로 이 컴포넌트를 다시 마운트하므로, 보기 상태(지도/로드뷰)는 초기화됩니다
function MiniMap({ lat, lng }) {
  const mapBoxRef = useRef(null);
  const roadBoxRef = useRef(null);

  // 카카오 지도 SDK 로드 실패 여부. 첫 렌더에서 한 번만 확인합니다
  const [failed] = useState(() => !window.kakao || !window.kakao.maps);
  const [view, setView] = useState("map");           // "map" 또는 "road"
  const [roadStatus, setRoadStatus] = useState("idle");  // idle, loading, ok, none(로드뷰 없음)
  const { complexId } = useParams();

  // 좌표를 아직 구하지 못한 단지는 지도를 그릴 수 없습니다
  const hasPosition = lat !== null && lat !== undefined && lng !== null && lng !== undefined;

  useEffect(() => {
    if (!hasPosition || failed) {
      return;
    }

    window.kakao.maps.load(() => {
      // SDK 로드 중에 언마운트됐으면 그리지 않습니다
      if (!mapBoxRef.current || !roadBoxRef.current) {
        return;
      }

      const kakao = window.kakao;
      const position = new kakao.maps.LatLng(lat, lng);

      // 같은 컨테이너에 중복으로 그려지지 않게 먼저 비웁니다
      mapBoxRef.current.innerHTML = "";
      roadBoxRef.current.innerHTML = "";

      const isTouch = window.matchMedia("(pointer: coarse)").matches;

      const map = new kakao.maps.Map(mapBoxRef.current, {
        center: position,
        level: 4,
        // 터치 기기에서는 페이지 스크롤을 막지 않도록 드래그를 끕니다
        draggable: !isTouch,
        // 페이지를 스크롤하려던 휠이 지도를 확대하지 않도록 휠 줌을 끕니다
        scrollwheel: false,
        disableDoubleClickZoom: true
      });

      map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);

      new kakao.maps.Marker({ position: position, map: map });
    });
  }, [lat, lng, hasPosition, failed]);

  // 로드뷰는 버튼을 처음 눌렀을 때만 로드합니다. 대부분은 지도만 보고 지나가기 때문입니다
  function showRoadview() {
    setView("road");
    if (roadStatus !== "idle") {
      return;
    }

    setRoadStatus("loading");

    window.kakao.maps.load(() => {
      const kakao = window.kakao;
      const position = new kakao.maps.LatLng(lat, lng);
      const client = new kakao.maps.RoadviewClient();

      client.getNearestPanoId(position, ROADVIEW_RADIUS, (panoId) => {
        // 그사이 언마운트됐으면 응답을 버립니다
        if (!roadBoxRef.current) {
          return;
        }
        if (panoId === null) {
          setRoadStatus("none");
          return;
        }

        const roadview = new kakao.maps.Roadview(roadBoxRef.current);
        roadview.setPanoId(panoId, position);
        setRoadStatus("ok");
      });
    });
  }

  if (!hasPosition) {
    return (
      <div className="mini-map">
        <div className="mini-map-fallback">위치 정보가 없습니다.</div>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="mini-map">
        <div className="mini-map-fallback">지도를 불러오지 못했습니다.</div>
      </div>
    );
  }

  return (
    <div className="mini-map">
      {/* 지도와 로드뷰를 겹쳐 두고 선택한 쪽만 보이게 합니다 */}
      {/* 숨길 때도 크기를 유지해야 다시 보일 때 깨지지 않아서, DOM에서 빼지 않고 투명하게만 합니다 */}
      <div className={"mini-map-canvas" + (view === "map" ? "" : " is-hidden")} ref={mapBoxRef}></div>
      <div className={"mini-map-canvas" + (view === "road" ? "" : " is-hidden")} ref={roadBoxRef}></div>

      {view === "road" && roadStatus === "loading" && (
        <div className="mini-map-message">로드뷰를 불러오는 중입니다.</div>
      )}
      {view === "road" && roadStatus === "none" && (
        <div className="mini-map-message">이 단지 근처에는 로드뷰가 없습니다.</div>
      )}

      <div className="mini-map-switch">
        <button type="button" className={view === "map" ? "active" : ""} onClick={() => setView("map")}>
          지도
        </button>
        <button type="button" className={view === "road" ? "active" : ""} onClick={showRoadview}>
          로드뷰
        </button>
      </div>

      {view === "map" && (
        <Link className="mini-map-link" to={`/?complex=${complexId}&lat=${lat}&lng=${lng}`}>
          지도에서 보기
        </Link>
      )}
    </div>
  );
}

export default MiniMap;