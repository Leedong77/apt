import { useState } from "react";
import { fetchTrades } from "../api/tradeApi";
import { useAsync } from "../hooks/useAsync";
import SaleTable from "../components/SaleTable";
import RentTable from "../components/RentTable";
import Pagination from "../components/Pagination";
import UnitToggle from "../components/UnitToggle";
import { Loading, LoadError } from "../components/StatusMessage";

const PAGE_SIZE = 20;

// 조회할 수 있는 마지막 페이지 (서버와 같은 값)
// 뒤쪽 페이지일수록 DB가 앞의 행을 모두 건너뛰어야 해서 느립니다. 그 뒤는 검색어나 정렬로 좁혀서 봅니다
const MAX_PAGES = 500;

function ListPage() {
  const [tab, setTab] = useState("sale");
  const [keywordInput, setKeywordInput] = useState("");  // 입력 중인 검색어
  const [keyword, setKeyword] = useState("");            // 조회를 눌러 확정한 검색어
  const [tooShort, setTooShort] = useState(false);       // 한 글자로 조회를 눌렀는지
  const [sort, setSort] = useState("dateDesc");
  const [page, setPage] = useState(1);

  const { data, error, retry } = useAsync(
    () => fetchTrades({ type: tab, keyword: keyword, sort: sort, page: page, size: PAGE_SIZE }),
    [tab, keyword, sort, page]
  );

  // 받아 둔 데이터가 현재 탭의 것인지 확인합니다
  // 탭이 다르면 표의 컬럼 자체가 달라서 이전 데이터를 보여주면 안 됩니다
  const ready = data !== null && data.type === tab;

  // 받아 둔 데이터가 현재 조건(검색어·정렬·페이지)의 응답인지 확인합니다
  // 새 응답이 오기 전에는 이전 목록을 흐리게 보여주고, 제목 줄은 그 목록의 조건대로 표시합니다
  const fresh = ready && data.keyword === keyword && data.sort === sort && data.page === page;

  function changeTab(nextTab) {
    setTab(nextTab);
    setPage(1);
  }

  function changeSort(e) {
    setSort(e.target.value);
    setPage(1);
  }

  // 입력할 때마다 요청하지 않도록, 조회 버튼이나 Enter로 확정했을 때만 요청합니다
  function submitSearch(e) {
    e.preventDefault();
    // 서버가 한 글자 검색을 받지 않습니다 (거의 모든 단지가 걸려 느려짐). 요청 전에 안내합니다
    if (keywordInput.trim().length === 1) {
      setTooShort(true);
      return;
    }
    setTooShort(false);
    setKeyword(keywordInput);
    setPage(1);
  }

  // 전체 페이지 수. MAX_PAGES를 넘으면 자릅니다
  const allPages = ready ? Math.ceil(data.totalCount / PAGE_SIZE) : 0;
  const totalPages = Math.min(allPages, MAX_PAGES);

  return (
    <div className="container">
      <h1>실거래 목록</h1>

      <div className="tabs">
        <button className={tab === "sale" ? "active" : ""} onClick={() => changeTab("sale")}>
          매매
        </button>
        <button className={tab === "rent" ? "active" : ""} onClick={() => changeTab("rent")}>
          전월세
        </button>
      </div>

      <form className="search" onSubmit={submitSearch}>
        <input
          type="text"
          placeholder="단지명 검색"
          aria-label="단지명 검색"
          value={keywordInput}
          onChange={(e) => setKeywordInput(e.target.value)}
        />
        <button type="submit" className="search-button">조회</button>
        <select value={sort} onChange={changeSort} aria-label="정렬 기준">
          <option value="dateDesc">최신순</option>
          <option value="amountDesc">금액 높은순</option>
          <option value="amountAsc">금액 낮은순</option>
        </select>
      </form>
      {tooShort && <p className="note">검색어는 2글자 이상 입력하세요.</p>}

      {error && <LoadError message={error} onRetry={retry} />}

      {!error && !ready && <Loading />}

      {!error && ready && (
        <>
          <p>
            {/* 제목 줄은 현재 화면에 보이는 목록의 조건대로 표시합니다 */}
            {data.keyword.trim() && `"${data.keyword.trim()}" 검색 결과 `}
            총 {data.totalCount.toLocaleString()}건
            <UnitToggle />
            {!fresh && <span className="note"> 불러오는 중입니다.</span>}
          </p>

          {/* API가 notice를 주면 보여줍니다 (시연용의 "최근 거래 안에서만 찾는다" 안내) */}
          {data.notice && <p className="note">{data.notice}</p>}

          {data.totalCount === 0 && <p>검색 결과가 없습니다.</p>}

          {/* 새 응답을 기다리는 동안에는 이전 목록을 흐리게 해서 아직 갱신 전임을 알립니다 */}
          <div className={fresh ? "" : "stale"}>
            {data.totalCount > 0 && tab === "sale" && <SaleTable trades={data.items} />}
            {data.totalCount > 0 && tab === "rent" && <RentTable trades={data.items} />}
          </div>

          {totalPages > 1 && (
            <Pagination page={page} totalPages={totalPages} onChange={setPage} />
          )}

          {/* 페이지가 잘렸으면 전체인 것처럼 보이지 않게 안내합니다 */}
          {allPages > MAX_PAGES && (
            <p className="note">
              {MAX_PAGES}페이지까지만 볼 수 있습니다. 더 찾으려면 단지명으로 검색하거나 정렬을 바꿔 보세요.
            </p>
          )}
        </>
      )}
    </div>
  );
}

export default ListPage;