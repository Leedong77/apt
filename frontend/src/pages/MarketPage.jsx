import { Link, useSearchParams } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell } from "recharts";
import { fetchMarket, fetchRegions } from "../api/tradeApi";
import { useAsync } from "../hooks/useAsync";
import { Loading, LoadError } from "../components/StatusMessage";
import { formatShortPrice } from "../utils/format";
import "./MarketPage.css";

// 처음 들어왔을 때 보여줄 지역 (강남구)
const DEFAULT_REGION = "11680";

// 그래프에서 연하게 칠할 최근 달 수. 신고가 덜 끝나 실제보다 적게 나오는 달들입니다
const PENDING_MONTHS = 2;

// 전세가율이 이 값 이상이면 빨간색으로 표시합니다 (보증금을 돌려받기 어려워질 수 있는 수준)
const JEONSE_WARN = 80;

// 그래프 색 (사이트의 파랑. 최근 두 달은 연한 파랑)
const BAR_COLOR = "#378ADD";
const BAR_PENDING = "#B5D4F4";

// 지역 목록을 시도별로 묶습니다: [{ sido: "서울", items: [...] }, ...]
function groupBySido(regions) {
  const groups = [];
  regions.forEach((region) => {
    let group = groups.find((g) => g.sido === region.sidoName);
    if (!group) {
      group = { sido: region.sidoName, items: [] };
      groups.push(group);
    }
    group.items.push(region);
  });
  return groups;
}

// "2026-06"과 "2026-08"을 "6~8월"로 만듭니다. 해가 다르면 "2025년 12월~2026년 2월"
function periodText(from, to) {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  if (fy === ty) {
    return `${fm}~${tm}월`;
  }
  return `${fy}년 ${fm}월~${ty}년 ${tm}월`;
}

// 작년보다 늘었는지 줄었는지를 말로 만듭니다
function changeText(recent, prev) {
  if (prev === 0) {
    return null;
  }
  const pct = Math.round(((recent - prev) / prev) * 100);
  if (pct > 0) return `${pct}% 많습니다`;
  if (pct < 0) return `${-pct}% 적습니다`;
  return "같은 수준입니다";
}

// "202409"를 그래프 아래 글자 "24.9"로 만듭니다
function shortMonth(ym) {
  return `${ym.slice(2, 4)}.${Number(ym.slice(4, 6))}`;
}

// "2026-10-02"를 "10.2"로 만듭니다
function shortDate(date) {
  const [, m, d] = date.split("-").map(Number);
  return `${m}.${d}`;
}

// 직전 최고가가 언제였는지 짧게 적습니다
// 같은 해면 "7월", 다른 해면 "2013년". 오래전일수록 상승률이 크게 나오는 이유를 보여줍니다
function prevHighText(prevDate, dealDate) {
  const [py, pm] = prevDate.split("-").map(Number);
  const [dy] = dealDate.split("-").map(Number);
  return py === dy ? `${pm}월` : `${py}년`;
}

// 그래프 말풍선
function VolumeTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const d = payload[0].payload;
  return (
    <div className="market-tooltip">
      <strong>{d.dealYm.slice(0, 4)}년 {Number(d.dealYm.slice(4, 6))}월</strong>
      <div>매매 {d.count.toLocaleString()}건{d.pending ? " (신고 진행 중)" : ""}</div>
    </div>
  );
}

// 시장 동향 화면
function MarketPage() {
  // 고른 지역은 주소(/market?region=41135)에 담아 둡니다. 새로고침하거나 주소를 보내도 같은 지역이 열립니다
  const [params, setParams] = useSearchParams();
  const region = params.get("region") || DEFAULT_REGION;

  const { data: regions } = useAsync(fetchRegions, []);
  const { data, error, retry } = useAsync(() => fetchMarket(region), [region]);

  // 받아 둔 답이 지금 고른 지역의 것인지 확인합니다
  const fresh = data !== null && data.sggCd === region;

  function changeRegion(e) {
    setParams({ region: e.target.value });
  }

  const regionGroups = groupBySido(regions || []);

  return (
    <div className="container market-page">
      <div className="market-head">
        <h1>시장 동향</h1>
        {regionGroups.length > 0 && (
          <select value={region} onChange={changeRegion} aria-label="지역 선택">
            {regionGroups.map((group) => (
              <optgroup key={group.sido} label={group.sido}>
                {group.items.map((r) => (
                  <option key={r.sggCd} value={r.sggCd}>{r.sggName}</option>
                ))}
              </optgroup>
            ))}
          </select>
        )}
      </div>

      {error && <LoadError message={error} onRetry={retry} />}
      {!error && !fresh && <Loading />}
      {!error && fresh && <MarketBody data={data} />}
    </div>
  );
}

