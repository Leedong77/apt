// 서버에 묻는 창구: 켜져 있는 서버(Spring Boot)에 요청해서 답을 받아옵니다.
// 정식 서비스에서 쓰는 창구입니다.

// 서버에 요청해서 답(JSON)을 받아옵니다
// 서버가 404나 500처럼 "실패"라고 답해도 fetch는 오류를 내지 않습니다
// 그래서 res.ok로 성공했는지 직접 확인하고, 실패면 오류를 던집니다
// 실패하면 상태 번호가 담긴 ApiError를 던집니다 (아래 "로그인과 찜"에 있습니다)
// 찜 목록처럼 로그인이 필요한 요청은 번호가 401이면 "세션이 끝났다"는 뜻이라, 화면이 번호를 보고 구분합니다
async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new ApiError(res.status);
  }
  return res.json();
}

// 실거래 목록을 가져옵니다
// type: "sale"(매매) 또는 "rent"(전월세)
// keyword: 단지명 검색어, sort: 정렬 기준, page: 몇 번째 페이지(1부터), size: 한 페이지 건수
// 돌려주는 값: { type, keyword, sort, page, items: 그 페이지의 거래들, totalCount: 조건에 맞는 전체 건수 }
export async function fetchTrades({ type, keyword, sort, page, size }) {
  // 주소 뒤에 붙일 조건을 만듭니다. 한글 검색어도 주소에 넣을 수 있는 모양으로 바꿔 줍니다
  const params = new URLSearchParams({
    type: type,
    keyword: keyword.trim(),
    sort: sort,
    page: page,
    size: size
  });

  const data = await getJson(`/api/trades?${params}`);

  // 화면은 "받은 답이 지금 조건의 것인지"를 검색어로도 확인합니다
  // 서버에는 앞뒤 공백을 지운 검색어를 보냈으므로, 화면이 가진 원래 검색어를 그대로 붙여 돌려줍니다
  return { ...data, keyword: keyword };
}

// 단지 하나의 정보와 거래 내역을 가져옵니다. complexId: 단지 번호
// 돌려주는 값: { complex: 단지 정보, sales: 매매 거래(최신순), rents: 전월세 거래(최신순) }
// 그런 단지가 없으면 null을 돌려줍니다
export async function fetchComplexDetail(complexId) {
  const res = await fetch(`/api/complexes/${complexId}`);

  // 서버가 "그런 단지 없음"(404)이라고 답하면 오류가 아니라 "없음"으로 다룹니다
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`서버가 오류를 돌려줬습니다. (${res.status})`);
  }
  return res.json();
}

// 지도 범위 안에 있는 단지들의 요약을 가져옵니다
// bounds: { swLat, swLng, neLat, neLng } (남서쪽과 북동쪽 모서리 좌표). null이면 범위 제한 없이
// 돌려주는 값: { bounds: 요청한 범위, items: [{ complex, lastSale, lastJeonse, lastMonthly, jeonse }, ...] }
export async function fetchComplexSummaries(bounds) {
  let url = "/api/complexes";
  if (bounds) {
    url += "?" + new URLSearchParams(bounds);
  }

  const items = await getJson(url);

  // 어느 범위에 대한 답인지 같이 돌려줍니다. 화면이 "지금 지도 범위의 답이 맞는지" 확인하는 데 씁니다
  return { bounds: bounds, items: items };
}

// 단지 번호 여러 개로 요약을 가져옵니다 (관심 단지 화면에서 씁니다)
export function fetchComplexSummariesByIds(ids) {
  // 찜한 단지가 없으면 서버에 묻지 않고 바로 빈 목록을 돌려줍니다
  if (ids.length === 0) {
    return Promise.resolve([]);
  }
  return getJson(`/api/complexes?ids=${ids.join(",")}`);
}

// 단지명으로 단지를 찾습니다 (지도 화면의 검색칸에서 씁니다)
// 돌려주는 값: { keyword: 찾은 검색어, items: [{ id, aptName, umdName, buildYear, lat, lng }, ...] }
export async function searchComplexes(keyword) {
  const word = keyword.trim();

  // 검색어가 비어 있으면 요청하지 않고 바로 빈 목록을 돌려줍니다
  if (word === "") {
    return { keyword: "", items: [] };
  }

  const items = await getJson(`/api/complexes/search?keyword=${encodeURIComponent(word)}`);

  // 어떤 검색어에 대한 답인지 같이 돌려줍니다
  return { keyword: word, items: items };
}

