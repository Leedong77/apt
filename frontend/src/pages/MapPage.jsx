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

// 역을 골랐을 때 맞출 지도 레벨. 역 주변 단지들의 가격이 한눈에 보이는 정도입니다
const STATION_LEVEL = 4;

// 한 번에 받는 단지의 최대 수 (서버와 같은 값)
// 받은 단지가 이만큼이면, 지도 범위 안에 단지가 더 있는데 잘렸을 수 있습니다
const MAX_SHOWN = 300;

// 매매가 표시의 진하기를 나누는 전용 평당가 기준 (만원)
// 서울과 경기를 같은 기준으로 칠해야 지도를 옮겨도 색의 뜻이 바뀌지 않습니다
const TIER_MID = 2000;   // 이 값 이상이면 중간 파랑
const TIER_HIGH = 5000;  // 이 값 이상이면 진한 파랑

// 지도가 처음 열릴 때의 위치 (서울 종로구 경희궁 근처)
const DEFAULT_LAT = 37.5725;
const DEFAULT_LNG = 126.9640;

// 카카오 지도 도구를 불러왔는지 알려줍니다 (index.html의 script가 실패하면 window.kakao가 없습니다)
function kakaoLoaded() {
  return Boolean(window.kakao && window.kakao.maps);
}

// 지도 표시에 적을 가격을 구합니다. 그 종류의 거래가 없으면 null을 돌려줍니다
// mode: "sale"(매매가), "jeonse"(전세가), "monthly"(월세)
function pillText(summary, mode) {
  if (mode === "sale") {
    return summary.lastSale ? formatShortPrice(summary.lastSale.dealAmount) : null;
  }
  if (mode === "jeonse") {
    return summary.lastJeonse ? formatShortPrice(summary.lastJeonse.deposit) : null;
  }
  // 월세는 보증금과 월세를 같이 적습니다: "4.2억 / 240"
  if (summary.lastMonthly) {
    const t = summary.lastMonthly;
    return `${formatShortPrice(t.deposit)} / ${t.monthlyRent.toLocaleString()}`;
  }
  return null;
}