// 받은 숫자로 화면을 그립니다
function MarketBody({ data }) {
  const change = changeText(data.recentSales, data.prevYearSales);

  // 그래프용 데이터: 마지막 두 달은 "신고 진행 중"으로 표시합니다
  const chart = data.monthly.map((m, index) => ({
    ...m,
    label: shortMonth(m.dealYm),
    pending: index >= data.monthly.length - PENDING_MONTHS
  }));

  return (
    <>
      {/* 한 줄 요약: 숫자 상자를 늘어놓지 않고, 사람이 브리핑하듯 한 문장으로 */}
      <p className="market-summary">
        {periodText(data.periodFrom, data.periodTo)} 매매 <b>{data.recentSales.toLocaleString()}건</b>
        {change && <>, 작년 같은 기간보다 <b>{change}</b></>}.
        {" "}최근 3개월 신고가는 <b>{data.recentNewHighs.toLocaleString()}건</b>입니다.
      </p>

      {/* 월별 거래량 */}
      <section className="market-card">
        <div className="market-card-title">
          월별 매매 거래량 <span>최근 3년</span>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={chart} margin={{ top: 10, right: 5, bottom: 5, left: 5 }}>
            <CartesianGrid stroke="#e5e9f0" vertical={false} />
            <XAxis dataKey="label" interval={5} tick={{ fontSize: 12, fill: "#6b7684" }} tickLine={false} axisLine={{ stroke: "#e5e9f0" }} />
            <YAxis width={44} tick={{ fontSize: 12, fill: "#6b7684" }} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip content={<VolumeTooltip />} cursor={{ fill: "rgba(55, 138, 221, 0.08)" }} />
            <Bar dataKey="count" radius={[2, 2, 0, 0]}>
              {chart.map((m) => (
                <Cell key={m.dealYm} fill={m.pending ? BAR_PENDING : BAR_COLOR} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <p className="market-note">
          <i className="swatch" style={{ background: BAR_COLOR }}></i>매매 건수
          <i className="swatch" style={{ background: BAR_PENDING }}></i>최근 두 달은 신고가 덜 끝나 적게 나옵니다
        </p>
      </section>

      <div className="market-two">
        {/* 최근 신고가 */}
        <section className="market-card">
          <div className="market-card-title">
            최근 신고가 <span>최근 3개월</span>
          </div>
          {data.newHighs.length === 0 ? (
            <p className="market-empty">최근 3개월 동안 신고가 거래가 없습니다.</p>
          ) : (
            <ul className="market-list">
              {data.newHighs.map((t, index) => {
                const rise = Math.round(((t.dealAmount - t.prevHigh) / t.prevHigh) * 100);
                return (
                  <li key={`${t.complexId}-${t.area}-${t.dealDate}-${index}`} className="market-row">
                    {/* 왼쪽: 단지명, 그 아래 면적과 날짜. 이름이 길면 줄을 바꿔서 오른쪽 숫자와 겹치지 않습니다 */}
                    <div className="market-left">
                      <Link to={`/complex/${t.complexId}`} className="market-name">{t.aptName}</Link>
                      <div className="market-sub">
                        {t.area}㎡ · {shortDate(t.dealDate)} 계약 · 직전 최고 {prevHighText(t.prevHighDate, t.dealDate)}
                      </div>
                    </div>
                    {/* 오른쪽: 금액과 상승률 */}
                    <div className="market-right">
                      {formatShortPrice(t.dealAmount)}
                      {rise > 0 && <span className="market-up">+{rise}%</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="market-note">퍼센트는 같은 평형의 직전 최고가 대비입니다. 직전 최고가가 오래전일수록 크게 나옵니다.</p>
        </section>

        {/* 전세가율 높은 단지 */}
        <section className="market-card">
          <div className="market-card-title">
            전세가율 높은 단지 <span>같은 평형, 최근 6개월</span>
          </div>
          {data.highJeonse.length === 0 ? (
            <p className="market-empty">최근 6개월 동안 비교할 만한 매매·전세 거래가 없습니다.</p>
          ) : (
            <ul className="market-list">
              {data.highJeonse.map((r) => {
                const ratio = Number(r.ratio);
                const warn = ratio >= JEONSE_WARN;
                return (
                  <li key={`${r.complexId}-${r.area}`} className="market-row">
                    <div className="market-left">
                      <Link to={`/complex/${r.complexId}`} className="market-name">{r.aptName}</Link>
                      <div className="market-sub">
                        {r.area}㎡ · 전세 {formatShortPrice(r.deposit)} · 매매 {formatShortPrice(r.saleAmount)}
                      </div>
                    </div>
                    <div className="market-right">
                      {/* 막대는 넓은 화면에서만 보입니다 (폰에서는 숫자만) */}
                      <span className="ratio-bar">
                        <i className={warn ? "warn" : ""} style={{ width: `${Math.min(ratio, 100)}%` }}></i>
                      </span>
                      <span className={warn ? "ratio-warn" : ""}>{ratio.toFixed(1)}%</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="market-note">
            <i className="swatch" style={{ background: "#E24B4A" }}></i>{JEONSE_WARN}% 이상은 보증금 회수 위험에 주의하세요.
            {" "}매매와 전세의 계약일이 3개월 안쪽인 것끼리만 비교합니다.
          </p>
        </section>
      </div>
    </>
  );
}

export default MarketPage;