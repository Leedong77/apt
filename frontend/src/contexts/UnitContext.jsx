import { createContext, useContext, useState } from "react";
import { readText, writeText } from "../utils/storage";

const UnitContext = createContext(null);

// 저장된 값이 "pyeong"이 아니면 ㎡로 시작합니다
function readSavedUnit() {
  const saved = readText("unit", "sqm");
  return saved === "pyeong" ? "pyeong" : "sqm";
}

export function UnitProvider({ children }) {
  const [unit, setUnitState] = useState(readSavedUnit);

  // 다음 방문에도 유지되도록 localStorage에 저장합니다
  function setUnit(nextUnit) {
    setUnitState(nextUnit);
    writeText("unit", nextUnit);
  }

  return (
    <UnitContext.Provider value={{ unit, setUnit }}>
      {children}
    </UnitContext.Provider>
  );
}

export function useUnit() {
  return useContext(UnitContext);
}