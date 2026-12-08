import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fetchComplexSummaries, fetchRegions, searchComplexes } from "../api/tradeApi";
import { searchStations } from "../api/placeApi";
import { useAsync } from "../hooks/useAsync";
import ComplexCard from "../components/ComplexCard";
import UnitToggle from "../components/UnitToggle";
import { Loading, LoadError } from "../components/StatusMessage";
import { formatShortPrice, pricePerPyeong } from "../utils/format";
import "./MapPage.css";

// 지도 레벨이 이 값 이하일 때만 단지를 보여줍니다 (숫자가 작을수록 확대된 상태)
const MAX_PILL_LEVEL = 5;

// 역을 선택했을 때의 지도 레벨. 역 주변 단지의 가격이 한눈에 보이는 정도입니다
const STATION_LEVEL = 4;

// 한 번에 받는 단지 수 상한 (서버와 같은 값)
// 받은 단지가 이 수와 같으면, 지도 범위 안에 단지가 더 있는데 잘렸을 수 있습니다
const MAX_SHOWN = 300;

// 매매가 마커의 색 단계를 나누는 전용 평당가 기준 (만원)
// 서울과 경기에 같은 기준을 써야 지도를 옮겨도 색의 의미가 바뀌지 않습니다
const TIER_MID = 2000;   // 이 값 이상이면 중간 파랑
const TIER_HIGH = 5000;  // 이 값 이상이면 진한 파랑

// 지도의 초기 위치 (서울 종로구 경희궁 근처)
const DEFAULT_LAT = 37.5725;
const DEFAULT_LNG = 126.9640;

// 카카오 지도 SDK 로드 여부 (index.html의 script가 실패하면 window.kakao가 없습니다)
function kakaoLoaded() {
  return Boolean(window.kakao && window.kakao.maps);
}

// 마커에 표시할 가격. 해당 종류의 거래가 없으면 null
function pillText(summary, mode) {
  if (mode === "sale") {
    return summary.lastSale ? formatShortPrice(summary.lastSale.dealAmount) : null;
  }
  if (mode === "jeonse") {
    return summary.lastJeonse ? formatShortPrice(summary.lastJeonse.deposit) : null;
  }
  // 월세는 보증금과 월세를 함께 표시합니다: "4.2억 / 240"
  if (summary.lastMonthly) {
    const t = summary.lastMonthly;
    return `${formatShortPrice(t.deposit)} / ${t.monthlyRent.toLocaleString()}`;
  }
  return null;
}

// 마커끼리 겹치면 먼저 배치된 것만 남기고 나머지는 숨깁니다
// 단지가 밀집한 곳에서 숫자가 서로 가려지는 것을 막습니다. 지도를 확대하면 간격이 벌어져 다시 보입니다
// pills: 단지 번호별 { pill, overlay }, keepId: 항상 보여줄 단지(선택한 단지)
function hideOverlaps(pills, keepId) {
  const ids = Object.keys(pills);
  // 선택한 단지를 맨 앞에 둬서 가장 먼저 배치되게 합니다
  ids.sort((a, b) => (b === String(keepId)) - (a === String(keepId)));

  const placed = [];  // 이미 배치된 마커들의 화면 좌표
  const GAP = 2;      // 이 정도 떨어져 있어야 겹치지 않은 것으로 봅니다 (px)

  ids.forEach((id) => {
    const { pill, overlay } = pills[id];
    overlay.setVisible(true);
    const r = pill.getBoundingClientRect();
    const overlapped = placed.some((p) =>
      r.left < p.right + GAP && r.right > p.left - GAP && r.top < p.bottom + GAP && r.bottom > p.top - GAP
    );
    if (overlapped) {
      overlay.setVisible(false);
    } else {
      placed.push(r);
    }
  });
}

