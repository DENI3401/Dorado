import { describe, expect, it } from "vitest";
import { addDaysIso } from "@/features/subscriptions/schedule";
import type { Transaction } from "@/features/transactions/types";
import { getCycleBalance, getCycleRange } from "./cycle";
import { CYCLES_PAGE_SIZE, MAX_CYCLES, getCyclePage, listCycles, type CycleSummary } from "./cycles";

let seq = 0;
const tx = (over: Partial<Transaction> = {}): Transaction => ({
  id: `t${++seq}`,
  type: "expense",
  incomeKind: null,
  amount: 10,
  categoryId: "cat-expense-food",
  date: "2026-11-05",
  note: "",
  createdAt: "2026-11-05T10:00:00.000Z",
  ...over,
});
const income = (over: Partial<Transaction> = {}): Transaction =>
  tx({ type: "income", incomeKind: "salary", categoryId: "cat-income-salary", ...over });

const TODAY = "2026-11-20";

describe("listCycles", () => {
  it("bez transakcji zwraca tylko bieżący cykl z samymi zerami", () => {
    expect(listCycles([], 1, TODAY)).toEqual([
      {
        range: { start: "2026-11-01", end: "2026-11-30" },
        opening: 0,
        income: 0,
        expense: 0,
        closing: 0,
        isCurrent: true,
      },
    ]);
  });

  it("zwraca cykle od najnowszego, z rollover między nimi", () => {
    const list = [
      income({ amount: 1000, date: "2026-09-10" }),
      tx({ amount: 300, date: "2026-10-05" }),
      income({ amount: 200, date: "2026-10-20" }),
      income({ amount: 100, date: "2026-11-03" }),
    ];
    const cycles = listCycles(list, 1, TODAY);

    expect(cycles.map((c) => c.range.start)).toEqual(["2026-11-01", "2026-10-01", "2026-09-01"]);
    expect(cycles.map((c) => [c.opening, c.income, c.expense, c.closing])).toEqual([
      [900, 100, 0, 1000],
      [1000, 200, 300, 900],
      [0, 1000, 0, 1000],
    ]);
  });

  it("tylko najnowszy cykl jest oznaczony jako bieżący", () => {
    const cycles = listCycles([income({ date: "2026-08-02" })], 1, TODAY);
    expect(cycles.map((c) => c.isCurrent)).toEqual([true, false, false, false]);
  });

  it("saldo na końcu cyklu = saldo na początku następnego (brak luk i dziur)", () => {
    const list = [
      income({ amount: 4000, date: "2026-03-28" }),
      tx({ amount: 1234.56, date: "2026-05-14" }),
      tx({ amount: 99.99, date: "2026-07-31" }),
      income({ amount: 250.5, date: "2026-09-15" }),
      tx({ amount: 80, date: "2026-11-19" }),
    ];
    for (const startDay of [1, 15, 29, 31]) {
      const cycles = listCycles(list, startDay, TODAY);
      for (let i = 0; i < cycles.length - 1; i += 1) {
        const newer = cycles[i];
        const older = cycles[i + 1];
        expect(newer.opening).toBe(older.closing);
        expect(addDaysIso(older.range.end, 1)).toBe(newer.range.start);
      }
    }
  });

  it("własny dzień cyklu (od 15.) i pierwsza operacja w środku cyklu", () => {
    const list = [income({ amount: 500, date: "2026-09-20" }), tx({ amount: 100, date: "2026-11-16" })];
    const cycles = listCycles(list, 15, TODAY);

    expect(cycles.map((c) => [c.range.start, c.range.end])).toEqual([
      ["2026-11-15", "2026-12-14"],
      ["2026-10-15", "2026-11-14"],
      ["2026-09-15", "2026-10-14"],
    ]);
    expect(cycles.map((c) => c.closing)).toEqual([400, 500, 500]);
  });

  it("dane bieżącego cyklu zgadzają się z getCycleBalance", () => {
    const list = [income({ amount: 700, date: "2026-10-02" }), tx({ amount: 45.1, date: "2026-11-08" })];
    const [current] = listCycles(list, 1, TODAY);
    const expected = getCycleBalance(list, getCycleRange(TODAY, 1));
    expect(current.opening).toBe(expected.opening);
    expect(current.income).toBe(expected.income);
    expect(current.expense).toBe(expected.expense);
    expect(current.closing).toBe(expected.balance);
  });

  it("operacje z przyszłych cykli są pomijane", () => {
    const [current] = listCycles([income({ amount: 999, date: "2027-02-01" })], 1, TODAY);
    expect(current.income).toBe(0);
    expect(current.closing).toBe(0);
  });

  it("bardzo stara operacja nie tworzy więcej niż MAX_CYCLES cykli", () => {
    const cycles = listCycles([income({ amount: 100, date: "1990-01-10" })], 1, TODAY);
    expect(cycles).toHaveLength(MAX_CYCLES);
    // Saldo z wcześniejszych cykli nadal trafia do salda otwarcia najstarszego z pokazanych.
    expect(cycles[cycles.length - 1].opening).toBe(100);
    expect(cycles[0].closing).toBe(100);
  });
});

describe("getCyclePage", () => {
  const cycles: CycleSummary[] = Array.from({ length: 14 }, (_, i) => ({
    range: { start: `2026-${String(14 - i).padStart(2, "0")}-01`, end: "x" },
    opening: 0,
    income: 0,
    expense: 0,
    closing: i,
    isCurrent: i === 0,
  }));

  it("pierwsza strona to najnowsze cykle; nie ma nowszych, są starsze", () => {
    const page = getCyclePage(cycles, 0);
    expect(page.items).toHaveLength(CYCLES_PAGE_SIZE);
    expect(page.items[0].closing).toBe(0);
    expect(page.pageCount).toBe(3);
    expect(page.hasNewer).toBe(false);
    expect(page.hasOlder).toBe(true);
  });

  it("środkowa strona ma oba kierunki, ostatnia — tylko nowsze", () => {
    const middle = getCyclePage(cycles, 1);
    expect(middle.items[0].closing).toBe(6);
    expect(middle.hasNewer).toBe(true);
    expect(middle.hasOlder).toBe(true);

    const last = getCyclePage(cycles, 2);
    expect(last.items).toHaveLength(2);
    expect(last.hasNewer).toBe(true);
    expect(last.hasOlder).toBe(false);
  });

  it("numer strony poza zakresem jest przycinany", () => {
    expect(getCyclePage(cycles, 99).page).toBe(2);
    expect(getCyclePage(cycles, -4).page).toBe(0);
    expect(getCyclePage(cycles, Number.NaN).page).toBe(0);
  });

  it("pusta lista = jedna pusta strona bez przycisków", () => {
    const page = getCyclePage([], 0);
    expect(page.items).toEqual([]);
    expect(page.pageCount).toBe(1);
    expect(page.hasNewer).toBe(false);
    expect(page.hasOlder).toBe(false);
  });

  it("własny rozmiar strony", () => {
    expect(getCyclePage(cycles, 0, 5).pageCount).toBe(3);
    expect(getCyclePage(cycles, 0, 14).hasOlder).toBe(false);
  });
});
