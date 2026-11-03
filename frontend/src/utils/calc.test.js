import { describe, it, expect } from "vitest";
import { calcJeonseRatio } from "./calc";

// 전세가율 계산: 같은 평형의 최근 전세 ÷ 최근 매매 × 100
describe("calcJeonseRatio", () => {
  it("같은 평형의 매매를 찾아 비율과 두 거래의 날짜 차이를 계산한다", () => {
    // 매매는 최신순: 59㎡가 더 최근이지만, 전세가 84㎡라서 84㎡ 매매와 비교해야 합니다
    const sales = [
      { excluArea: 59.9, dealAmount: 80000, dealDate: "2026-09-01" },
      { excluArea: 84.9, dealAmount: 100000, dealDate: "2026-08-01" }
    ];
    const rents = [{ excluArea: 84.5, monthlyRent: 0, deposit: 60000, dealDate: "2026-09-10" }];

    const result = calcJeonseRatio(sales, rents);

    expect(result.ratio).toBe("60.0");
    expect(result.saleDate).toBe("2026-08-01");
    expect(result.jeonseDate).toBe("2026-09-10");
    expect(result.gapDays).toBe(40);
  });

  it("전세 거래가 없으면 null", () => {
    const sales = [{ excluArea: 84.9, dealAmount: 100000, dealDate: "2026-08-01" }];
    const rents = [{ excluArea: 84.5, monthlyRent: 100, deposit: 10000, dealDate: "2026-09-10" }];

    expect(calcJeonseRatio(sales, rents)).toBeNull();
  });

  it("같은 평형의 매매가 없으면 null", () => {
    const sales = [{ excluArea: 59.9, dealAmount: 80000, dealDate: "2026-08-01" }];
    const rents = [{ excluArea: 84.5, monthlyRent: 0, deposit: 60000, dealDate: "2026-09-10" }];

    expect(calcJeonseRatio(sales, rents)).toBeNull();
  });
});