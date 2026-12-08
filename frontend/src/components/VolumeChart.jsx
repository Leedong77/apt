import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from "recharts";
import { pickTicks, axisTextOf, titleOf } from "../utils/monthly";
import { SALE_COLOR, JEONSE_COLOR, MONTHLY_COLOR, GRID_COLOR, AXIS_COLOR } from "../utils/chartColors";

// showRents: 전월세 자료가 없는 기간까지 그릴 때는 false로 넘겨 매매만 보여줍니다
function VolumeChart({ stats, showRents = true }) {
  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart data={stats} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
        <CartesianGrid stroke={GRID_COLOR} vertical={false} />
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
        <Bar dataKey="saleCount" name="매매" stackId="count" fill={SALE_COLOR} maxBarSize={36} />
        {showRents && <Bar dataKey="jeonseCount" name="전세" stackId="count" fill={JEONSE_COLOR} maxBarSize={36} />}
        {showRents && <Bar dataKey="monthlyCount" name="월세" stackId="count" fill={MONTHLY_COLOR} maxBarSize={36} />}
      </BarChart>
    </ResponsiveContainer>
  );
}

export default VolumeChart;