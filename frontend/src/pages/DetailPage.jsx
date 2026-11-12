import { useState } from "react";
import { useParams } from "react-router-dom";
import { fetchComplexDetail, fetchDataInfo, IS_DEMO } from "../api/tradeApi";
import { useAsync } from "../hooks/useAsync";
import { useUnit } from "../contexts/UnitContext";
import SaleTable from "../components/SaleTable";
import RentTable from "../components/RentTable";
import TrendChart from "../components/TrendChart";
import MonthlyRentChart from "../components/MonthlyRentChart";
import VolumeChart from "../components/VolumeChart";
import FlagLegend from "../components/FlagLegend";
import FavoriteButton from "../components/FavoriteButton";
import HelpTip from "../components/HelpTip";
import UnitToggle from "../components/UnitToggle";
import MiniMap from "../components/MiniMap";
import { Loading, LoadError } from "../components/StatusMessage";
import { formatPrice } from "../utils/format";
import { calcJeonseRatio, JEONSE_GAP_WARN_DAYS } from "../utils/calc";
import { isLowFloor, floorText, LOW_FLOOR_MAX } from "../utils/floor";
import { areaGroup, areaGroupsOf, formatArea, toPyeong } from "../utils/area";
import { periodStats, shiftMonth, currentMonth, monthText } from "../utils/monthly";
import "./DetailPage.css";

// 그래프에서 고를 수 있는 기간
// 전체: 첫 거래부터 지금까지를 분기 단위로 봅니다 (큰 흐름)
// 최근 3년: 최근 36개월을 월 단위로 봅니다 (요즘 움직임)
const PERIODS = [
  { key: "all", label: "전체", months: null, unit: "quarter", unitLabel: "분기별", unitName: "분기" },
  { key: "3y", label: "최근 3년", months: 36, unit: "month", unitLabel: "월별", unitName: "달" }
];

// 표에 처음 보여줄 줄 수와, "더 보기"를 누를 때마다 늘어나는 줄 수
const TABLE_ROWS_FIRST = 20;
const TABLE_ROWS_MORE = 50;

// 월세 그래프에 보여줄 최근 거래 건수. 이보다 많으면 막대 위의 글자가 서로 겹칩니다
const MONTHLY_CHART_COUNT = 10;

// 정보 카드에 평형을 전부 나열할 수 있는 최대 개수. 이보다 많으면 범위와 개수로 줄여 적습니다
const AREA_LIST_MAX = 3;

// 날짜 차이를 읽기 쉬운 말로 바꿉니다: 100일 → "약 3개월", 20일 → "20일"
function gapText(days) {
  if (days >= 60) {
    return "약 " + Math.round(days / 30) + "개월";
  }
  return days + "일";
}

