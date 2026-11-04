import { describe, it, expect } from "vitest";
import { floorText, isLowFloor } from "./floor";

describe("isLowFloor", () => {
  it("3층 이하는 저층입니다", () => {
    expect(isLowFloor(1)).toBe(true);
    expect(isLowFloor(3)).toBe(true);
    expect(isLowFloor(-1)).toBe(true);  // 지하층
  });

  it("4층부터는 저층이 아닙니다", () => {
    expect(isLowFloor(4)).toBe(false);
  });

  it("층을 모르는 거래는 저층으로 보지 않습니다", () => {
    expect(isLowFloor(null)).toBe(false);
    expect(isLowFloor(undefined)).toBe(false);
  });
});

describe("floorText", () => {
  it("층을 글자로 바꿉니다", () => {
    expect(floorText(5)).toBe("5층");
    expect(floorText(null)).toBe("층 모름");
  });
});