// 매매가 모드에서만: 평당가에 따라 색 단계(tier1~3), 최근 거래가 신고가면 빨간 점(new-high)
// 전세가·월세 모드에서는 기본 모양입니다
function pillClass(summary, mode) {
  if (mode !== "sale" || !summary.lastSale) {
    return "pill";
  }

  const t = summary.lastSale;
  const perPyeong = pricePerPyeong(t.dealAmount, t.excluArea);

  let tier = "tier1";
  if (perPyeong >= TIER_HIGH) {
    tier = "tier3";
  } else if (perPyeong >= TIER_MID) {
    tier = "tier2";
  }

  return "pill " + tier + (t.newHigh ? " new-high" : "");
}

// 단지 상세의 "지도에서 보기"는 /?complex=12&lat=37.57&lng=126.96 형태로 들어옵니다
// URL은 누구나 고칠 수 있으므로 값을 검증한 뒤에만 씁니다
function readStart(params) {
  const latText = params.get("lat");
  const lngText = params.get("lng");
  const idText = params.get("complex");

  const lat = Number(latText);
  const lng = Number(lngText);
  const id = Number(idText);

  // 좌표가 국내 범위 안일 때만 씁니다
  const hasPosition = latText !== null && lngText !== null
    && lat > 32 && lat < 39 && lng > 124 && lng < 132;
  const hasId = idText !== null && Number.isInteger(id) && id > 0;

  return {
    lat: hasPosition ? lat : null,
    lng: hasPosition ? lng : null,
    complexId: hasId ? id : null
  };
}

const RESULT_TYPE_LABEL = { region: "지역", station: "역", complex: "단지" };

const MAX_REGION_RESULTS = 5;

// 지역 목록에서 검색어에 맞는 지역을 찾습니다 (예: "강남" → 서울 강남구, "수원" → 수원시 4개 구)
// 지역은 72곳뿐이라 서버에 요청하지 않고 받아 둔 목록에서 찾습니다
// 공백으로 나눈 토큰이 모두 "시도 + 지역 이름"에 들어 있어야 일치로 봅니다
function matchRegions(regions, tokens) {
  if (tokens.length === 0) {
    return [];
  }
  return regions
    .filter((r) => tokens.every((t) => `${r.sidoName} ${r.sggName}`.includes(t)))
    .slice(0, MAX_REGION_RESULTS);
}

// 문자열에서 검색어와 일치하는 부분을 하이라이트합니다
// tokens: 검색어를 공백으로 나눈 토큰. 가장 먼저 찾은 토큰 하나만 칠합니다
// 예: ("대성유니드", ["대성"]) → <mark>대성</mark>유니드
function Highlight({ text, tokens }) {
  for (const token of tokens) {
    const at = text.indexOf(token);
    if (at >= 0) {
      return (
        <>
          {text.slice(0, at)}
          <mark className="hit">{text.slice(at, at + token.length)}</mark>
          {text.slice(at + token.length)}
        </>
      );
    }
  }
  return text;
}