// 단지 상세 화면
function DetailPage() {
  // 주소의 /complex/1 에서 단지 번호를 꺼냅니다. 주소의 값은 글자라서 숫자로 바꿉니다
  const params = useParams();
  const complexId = Number(params.complexId);

  // 주소는 누구나 손으로 고칠 수 있어서, /complex/abc 같은 번호는 묻지 않고 바로 "찾을 수 없음"으로 보여줍니다
  // (서버에 물으면 "요청이 잘못됐다"는 오류가 와서 "불러오지 못했다"는 엉뚱한 안내가 나옵니다)
  const validId = Number.isInteger(complexId) && complexId > 0;

  const { unit } = useUnit();  // 지금 고른 면적 단위

  const [pickedArea, setPickedArea] = useState(null);          // 사용자가 고른 평형
  const [period, setPeriod] = useState("all");                 // 그래프에 보여줄 기간
  const [saleRows, setSaleRows] = useState(TABLE_ROWS_FIRST);  // 매매 표에 보여줄 줄 수
  const [rentRows, setRentRows] = useState(TABLE_ROWS_FIRST);  // 전월세 표에 보여줄 줄 수
  const [excludeLow, setExcludeLow] = useState(false);         // 저층 거래 제외
  const [excludeDirect, setExcludeDirect] = useState(false);   // 직거래 제외
  const [excludeRenewal, setExcludeRenewal] = useState(false); // 갱신 계약 제외

  // 창구에 이 단지의 정보와 거래 내역을 요청합니다. 단지가 바뀌면 다시 요청합니다
  const { data, loading, error, retry } = useAsync(
    () => (validId ? fetchComplexDetail(complexId) : Promise.resolve(null)),
    [complexId]
  );

  // 시연용은 데이터가 파일을 뽑은 날에 멈춰 있어서, 그래프의 끝을 오늘이 아니라 뽑은 날로 잡아야 합니다
  // 그래서 시연용일 때만 기준일 파일을 읽습니다 (한 번 읽은 파일은 기억해 두므로 다시 받지 않습니다)
  // 못 읽었으면 오늘을 기준으로 그립니다
  const { data: dataInfo, loading: infoLoading } = useAsync(
    () => (IS_DEMO ? fetchDataInfo() : Promise.resolve(null)),
    []
  );

  // 실패했을 때
  if (error) {
    return (
      <div className="container">
        <LoadError message={error} onRetry={retry} />
      </div>
    );
  }

  // 아직 받는 중이거나, 받아 둔 게 다른 단지의 것일 때 (시연용은 기준일도 기다립니다)
  if (loading || (IS_DEMO && infoLoading) || (data && data.complex.id !== complexId)) {
    return (
      <div className="container">
        <Loading />
      </div>
    );
  }

  // 그런 단지가 없을 때
  if (!data) {
    return (
      <div className="container">
        <h1>단지를 찾을 수 없습니다.</h1>
        <p>지도나 목록에서 다시 찾아보세요.</p>
      </div>
    );
  }

  // ----- 단지 전체 기준의 정보 (위쪽 정보 카드에 씁니다) -----

  const complex = data.complex;
  const allSales = data.sales;
  const allRents = data.rents;
  const allTrades = allSales.concat(allRents);

  // 이 단지에 있는 평형 목록 (예: [59, 84])
  const areas = areaGroupsOf(allTrades);

  // 전체 거래의 날짜를 오래된 순으로 줄 세워, 처음과 끝을 구합니다
  const allDates = allTrades.map((t) => t.dealDate).sort();
  const firstMonth = allDates.length > 0 ? allDates[0].slice(0, 7) : "";
  const lastDate = allDates.length > 0 ? allDates[allDates.length - 1] : "";

  // 해제되지 않은 매매 건수 (단지 전체)
  const validAllSalesCount = allSales.filter((t) => !t.canceled).length;

  // 평형 묶음의 이름을 고른 단위에 맞춰 만듭니다: 84 → "84㎡" 또는 "전용 25.7평"
  function areaLabel(group) {
    if (unit === "pyeong") {
      // 그 묶음에 속한 실제 전용면적 하나를 찾아 평으로 바꿉니다
      const sample = allTrades.find((t) => areaGroup(t.excluArea) === group);
      return "전용 " + toPyeong(sample.excluArea) + "평";
    }
    return group + "㎡";
  }

  // 정보 카드에 적을 평형 요약
  // 평형이 적으면 전부 나열하고, 많으면 "96㎡ ~ 243㎡ (13개 평형)"처럼 범위와 개수로 줄입니다
  let areaSummary = "-";
  if (areas.length > 0 && areas.length <= AREA_LIST_MAX) {
    areaSummary = areas.map((a) => areaLabel(a)).join(", ");
  } else if (areas.length > AREA_LIST_MAX) {
    areaSummary = `${areaLabel(areas[0])} ~ ${areaLabel(areas[areas.length - 1])} (${areas.length}개 평형)`;
  }

  // 거래 한 건의 조건을 "전용 84.83㎡, 5층, 2024-09-08"처럼 보여줍니다
  function tradeInfo(t) {
    return `전용 ${formatArea(t.excluArea, unit)}, ${floorText(t.floor)}, ${t.dealDate}`;
  }

  // 평형을 고르면 표를 다시 처음 줄 수로 돌립니다
  function pickArea(group) {
    setPickedArea(group);
    setSaleRows(TABLE_ROWS_FIRST);
    setRentRows(TABLE_ROWS_FIRST);
  }

  // ----- 고른 평형 기준의 정보 (가격 띠, 그래프, 표에 씁니다) -----

  // 처음 보여줄 평형은 "가장 최근에 거래된 평형"입니다
  // 매매와 전월세를 통틀어 날짜가 가장 늦은 거래 한 건을 찾습니다
  let latestTrade = null;
  allTrades.forEach((t) => {
    if (latestTrade === null || t.dealDate > latestTrade.dealDate) {
      latestTrade = t;
    }
  });

  // 지금 보여줄 평형: 고른 게 있으면 그것, 없으면 가장 최근에 거래된 평형
  const defaultArea = latestTrade ? areaGroup(latestTrade.excluArea) : null;
  const area = areas.includes(pickedArea) ? pickedArea : defaultArea;
  const label = area !== null ? areaLabel(area) : "";

  // 1) 그 평형의 거래만 남깁니다. 표에는 이 목록을 최신순 그대로 보여줍니다
  const sales = allSales.filter((t) => areaGroup(t.excluArea) === area);
  const rents = allRents.filter((t) => areaGroup(t.excluArea) === area);

  // 2) 해제된 매매는 실제 거래가 아니므로 계산에서 항상 뺍니다
  const validSales = sales.filter((t) => !t.canceled);
  const canceledCount = sales.length - validSales.length;

  // 3) 가격 계산에 쓸 거래: 체크한 조건에 해당하는 거래를 더 뺍니다
  const calcSales = validSales.filter((t) => {
    if (excludeLow && isLowFloor(t.floor)) return false;
    if (excludeDirect && t.dealingType === "직거래") return false;
    return true;
  });
  const calcRents = rents.filter((t) => {
    if (excludeLow && isLowFloor(t.floor)) return false;
    if (excludeRenewal && t.contractType === "갱신") return false;
    return true;
  });

  // 체크한 조건 때문에 빠진 거래 건수
  const excludedCount = (validSales.length - calcSales.length) + (rents.length - calcRents.length);

  // 가격 띠에 보여줄 값들: 기간과 상관없이 전체 거래에서 구합니다
  const lastSale = calcSales[0] || null;                                  // 최근 매매
  const lastJeonse = calcRents.find((t) => t.monthlyRent === 0) || null;  // 최근 전세
  const jeonse = calcJeonseRatio(calcSales, calcRents);                   // 전세가율

  // 매매 최고가 거래: 금액이 가장 큰 한 건을 찾습니다
  let maxSale = null;
  calcSales.forEach((t) => {
    if (maxSale === null || t.dealAmount > maxSale.dealAmount) {
      maxSale = t;
    }
  });

  // ----- 고른 기간 (추이 그래프와 거래량 그래프에 씁니다) -----

  // 기간의 끝은 이번 달입니다. 단지마다 "최근 3년"이 같은 뜻이 되도록 오늘을 기준으로 잡습니다
  // 시연용은 데이터를 뽑은 달이 끝입니다. 오늘을 기준으로 하면 시간이 지날수록 그래프 오른쪽이 비어 갑니다
  const thisMonth = dataInfo && dataInfo.exportedAt ? dataInfo.exportedAt.slice(0, 7) : currentMonth();

  // 이 평형의 가장 오래된 거래가 있는 달 ("전체"를 골랐을 때의 시작 달)
  let firstTradeMonth = thisMonth;
  sales.concat(rents).forEach((t) => {
    const month = t.dealDate.slice(0, 7);
    if (month < firstTradeMonth) {
      firstTradeMonth = month;
    }
  });

  // 이 평형의 가장 오래된 전월세 거래가 있는 달. 전월세 거래가 없으면 null
  let firstRentMonth = null;
  rents.forEach((t) => {
    const month = t.dealDate.slice(0, 7);
    if (firstRentMonth === null || month < firstRentMonth) {
      firstRentMonth = month;
    }
  });

  // 기간의 시작 달: "최근 3년"이면 이번 달을 포함해 36개월이 되도록 35개월 앞
  const periodInfo = PERIODS.find((p) => p.key === period);
  const showAll = periodInfo.months === null;
  const fromMonth = showAll ? firstTradeMonth : shiftMonth(thisMonth, -(periodInfo.months - 1));

  // 그래프 아래에 적을 기간: 전체면 "2008년부터 2026년까지", 최근 3년이면 "2023년 11월부터 2026년 10월까지"
  const periodText = showAll
    ? `${fromMonth.slice(0, 4)}년부터 ${thisMonth.slice(0, 4)}년까지`
    : `${monthText(fromMonth)}부터 ${monthText(thisMonth)}까지`;

  // 가격 그래프용 통계: 체크한 조건이 적용됩니다. "전체"는 분기별, "최근 3년"은 월별로 묶습니다
  const priceStats = periodStats(calcSales, calcRents, fromMonth, thisMonth, periodInfo.unit);
  const hasPriceData = priceStats.some((s) => s.saleAvg !== null || s.jeonseAvg !== null);

  // 전세 자료가 매매보다 늦게 시작하면, 추이 그래프 아래에 그 시점을 알려줍니다
  const rentStartsLater = showAll && firstRentMonth !== null && firstRentMonth > fromMonth;

  // 거래량 그래프용 통계: 실제로 일어난 거래 수라서 해제 건만 뺍니다
  // "전체"에서는 매매만 보여줍니다. 전월세는 최근 자료만 있어서, 같이 그리면 거래가 갑자기 늘어난 것처럼 보입니다
  const volumeStats = periodStats(validSales, rents, fromMonth, thisMonth, periodInfo.unit);
  const hasVolumeData = volumeStats.some((s) => {
    return showAll ? s.saleCount > 0 : s.saleCount + s.jeonseCount + s.monthlyCount > 0;
  });

  // ----- 월세 그래프: 기간 버튼과 상관없이 최근 거래 몇 건만 보여줍니다 -----

  // calcRents는 최신순이라서, 앞에서부터 자르면 가장 최근 거래들입니다
  const recentMonthly = calcRents.filter((t) => t.monthlyRent > 0).slice(0, MONTHLY_CHART_COUNT);
  const newestMonthly = recentMonthly[0] || null;
  const oldestMonthly = recentMonthly[recentMonthly.length - 1] || null;

  return (
    <div className="container">
      {/* 단지명과 찜 버튼 */}
      <div className="detail-head">
        <div>
          <h1>{complex.aptName}</h1>
          <p>{complex.umdName}{complex.buildYear && `, ${complex.buildYear}년 준공`}</p>
        </div>
        <FavoriteButton complexId={complex.id} />
      </div>

      {/* 단지 전체 정보와 위치 */}
      <div className="detail-top">
        <div className="info-card">
          <dl>
            <div className="info-row">
              <dt>위치</dt>
              <dd>{complex.umdName}</dd>
            </div>
            <div className="info-row">
              <dt>준공</dt>
              <dd>{complex.buildYear ? `${complex.buildYear}년` : "-"}</dd>
            </div>
            <div className="info-row">
              <dt>거래된 전용면적</dt>
              <dd>{areaSummary}</dd>
            </div>
            <div className="info-row">
              <dt>매매 거래</dt>
              {/* toLocaleString: 1442를 1,442처럼 세 자리마다 쉼표를 넣어 줍니다 */}
              <dd>{validAllSalesCount.toLocaleString()}건</dd>
            </div>
            <div className="info-row">
              <dt>전월세 거래</dt>
              <dd>{allRents.length.toLocaleString()}건</dd>
            </div>
            <div className="info-row">
              <dt>집계 기간</dt>
              <dd>{allDates.length > 0 ? `${firstMonth}부터 ${lastDate}까지` : "-"}</dd>
            </div>
          </dl>
        </div>

        {/* key: 단지가 바뀌면 작은 지도를 새로 만들어, 지도/로드뷰 상태가 앞 단지의 것으로 남지 않게 합니다 */}
        <MiniMap key={complex.id} lat={complex.lat} lng={complex.lng} />
      </div>

      {/* 거래 기록이 하나도 없는 단지 */}
      {allTrades.length === 0 && <p>거래 기록이 없습니다.</p>}

      {allTrades.length > 0 && (
        <>
          {/* 평형 선택과 걸러 보기: 아래 내용에 적용됩니다 */}
          <div className="detail-controls">
            <div>
              <span className="control-title">전용면적 선택</span>
              <HelpTip term="area" />
              <UnitToggle />
            </div>
            <div className="tabs">
              {areas.map((a) => (
                <button key={a} className={a === area ? "active" : ""} onClick={() => pickArea(a)}>
                  {areaLabel(a)}
                </button>
              ))}
            </div>

            <div className="options">
              <span className="control-title">걸러 보기</span>
              <label>
                <input type="checkbox" checked={excludeLow} onChange={(e) => setExcludeLow(e.target.checked)} />
                {" "}저층({LOW_FLOOR_MAX}층 이하) 제외
              </label>
              <label>
                <input type="checkbox" checked={excludeDirect} onChange={(e) => setExcludeDirect(e.target.checked)} />
                {" "}직거래 제외
              </label>
              <label>
                <input type="checkbox" checked={excludeRenewal} onChange={(e) => setExcludeRenewal(e.target.checked)} />
                {" "}갱신 계약 제외
              </label>
            </div>
            <p className="note">
              체크한 조건은 가격과 추이 그래프에만 반영됩니다.
              {canceledCount > 0 && ` 해제된 거래 ${canceledCount}건은 계산에서 뺐습니다.`}
              {excludedCount > 0 && ` 조건에 해당하는 ${excludedCount}건을 뺐습니다.`}
            </p>
          </div>

          {/* 가격 띠: 고른 평형의 핵심 숫자 */}
          <div className="price-band">
            <div className="band-item">
              <div className="band-label">최근 매매 실거래가</div>
              <div className="band-value">{lastSale ? formatPrice(lastSale.dealAmount) : "거래 없음"}</div>
              {lastSale && <div className="band-sub">{tradeInfo(lastSale)}</div>}
            </div>

            <div className="band-item">
              <div className="band-label">최근 전세</div>
              <div className="band-value">{lastJeonse ? formatPrice(lastJeonse.deposit) : "거래 없음"}</div>
              {lastJeonse && <div className="band-sub">{tradeInfo(lastJeonse)}</div>}
            </div>

            <div className="band-item">
              <div className="band-label">
                전세가율
                <HelpTip term="jeonseRatio" />
              </div>
              <div className="band-value">{jeonse ? jeonse.ratio + "%" : "-"}</div>
              {jeonse && (
                <div className="band-sub">
                  매매 {jeonse.saleDate}, 전세 {jeonse.jeonseDate} 거래 기준
                </div>
              )}
              {/* 두 거래의 시점이 많이 떨어져 있으면 그 차이를 알려줍니다 */}
              {jeonse && jeonse.gapDays > JEONSE_GAP_WARN_DAYS && (
                <div className="band-sub">
                  매매와 전세의 시점이 {gapText(jeonse.gapDays)} 차이 납니다.
                </div>
              )}
            </div>

            <div className="band-item">
              <div className="band-label">매매 최고가</div>
              <div className="band-value">{maxSale ? formatPrice(maxSale.dealAmount) : "-"}</div>
              {maxSale && <div className="band-sub">{floorText(maxSale.floor)}, {maxSale.dealDate}</div>}
            </div>
          </div>

          {/* ----- 매매·전세 추이 ----- */}
          {/* 제목 줄: 왼쪽에 제목, 오른쪽에 기간 버튼 */}
          <div className="chart-head">
            <h2>매매·전세 추이 ({label})</h2>
            <div className="tabs">
              {PERIODS.map((p) => (
                <button key={p.key} className={p.key === period ? "active" : ""} onClick={() => setPeriod(p.key)}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          {hasPriceData ? (
            <>
              <div className="chart-card">
                <TrendChart stats={priceStats} />
              </div>
              <p className="note">
                {periodText}의 {periodInfo.unitLabel} 평균 거래가입니다.
                {rentStartsLater && ` 전세는 ${monthText(firstRentMonth)} 거래부터 있습니다.`}
              </p>
            </>
          ) : (
            <p className="note">{periodText} 사이에는 거래가 없습니다.</p>
          )}

          {/* ----- 최근 월세 거래 ----- */}
          <h2>최근 월세 거래 ({label})</h2>
          <div className="chart-card">
            <MonthlyRentChart rents={recentMonthly} />
          </div>
          {recentMonthly.length > 0 && (
            <p className="note">
              {monthText(oldestMonthly.dealDate)}부터 {monthText(newestMonthly.dealDate)}까지,
              {" "}최근 월세 거래 {recentMonthly.length}건입니다.
              {" "}보증금이 서로 달라 월세만으로 비교하기는 어렵습니다.
            </p>
          )}

          {/* ----- 거래량 ----- */}
          <h2>{showAll ? "매매 거래량" : "거래량"} ({label})</h2>
          {hasVolumeData ? (
            <>
              <div className="chart-card">
                <VolumeChart stats={volumeStats} showRents={!showAll} />
              </div>
              <p className="note">
                {periodText}의 {periodInfo.unitLabel} {showAll ? "매매 건수" : "거래 건수"}입니다.
                {" "}최근 {periodInfo.unitName}은 신고가 덜 끝나 실제보다 적게 나옵니다.
              </p>
            </>
          ) : (
            <p className="note">{periodText} 사이에는 거래가 없습니다.</p>
          )}

          {/* 표를 읽기 전에 먼저 보이도록 거래 내역 바로 위에 둡니다 */}
          <h2>거래 표시 안내</h2>
          <FlagLegend keys={["newHigh", "low", "direct", "canceled", "renewal"]} />

          <h2>
            매매 내역 ({label}, 총 {sales.length.toLocaleString()}건)
            <HelpTip term="pyeongPrice" />
          </h2>
          {sales.length > 0
            ? <SaleTable trades={sales.slice(0, saleRows)} showComplex={false} />
            : <p>매매 거래가 없습니다.</p>}
          {/* 아직 안 보여준 거래가 남아 있으면 더 보기 버튼을 둡니다 */}
          {sales.length > saleRows && (
            <p className="more">
              <button type="button" className="search-button" onClick={() => setSaleRows(saleRows + TABLE_ROWS_MORE)}>
                더 보기 (남은 {(sales.length - saleRows).toLocaleString()}건)
              </button>
            </p>
          )}

          <h2>전월세 내역 ({label}, 총 {rents.length.toLocaleString()}건)</h2>
          {rents.length > 0
            ? <RentTable trades={rents.slice(0, rentRows)} showComplex={false} />
            : <p>전월세 거래가 없습니다.</p>}
          {rents.length > rentRows && (
            <p className="more">
              <button type="button" className="search-button" onClick={() => setRentRows(rentRows + TABLE_ROWS_MORE)}>
                더 보기 (남은 {(rents.length - rentRows).toLocaleString()}건)
              </button>
            </p>
          )}
        </>
      )}
    </div>
  );
}

export default DetailPage;