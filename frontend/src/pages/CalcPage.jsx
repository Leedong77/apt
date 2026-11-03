import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { formatPrice } from "../utils/format";
import { calcFee, monthlyRentBase } from "../utils/fee";
import "./CalcPage.css";

// 주소에 실려 온 거래 유형이 우리가 아는 값인지 확인합니다. 아니면 매매로 시작합니다
function cleanType(value) {
  if (value === "sale" || value === "jeonse" || value === "monthly") {
    return value;
  }
  return "sale";
}

// 주소에 실려 온 금액이 0 이상의 숫자인지 확인합니다. 아니면 빈칸으로 시작합니다
function cleanAmount(value) {
  if (value === null || value === "") {
    return "";
  }
  const n = Number(value);
  if (Number.isFinite(n) && n >= 0) {
    return String(n);
  }
  return "";
}

// 중개보수 계산기 화면
// 주소에 값을 실어 열 수도 있습니다. 예: /calc?type=jeonse&amount=111500
function CalcPage() {
  // 주소의 ? 뒤에 실려 온 값을 읽습니다
  const [params] = useSearchParams();

  // 주소는 누구나 손으로 고칠 수 있어서, 실려 온 값을 그대로 믿지 않고 한 번 확인한 뒤 씁니다
  const [type, setType] = useState(cleanType(params.get("type")));                      // sale, jeonse, monthly
  const [amount, setAmount] = useState(cleanAmount(params.get("amount")));              // 매매가 또는 보증금 (만원)
  const [monthlyRent, setMonthlyRent] = useState(cleanAmount(params.get("monthlyRent"))); // 월세 (만원)

  // 입력칸의 값은 글자라서 숫자로 바꿉니다
  const amountNum = Number(amount);
  const monthlyNum = Number(monthlyRent);

  // 요율표에 넣을 거래금액: 월세만 환산이 필요합니다
  const base = type === "monthly" ? monthlyRentBase(amountNum, monthlyNum) : amountNum;

  // 입력 상태를 세 가지로 나눕니다
  const typed = amount !== "" || (type === "monthly" && monthlyRent !== "");  // 뭔가 입력했는지
  const invalid = amountNum < 0 || monthlyNum < 0;                            // 음수가 들어왔는지
  const zero = typed && !invalid && base === 0;                               // 0을 넣었는지

  // 금액이 제대로 입력됐을 때만 계산합니다
  const result = !invalid && base > 0 ? calcFee(type === "sale" ? "sale" : "rent", base) : null;
  const vat = result ? Math.round(result.fee * 0.1) : 0;
  const total = result ? result.fee + vat : 0;

  // 결과 아래에 보여줄 안내: 상태에 따라 다르게 적습니다
  let guide = "거래 금액을 입력하면 바로 계산됩니다.";  // 아직 아무것도 안 넣었을 때
  if (result) {
    guide = "상한요율로 계산한 최대 금액입니다.";
  } else if (invalid) {
    guide = "금액은 0보다 큰 숫자로 입력해 주세요.";
  } else if (zero) {
    guide = "0보다 큰 금액을 입력해 주세요.";
  }

  return (
    <div className="container narrow">
      <h1>중개보수 계산기</h1>
      <p className="note">주택 매매·전세·월세의 중개보수 상한액을 계산합니다.</p>

      <div className="calc-card">
        {/* 결과: 사용자가 가장 알고 싶은 숫자라서 맨 위에 둡니다 */}
        <div className="calc-total">
          <div className="calc-total-label">예상 중개보수 (부가세 포함)</div>
          <div className="calc-total-value">{result ? total.toLocaleString() + "원" : "-"}</div>
          <div className="calc-total-sub">{guide}</div>
        </div>

        <div className="calc-body">
          {/* 거래 유형 */}
          <div className="calc-field">
            <span className="calc-field-label">거래 유형</span>
            <div className="tabs">
              <button className={type === "sale" ? "active" : ""} onClick={() => setType("sale")}>
                매매
              </button>
              <button className={type === "jeonse" ? "active" : ""} onClick={() => setType("jeonse")}>
                전세
              </button>
              <button className={type === "monthly" ? "active" : ""} onClick={() => setType("monthly")}>
                월세
              </button>
            </div>
          </div>

          {/* 매매가 또는 보증금 */}
          <label className="calc-field">
            <span className="calc-field-label">{type === "sale" ? "매매가" : "보증금"}</span>
            <span className="calc-input">
              <input
                type="number"
                min="0"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              만 원
            </span>
            {amountNum > 0 && <span className="calc-hint">{formatPrice(amountNum)}</span>}
          </label>

          {/* 월세일 때만 보이는 칸 */}
          {type === "monthly" && (
            <label className="calc-field">
              <span className="calc-field-label">월세</span>
              <span className="calc-input">
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={monthlyRent}
                  onChange={(e) => setMonthlyRent(e.target.value)}
                />
                만 원
              </span>
            </label>
          )}

          {/* 계산 내역 */}
          {result && (
            <div className="calc-rows">
              <div className="calc-row">
                <span>{type === "monthly" ? "환산 거래금액" : "거래금액"}</span>
                <span>{formatPrice(base)}</span>
              </div>
              <div className="calc-row">
                <span>적용 구간</span>
                <span>{result.label}</span>
              </div>
              <div className="calc-row">
                <span>상한요율</span>
                <span>{result.rate}%</span>
              </div>
              <div className="calc-row">
                <span>중개보수 상한액</span>
                <span>{result.fee.toLocaleString()}원</span>
              </div>
              <div className="calc-row">
                <span>부가세 (10%)</span>
                <span>{vat.toLocaleString()}원</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="note">
        상한요율 기준이며, 실제 보수는 이 범위 안에서 중개사와 협의해 정합니다.<br />
        월세는 보증금 + 월세 × 100으로 환산합니다. 환산액이 5천만 원 미만이면 월세 × 70을 적용합니다.<br />
        부가세는 일반과세자(10%) 기준입니다.
      </p>
    </div>
  );
}

export default CalcPage;