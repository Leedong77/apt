import { Link } from "react-router-dom";
import { useUnit } from "../contexts/UnitContext";
import { formatRent } from "../utils/format";
import { toPyeong } from "../utils/area";
import { rentFlags } from "../utils/flags";
import Flags from "./Flags";

function RentTable({ trades, showComplex = true }) {
  const { unit } = useUnit();

  return (
    <table>
      <thead>
        <tr>
          <th>계약일</th>
          {showComplex && <th>단지명</th>}
          {showComplex && <th>지역</th>}
          <th>전용면적({unit === "pyeong" ? "평" : "㎡"})</th>
          <th>층</th>
          <th className="price">보증금 / 월세</th>
          <th>표시</th>
        </tr>
      </thead>
      <tbody>
        {trades.map((t) => (
          <tr key={t.id}>
            <td>{t.dealDate}</td>
            {showComplex && (
              <td><Link to={`/complex/${t.complexId}`}>{t.aptName}</Link></td>
            )}
            {/* umdName은 서버가 구 이름을 붙여서 보냅니다 (예: 성남시 분당구 정자동) */}
            {showComplex && <td>{t.umdName}</td>}
            <td>{unit === "pyeong" ? toPyeong(t.excluArea) : t.excluArea}</td>
            <td>{t.floor}</td>
            <td className="price">{formatRent(t.deposit, t.monthlyRent)}</td>
            <td><Flags keys={rentFlags(t)} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default RentTable;