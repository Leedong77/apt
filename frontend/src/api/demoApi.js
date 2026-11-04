// 시연용 창구: 서버 없이, 미리 뽑아 둔 파일(public/demo)을 읽어서 답합니다.
// serverApi.js와 똑같은 이름, 똑같은 모양으로 답하기 때문에 화면은 차이를 모릅니다.
//
// 파일의 종류
//   regions.json            지역 목록
//   summaries/11110.json    구별 단지 요약
//   complex/1.json          단지별 거래 전체
//   market/11110.json       구별 시장 동향
//   complexes-index.json    모든 단지의 이름과 위치 (검색용)
//   trades-sale.json 등     목록 화면용 최근 거래
//   data-info.json          기준일

import { readJson, writeJson, removeSaved } from "../utils/storage";

// 한 번에 돌려줄 단지의 최대 수 (서버와 같은 값)
const MAX_COMPLEXES = 300;

// 검색 결과로 보여줄 단지의 최대 수 (서버와 같은 값)
const MAX_SEARCH = 20;

// 한 번 읽은 파일은 기억해 두고 다시 읽지 않습니다. 파일 이름 → 읽는 중이거나 다 읽은 결과
const cache = {};

// 파일 하나를 읽습니다
async function readFile(file) {
  const res = await fetch(`/demo/${file}`);
  if (!res.ok) {
    throw new Error(`데이터 파일을 불러오지 못했습니다. (${res.status})`);
  }
  return res.json();
}

// 파일을 읽되, 전에 읽은 적이 있으면 기억해 둔 것을 돌려줍니다
function load(file) {
  if (!cache[file]) {
    cache[file] = readFile(file).catch((error) => {
      // 실패한 결과는 기억하지 않습니다. 그래야 "다시 시도"를 눌렀을 때 새로 읽습니다
      delete cache[file];
      throw error;
    });
  }
  return cache[file];
}

// 지역의 범위와 지도의 범위가 겹치는지 알려줍니다
function overlaps(region, bounds) {
  return region.minLat <= bounds.neLat && region.maxLat >= bounds.swLat
    && region.minLng <= bounds.neLng && region.maxLng >= bounds.swLng;
}

// 띄어쓰기를 전부 뺍니다: "대성 유니드" → "대성유니드"
function compactOf(text) {
  return text.replace(/\s+/g, "");
}

// 검색 결과의 순위를 정합니다. 숫자가 작을수록 앞에 옵니다 (서버의 정렬 규칙과 같습니다)
function rankOf(aptName, compact) {
  const name = compactOf(aptName);
  if (name === compact) return 0;
  if (name.startsWith(compact)) return 1;
  if (name.includes(compact)) return 2;
  return 3;
}

// 실거래 목록을 가져옵니다
// 시연용은 최근 거래 2,000건만 파일로 가지고 있어서, 그 안에서 걸러내고 정렬합니다
export async function fetchTrades({ type, keyword, sort, page, size }) {
  const all = await load(`trades-${type}.json`);
  const amountKey = type === "sale" ? "dealAmount" : "deposit";  // 금액으로 쓸 칸 이름
  const word = keyword.trim();

  // 1) 단지명으로 거르기
  const matched = all.filter((t) => t.aptName.includes(word));

  // 2) 정렬하기
  matched.sort((a, b) => {
    if (sort === "amountDesc") return b[amountKey] - a[amountKey] || b.id - a.id;
    if (sort === "amountAsc") return a[amountKey] - b[amountKey] || a.id - b.id;
    return b.dealDate.localeCompare(a.dealDate) || b.id - a.id;
  });

  // 3) 요청한 페이지만 잘라내기
  const items = matched.slice((page - 1) * size, page * size);

  return {
    type: type,
    keyword: keyword,
    sort: sort,
    page: page,
    items: items,
    totalCount: matched.length,
    // 화면이 이 글을 목록 위에 보여줍니다
    notice: `시연용이라 최근 ${all.length.toLocaleString()}건 안에서만 찾고 정렬합니다.`
  };
}