// 지도 표시끼리 겹치면 먼저 놓인 것만 남기고 뒤의 것은 숨깁니다
// 단지가 빽빽한 곳에서 숫자가 서로 가려 읽을 수 없게 되는 것을 막습니다. 지도를 확대하면 간격이 벌어져 다시 보입니다
// pills: 단지 번호별 { pill, overlay }, keepId: 무조건 보여줄 단지(선택한 단지)
function hideOverlaps(pills, keepId) {
  const ids = Object.keys(pills);
  // 선택한 단지를 맨 앞에 둬서 가장 먼저 자리를 차지하게 합니다
  ids.sort((a, b) => (b === String(keepId)) - (a === String(keepId)));

  const placed = [];  // 이미 자리를 차지한 표시들의 화면 위치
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

// 지도 표시에 붙일 모양 이름을 정합니다
// 매매가를 볼 때만: 평당가에 따라 진하기(tier1~3), 최근 거래가 신고가면 빨간 점(new-high)
// 전세가·월세를 볼 때는 기본 모양 그대로입니다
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

// 주소에 실려 온 시작 위치와 단지 번호를 읽습니다
// 단지 상세의 "지도에서 보기"를 누르면 /?complex=12&lat=37.57&lng=126.96 처럼 들어옵니다
// 주소는 누구나 손으로 고칠 수 있어서, 값이 말이 되는지 확인한 뒤에만 씁니다
function readStart(params) {
  const latText = params.get("lat");
  const lngText = params.get("lng");
  const idText = params.get("complex");

  const lat = Number(latText);
  const lng = Number(lngText);
  const id = Number(idText);

  // 좌표가 우리나라 범위 안에 있을 때만 씁니다
  const hasPosition = latText !== null && lngText !== null
    && lat > 32 && lat < 39 && lng > 124 && lng < 132;
  const hasId = idText !== null && Number.isInteger(id) && id > 0;

  return {
    lat: hasPosition ? lat : null,
    lng: hasPosition ? lng : null,
    complexId: hasId ? id : null
  };
}

// 검색 결과 앞에 붙는 작은 딱지의 글자
const RESULT_TYPE_LABEL = { region: "지역", station: "역", complex: "단지" };

// 검색 결과에 보여줄 지역의 최대 수
const MAX_REGION_RESULTS = 5;

// 지역 목록에서 검색어에 맞는 지역을 찾습니다 (예: "강남" → 서울 강남구, "수원" → 수원시 4개 구)
// 지역은 72곳뿐이라 서버에 묻지 않고 받아 둔 목록에서 바로 찾습니다
// 띄어쓴 조각이 모두 "시도 + 지역 이름" 안에 들어 있어야 맞는 것으로 봅니다
function matchRegions(regions, tokens) {
  if (tokens.length === 0) {
    return [];
  }
  return regions
    .filter((r) => tokens.every((t) => `${r.sidoName} ${r.sggName}`.includes(t)))
    .slice(0, MAX_REGION_RESULTS);
}

// 글자 안에서 검색어와 같은 부분에 색을 칠해 보여줍니다
// tokens: 검색어를 띄어쓰기로 나눈 조각들. 가장 먼저 찾은 조각 하나에 칠합니다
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

// 지도 화면 (첫 화면)
function MapPage() {
  // 주소에 실려 온 시작 위치와 단지. 화면이 처음 열릴 때 한 번만 읽습니다
  const [params] = useSearchParams();
  const [start] = useState(() => readStart(params));

  const mapBoxRef = useRef(null);       // 지도를 그릴 div를 가리킵니다
  const mapRef = useRef(null);          // 만들어진 지도를 기억해 둡니다
  const pillRefs = useRef({});          // 단지 번호별 지도 표시를 기억해 둡니다
  const cardRefs = useRef({});          // 단지 번호별 카드 위치를 기억해 둡니다
  const listBodyRef = useRef(null);     // 카드가 쌓이는 목록 칸 (이 칸만 스크롤합니다)
  const stationPinRef = useRef(null);   // 고른 역에 꽂아 둔 표시. 다른 역을 고르면 바꿉니다
  // 방금 고른 단지의 카드로 스크롤해야 하는지. 단지를 지정해서 들어왔으면 처음부터 그 카드로 갑니다
  const scrollPendingRef = useRef(start.complexId !== null);

  const [selectedId, setSelectedId] = useState(start.complexId);  // 선택된 단지 번호
  const [mode, setMode] = useState("sale");            // 보여줄 가격 종류
  const [keyword, setKeyword] = useState("");          // 검색칸에 치고 있는 글자
  const [searchWord, setSearchWord] = useState("");    // 잠깐 기다렸다가 확정한 검색어
  const [activeIndex, setActiveIndex] = useState(0);   // 검색 결과 중 키보드로 가리키고 있는 줄
  const [zoomedOut, setZoomedOut] = useState(false);   // 너무 축소된 상태인지
  // 지도를 불러오지 못했는지. 화면이 열릴 때 한 번만 확인합니다
  const [mapFailed] = useState(() => !kakaoLoaded());
  const [mapReady, setMapReady] = useState(false);     // 지도가 만들어졌는지
  const [listHidden, setListHidden] = useState(false); // 왼쪽 목록을 접었는지 (접으면 지도가 넓어집니다)

  // 선택한 순간을 기억해 둡니다. 이때부터 잠깐 동안만 지도 표시에 퍼지는 고리를 보여줍니다
  // 지도를 옮길 때마다 표시를 새로 만들기 때문에, 이렇게 안 하면 옮길 때마다 고리가 다시 번쩍입니다
  const pingRef = useRef({ id: null, until: 0 });

  // 지금 지도에 보이는 범위
  // undefined: 아직 모름, null: 범위 제한 없음(지도를 못 불러온 경우), 그 외: 남서쪽·북동쪽 좌표
  // 지도를 못 불러왔으면 처음부터 "범위 제한 없음"으로 시작해서, 목록은 범위 없이 요청합니다
  const [bounds, setBounds] = useState(() => (kakaoLoaded() ? undefined : null));
  const boundsKey = bounds === undefined ? "unknown" : JSON.stringify(bounds);

  // 창구에 "이 범위 안의 단지"를 요청합니다. 범위가 바뀔 때마다 다시 요청합니다
  const { data: result, error, retry } = useAsync(
    () => (bounds === undefined ? Promise.resolve(null) : fetchComplexSummaries(bounds)),
    [boundsKey]
  );

  // 받은 단지 목록 (아직 못 받았으면 null)
  const summaries = result ? result.items : null;

  // 받아 둔 목록이 "지금 지도 범위"에 대한 답인지 확인합니다
  // 지도를 옮긴 직후에는 예전 범위의 목록이 남아 있어서, 지도와 목록이 서로 다른 곳을 가리킬 수 있습니다
  const listFresh = result !== null && JSON.stringify(result.bounds) === boundsKey;

  // 받은 단지가 최대 수만큼이면, 범위 안에 단지가 더 있는데 잘렸을 수 있습니다
  const truncated = summaries !== null && summaries.length >= MAX_SHOWN;

  // 창구에 검색어에 맞는 단지를 요청합니다
  const { data: searchResult, error: searchError } = useAsync(
    () => searchComplexes(searchWord),
    [searchWord]
  );

  // 카카오에 검색어에 맞는 지하철역을 묻습니다. 단지 검색과 동시에 진행됩니다
  const { data: stationResult } = useAsync(
    () => searchStations(searchWord),
    [searchWord]
  );

  // 창구에 지역 목록을 요청합니다 (검색 결과의 "지역"에 씁니다). 화면이 열릴 때 한 번만 받습니다
  const { data: regions } = useAsync(fetchRegions, []);

  // 화면이 처음 그려진 뒤에 한 번 실행됩니다: 지도 만들기
  useEffect(() => {
    // 카카오 지도 도구를 불러오지 못했으면 지도를 만들지 않습니다 (지도 자리에는 안내가 보입니다)
    if (mapFailed) {
      return;
    }

    window.kakao.maps.load(() => {
      // 지도를 아직 안 만들었을 때만 만듭니다
      if (!mapRef.current) {
        // 시작 위치가 실려 왔으면 거기서, 아니면 기본 위치에서 엽니다
        // 단지를 지정해서 들어온 경우에는 조금 더 확대해서 보여줍니다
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

  // 지도가 준비되면: 지도가 움직이다 멈출 때마다 보이는 범위를 다시 확인합니다
  useEffect(() => {
    if (!mapReady) {
      return;
    }

    const kakao = window.kakao;
    const map = mapRef.current;

    function handleIdle() {
      // 너무 축소됐으면 단지를 요청하지 않습니다
      if (map.getLevel() > MAX_PILL_LEVEL) {
        setZoomedOut(true);
        return;
      }
      setZoomedOut(false);

      // 지금 화면에 보이는 지도의 남서쪽·북동쪽 모서리 좌표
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

  // 받은 단지 목록이나 가격 종류가 바뀌면: 지도 표시를 새로 만듭니다
  // 받은 단지만 만들기 때문에, 전체 단지가 아무리 많아도 화면에 보이는 만큼만 그립니다
  //
  // 지도를 옮긴 직후 새 답을 기다리는 동안에도 예전 표시는 지도에 남겨 둡니다
  // 표시는 단지의 실제 좌표에 붙어 있어서 지도를 옮겨도 위치가 틀리지 않기 때문입니다
  // (왼쪽 목록은 "지금 보이는 단지"라는 뜻이라서 그 사이에 흐리게 처리합니다)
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

      // 지금 고른 종류의 거래가 없는 단지는 표시를 만들지 않습니다
      if (text === null) {
        return;
      }

      // 신고가인지: 화면 읽기 도구에도 알려주려고 미리 구해 둡니다
      const newHigh = mode === "sale" && s.lastSale && s.lastSale.newHigh;

      // 1) 가격만 적힌 알약 모양을 버튼으로 만듭니다 (키보드로도 누를 수 있게)
      //    매매가를 볼 때는 평당가에 따라 진하기가 다르고, 신고가면 빨간 점이 붙습니다
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = pillClass(s, mode);
      pill.textContent = text;
      pill.setAttribute("aria-label", `${c.aptName} ${text}${newHigh ? " 신고가" : ""}`);

      // 2) 누르면 그 단지를 선택합니다
      pill.addEventListener("click", () => {
        scrollPendingRef.current = true;
        setSelectedId(c.id);
      });

      // 3) 지도 위 단지 위치에 올려놓습니다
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

    // 목록이나 가격 종류가 다시 바뀌면, 만들어 둔 표시를 먼저 치웁니다
    return () => {
      Object.keys(pills).forEach((id) => {
        pills[id].overlay.setMap(null);
      });
      pillRefs.current = {};
    };
  }, [mapReady, summaries, zoomedOut, mode]);

  // 단지를 새로 고르면, 지금부터 3.5초 동안 그 단지 표시에 퍼지는 고리를 보여주기로 합니다
  // (지도가 그 단지로 옮겨가고 표시가 새로 그려질 때까지의 시간을 넉넉히 잡았습니다)
  useEffect(() => {
    pingRef.current = { id: selectedId, until: Date.now() + 3500 };
  }, [selectedId]);

  // 선택된 단지를 지도 표시에 강조합니다
  useEffect(() => {
    const pinging = pingRef.current.id === selectedId && Date.now() < pingRef.current.until;
    Object.keys(pillRefs.current).forEach((id) => {
      const isSelected = id === String(selectedId);
      pillRefs.current[id].pill.classList.toggle("selected", isSelected);
      pillRefs.current[id].pill.classList.toggle("ping", isSelected && pinging);
      pillRefs.current[id].overlay.setZIndex(isSelected ? 10 : 1);  // 선택된 표시를 맨 위로
    });

    // 겹친 표시를 정리합니다. 표시가 지도에 자리 잡은 다음 위치를 재야 해서 한 박자 뒤에 합니다
    const pills = pillRefs.current;
    const frame = requestAnimationFrame(() => hideOverlaps(pills, selectedId));
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [selectedId, mapReady, summaries, zoomedOut, mode]);

  // 방금 고른 단지의 카드가 목록에 나타나면 그 카드로 스크롤합니다
  // 지도를 움직일 때마다 스크롤이 튀지 않도록, "방금 골랐을 때"만 한 번 합니다
  useEffect(() => {
    if (!scrollPendingRef.current) {
      return;
    }
    const card = cardRefs.current[selectedId];
    const body = listBodyRef.current;
    if (card && body) {
      if (window.matchMedia("(max-width: 860px)").matches) {
        // 좁은 화면: 목록이 지도 아래에 있어서, 화면이 크게 튀지 않도록 보일 만큼만 움직입니다
        card.scrollIntoView({ block: "nearest", behavior: "smooth" });
      } else {
        // 넓은 화면: 카드를 목록 맨 위로 올려서, 펼쳐진 내용까지 한눈에 보이게 합니다
        // scrollIntoView를 쓰면 페이지 전체까지 같이 밀려 올라가므로, 목록 칸만 직접 스크롤합니다
        const gap = card.getBoundingClientRect().top - body.getBoundingClientRect().top;
        body.scrollTo({ top: body.scrollTop + gap - 12, behavior: "smooth" });
      }
      scrollPendingRef.current = false;
    }
  }, [selectedId, summaries]);

  // 목록을 접거나 펴면 지도 크기가 바뀌므로, 지도에게 다시 맞추라고 알려줍니다
  // 지도 한가운데는 그대로 두어서, 보던 곳이 옆으로 밀리지 않게 합니다
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) {
      return;
    }
    const center = map.getCenter();
    map.relayout();
    map.setCenter(center);
  }, [listHidden, mapReady]);

  // 브라우저 창 크기가 바뀌면 지도에게 다시 맞추라고 알려줍니다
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

  // 검색칸에 글자를 치다가 0.2초 동안 멈추면 그때 검색어를 확정합니다
  // 글자 하나마다 요청하지 않으려는 장치입니다
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchWord(keyword.trim());
    }, 200);

    // 0.2초가 지나기 전에 글자를 또 치면, 앞서 걸어둔 예약을 취소합니다
    return () => {
      clearTimeout(timer);
    };
  }, [keyword]);

  // 지금 검색칸에 있는 글자와, 그걸 띄어쓰기로 나눈 조각들 (찾은 글자에 색을 칠할 때 씁니다)
  const word = keyword.trim();
  const tokens = word === "" ? [] : word.split(/\s+/);

  // 받아 둔 결과가 "지금 검색칸의 글자"에 대한 답인지 확인합니다
  // 글자를 바꾼 직후에는 예전 검색어의 결과가 남아 있는데, 그걸 보여주면 엉뚱한 곳으로 이동하게 됩니다
  const complexFresh = searchResult !== null && searchResult.keyword === word;
  const stationFresh = stationResult !== null && stationResult.keyword === word;
  const bothFresh = complexFresh && stationFresh;

  // 지금 글자로 단지를 찾다가 실패한 경우
  const searchFailed = word !== "" && word === searchWord && searchError !== "" && !complexFresh;

  // 지금 글자에 대한 답을 아직 기다리는 중인 경우 (실패한 경우는 뺍니다)
  const searching = word !== "" && !bothFresh && !searchFailed;

  // 검색 결과: 지역, 역, 단지 순서로 보여줍니다
  // 역과 단지 둘 다 지금 글자에 대한 답이 왔을 때만 만듭니다. 한쪽만 먼저 보이면 목록이 들썩거립니다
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

  // 단지를 골랐을 때: 지도를 그 위치로 옮기고 선택합니다
  function goToComplex(c) {
    if (mapRef.current) {
      // 너무 축소돼 있으면 단지가 보이는 수준까지 확대합니다
      if (mapRef.current.getLevel() > MAX_PILL_LEVEL) {
        mapRef.current.setLevel(4);
      }
      mapRef.current.panTo(new window.kakao.maps.LatLng(c.lat, c.lng));
    }
    scrollPendingRef.current = true;
    setSelectedId(c.id);
    setKeyword("");  // 검색칸을 비워 결과 목록을 닫습니다
  }

  // 역을 골랐을 때: 그 역을 가운데에 두고 지도를 맞추고, 역 위치에 표시를 꽂습니다
  // 주변 단지들은 지도가 멈추면 알아서 다시 불러옵니다
  function goToStation(station) {
    setKeyword("");  // 검색칸을 비워 결과 목록을 닫습니다

    if (!mapRef.current) {
      return;
    }

    const kakao = window.kakao;
    const position = new kakao.maps.LatLng(station.lat, station.lng);

    mapRef.current.setLevel(STATION_LEVEL);
    mapRef.current.setCenter(position);

    // 전에 꽂아 둔 역 표시가 있으면 치웁니다
    if (stationPinRef.current) {
      stationPinRef.current.setMap(null);
    }

    // 역 이름이 적힌 표시를 만들어 역 위치에 꽂습니다. 단지 가격 표시보다 위에 보이게 합니다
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

  // 검색 결과 한 줄을 골랐을 때: 지역이면 지역으로, 역이면 역으로, 단지면 단지로 갑니다
  function pickResult(item) {
    if (item.type === "region") {
      goToRegion(item.data);
    } else if (item.type === "station") {
      goToStation(item.data);
    } else {
      goToComplex(item.data);
    }
  }

  // 지역을 골랐을 때: 지도를 그 지역 단지들의 한가운데로 옮깁니다
  function goToRegion(region) {
    setKeyword("");  // 검색칸을 비워 결과 목록을 닫습니다
    if (!mapRef.current) {
      return;
    }
    // 그 지역이 넓게 보이도록, 단지가 표시되는 가장 먼 수준으로 맞춥니다
    mapRef.current.setLevel(MAX_PILL_LEVEL);
    mapRef.current.setCenter(new window.kakao.maps.LatLng(region.lat, region.lng));
  }

  // 검색어를 바꾸면 가리키는 줄을 맨 위로 돌립니다
  function changeKeyword(e) {
    setKeyword(e.target.value);
    setActiveIndex(0);
  }

  // 검색칸에서 키보드로 결과를 고릅니다: 위아래 화살표로 이동, 엔터로 선택, Esc로 닫기
  function handleKeyDown(e) {
    // 한글은 글자가 조립되는 중인 상태가 있습니다 (예: "자" 다음에 "ㅇ"을 치는 중)
    // 그때 누른 엔터는 "글자 조립을 끝내라"는 뜻이지 "검색 결과를 골라라"가 아니라서 무시합니다
    if (e.nativeEvent.isComposing) {
      return;
    }

    if (e.key === "Escape") {
      setKeyword("");
      return;
    }
    // 결과가 아직 없으면(기다리는 중이거나 0건이면) 아무 일도 하지 않습니다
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

  // 왼쪽 목록에 보여줄 단지: 받은 단지 중 지금 고른 종류의 거래가 있는 것만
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

            {/* 지금 글자에 대한 답을 기다리는 중 */}
            {searching && (
              <ul className="search-results">
                <li className="empty">찾는 중입니다.</li>
              </ul>
            )}

            {/* 단지 검색이 실패했을 때: 끝없이 "찾는 중"으로 두지 않고 알려줍니다 */}
            {searchFailed && (
              <ul className="search-results">
                <li className="empty">검색에 실패했습니다. 다시 입력해 주세요.</li>
              </ul>
            )}

            {/* 지금 글자에 대한 결과: 역이 먼저, 단지가 그 아래. 친 글자에는 색을 칠합니다 */}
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

            {/* 지금 글자에 대한 답을 받았는데 아무것도 없을 때 */}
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
          {/* 실패했을 때 */}
          {error && <LoadError message={error} onRetry={retry} />}

          {/* 너무 축소했을 때 */}
          {!error && zoomedOut && <p className="map-count">지도를 확대하면 단지가 표시됩니다.</p>}

          {/* 아직 받는 중일 때 */}
          {!error && !zoomedOut && !summaries && <Loading />}

          {/* 받은 뒤 */}
          {!error && !zoomedOut && summaries && (
            <>
              {/* 지도를 옮겨서 새 범위의 답을 기다리는 중 */}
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

              {/* 단지가 너무 많아 잘렸을 때: 전부인 것처럼 보이지 않게 알려줍니다 */}
              {listFresh && truncated && (
                <p className="map-count">
                  단지가 많아 {MAX_SHOWN}곳까지만 표시했습니다. 지도를 확대하면 빠짐없이 보입니다.
                </p>
              )}

              {/* 새 답을 기다리는 동안에는 예전 목록을 흐리게 해서, 아직 바뀌지 않았다는 걸 알립니다 */}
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

        {/* 목록 접기/펴기: 접으면 지도가 화면 전체를 씁니다 */}
        {!mapFailed && (
          <button type="button" className="list-toggle" onClick={() => setListHidden(!listHidden)}>
            {listHidden ? "목록 펴기" : "목록 접고 지도 넓게"}
          </button>
        )}

        {/* 범례: 매매가를 볼 때만 색의 뜻을 알려줍니다 */}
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