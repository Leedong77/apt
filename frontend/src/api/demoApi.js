// 시연 API: 서버 없이 public/demo의 정적 JSON을 읽어 응답합니다.
// serverApi.js와 함수 이름·응답 형태가 같아서 화면 코드는 둘을 구분하지 않습니다.
//
// 파일 구성
//   regions.json            지역 목록
//   summaries/11110.json    구별 단지 요약
//   complex/1.json          단지별 거래 전체
//   market/11110.json       구별 시장 동향
//   complexes-index.json    전체 단지의 이름과 좌표 (검색용)
//   trades-sale.json 등     목록 화면용 최근 거래
//   data-info.json          기준일

import { readJson, writeJson, removeSaved } from "../utils/storage";

// 한 번에 돌려줄 단지 수 상한 (서버와 같은 값)
const MAX_COMPLEXES = 300;

// 검색 결과 상한 (서버와 같은 값)
const MAX_SEARCH = 20;

// 파일별 캐시: 파일 이름 → 진행 중이거나 완료된 Promise
const cache = {};

async function readFile(file) {
  const res = await fetch(`/demo/${file}`);
  if (!res.ok) {
    throw new Error(`데이터 파일을 불러오지 못했습니다. (${res.status})`);
  }
  return res.json();
}

function load(file) {
  if (!cache[file]) {
    cache[file] = readFile(file).catch((error) => {
      // 실패한 Promise는 캐시에서 지워야 "다시 시도" 때 새로 읽습니다
      delete cache[file];
      throw error;
    });
  }
  return cache[file];
}

function overlaps(region, bounds) {
  return region.minLat <= bounds.neLat && region.maxLat >= bounds.swLat
    && region.minLng <= bounds.neLng && region.maxLng >= bounds.swLng;
}

// 공백 제거: "대성 유니드" → "대성유니드"
function compactOf(text) {
  return text.replace(/\s+/g, "");
}

// 검색 순위. 작을수록 앞에 옵니다 (서버의 정렬 규칙과 같음)
function rankOf(aptName, compact) {
  const name = compactOf(aptName);
  if (name === compact) return 0;
  if (name.startsWith(compact)) return 1;
  if (name.includes(compact)) return 2;
  return 3;
}

// 시연용은 최근 거래 2,000건만 파일로 있어서, 그 안에서 필터링하고 정렬합니다
export async function fetchTrades({ type, keyword, sort, page, size }) {
  const all = await load(`trades-${type}.json`);
  const amountKey = type === "sale" ? "dealAmount" : "deposit";
  const word = keyword.trim();

  const matched = all.filter((t) => t.aptName.includes(word));

  matched.sort((a, b) => {
    if (sort === "amountDesc") return b[amountKey] - a[amountKey] || b.id - a.id;
    if (sort === "amountAsc") return a[amountKey] - b[amountKey] || a.id - b.id;
    return b.dealDate.localeCompare(a.dealDate) || b.id - a.id;
  });

  const items = matched.slice((page - 1) * size, page * size);

  return {
    type: type,
    keyword: keyword,
    sort: sort,
    page: page,
    items: items,
    totalCount: matched.length,
    notice: `시연용이라 최근 ${all.length.toLocaleString()}건 안에서만 찾고 정렬합니다.`
  };
}

// 단지가 없으면 null
export async function fetchComplexDetail(complexId) {
  const res = await fetch(`/demo/complex/${complexId}.json`);

  // 정적 호스팅은 없는 파일에 404 대신 index.html을 돌려주기도 해서 content-type도 확인합니다
  const type = res.headers.get("content-type") || "";
  if (!res.ok || !type.includes("json")) {
    return null;
  }
  return res.json();
}

// 지도 범위와 겹치는 구의 파일만 읽고, 그 안에서 범위에 드는 단지를 고릅니다
export async function fetchComplexSummaries(bounds) {
  const regions = await load("regions.json");

  // 지도 로드 실패로 범위가 없으면 첫 번째 지역만 보여줍니다
  const picked = bounds ? regions.filter((r) => overlaps(r, bounds)) : regions.slice(0, 1);

  const lists = await Promise.all(picked.map((r) => load(`summaries/${r.sggCd}.json`)));

  const items = [];
  lists.forEach((list) => {
    list.forEach((s) => {
      const c = s.complex;
      // 좌표가 없는 단지는 지도에 표시할 수 없어 제외합니다
      if (c.lat === null || c.lng === null) {
        return;
      }
      const inside = !bounds
        || (c.lat >= bounds.swLat && c.lat <= bounds.neLat && c.lng >= bounds.swLng && c.lng <= bounds.neLng);
      if (inside && items.length < MAX_COMPLEXES) {
        items.push(s);
      }
    });
  });

  return { bounds: bounds, items: items };
}

