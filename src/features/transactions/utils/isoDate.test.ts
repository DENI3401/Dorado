import { describe, expect, it } from "vitest";
import { isValidIsoDate, todayIso } from "./isoDate";

describe("todayIso", () => {
  it("zwraca datę lokalną YYYY-MM-DD z zerami wiodącymi", () => {
    expect(todayIso(new Date(2026, 0, 5, 12, 0))).toBe("2026-01-05");
  });

  it("późny wieczór i wczesny ranek zostają w tym samym dniu lokalnym (bez przesunięcia UTC)", () => {
    expect(todayIso(new Date(2026, 10, 30, 23, 59, 59))).toBe("2026-11-30");
    expect(todayIso(new Date(2026, 11, 1, 0, 0, 1))).toBe("2026-12-01");
    expect(todayIso(new Date(2026, 11, 31, 23, 30))).toBe("2026-12-31");
  });
});

describe("isValidIsoDate", () => {
  it("przyjmuje istniejące dni, także 29 lutego w roku przestępnym", () => {
    expect(isValidIsoDate("2026-11-28")).toBe(true);
    expect(isValidIsoDate("2028-02-29")).toBe(true);
    expect(isValidIsoDate("2000-02-29")).toBe(true); // podzielny przez 400
  });

  it("odrzuca nieistniejące dni (README 4.3.2: np. 31 lutego)", () => {
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-02-31")).toBe(false);
    expect(isValidIsoDate("2026-04-31")).toBe(false);
    expect(isValidIsoDate("2100-02-29")).toBe(false); // wiek bez reguły 400
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("2026-00-10")).toBe(false);
    expect(isValidIsoDate("2026-11-00")).toBe(false);
  });

  it("odrzuca inne formaty", () => {
    for (const value of ["", "2026-1-5", "28.11.2026", "2026/11/28", "2026-11-28T10:00", " 2026-11-28"]) {
      expect(isValidIsoDate(value)).toBe(false);
    }
  });
});
