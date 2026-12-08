import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from "recharts";
import { formatPrice, formatShortPrice } from "../utils/format";
import { pickTicks, axisTextOf } from "../utils/monthly";
import { SALE_COLOR, JEONSE_COLOR, GRID_COLOR, AXIS_COLOR } from "../utils/chartColors";

const tooltipStyle = {
  padding: "8px 10px",
  background: "#fff",
  color: "#1a2433",
  fontSize: "13px",
  border: "1px solid #0b1f3a",
  borderRadius: "4px"
};

function TrendTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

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

// 거래가 없는 구간도 들어 있어서 가로축 간격이 실제 시간과 같습니다
function TrendChart({ stats }) {
  return (
    <ResponsiveContainer width="100%" height={330}>
      <LineChart data={stats} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
        <CartesianGrid stroke={GRID_COLOR} vertical={false} />
        {/* ticks: 라벨 위치를 일정한 간격으로 직접 지정합니다 (예: 2008년 2분기, 2010년 4분기, ...) */}
        {/* preserveStartEnd, minTickGap: 화면이 좁아 라벨이 겹치면 일부를 숨깁니다 */}
        {/* padding: 첫 점과 첫 라벨이 세로축에 붙지 않도록 양 끝에 여백을 둡니다 */}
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
        {/* 세로축을 0부터가 아니라 가격이 있는 범위에 맞춥니다 */}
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
        <Line type="linear" dataKey="saleAvg" name="매매 평균" stroke={SALE_COLOR} strokeWidth={2} dot={{ r: 2.5 }} connectNulls />
        <Line type="linear" dataKey="jeonseAvg" name="전세 평균" stroke={JEONSE_COLOR} strokeWidth={2} dot={{ r: 2.5 }} connectNulls />
      </LineChart>
    </ResponsiveContainer>
  );
}

export default TrendChart;