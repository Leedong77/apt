import { useUnit } from "../contexts/UnitContext";
import "./UnitToggle.css";

// ㎡ | 평 전환 버튼. 누르면 모든 화면의 면적 표시가 같이 바뀝니다.
// 지도·목록·단지 상세에서 면적 숫자가 보이는 곳 바로 옆에 둡니다.
function UnitToggle() {
  const { unit, setUnit } = useUnit();

  return (
    <span className="unit-toggle" role="group" aria-label="면적 단위">
      <button className={unit === "sqm" ? "active" : ""} onClick={() => setUnit("sqm")}>
        ㎡
      </button>
      <button className={unit === "pyeong" ? "active" : ""} onClick={() => setUnit("pyeong")}>
        평
      </button>
    </span>
  );
}

export default UnitToggle;