// 단지가 있는 지역 목록을 가져옵니다 (지도 화면의 "지역으로 이동", 시장 동향의 지역 선택에서 씁니다)
// 돌려주는 값: [{ sggCd, sidoName, sggName, lat, lng, minLat, maxLat, minLng, maxLng }, ...]
export function fetchRegions() {
  return getJson("/api/regions");
}

// 한 지역의 시장 동향을 가져옵니다. sggCd: 시군구 코드 (예: "41135")
// 돌려주는 값: { sggCd, regionName, periodFrom, periodTo, recentSales, prevYearSales,
//               recentNewHighs, monthly, newHighs, highJeonse }
export function fetchMarket(sggCd) {
  return getJson(`/api/market?sggCd=${encodeURIComponent(sggCd)}`);
}

// 데이터가 언제까지 반영됐는지 가져옵니다
// 돌려주는 값: { latestDealDate: "2026-10-08", sample: false }
export function fetchDataInfo() {
  return getJson("/api/data-info");
}
// ----- 로그인과 찜 -----
// 로그인은 세션 방식입니다. 로그인하면 서버가 번호표 쿠키(JSESSIONID)를 주고, 브라우저가 요청마다 알아서 같이 보냅니다

// 서버가 실패로 답했을 때 던지는 오류. 화면이 상태 번호(status)를 보고 안내 문구를 고릅니다
// (서버는 보안상 오류의 자세한 내용을 답에 싣지 않아서, 번호로 구분합니다)
export class ApiError extends Error {
  constructor(status) {
    super(`서버가 오류를 돌려줬습니다. (${status})`);
    this.status = status;
  }
}

// 브라우저 쿠키에서 이름이 name인 값을 꺼냅니다
function readCookie(name) {
  const found = document.cookie.split("; ").find((c) => c.startsWith(name + "="));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : "";
}

// 서버의 데이터를 바꾸는 요청(POST, PUT, DELETE)을 보냅니다
// CSRF 방어: 서버가 XSRF-TOKEN 쿠키에 넣어 준 값을 머리말(X-XSRF-TOKEN)에 그대로 실어 보냅니다
//   다른 사이트는 우리 쿠키를 읽을 수 없어서 이 머리말을 만들 수 없습니다. 서버는 둘이 같을 때만 받아 줍니다
async function send(method, url, body) {
  const headers = { "X-XSRF-TOKEN": readCookie("XSRF-TOKEN") };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(url, {
    method: method,
    headers: headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!res.ok) {
    throw new ApiError(res.status);
  }
  return res;
}

// 지금 로그인한 사람을 묻습니다. 돌려주는 값: { username: "tester" } 또는 로그인하지 않았으면 null
// 이 요청을 한 번 하면 서버가 CSRF 확인용 쿠키도 같이 줍니다. 그래서 화면이 처음 열릴 때 가장 먼저 부릅니다
export async function fetchMe() {
  const data = await getJson("/api/auth/me");
  return data.username ? { username: data.username } : null;
}

// 회원가입. 실패하면 ApiError (409: 이미 있는 아이디, 400: 입력 조건이 맞지 않음)
export async function signup(username, password) {
  await send("POST", "/api/auth/signup", { username: username, password: password });
}

// 로그인. 돌려주는 값: { username } (DB에 저장된 그대로의 아이디)
// 실패하면 ApiError (401: 아이디 또는 비밀번호가 맞지 않음)
export async function login(username, password) {
  const res = await send("POST", "/api/auth/login", { username: username, password: password });
  const data = await res.json();
  return { username: data.username };
}

// 로그아웃
export async function logout() {
  await send("POST", "/api/auth/logout");
}

// 내가 찜한 단지 번호들. 예: [12, 345]
export function fetchFavorites() {
  return getJson("/api/favorites");
}

// 찜하기
export async function addFavorite(complexId) {
  await send("PUT", `/api/favorites/${complexId}`);
}

// 찜 빼기
export async function removeFavorite(complexId) {
  await send("DELETE", `/api/favorites/${complexId}`);
}
