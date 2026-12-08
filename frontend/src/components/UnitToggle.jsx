import { useUnit } from "../contexts/UnitContext";
import "./UnitToggle.css";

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