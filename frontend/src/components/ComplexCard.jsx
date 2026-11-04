import { Link } from "react-router-dom";
import { useUnit } from "../contexts/UnitContext";
import FavoriteButton from "./FavoriteButton";
import HelpTip from "./HelpTip";
import { formatArea } from "../utils/area";
import { formatPrice } from "../utils/format";
import { floorText } from "../utils/floor";

// 월세 금액을 "4억 2,000만 원 / 월 240만 원"처럼 보여줍니다
function monthlyText(t) {
  return `${formatPrice(t.deposit)} / 월 ${t.monthlyRent.toLocaleString()}만 원`;
}

// 지도 화면 왼쪽 목록의 단지 카드
// summary: 단지 요약 정보, mode: "sale"·"jeonse"·"monthly", selected: 선택됐는지, onSelect: 눌렀을 때 실행할 함수
function ComplexCard({ summary, mode, selected, onSelect }) {
  const { unit } = useUnit();  // 지금 고른 면적 단위
  const { complex, lastSale, lastJeonse, lastMonthly, jeonse } = summary;

  // 카드에 크게 보여줄 거래와 문구: 전환 버튼에 따라 달라집니다
  // 아래 if 문에서 세 경우 모두 값을 정하므로 처음 값은 적지 않습니다
  let head;                // 크게 보여줄 거래
  let headLabel;           // 큰 숫자 위의 제목 줄
  let headAmount = "";     // 큰 숫자
  let calcLink = "";       // 중개보수 계산기로 가는 주소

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

  // 거래 한 건의 조건을 "전용 84.83㎡, 5층, 2024-09-08"처럼 보여줍니다
  function info(t) {
    return `전용 ${formatArea(t.excluArea, unit)}, ${floorText(t.floor)}, ${t.dealDate}`;
  }

  return (
    <article className={"complex-card" + (selected ? " selected" : "")}>
      {/* 카드의 윗부분 전체가 버튼입니다. 누르면 이 단지를 선택합니다 */}
      <button type="button" className="card-main" onClick={onSelect}>
        <span className="card-name">{complex.aptName}</span>
        <span className="card-sub">
          {complex.umdName}
          {head && `, 전용 ${formatArea(head.excluArea, unit)}`}
        </span>
        <span className="card-label">{headLabel}</span>
        {/* 월세는 글자가 길어서 조금 작게 보여줍니다 */}
        <span className={"card-amount" + (mode === "monthly" ? " long" : "")}>{headAmount}</span>
      </button>

      {/* 오른쪽 위의 찜 하트 */}
      <div className="card-heart">
        <FavoriteButton complexId={complex.id} compact />
      </div>

      <div className="card-foot">
        <span>{head ? `최근 거래일 ${head.dealDate}` : ""}</span>
        <Link to={`/complex/${complex.id}`}>거래 내역 보기</Link>
      </div>

      {/* 선택된 카드만 아래로 펼쳐서 나머지 정보를 보여줍니다 */}
      {/* 위에 크게 보여준 종류는 빼고 나머지 두 종류를 보여줍니다 */}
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