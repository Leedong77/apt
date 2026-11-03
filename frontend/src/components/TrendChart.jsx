import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from "recharts";
import { formatPrice, formatShortPrice } from "../utils/format";
import { pickTicks, axisTextOf } from "../utils/monthly";
import { SALE_COLOR, JEONSE_COLOR, GRID_COLOR, AXIS_COLOR } from "../utils/chartColors";

// 그래프 말풍선의 공통 모양
const tooltipStyle = {
  padding: "8px 10px",
  background: "#fff",
  color: "#1a2433",
  fontSize: "13px",
  border: "1px solid #0b1f3a",
  borderRadius: "4px"
};

// 점에 마우스를 올렸을 때 보여줄 말풍선
function TrendTooltip({ active, payload }) {
  // 마우스가 점 위에 없으면 아무것도 그리지 않습니다
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  // 그 달 또는 그 분기의 통계 한 줄
  const d = payload[0].payload;

  return (
    <div style={tooltipStyle}>
      <div><strong>{d.title}</strong></div>
      <div>
        매매 평균: {d.saleAvg !== null ? `${formatPrice(d.saleAvg)} (${d.saleCount}건)` : "거래 없음"}
      </div>
      <div>
        전세 평균: {d.jeonseAvg !== null ? `${formatPrice(d.jeonseAvg)} (${d.jeonseCount}건)` : "거래 없음"}
      </div>
    </div>
  );
}

// 매매·전세 평균 추이 그래프. stats(월별 또는 분기별 통계 배열)를 받습니다.
// stats에는 거래가 없는 구간도 들어 있어서, 가로축의 간격이 실제 시간과 같습니다
function TrendChart({ stats }) {
  return (
    <ResponsiveContainer width="100%" height={330}>
      <LineChart data={stats} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
        {/* 격자는 가로선만 옅게 둡니다 */}
        <CartesianGrid stroke={GRID_COLOR} vertical={false} />
        {/* ticks: 글자를 적을 자리를 일정한 간격으로 직접 정합니다 (예: 2008년 2분기, 2010년 4분기, ...) */}
        {/* preserveStartEnd와 minTickGap: 화면이 좁아 글자가 겹치면 일부를 숨깁니다 */}
        {/* padding: 양 끝에 여백을 둬서, 첫 점과 첫 글자가 세로축에 바짝 붙지 않게 합니다 */}
        {/* tickMargin: 글자를 축에서 조금 떨어뜨립니다 */}
        <XAxis
          dataKey="label"
          ticks={pickTicks(stats)}
          interval="preserveStartEnd"
          minTickGap={12}
          padding={{ left: 28, right: 28 }}
          tickMargin={12}
          tickFormatter={axisTextOf(stats)}
          tick={{ fill: AXIS_COLOR, fontSize: 12 }}
          axisLine={{ stroke: GRID_COLOR }}
          tickLine={false}
        />
        {/* domain "auto": 세로축을 0부터가 아니라 가격이 있는 범위에 맞춥니다 */}
        <YAxis
          width={70}
          domain={["auto", "auto"]}
          tickMargin={8}
          tickFormatter={formatShortPrice}
          tick={{ fill: AXIS_COLOR, fontSize: 12 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip content={<TrendTooltip />} />
        <Legend wrapperStyle={{ paddingTop: 10 }} />
        {/* connectNulls: 거래가 없는 구간은 건너뛰고 앞뒤의 점을 이어 줍니다 */}
        <Line type="linear" dataKey="saleAvg" name="매매 평균" stroke={SALE_COLOR} strokeWidth={2} dot={{ r: 2.5 }} connectNulls />
        <Line type="linear" dataKey="jeonseAvg" name="전세 평균" stroke={JEONSE_COLOR} strokeWidth={2} dot={{ r: 2.5 }} connectNulls />
      </LineChart>
    </ResponsiveContainer>
  );
}

export default TrendChart;