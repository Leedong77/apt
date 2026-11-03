import { describe, it, expect } from "vitest";
import { calcFee, monthlyRentBase } from "./fee";

// 주택 중개보수 상한 (금액은 만원으로 넣고, 보수는 원으로 나옵니다)
describe("매매 중개보수", () => {
  it("5천만 원 미만: 0.6%", () => {
    expect(calcFee("sale", 3000).fee).toBe(180000);
  });

  it("5천만~2억 원: 0.5%, 한도 80만 원", () => {
    expect(calcFee("sale", 10000).fee).toBe(500000);
    expect(calcFee("sale", 19000).fee).toBe(800000);  // 95만 원이지만 한도에 걸림
  });

  it("9억~12억 원: 0.5%", () => {
    expect(calcFee("sale", 100000).fee).toBe(5000000);
  });
});

describe("임대차 중개보수", () => {
  it("5천만 원 미만: 0.5%", () => {
    expect(calcFee("rent", 3000).fee).toBe(150000);
  });

  it("5천만~1억 원: 0.4%, 한도 30만 원", () => {
    expect(calcFee("rent", 9000).fee).toBe(300000);  // 36만 원이지만 한도에 걸림
  });

  it("1억~6억 원: 0.3%", () => {
    expect(calcFee("rent", 50000).fee).toBe(1500000);
  });
});

describe("월세 환산", () => {
  it("보증금 + 월세 × 100", () => {
    expect(monthlyRentBase(1000, 50)).toBe(6000);
  });

  it("그 값이 5천만 원 미만이면 보증금 + 월세 × 70", () => {
    expect(monthlyRentBase(500, 30)).toBe(2600);
  });
});