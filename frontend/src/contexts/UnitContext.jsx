import { createContext, useContext, useState } from "react";
import { readText, writeText } from "../utils/storage";

// 면적 단위(㎡ 또는 평)를 담아 둘 공용 보관함
const UnitContext = createContext(null);

// 전에 고른 단위를 읽습니다. 저장된 값이 "sqm"이나 "pyeong"이 아니면 ㎡로 시작합니다
function readSavedUnit() {
  const saved = readText("unit", "sqm");
  return saved === "pyeong" ? "pyeong" : "sqm";
}

// 고른 단위를 앱 전체에 나눠 주는 컴포넌트
export function UnitProvider({ children }) {
  // "sqm"(㎡) 또는 "pyeong"(평)
  const [unit, setUnitState] = useState(readSavedUnit);

  // 단위를 바꾸고, 다음에 들어와도 유지되도록 기억해 둡니다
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

// 어느 컴포넌트에서든 단위를 꺼내 쓰는 함수
export function useUnit() {
  return useContext(UnitContext);
}