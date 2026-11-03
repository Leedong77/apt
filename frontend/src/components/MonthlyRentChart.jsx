import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, LabelList, CartesianGrid, ResponsiveContainer } from "recharts";
import { useUnit } from "../contexts/UnitContext";
import { formatPrice, formatShortPrice } from "../utils/format";
import { formatArea } from "../utils/area";
import { MONTHLY_COLOR, GRID_COLOR, AXIS_COLOR } from "../utils/chartColors";

// 화면 폭이 이 값 이하이면 막대 위의 글자를 숨깁니다
// 막대 하나에 글자 두 줄("보증금 1.5억", "월세 160만")이 들어가려면 폭이 꽤 필요해서,
// 좁은 화면에서는 글자끼리 겹칩니다
const LABEL_MIN_WIDTH = 900;

// 그래프 말풍선의 공통 모양
const tooltipStyle = {
  padding: "8px 10px",
  background: "#fff",
  color: "#1a2433",
  fontSize: "13px",
  border: "1px solid #0b1f3a",
  borderRadius: "4px"
};

// 화면 폭이 maxWidth 이하인지 알려줍니다. 창 크기가 바뀌면 값도 따라 바뀝니다
function useNarrow(maxWidth) {
  const query = `(max-width: ${maxWidth}px)`;
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const media = window.matchMedia(query);

    function handleChange() {
      setNarrow(media.matches);
    }

    media.addEventListener("change", handleChange);

    // 이 그래프가 화면에서 사라지면 감시도 그만둡니다
    return () => {
      media.removeEventListener("change", handleChange);
    };
  }, [query]);

  return narrow;
}

// 막대에 마우스를 올리거나 손가락으로 눌렀을 때 보여줄 말풍선
function RentTooltip({ active, payload }) {
  const { unit } = useUnit();  // 지금 고른 면적 단위

  if (!active || !payload || payload.length === 0) {
    return null;
  }

  // 그 막대에 해당하는 월세 거래 한 건
  const d = payload[0].payload;

  // 마지막 줄: 값이 있는 것만 쉼표로 이어 붙입니다
  // 층이나 계약구분이 비어 있는 거래가 있어서, 무조건 쉼표를 붙이면 "18층,"처럼 쉼표만 남습니다
  const details = ["전용 " + formatArea(d.area, unit)];
  if (d.floor !== null && d.floor !== undefined) {
    details.push(d.floor + "층");
  }
  if (d.contractType) {
    details.push(d.contractType);
  }

  return (
    <div style={tooltipStyle}>
      <div><strong>{d.date}</strong></div>
      <div>보증금 {formatPrice(d.deposit)} / 월세 {d.monthlyRent.toLocaleString()}만</div>
      <div>{details.join(", ")}</div>
    </div>
  );
}

// 막대 위에 "보증금 3.2억"과 "월세 180만"을 두 줄로 직접 그립니다
// x, y, width는 그 막대의 왼쪽 위 위치와 너비이고, value는 "3.2억|180" 형태의 글자입니다
function BarLabel({ x, y, width, value }) {
  const parts = String(value).split("|");
  const center = x + width / 2;  // 막대의 가로 한가운데

  return (
    <text textAnchor="middle" fontSize={13}>
      <tspan x={center} y={y - 24} fontWeight="bold" fill="#0b1f3a">
        보증금 {parts[0]}
      </tspan>
      <tspan x={center} y={y - 8} fill={AXIS_COLOR}>
        월세 {parts[1]}만
      </tspan>
    </text>
  );
}

// 월세 거래 그래프. rents(최신순 전월세 거래 배열)를 받아 월세 거래만 그립니다.
function MonthlyRentChart({ rents }) {
  // 화면이 좁은지. 좁으면 막대 위의 글자를 숨기고 말풍선으로 보게 합니다
  const narrow = useNarrow(LABEL_MIN_WIDTH);

  // 월세 거래만 골라, 오래된 것이 왼쪽에 오도록 뒤집고, 그래프용 데이터로 바꿉니다
  const data = rents
    .filter((t) => t.monthlyRent > 0)
    .reverse()
    .map((t) => ({
      date: t.dealDate,
      deposit: t.deposit,
      monthlyRent: t.monthlyRent,
      area: t.excluArea,
      floor: t.floor,
      contractType: t.contractType,
      // 막대 위 글자의 재료: "보증금|월세"를 한 글자로 묶어 둡니다
      label: formatShortPrice(t.deposit) + "|" + t.monthlyRent.toLocaleString()
    }));

  if (data.length === 0) {
    return <p>월세 거래가 없습니다.</p>;
  }

  return (
    <>
      <ResponsiveContainer width="100%" height={narrow ? 240 : 300}>
        <BarChart data={data} margin={{ top: 10, right: 5, bottom: 5, left: 5 }}>
          <CartesianGrid stroke={GRID_COLOR} vertical={false} />
          <XAxis
            dataKey="date"
            minTickGap={16}
            tickMargin={10}
            tick={{ fill: AXIS_COLOR, fontSize: 12 }}
            axisLine={{ stroke: GRID_COLOR }}
            tickLine={false}
          />
          {/* 막대 위에 글자를 적을 때는 가장 큰 값보다 40% 높게 잡아 글자 두 줄이 들어갈 자리를 둡니다 */}
          {/* 글자를 숨길 때는 그럴 필요가 없어서 10%만 여유를 둡니다 */}
          <YAxis
            width={narrow ? 52 : 70}
            tickFormatter={(value) => value + "만"}
            domain={[0, (max) => Math.ceil(max * (narrow ? 1.1 : 1.4) / 10) * 10]}
            tick={{ fill: AXIS_COLOR, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<RentTooltip />} />
          <Bar dataKey="monthlyRent" name="월세" fill={MONTHLY_COLOR} maxBarSize={48}>
            {/* 화면이 넓을 때만 막대 위에 보증금과 월세를 적습니다 */}
            {!narrow && <LabelList dataKey="label" content={<BarLabel />} />}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {/* 글자를 숨긴 화면에서는 어떻게 보는지 알려줍니다 */}
      {narrow && <p className="note">막대를 누르면 보증금과 월세가 나옵니다.</p>}
    </>
  );
}

export default MonthlyRentChart;