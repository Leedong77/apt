import { Link } from "react-router-dom";
import { useUnit } from "../contexts/UnitContext";
import { formatPrice, pricePerPyeong } from "../utils/format";
import { toPyeong } from "../utils/area";
import { saleFlags } from "../utils/flags";
import Flags from "./Flags";

function SaleTable({ trades, showComplex = true }) {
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
          <th className="price">거래금액</th>
          <th className="sub">전용 평당가</th>
          <th>표시</th>
        </tr>
      </thead>
      <tbody>
        {trades.map((t) => (
          <tr key={t.id} className={t.canceled ? "canceled" : ""}>
            <td>{t.dealDate}</td>
            {showComplex && (
              <td><Link to={`/complex/${t.complexId}`}>{t.aptName}</Link></td>
            )}
            {/* umdName은 서버가 구 이름을 붙여서 보냅니다 (예: 성남시 분당구 정자동) */}
            {showComplex && <td>{t.umdName}</td>}
            <td>{unit === "pyeong" ? toPyeong(t.excluArea) : t.excluArea}</td>
            <td>{t.floor}</td>
            <td className="price">{formatPrice(t.dealAmount)}</td>
            <td className="sub">{pricePerPyeong(t.dealAmount, t.excluArea).toLocaleString()}만</td>
            <td><Flags keys={saleFlags(t)} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default SaleTable;