import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";

// 단지의 대표 좌표에서 이 거리(m) 안에 있는 로드뷰를 찾습니다
// 대표 좌표가 단지 안쪽에 찍혀 있어서, 도로 위의 로드뷰까지 거리가 좀 될 수 있습니다
const ROADVIEW_RADIUS = 150;

// 단지 위치를 보여주는 작은 지도. lat(위도), lng(경도)를 받습니다.
// 지도와 로드뷰(거리 사진)를 버튼으로 바꿔 볼 수 있습니다
// 단지 상세 화면에서만 쓰는 컴포넌트라서, 단지 번호는 주소(/complex/1)에서 직접 읽습니다
function MiniMap({ lat, lng }) {
  const mapBoxRef = useRef(null);    // 지도를 그릴 div
  const roadBoxRef = useRef(null);   // 로드뷰를 그릴 div
  const turnRef = useRef(0);         // 다른 단지로 바뀌었는지 알아보는 번호표

  const [failed, setFailed] = useState(false);       // 지도를 불러오지 못했는지
  const [view, setView] = useState("map");           // 지금 보는 것: "map"(지도) 또는 "road"(로드뷰)
  const [roadStatus, setRoadStatus] = useState("idle");  // 로드뷰 상태: idle(아직), loading, ok, none(없음)
  const { complexId } = useParams();                 // 지금 보고 있는 단지의 번호

  // 좌표가 있는지. 좌표를 아직 못 구한 단지는 지도를 그릴 수 없습니다
  const hasPosition = lat !== null && lat !== undefined && lng !== null && lng !== undefined;

  // 단지가 바뀌면: 지도를 새로 그리고, 로드뷰는 처음 상태로 돌립니다
  useEffect(() => {
    turnRef.current = turnRef.current + 1;  // 번호표를 바꿔서, 앞 단지의 늦은 로드뷰 답을 무시하게 합니다
    setView("map");
    setRoadStatus("idle");

    if (!hasPosition) {
      return;
    }

    // 카카오 지도 도구를 불러오지 못했으면 안내만 보여줍니다
    if (!window.kakao || !window.kakao.maps) {
      setFailed(true);
      return;
    }

    window.kakao.maps.load(() => {
      const kakao = window.kakao;
      const position = new kakao.maps.LatLng(lat, lng);

      // 같은 자리에 두 번 그려지지 않게 먼저 비웁니다
      mapBoxRef.current.innerHTML = "";
      roadBoxRef.current.innerHTML = "";

      // 손가락으로 조작하는 기기(휴대폰, 태블릿)인지 확인합니다
      const isTouch = window.matchMedia("(pointer: coarse)").matches;

      const map = new kakao.maps.Map(mapBoxRef.current, {
        center: position,
        level: 4,
        // 마우스로는 끌어서 주변을 볼 수 있게 하고, 휴대폰에서는 화면 스크롤을 막지 않게 끕니다
        draggable: !isTouch,
        // 휠 확대는 끕니다. 화면을 내리려고 굴린 휠이 지도를 확대해 버리는 일을 막습니다
        scrollwheel: false,
        disableDoubleClickZoom: true
      });

      // 휠 대신 쓸 확대·축소 버튼을 오른쪽에 답니다
      map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);

      // 단지 위치에 마커를 찍습니다
      new kakao.maps.Marker({ position: position, map: map });
    });
  }, [lat, lng, hasPosition]);

  // 로드뷰 버튼을 처음 눌렀을 때: 가장 가까운 로드뷰를 찾아 그립니다
  // 누르기 전에는 불러오지 않습니다. 대부분은 지도만 보고 지나가기 때문입니다
  useEffect(() => {
    if (view !== "road" || roadStatus !== "idle" || !hasPosition || failed) {
      return;
    }

    setRoadStatus("loading");
    const myTurn = turnRef.current;

    window.kakao.maps.load(() => {
      const kakao = window.kakao;
      const position = new kakao.maps.LatLng(lat, lng);
      const client = new kakao.maps.RoadviewClient();

      // 단지 좌표에서 가장 가까운 로드뷰 사진의 번호를 찾습니다
      client.getNearestPanoId(position, ROADVIEW_RADIUS, (panoId) => {
        // 그사이 다른 단지로 넘어갔으면 이 답은 버립니다
        if (myTurn !== turnRef.current) {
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
  }, [view, roadStatus, lat, lng, hasPosition, failed]);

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
      {/* 지도와 로드뷰를 겹쳐 두고, 고른 쪽만 보이게 합니다 */}
      {/* 숨길 때 크기를 유지해야 다시 보일 때 그림이 깨지지 않아서, 화면에서 없애지 않고 투명하게만 합니다 */}
      <div className={"mini-map-canvas" + (view === "map" ? "" : " is-hidden")} ref={mapBoxRef}></div>
      <div className={"mini-map-canvas" + (view === "road" ? "" : " is-hidden")} ref={roadBoxRef}></div>

      {view === "road" && roadStatus === "loading" && (
        <div className="mini-map-message">로드뷰를 불러오는 중입니다.</div>
      )}
      {view === "road" && roadStatus === "none" && (
        <div className="mini-map-message">이 단지 근처에는 로드뷰가 없습니다.</div>
      )}

      {/* 왼쪽 위: 지도와 로드뷰 바꾸기 */}
      <div className="mini-map-switch">
        <button type="button" className={view === "map" ? "active" : ""} onClick={() => setView("map")}>
          지도
        </button>
        <button type="button" className={view === "road" ? "active" : ""} onClick={() => setView("road")}>
          로드뷰
        </button>
      </div>

      {/* 왼쪽 아래: 첫 화면의 큰 지도에서 이 단지를 선택한 채로 열기 */}
      {view === "map" && (
        <Link className="mini-map-link" to={`/?complex=${complexId}&lat=${lat}&lng=${lng}`}>
          지도에서 보기
        </Link>
      )}
    </div>
  );
}

export default MiniMap;