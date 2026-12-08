// 서버 API: Spring Boot 서버를 호출합니다. 운영에서 쓰는 모듈입니다.

// fetch는 4xx·5xx 응답에도 reject하지 않으므로 res.ok를 확인해 ApiError를 던집니다
// 로그인이 필요한 요청의 401은 세션 만료를 뜻하며, 화면이 status로 구분합니다
async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new ApiError(res.status);
  }
  return res.json();
}

export async function fetchTrades({ type, keyword, sort, page, size }) {
  const params = new URLSearchParams({
    type: type,
    keyword: keyword.trim(),
    sort: sort,
    page: page,
    size: size
  });

  const data = await getJson(`/api/trades?${params}`);

  // 화면은 응답이 현재 조건의 것인지 검색어로도 확인합니다
  // 서버에는 trim한 검색어를 보냈으므로, 화면이 가진 원래 검색어를 붙여서 돌려줍니다
  return { ...data, keyword: keyword };
}

// 반환: { complex, sales: 매매(최신순), rents: 전월세(최신순) }. 단지가 없으면 null
export async function fetchComplexDetail(complexId) {
  const res = await fetch(`/api/complexes/${complexId}`);

  // 404는 오류가 아니라 "없음"으로 처리합니다
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`서버가 오류를 돌려줬습니다. (${res.status})`);
  }
  return res.json();
}

// bounds: { swLat, swLng, neLat, neLng } (남서·북동 모서리 좌표). null이면 범위 제한 없음
// 반환: { bounds: 요청한 범위, items: [{ complex, lastSale, lastJeonse, lastMonthly, jeonse }, ...] }
export async function fetchComplexSummaries(bounds) {
  let url = "/api/complexes";
  if (bounds) {
    url += "?" + new URLSearchParams(bounds);
  }

  const items = await getJson(url);

  // 요청한 범위를 같이 돌려줍니다. 화면이 현재 지도 범위의 응답인지 확인하는 데 씁니다
  return { bounds: bounds, items: items };
}

export function fetchComplexSummariesByIds(ids) {
  if (ids.length === 0) {
    return Promise.resolve([]);
  }
  return getJson(`/api/complexes?ids=${ids.join(",")}`);
}

export async function searchComplexes(keyword) {
  const word = keyword.trim();

  if (word === "") {
    return { keyword: "", items: [] };
  }

  const items = await getJson(`/api/complexes/search?keyword=${encodeURIComponent(word)}`);

  return { keyword: word, items: items };
}

// 지도 화면의 "지역으로 이동"과 시장 동향의 지역 선택에서 씁니다
export function fetchRegions() {
  return getJson("/api/regions");
}

export function fetchMarket(sggCd) {
  return getJson(`/api/market?sggCd=${encodeURIComponent(sggCd)}`);
}

export function fetchDataInfo() {
  return getJson("/api/data-info");
}
// ----- 로그인과 찜 -----
// 세션 방식 로그인입니다. 서버가 세션 쿠키(JSESSIONID)를 발급하고, 브라우저가 요청마다 자동으로 보냅니다

// 서버가 실패로 응답했을 때 던지는 오류. 화면이 status를 보고 안내 문구를 고릅니다
// (서버는 보안상 오류 상세를 응답에 싣지 않아서 상태 코드로 구분합니다)
export class ApiError extends Error {
  constructor(status) {
    super(`서버가 오류를 돌려줬습니다. (${status})`);
    this.status = status;
  }
}

function readCookie(name) {
  const found = document.cookie.split("; ").find((c) => c.startsWith(name + "="));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : "";
}

// 상태를 바꾸는 요청(POST, PUT, DELETE)을 보냅니다
// CSRF 방어: 서버가 XSRF-TOKEN 쿠키로 준 값을 X-XSRF-TOKEN 헤더에 그대로 실어 보냅니다
//   다른 사이트는 이 쿠키를 읽을 수 없어 헤더를 만들 수 없고, 서버는 두 값이 같을 때만 요청을 받습니다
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

// 반환: { username: "tester" }. 로그인하지 않았으면 null
// 이 요청의 응답으로 CSRF 쿠키도 발급되므로, 앱이 시작할 때 가장 먼저 호출합니다
export async function fetchMe() {
  const data = await getJson("/api/auth/me");
  return data.username ? { username: data.username } : null;
}

// 실패하면 ApiError (409: 이미 있는 아이디, 400: 입력 조건 위반)
export async function signup(username, password) {
  await send("POST", "/api/auth/signup", { username: username, password: password });
}

// 반환: { username } (DB에 저장된 그대로의 아이디)
// 실패하면 ApiError (401: 아이디 또는 비밀번호 불일치)
export async function login(username, password) {
  const res = await send("POST", "/api/auth/login", { username: username, password: password });
  const data = await res.json();
  return { username: data.username };
}

export async function logout() {
  await send("POST", "/api/auth/logout");
}

export function fetchFavorites() {
  return getJson("/api/favorites");
}

export async function addFavorite(complexId) {
  await send("PUT", `/api/favorites/${complexId}`);
}

export async function removeFavorite(complexId) {
  await send("DELETE", `/api/favorites/${complexId}`);
}
