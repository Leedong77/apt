import { describe, it, expect } from "vitest";
import { periodStats, shiftMonth } from "./monthly";

describe("periodStats", () => {
  const sales = [
    { dealDate: "2024-07-10", dealAmount: 100000 },
    { dealDate: "2024-09-20", dealAmount: 110000 },
    { dealDate: "2025-01-05", dealAmount: 999999 }  // 기간 밖: 빠져야 함
  ];
  const rents = [
    { dealDate: "2024-08-01", monthlyRent: 0, deposit: 60000 },  // 전세
    { dealDate: "2024-11-01", monthlyRent: 100, deposit: 5000 }  // 월세
  ];

  it("분기로 묶고, 기간 밖의 거래는 뺀다", () => {
    const stats = periodStats(sales, rents, "2024-07", "2024-12", "quarter");

    expect(stats.map((s) => s.label)).toEqual(["2024년 3분기", "2024년 4분기"]);
    expect(stats[0].title).toBe("2024년 3분기 (7~9월)");
    expect(stats[0].saleAvg).toBe(105000);
    expect(stats[0].saleCount).toBe(2);
    expect(stats[0].jeonseAvg).toBe(60000);
  });

  it("거래가 없는 구간도 빠뜨리지 않고, 평균은 null로 둔다", () => {
    const stats = periodStats(sales, rents, "2024-07", "2024-12", "quarter");

    expect(stats[1].saleAvg).toBeNull();
    expect(stats[1].saleCount).toBe(0);
    expect(stats[1].monthlyCount).toBe(1);
  });

  it("월 단위면 시작 달부터 끝 달까지 모든 달을 만든다", () => {
    const stats = periodStats([], [], "2024-01", "2024-12", "month");

    expect(stats).toHaveLength(12);
    expect(stats[0].label).toBe("2024-01");
  });
});

describe("shiftMonth", () => {
  it("해를 넘겨서도 달을 계산한다", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2025-11", 3)).toBe("2026-02");
  });
});