function MapPage() {
  // URL 파라미터의 초기 위치와 단지. 첫 렌더에서 한 번만 읽습니다
  const [params] = useSearchParams();
  const [start] = useState(() => readStart(params));

  const mapBoxRef = useRef(null);
  const mapRef = useRef(null);
  const pillRefs = useRef({});          // 단지 번호별 마커
  const cardRefs = useRef({});          // 단지 번호별 카드 요소
  const listBodyRef = useRef(null);     // 카드 목록 영역 (이 영역만 스크롤합니다)
  const stationPinRef = useRef(null);   // 선택한 역의 마커. 다른 역을 선택하면 교체합니다
  // 방금 선택한 단지의 카드로 스크롤해야 하는지. 단지를 지정해서 들어왔으면 처음부터 그 카드로 갑니다
  const scrollPendingRef = useRef(start.complexId !== null);

  const [selectedId, setSelectedId] = useState(start.complexId);
  const [mode, setMode] = useState("sale");
  const [keyword, setKeyword] = useState("");          // 입력 중인 검색어
  const [searchWord, setSearchWord] = useState("");    // 디바운스 후 확정한 검색어
  const [activeIndex, setActiveIndex] = useState(0);   // 검색 결과에서 키보드로 가리키는 항목
  const [zoomedOut, setZoomedOut] = useState(false);
  // 지도 SDK 로드 실패 여부. 첫 렌더에서 한 번만 확인합니다
  const [mapFailed] = useState(() => !kakaoLoaded());
  const [mapReady, setMapReady] = useState(false);
  const [listHidden, setListHidden] = useState(false); // 왼쪽 목록을 접었는지 (접으면 지도가 넓어집니다)

  // 선택한 시각을 저장합니다. 이때부터 잠깐 동안만 마커에 퍼지는 고리 효과를 보여줍니다
  // 지도를 옮길 때마다 마커를 새로 만들기 때문에, 시각으로 제한하지 않으면 옮길 때마다 고리가 다시 나옵니다
  const pingRef = useRef({ id: null, until: 0 });

  // 현재 지도 범위
  // undefined: 아직 모름, null: 범위 제한 없음(지도 로드 실패), 그 외: 남서·북동 좌표
  // 지도를 불러오지 못했으면 처음부터 null로 시작해서 목록을 범위 없이 요청합니다
  const [bounds, setBounds] = useState(() => (kakaoLoaded() ? undefined : null));
  const boundsKey = bounds === undefined ? "unknown" : JSON.stringify(bounds);

  const { data: result, error, retry } = useAsync(
    () => (bounds === undefined ? Promise.resolve(null) : fetchComplexSummaries(bounds)),
    [boundsKey]
  );

  const summaries = result ? result.items : null;

  // 받아 둔 목록이 현재 지도 범위의 응답인지 확인합니다
  // 지도를 옮긴 직후에는 이전 범위의 목록이 남아 있어서, 지도와 목록이 서로 다른 곳을 가리킬 수 있습니다
  const listFresh = result !== null && JSON.stringify(result.bounds) === boundsKey;

  // 받은 단지가 상한과 같으면, 범위 안에 단지가 더 있는데 잘렸을 수 있습니다
  const truncated = summaries !== null && summaries.length >= MAX_SHOWN;

  const { data: searchResult, error: searchError } = useAsync(
    () => searchComplexes(searchWord),
    [searchWord]
  );

  // 지하철역은 카카오에서 검색합니다. 단지 검색과 병렬로 진행됩니다
  const { data: stationResult } = useAsync(
    () => searchStations(searchWord),
    [searchWord]
  );

  // 지역 목록 (검색 결과의 "지역"에 씁니다). 마운트할 때 한 번만 받습니다
  const { data: regions } = useAsync(fetchRegions, []);

  useEffect(() => {
    // SDK를 불러오지 못했으면 지도를 만들지 않습니다 (지도 자리에는 안내가 보입니다)
    if (mapFailed) {
      return;
    }

    window.kakao.maps.load(() => {
      if (!mapRef.current) {
        // URL에 초기 위치가 있으면 거기서, 없으면 기본 위치에서 엽니다
        // 단지를 지정해서 들어온 경우에는 조금 더 확대합니다
        const hasStart = start.lat !== null;
        mapRef.current = new window.kakao.maps.Map(mapBoxRef.current, {
          center: new window.kakao.maps.LatLng(
            hasStart ? start.lat : DEFAULT_LAT,
            hasStart ? start.lng : DEFAULT_LNG
          ),
          level: hasStart ? 3 : 4
        });
      }
      setMapReady(true);
    });
  }, [start, mapFailed]);

  // 지도가 준비되면: 지도 이동이 멈출 때마다 범위를 다시 읽습니다
  useEffect(() => {
    if (!mapReady) {
      return;
    }

    const kakao = window.kakao;
    const map = mapRef.current;

    function handleIdle() {
      if (map.getLevel() > MAX_PILL_LEVEL) {
        setZoomedOut(true);
        return;
      }
      setZoomedOut(false);

      const b = map.getBounds();
      const sw = b.getSouthWest();
      const ne = b.getNorthEast();

      setBounds({
        swLat: sw.getLat(),
        swLng: sw.getLng(),
        neLat: ne.getLat(),
        neLng: ne.getLng()
      });
    }

    kakao.maps.event.addListener(map, "idle", handleIdle);
    handleIdle();

    return () => {
      kakao.maps.event.removeListener(map, "idle", handleIdle);
    };
  }, [mapReady]);

  // 단지 목록이나 가격 종류가 바뀌면 마커를 새로 만듭니다
  // 받은 단지만 만들므로, 전체 단지 수와 상관없이 화면에 보이는 만큼만 그립니다
  //
  // 지도를 옮긴 직후 새 응답을 기다리는 동안에도 이전 마커는 지도에 남겨 둡니다
  // 마커는 단지의 실제 좌표에 붙어 있어서 지도를 옮겨도 위치가 틀리지 않기 때문입니다
  // (왼쪽 목록은 "현재 보이는 단지"를 뜻하므로 그동안 흐리게 처리합니다)
  useEffect(() => {
    if (!mapReady || !summaries || zoomedOut) {
      return;
    }

    const kakao = window.kakao;
    const map = mapRef.current;
    const pills = {};

    summaries.forEach((s) => {
      const c = s.complex;
      const text = pillText(s, mode);

      // 선택한 종류의 거래가 없는 단지는 마커를 만들지 않습니다
      if (text === null) {
        return;
      }

      // 신고가 여부: 스크린 리더용 라벨에도 쓰려고 미리 구합니다
      const newHigh = mode === "sale" && s.lastSale && s.lastSale.newHigh;

      // 1) 가격 pill을 button으로 만듭니다 (키보드로도 누를 수 있도록)
      //    매매가 모드에서는 평당가에 따라 색 단계가 다르고, 신고가면 빨간 점이 붙습니다
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = pillClass(s, mode);
      pill.textContent = text;
      pill.setAttribute("aria-label", `${c.aptName} ${text}${newHigh ? " 신고가" : ""}`);

      // 2) 클릭하면 그 단지를 선택합니다
      pill.addEventListener("click", () => {
        scrollPendingRef.current = true;
        setSelectedId(c.id);
      });

      // 3) 지도의 단지 좌표에 CustomOverlay로 올립니다
      const overlay = new kakao.maps.CustomOverlay({
        position: new kakao.maps.LatLng(c.lat, c.lng),
        content: pill,
        yAnchor: 1,
        clickable: true
      });
      overlay.setMap(map);

      pills[c.id] = { pill: pill, overlay: overlay };
    });

    pillRefs.current = pills;

    // cleanup: 목록이나 가격 종류가 바뀌면 만들어 둔 마커를 먼저 제거합니다
    return () => {
      Object.keys(pills).forEach((id) => {
        pills[id].overlay.setMap(null);
      });
      pillRefs.current = {};
    };
  }, [mapReady, summaries, zoomedOut, mode]);

  // 단지를 새로 선택하면 그때부터 3.5초 동안 마커에 고리 효과를 보여줍니다
  // (지도가 그 단지로 이동하고 마커가 다시 그려질 때까지의 시간을 넉넉히 잡았습니다)
  useEffect(() => {
    pingRef.current = { id: selectedId, until: Date.now() + 3500 };
  }, [selectedId]);

  useEffect(() => {
    const pinging = pingRef.current.id === selectedId && Date.now() < pingRef.current.until;
    Object.keys(pillRefs.current).forEach((id) => {
      const isSelected = id === String(selectedId);
      pillRefs.current[id].pill.classList.toggle("selected", isSelected);
      pillRefs.current[id].pill.classList.toggle("ping", isSelected && pinging);
      pillRefs.current[id].overlay.setZIndex(isSelected ? 10 : 1);
    });

    // 겹친 마커를 정리합니다. 마커가 지도에 배치된 뒤에 위치를 재야 해서 다음 프레임으로 미룹니다
    const pills = pillRefs.current;
    const frame = requestAnimationFrame(() => hideOverlaps(pills, selectedId));
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [selectedId, mapReady, summaries, zoomedOut, mode]);

  // 방금 선택한 단지의 카드가 목록에 나타나면 그 카드로 스크롤합니다
  // 지도를 움직일 때마다 스크롤이 튀지 않도록 선택 직후에 한 번만 합니다
  useEffect(() => {
    if (!scrollPendingRef.current) {
      return;
    }
    const card = cardRefs.current[selectedId];
    const body = listBodyRef.current;
    if (card && body) {
      if (window.matchMedia("(max-width: 860px)").matches) {
        // 좁은 화면: 목록이 지도 아래에 있으므로, 화면이 크게 튀지 않게 보일 만큼만 움직입니다
        card.scrollIntoView({ block: "nearest", behavior: "smooth" });
      } else {
        // 넓은 화면: 카드를 목록 맨 위로 올려서 펼쳐진 내용까지 한눈에 보이게 합니다
        // scrollIntoView는 페이지 전체까지 스크롤하므로 목록 영역만 직접 스크롤합니다
        const gap = card.getBoundingClientRect().top - body.getBoundingClientRect().top;
        body.scrollTo({ top: body.scrollTop + gap - 12, behavior: "smooth" });
      }
      scrollPendingRef.current = false;
    }
  }, [selectedId, summaries]);

  // 목록을 접거나 펴면 지도 크기가 바뀌므로 relayout합니다
  // 중심 좌표는 유지해서 보던 곳이 옆으로 밀리지 않게 합니다
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) {
      return;
    }
    const center = map.getCenter();
    map.relayout();
    map.setCenter(center);
  }, [listHidden, mapReady]);

  useEffect(() => {
    function handleResize() {
      if (mapRef.current) {
        mapRef.current.relayout();
      }
    }

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  // 검색어 디바운스: 입력이 0.2초 멈추면 검색어를 확정합니다. 입력할 때마다 요청하지 않기 위해서입니다
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchWord(keyword.trim());
    }, 200);

    return () => {
      clearTimeout(timer);
    };
  }, [keyword]);

  // 현재 입력값과, 그것을 공백으로 나눈 토큰 (하이라이트에 씁니다)
  const word = keyword.trim();
  const tokens = word === "" ? [] : word.split(/\s+/);

  // 받아 둔 결과가 현재 입력값의 응답인지 확인합니다
  // 입력을 바꾼 직후에는 이전 검색어의 결과가 남아 있어서, 그대로 보여주면 엉뚱한 곳으로 이동하게 됩니다
  const complexFresh = searchResult !== null && searchResult.keyword === word;
  const stationFresh = stationResult !== null && stationResult.keyword === word;
  const bothFresh = complexFresh && stationFresh;

  const searchFailed = word !== "" && word === searchWord && searchError !== "" && !complexFresh;

  const searching = word !== "" && !bothFresh && !searchFailed;

  // 검색 결과: 지역, 역, 단지 순서로 보여줍니다
  // 역과 단지 모두 현재 입력값의 응답이 왔을 때만 만듭니다. 한쪽만 먼저 보이면 목록이 흔들립니다
  const results = [];
  if (word !== "" && bothFresh) {
    if (!mapFailed) {
      matchRegions(regions || [], tokens).forEach((r) => {
        results.push({ type: "region", key: "r" + r.sggCd, name: r.sggName, sub: r.sidoName, data: r });
      });
    }
    stationResult.items.forEach((s) => {
      results.push({ type: "station", key: "s" + s.id, name: s.name, sub: s.address, data: s });
    });
    searchResult.items.forEach((c) => {
      results.push({ type: "complex", key: "c" + c.id, name: c.aptName, sub: c.umdName, data: c });
    });
  }

  // 단지 선택: 지도를 그 위치로 옮기고 선택합니다
  function goToComplex(c) {
    if (mapRef.current) {
      // 너무 축소돼 있으면 단지가 보이는 레벨까지 확대합니다
      if (mapRef.current.getLevel() > MAX_PILL_LEVEL) {
        mapRef.current.setLevel(4);
      }
      mapRef.current.panTo(new window.kakao.maps.LatLng(c.lat, c.lng));
    }
    scrollPendingRef.current = true;
    setSelectedId(c.id);
    setKeyword("");  // 검색창을 비워 결과 목록을 닫습니다
  }

  // 역 선택: 역을 중심으로 지도를 맞추고 역 위치에 마커를 표시합니다
  // 주변 단지는 지도 이동이 멈추면 자동으로 다시 불러옵니다
  function goToStation(station) {
    setKeyword("");

    if (!mapRef.current) {
      return;
    }

    const kakao = window.kakao;
    const position = new kakao.maps.LatLng(station.lat, station.lng);

    mapRef.current.setLevel(STATION_LEVEL);
    mapRef.current.setCenter(position);

    if (stationPinRef.current) {
      stationPinRef.current.setMap(null);
    }

    // 역 이름 마커. 단지 가격 마커보다 위에 보이게 합니다
    const pin = document.createElement("div");
    pin.className = "station-pin";
    pin.textContent = station.name;

    stationPinRef.current = new kakao.maps.CustomOverlay({
      position: position,
      content: pin,
      yAnchor: 0.5,
      zIndex: 20
    });
    stationPinRef.current.setMap(mapRef.current);
  }

  function pickResult(item) {
    if (item.type === "region") {
      goToRegion(item.data);
    } else if (item.type === "station") {
      goToStation(item.data);
    } else {
      goToComplex(item.data);
    }
  }

  // 지역 선택: 지도를 그 지역 단지들의 중심으로 옮깁니다
  function goToRegion(region) {
    setKeyword("");
    if (!mapRef.current) {
      return;
    }
    // 지역이 넓게 보이도록, 단지가 표시되는 가장 축소된 레벨로 맞춥니다
    mapRef.current.setLevel(MAX_PILL_LEVEL);
    mapRef.current.setCenter(new window.kakao.maps.LatLng(region.lat, region.lng));
  }

  function changeKeyword(e) {
    setKeyword(e.target.value);
    setActiveIndex(0);
  }

  // 검색창 키보드 조작: 위아래 화살표로 이동, Enter로 선택, Esc로 닫기
  function handleKeyDown(e) {
    // 한글 IME 조합 중의 Enter는 조합 확정이지 결과 선택이 아니므로 무시합니다
    if (e.nativeEvent.isComposing) {
      return;
    }

    if (e.key === "Escape") {
      setKeyword("");
      return;
    }
    if (results.length === 0) {
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((activeIndex + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((activeIndex - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      pickResult(results[activeIndex] || results[0]);
    }
  }

  const visible = (summaries || []).filter((s) => pillText(s, mode) !== null);

  return (
    <div className={listHidden ? "map-page list-hidden" : "map-page"}>
      {/* ----- 왼쪽: 검색과 단지 목록 ----- */}
      <section className="map-list">
        <div className="map-list-top">
          <div className="search-box">
            <input
              type="text"
              placeholder="지역, 단지명, 역 이름, 동네로 검색"
              aria-label="지역, 단지명, 역 이름, 동네로 검색"
              value={keyword}
              onChange={changeKeyword}
              onKeyDown={handleKeyDown}
            />

            {searching && (
              <ul className="search-results">
                <li className="empty">찾는 중입니다.</li>
              </ul>
            )}

            {/* 단지 검색 실패: 계속 "찾는 중"으로 두지 않고 안내합니다 */}
            {searchFailed && (
              <ul className="search-results">
                <li className="empty">검색에 실패했습니다. 다시 입력해 주세요.</li>
              </ul>
            )}

            {/* 결과: 역이 먼저, 단지가 그 아래. 일치한 부분은 하이라이트합니다 */}
            {results.length > 0 && (
              <ul className="search-results">
                {results.map((item, index) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      className={index === activeIndex ? "active" : ""}
                      onClick={() => pickResult(item)}
                    >
                      <strong>
                        <span className={"result-type " + item.type}>
                          {RESULT_TYPE_LABEL[item.type]}
                        </span>
                        <Highlight text={item.name} tokens={tokens} />
                      </strong>
                      <span>
                        <Highlight text={item.sub} tokens={tokens} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {word !== "" && bothFresh && results.length === 0 && (
              <ul className="search-results">
                <li className="empty">검색 결과가 없습니다.</li>
              </ul>
            )}
          </div>

          <div className="map-controls">
            <div className="tabs">
              <button className={mode === "sale" ? "active" : ""} onClick={() => setMode("sale")}>
                매매가
              </button>
              <button className={mode === "jeonse" ? "active" : ""} onClick={() => setMode("jeonse")}>
                전세가
              </button>
              <button className={mode === "monthly" ? "active" : ""} onClick={() => setMode("monthly")}>
                월세
              </button>
            </div>
            <UnitToggle />
          </div>
        </div>

        <div className="map-list-body" ref={listBodyRef}>
          {error && <LoadError message={error} onRetry={retry} />}

          {!error && zoomedOut && <p className="map-count">지도를 확대하면 단지가 표시됩니다.</p>}

          {!error && !zoomedOut && !summaries && <Loading />}

          {!error && !zoomedOut && summaries && (
            <>
              {!listFresh && <p className="map-count">단지를 불러오는 중입니다.</p>}

              {listFresh && visible.length === 0 && (
                <p className="map-count">
                  이 범위에는 해당하는 단지가 없습니다. 지도를 옮기거나 단지명으로 찾아보세요.
                </p>
              )}

              {listFresh && visible.length > 0 && (
                <p className="map-count total">
                  지도에 보이는 단지 {visible.length}곳
                  {mode === "monthly" && <small>지도 표시는 보증금 / 월세 순</small>}
                </p>
              )}

              {/* 상한에 걸려 잘렸으면 전체인 것처럼 보이지 않게 안내합니다 */}
              {listFresh && truncated && (
                <p className="map-count">
                  단지가 많아 {MAX_SHOWN}곳까지만 표시했습니다. 지도를 확대하면 빠짐없이 보입니다.
                </p>
              )}

              {/* 새 응답을 기다리는 동안에는 이전 목록을 흐리게 해서 아직 갱신 전임을 알립니다 */}
              <div className={listFresh ? "" : "stale"}>
                {visible.map((s) => (
                  <div key={s.complex.id} ref={(el) => { cardRefs.current[s.complex.id] = el; }}>
                    <ComplexCard
                      summary={s}
                      mode={mode}
                      selected={s.complex.id === selectedId}
                      onSelect={() => goToComplex(s.complex)}
                    />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {/* ----- 오른쪽: 지도 ----- */}
      <section className="map-area">
        <div className="map-canvas" ref={mapBoxRef}></div>

        {zoomedOut && <div className="map-notice">지도를 확대하면 단지가 표시됩니다.</div>}

        {!mapFailed && (
          <button type="button" className="list-toggle" onClick={() => setListHidden(!listHidden)}>
            {listHidden ? "목록 펴기" : "목록 접고 지도 넓게"}
          </button>
        )}

        {/* 범례: 매매가 모드에서만 색의 의미를 보여줍니다 */}
        {!mapFailed && !zoomedOut && mode === "sale" && (
          <div className="map-legend" aria-hidden="true">
            <span className="legend-title">전용 평당가</span>
            <span><i className="legend-dot tier1"></i>2천 미만</span>
            <span><i className="legend-dot tier2"></i>2천~5천</span>
            <span><i className="legend-dot tier3"></i>5천 이상</span>
            <span><i className="legend-dot new-high"></i>신고가</span>
          </div>
        )}

        {mapFailed && (
          <div className="map-error">
            <strong>지도를 불러오지 못했습니다.</strong>
            <span>새로고침해 주세요. 목록은 그대로 쓸 수 있습니다.</span>
          </div>
        )}
      </section>
    </div>
  );
}

export default MapPage;