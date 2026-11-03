import { useUnit } from "../contexts/UnitContext";
import "./UnitToggle.css";

// ㎡ | 평 전환 버튼. 누르면 모든 화면의 면적 표시가 같이 바뀝니다.
function UnitToggle() {
  const { unit, setUnit } = useUnit();

  return (
    <span className="unit-toggle">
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