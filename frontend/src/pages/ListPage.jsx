import { useState } from "react";
import { fetchTrades } from "../api/tradeApi";
import { useAsync } from "../hooks/useAsync";
import SaleTable from "../components/SaleTable";
import RentTable from "../components/RentTable";
import Pagination from "../components/Pagination";
import UnitToggle from "../components/UnitToggle";
import { Loading, LoadError } from "../components/StatusMessage";

// 한 페이지에 보여줄 건수
const PAGE_SIZE = 20;

// 볼 수 있는 마지막 페이지 (서버와 같은 값)
// 뒤쪽 페이지는 DB가 앞의 거래를 전부 건너뛰어야 해서 느립니다. 더 뒤는 검색어나 정렬로 좁혀서 봅니다
const MAX_PAGES = 500;

// 실거래 목록 화면
function ListPage() {
  const [tab, setTab] = useState("sale");
  const [keywordInput, setKeywordInput] = useState("");  // 검색칸에 치고 있는 글자
  const [keyword, setKeyword] = useState("");            // 조회를 눌러 확정한 검색어
  const [sort, setSort] = useState("dateDesc");
  const [page, setPage] = useState(1);  // 현재 페이지

  // 조건이 바뀔 때마다 창구에 목록을 요청합니다
  const { data, error, retry } = useAsync(
    () => fetchTrades({ type: tab, keyword: keyword, sort: sort, page: page, size: PAGE_SIZE }),
    [tab, keyword, sort, page]
  );

  // 받아 둔 데이터가 지금 고른 탭의 것인지 확인합니다
  // 탭이 다르면 표의 칸 자체가 달라서, 예전 데이터를 절대 보여주면 안 됩니다
  const ready = data !== null && data.type === tab;

  // 받아 둔 데이터가 지금 조건(검색어·정렬·페이지)의 답이 맞는지 확인합니다
  // 아직 새 답이 오지 않았으면 예전 목록을 흐리게 보여주고, 제목 줄은 그 목록의 조건대로 적습니다
  const fresh = ready && data.keyword === keyword && data.sort === sort && data.page === page;

  // 조건이 바뀌면 1페이지로 돌아갑니다
  function changeTab(nextTab) {
    setTab(nextTab);
    setPage(1);
  }

  function changeSort(e) {
    setSort(e.target.value);
    setPage(1);
  }

  // 조회 버튼을 누르거나 엔터를 치면 검색어를 확정합니다
  // 글자를 칠 때마다 요청하지 않으려고, 확정했을 때만 요청합니다
  function submitSearch(e) {
    e.preventDefault();
    setKeyword(keywordInput);
    setPage(1);
  }

  // 전체 페이지 수. 너무 많으면 MAX_PAGES에서 자릅니다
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

      {/* 실패했을 때 */}
      {error && <LoadError message={error} onRetry={retry} />}

      {/* 아직 받지 못했거나, 받아 둔 게 예전 탭의 것일 때 */}
      {!error && !ready && <Loading />}

      {/* 지금 탭의 데이터가 있을 때 */}
      {!error && ready && (
        <>
          <p>
            {/* 제목 줄은 "지금 화면에 보이는 목록"의 조건대로 적습니다 */}
            {data.keyword.trim() && `"${data.keyword.trim()}" 검색 결과 `}
            {/* toLocaleString: 1442372를 1,442,372처럼 세 자리마다 쉼표를 넣어 줍니다 */}
            총 {data.totalCount.toLocaleString()}건
            <UnitToggle />
            {!fresh && <span className="note"> 불러오는 중입니다.</span>}
          </p>

          {/* 창구가 알려줄 것이 있으면 보여줍니다 (시연용에서는 "최근 거래 안에서만 찾는다"는 안내) */}
          {data.notice && <p className="note">{data.notice}</p>}

          {data.totalCount === 0 && <p>검색 결과가 없습니다.</p>}

          {/* 새 답을 기다리는 동안에는 예전 목록을 흐리게 해서, 아직 바뀌지 않았다는 걸 알립니다 */}
          <div className={fresh ? "" : "stale"}>
            {data.totalCount > 0 && tab === "sale" && <SaleTable trades={data.items} />}
            {data.totalCount > 0 && tab === "rent" && <RentTable trades={data.items} />}
          </div>

          {totalPages > 1 && (
            <Pagination page={page} totalPages={totalPages} onChange={setPage} />
          )}

          {/* 페이지가 잘렸으면 전부인 것처럼 보이지 않게 알려줍니다 */}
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