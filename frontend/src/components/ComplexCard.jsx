import { Link } from "react-router-dom";
import { useUnit } from "../contexts/UnitContext";
import FavoriteButton from "./FavoriteButton";
import HelpTip from "./HelpTip";
import { formatArea } from "../utils/area";
import { formatPrice } from "../utils/format";
import { floorText } from "../utils/floor";

function monthlyText(t) {
  return `${formatPrice(t.deposit)} / 월 ${t.monthlyRent.toLocaleString()}만 원`;
}

function ComplexCard({ summary, mode, selected, onSelect }) {
  const { unit } = useUnit();
  const { complex, lastSale, lastJeonse, lastMonthly, jeonse } = summary;

  let head;
  let headLabel;
  let headAmount = "";
  let calcLink = "";

  if (mode === "sale") {
    head = lastSale;
    headLabel = "최근 매매 실거래가";
    if (head) {
      headAmount = formatPrice(head.dealAmount);
      calcLink = `/calc?type=sale&amount=${head.dealAmount}`;
    }
  } else if (mode === "jeonse") {
    head = lastJeonse;
    headLabel = "최근 전세 실거래가";
    if (head) {
      headAmount = formatPrice(head.deposit);
      calcLink = `/calc?type=jeonse&amount=${head.deposit}`;
    }
  } else {
    head = lastMonthly;
    headLabel = "최근 월세 실거래가 (보증금 / 월세)";
    if (head) {
      headAmount = monthlyText(head);
      calcLink = `/calc?type=monthly&amount=${head.deposit}&monthlyRent=${head.monthlyRent}`;
    }
  }

  if (!head) {
    headAmount = "거래 없음";
  }

  function info(t) {
    return `전용 ${formatArea(t.excluArea, unit)}, ${floorText(t.floor)}, ${t.dealDate}`;
  }

  return (
    <article className={"complex-card" + (selected ? " selected" : "")}>
      <button type="button" className="card-main" onClick={onSelect}>
        <span className="card-name">{complex.aptName}</span>
        <span className="card-sub">
          {complex.umdName}
          {head && `, 전용 ${formatArea(head.excluArea, unit)}`}
        </span>
        <span className="card-label">{headLabel}</span>
        {/* 월세는 문자열이 길어서 글자를 줄입니다 */}
        <span className={"card-amount" + (mode === "monthly" ? " long" : "")}>{headAmount}</span>
      </button>

      <div className="card-heart">
        <FavoriteButton complexId={complex.id} compact />
      </div>

      <div className="card-foot">
        <span>{head ? `최근 거래일 ${head.dealDate}` : ""}</span>
        <Link to={`/complex/${complex.id}`}>거래 내역 보기</Link>
      </div>

      {/* 선택된 카드만 펼쳐서, 상단에 보여준 종류를 뺀 나머지 두 종류를 보여줍니다 */}
      {selected && (
        <div className="card-more">
          {mode !== "sale" && (
            <div className="card-row">
              <span className="k">최근 매매</span>
              <span className="v">
                {lastSale ? formatPrice(lastSale.dealAmount) : "-"}
                {lastSale && <small>{info(lastSale)}</small>}
              </span>
            </div>
          )}

          {mode !== "jeonse" && (
            <div className="card-row">
              <span className="k">최근 전세</span>
              <span className="v">
                {lastJeonse ? formatPrice(lastJeonse.deposit) : "-"}
                {lastJeonse && <small>{info(lastJeonse)}</small>}
              </span>
            </div>
          )}

          {mode !== "monthly" && (
            <div className="card-row">
              <span className="k">최근 월세</span>
              <span className="v">
                {lastMonthly ? monthlyText(lastMonthly) : "-"}
                {lastMonthly && <small>{info(lastMonthly)}</small>}
              </span>
            </div>
          )}

          <div className="card-row">
            <span className="k">
              전세가율
              <HelpTip term="jeonseRatio" />
            </span>
            <span className="v">
              {jeonse ? jeonse.ratio + "%" : "-"}
              {jeonse && lastJeonse && <small>전용 {formatArea(lastJeonse.excluArea, unit)} 기준</small>}
            </span>
          </div>

          {head && (
            <div className="card-row">
              <span className="k">이 금액의 중개보수</span>
              <span className="v">
                <Link to={calcLink}>계산해 보기</Link>
              </span>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default ComplexCard;