// 단지 하나의 정보와 거래 내역을 가져옵니다. 그런 단지가 없으면 null
export async function fetchComplexDetail(complexId) {
  const res = await fetch(`/demo/complex/${complexId}.json`);

  // 파일이 없으면 "없음"으로 다룹니다
  // 파일이 없을 때 404 대신 첫 화면(HTML)을 돌려주는 경우도 있어서, 받은 것이 JSON인지도 확인합니다
  const type = res.headers.get("content-type") || "";
  if (!res.ok || !type.includes("json")) {
    return null;
  }
  return res.json();
}

// 지도 범위 안에 있는 단지들의 요약을 가져옵니다
// 지도 범위와 겹치는 구의 파일만 읽어서, 그 안에서 범위에 드는 단지를 고릅니다
export async function fetchComplexSummaries(bounds) {
  const regions = await load("regions.json");

  // 지도를 못 불러와서 범위가 없으면 첫 번째 지역만 보여줍니다
  const picked = bounds ? regions.filter((r) => overlaps(r, bounds)) : regions.slice(0, 1);

  // 겹치는 구의 파일을 한꺼번에 읽습니다
  const lists = await Promise.all(picked.map((r) => load(`summaries/${r.sggCd}.json`)));

  const items = [];
  lists.forEach((list) => {
    list.forEach((s) => {
      const c = s.complex;
      // 좌표가 없는 단지는 지도에 찍을 수 없어서 뺍니다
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

// 단지 번호 여러 개로 요약을 가져옵니다 (관심 단지 화면)
// 검색용 목록에서 각 단지가 어느 구에 있는지 찾고, 그 구의 파일에서 꺼냅니다
export async function fetchComplexSummariesByIds(ids) {
  if (ids.length === 0) {
    return [];
  }

  const index = await load("complexes-index.json");

  // 찾는 단지들이 들어 있는 구의 코드 (겹치지 않게)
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

// 단지를 찾습니다. 서버의 검색과 같은 규칙입니다
export async function searchComplexes(keyword) {
  const word = keyword.trim();
  if (word === "") {
    return { keyword: "", items: [] };
  }

  const index = await load("complexes-index.json");
  const tokens = word.split(/\s+/).filter((t) => t !== "");
  const compact = compactOf(word);

  const found = index
    .filter((c) => {
      // 지도로 옮길 좌표가 없는 단지는 뺍니다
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

// 단지가 있는 지역 목록을 가져옵니다
export function fetchRegions() {
  return load("regions.json");
}

// 한 지역의 시장 동향을 가져옵니다. 파일을 뽑은 날 기준의 숫자입니다
export function fetchMarket(sggCd) {
  return load(`market/${sggCd}.json`);
}

// 데이터가 언제까지 반영됐는지 가져옵니다
// 돌려주는 값: { latestDealDate, sample: false, demo: true, exportedAt: 파일을 뽑은 날짜 }
export function fetchDataInfo() {
  return load("data-info.json");
}
// ----- 로그인과 찜 -----
// 시연용에는 서버가 없어서 회원 정보를 확인할 곳이 없습니다
// 그래서 아이디만 이 브라우저에 기억하고(비밀번호는 저장하지 않음), 찜도 이 브라우저에만 저장합니다
// serverApi와 이름과 모양을 똑같이 맞춰서, 화면은 어느 쪽인지 몰라도 됩니다

// 사용자마다 찜 목록을 따로 저장하기 위한 이름
function favoritesKey(username) {
  return "favorites:" + username;
}

// 지금 이 브라우저에 로그인해 둔 아이디. 없으면 null
function savedUsername() {
  const saved = readJson("user", null);
  return saved && typeof saved.username === "string" ? saved.username : null;
}

// 지금 로그인한 사람. 돌려주는 값: { username } 또는 null
export async function fetchMe() {
  const username = savedUsername();
  return username ? { username: username } : null;
}

// 회원가입: 시연용이라 저장하지 않고 성공으로 처리합니다
export async function signup() {
}

// 로그인: 시연용이라 비밀번호를 확인하지 않고 아이디만 기억합니다
export async function login(username) {
  writeJson("user", { username: username });
  return { username: username };
}

export async function logout() {
  removeSaved("user");
}

// 찜한 단지 번호들. 로그인하지 않았으면 빈 목록
export async function fetchFavorites() {
  const username = savedUsername();
  if (!username) {
    return [];
  }
  const saved = readJson(favoritesKey(username), []);
  // 배열이 아니거나 번호가 아닌 값이 섞여 있으면 걸러냅니다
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
