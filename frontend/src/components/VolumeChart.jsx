import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from "recharts";
import { pickTicks, axisTextOf, titleOf } from "../utils/monthly";
import { SALE_COLOR, JEONSE_COLOR, MONTHLY_COLOR, GRID_COLOR, AXIS_COLOR } from "../utils/chartColors";

// 거래량 막대 그래프. stats(월별 또는 분기별 통계 배열)를 받습니다.
// showRents: 전세와 월세 막대도 보여줄지. 전월세 자료가 없는 기간까지 그릴 때는 false로 넘겨 매매만 보여줍니다
function VolumeChart({ stats, showRents = true }) {
  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart data={stats} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
        <CartesianGrid stroke={GRID_COLOR} vertical={false} />
        {/* ticks: 글자를 적을 자리를 일정한 간격으로 직접 정합니다 (예: 2008년 2분기, 2010년 4분기, ...) */}
        {/* preserveStartEnd와 minTickGap: 화면이 좁아 글자가 겹치면 일부를 숨깁니다 */}
        {/* padding: 양 끝에 여백을 둬서, 첫 막대와 첫 글자가 세로축에 바짝 붙지 않게 합니다 */}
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
        <YAxis
          width={70}
          allowDecimals={false}
          tickMargin={8}
          tick={{ fill: AXIS_COLOR, fontSize: 12 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip formatter={(value) => value + "건"} labelFormatter={titleOf(stats)} />
        <Legend wrapperStyle={{ paddingTop: 10 }} />
        {/* stackId가 같은 막대끼리 한 줄로 쌓입니다 */}
        <Bar dataKey="saleCount" name="매매" stackId="count" fill={SALE_COLOR} maxBarSize={36} />
        {showRents && <Bar dataKey="jeonseCount" name="전세" stackId="count" fill={JEONSE_COLOR} maxBarSize={36} />}
        {showRents && <Bar dataKey="monthlyCount" name="월세" stackId="count" fill={MONTHLY_COLOR} maxBarSize={36} />}
      </BarChart>
    </ResponsiveContainer>
  );
}

export default VolumeChart;