// 관심 단지 화면용. 검색 인덱스에서 단지별 구 코드를 찾아 해당 구 파일에서 꺼냅니다
export async function fetchComplexSummariesByIds(ids) {
  if (ids.length === 0) {
    return [];
  }

  const index = await load("complexes-index.json");

  const codes = [];
  index.forEach((c) => {
    if (ids.includes(c.id) && !codes.includes(c.sggCd)) {
      codes.push(c.sggCd);
    }
  });

  const lists = await Promise.all(codes.map((code) => load(`summaries/${code}.json`)));

  const items = [];
  lists.forEach((list) => {
    list.forEach((s) => {
      if (ids.includes(s.complex.id)) {
        items.push(s);
      }
    });
  });
  return items;
}

// 서버 검색과 같은 규칙입니다
export async function searchComplexes(keyword) {
  const word = keyword.trim();
  if (compactOf(word).length < 2) {
    return { keyword: word, items: [] };
  }

  const index = await load("complexes-index.json");
  const tokens = word.split(/\s+/).filter((t) => t !== "");
  const compact = compactOf(word);

  const found = index
    .filter((c) => {
      // 좌표가 없으면 지도로 이동할 수 없어 제외합니다
      if (c.lat === null || c.lng === null) {
        return false;
      }
      // umdName에는 구 이름까지 들어 있습니다 (예: "광주시 오포읍")
      const all = compactOf(c.umdName + c.aptName);
      return tokens.every((t) => all.includes(t));
    })
    .sort((a, b) => {
      const rankGap = rankOf(a.aptName, compact) - rankOf(b.aptName, compact);
      if (rankGap !== 0) return rankGap;
      const lengthGap = a.aptName.length - b.aptName.length;
      if (lengthGap !== 0) return lengthGap;
      return a.aptName.localeCompare(b.aptName);
    })
    .slice(0, MAX_SEARCH);

  return { keyword: word, items: found };
}

export function fetchRegions() {
  return load("regions.json");
}

export function fetchMarket(sggCd) {
  return load(`market/${sggCd}.json`);
}

export function fetchDataInfo() {
  return load("data-info.json");
}
// ----- 로그인과 찜 -----
// 시연용에는 회원 정보를 검증할 서버가 없습니다
// 아이디만 localStorage에 저장하고(비밀번호는 저장하지 않음), 찜도 localStorage에만 둡니다

function favoritesKey(username) {
  return "favorites:" + username;
}

function savedUsername() {
  const saved = readJson("user", null);
  return saved && typeof saved.username === "string" ? saved.username : null;
}

export async function fetchMe() {
  const username = savedUsername();
  return username ? { username: username } : null;
}

// 시연용이라 저장하지 않고 성공으로 처리합니다
export async function signup() {
}

// 시연용이라 비밀번호를 확인하지 않고 아이디만 저장합니다
export async function login(username) {
  writeJson("user", { username: username });
  return { username: username };
}

export async function logout() {
  removeSaved("user");
}

export async function fetchFavorites() {
  const username = savedUsername();
  if (!username) {
    return [];
  }
  const saved = readJson(favoritesKey(username), []);
  // 저장된 값이 손상됐을 수 있어 숫자만 남깁니다
  return Array.isArray(saved) ? saved.filter((v) => typeof v === "number") : [];
}

export async function addFavorite(complexId) {
  const username = savedUsername();
  const ids = await fetchFavorites();
  if (username && !ids.includes(complexId)) {
    writeJson(favoritesKey(username), ids.concat(complexId));
  }
}

export async function removeFavorite(complexId) {
  const username = savedUsername();
  const ids = await fetchFavorites();
  if (username) {
    writeJson(favoritesKey(username), ids.filter((id) => id !== complexId));
  }
}
