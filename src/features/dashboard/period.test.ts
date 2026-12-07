import { describe, expect, it } from "vitest";
import { getCycleBalance, getCycleRange, shiftCycleRange } from "@/features/budget-cycle/cycle";
import { DEFAULT_CATEGORIES } from "@/features/categories/defaultCategories";
import type { Subscription } from "@/features/subscriptions/types";
import { summarize } from "@/features/transactions/filters";
import type { Transaction } from "@/features/transactions/types";
import { roundMoney } from "@/features/transactions/utils/money";
import { aggregateByCategory, aggregateByDay, transactionsInRange } from "./aggregate";
import { buildDashboard, formatCycleDates, formatCycleTitle, getPeriodKind, type DashboardInput } from "./period";
import { calculateSafeToSpend, getUpcomingPayments } from "./safeToSpend";

const TODAY = "2026-12-07";

let seq = 0;
const expense = (date: string, amount: number, categoryId = "cat-expense-food"): Transaction => ({
  id: `t${++seq}`,
  type: "expense",
  incomeKind: null,
  amount,
  categoryId,
  date,
  note: "",
  createdAt: `${date}T10:00:00.000Z`,
});
const income = (date: string, amount: number, categoryId = "cat-income-salary"): Transaction => ({
  ...expense(date, amount, categoryId),
  type: "income",
  incomeKind: "salary",
});

const netflix: Subscription = {
  id: "s-netflix",
  name: "Netflix",
  amount: 43,
  categoryId: "cat-expense-subscriptions",
  period: "monthly",
  startDate: "2026-09-05",
  endDate: null,
  isActive: true,
  note: "",
  createdAt: "2026-09-01T10:00:00.000Z",
};
const spotify: Subscription = { ...netflix, id: "s-spotify", name: "Spotify", amount: 23.99, startDate: "2026-10-20" };

const TRANSACTIONS: Transaction[] = [
  income("2026-10-10", 3000),
  expense("2026-10-15", 410.5),
  income("2026-11-10", 5200),
  expense("2026-11-03", 120.4, "cat-expense-transport"),
  expense("2026-11-27", 142.37),
  { ...expense("2026-11-05", 43, "cat-expense-subscriptions"), subscriptionId: "s-netflix" },
  income("2026-12-03", 120, "cat-income-other"),
  expense("2026-12-01", 260),
  expense("2026-12-06", 0.1),
  expense("2026-12-06", 0.2),
];

const input = (over: Partial<DashboardInput> = {}): DashboardInput => ({
  transactions: TRANSACTIONS,
  subscriptions: [netflix, spotify],
  categories: DEFAULT_CATEGORIES,
  cycleStartDay: 1,
  todayIso: TODAY,
  ...over,
});

const sum = (values: number[]) => roundMoney(values.reduce((a, b) => a + b, 0));

describe("getPeriodKind", () => {
  it("0 — bieżący, ujemne — miniony, dodatnie — przyszły", () => {
    expect(getPeriodKind(0)).toBe("current");
    expect(getPeriodKind(-3)).toBe("past");
    expect(getPeriodKind(2)).toBe("future");
  });
});

describe("formatCycleTitle / formatCycleDates", () => {
  it("dzień startu 1.: cykl w jednym miesiącu — „Październik 2026”, daty bez zmian", () => {
    const range = getCycleRange("2026-10-15", 1);
    expect(formatCycleTitle(range)).toBe("Październik 2026");
    expect(formatCycleTitle(range, { short: true })).toBe("Październik 2026");
    expect(formatCycleDates(range)).toBe("1 paź 2026 – 31 paź 2026");
    expect(formatCycleTitle(getCycleRange("2026-12-07", 1))).toBe("Grudzień 2026");
  });

  it("dzień startu 16.: dwa miesiące jednego roku, sąsiednie cykle mają różne nazwy", () => {
    const sep = getCycleRange("2026-10-01", 16); // 16 wrz – 15 paź
    const oct = shiftCycleRange(sep, 16, 1); // 16 paź – 15 lis
    expect(formatCycleDates(sep)).toBe("16 wrz 2026 – 15 paź 2026");
    expect(formatCycleTitle(sep)).toBe("Wrzesień – Październik 2026");
    expect(formatCycleTitle(oct)).toBe("Październik – Listopad 2026");
    expect(formatCycleTitle(oct, { short: true })).toBe("Paź – Lis 2026");
  });

  it("dzień startu 31.: w krótkich miesiącach start przycięty, nazwa z obu miesięcy", () => {
    const jan = getCycleRange("2027-02-10", 31); // 31 sty – 27 lut
    expect(formatCycleTitle(jan)).toBe("Styczeń – Luty 2027");
    const feb = shiftCycleRange(jan, 31, 1); // 28 lut – 30 mar
    expect(formatCycleDates(feb)).toBe("28 lut 2027 – 30 mar 2027");
    expect(formatCycleTitle(feb)).toBe("Luty – Marzec 2027");
    expect(formatCycleTitle(shiftCycleRange(jan, 31, 1 + 12))).toBe("Luty – Marzec 2028"); // 29 lut 2028 – 30 mar
  });

  it("przełom roku: oba lata w nazwie", () => {
    expect(formatCycleTitle(getCycleRange("2026-12-20", 16))).toBe("Grudzień 2026 – Styczeń 2027");
    expect(formatCycleTitle(getCycleRange("2026-12-31", 31))).toBe("Grudzień 2026 – Styczeń 2027");
    expect(formatCycleTitle(getCycleRange("2026-12-20", 16), { short: true })).toBe("Gru 2026 – Sty 2027");
    // Od 1.: grudzień i styczeń to osobne cykle.
    const dec = getCycleRange("2026-12-07", 1);
    expect(formatCycleTitle(dec)).toBe("Grudzień 2026");
    expect(formatCycleTitle(shiftCycleRange(dec, 1, 1))).toBe("Styczeń 2027");
  });

  it("sąsiednie cykle nigdy nie mają tej samej nazwy (każdy dzień startu, 2025–2029)", () => {
    const duplicates: string[] = [];
    for (let startDay = 1; startDay <= 31; startDay += 1) {
      const base = getCycleRange("2025-01-15", startDay);
      for (let delta = 0; delta < 60; delta += 1) {
        const a = shiftCycleRange(base, startDay, delta);
        const b = shiftCycleRange(base, startDay, delta + 1);
        for (const short of [false, true]) {
          if (formatCycleTitle(a, { short }) === formatCycleTitle(b, { short })) {
            duplicates.push(`${startDay}: ${a.start} / ${b.start} (${formatCycleTitle(a, { short })})`);
          }
        }
      }
    }
    expect(duplicates).toEqual([]);
  });
});

describe("buildDashboard — bieżący cykl", () => {
  it("liczy dokładnie to samo co dotychczasowy Dashboard", () => {
    const data = buildDashboard(input());
    const cycle = getCycleRange(TODAY, 1);
    const inCycle = transactionsInRange(TRANSACTIONS, cycle);
    const { opening, balance } = getCycleBalance(TRANSACTIONS, cycle);
    const upcoming = getUpcomingPayments([netflix, spotify], TRANSACTIONS, TODAY, cycle.end);

    expect(data.kind).toBe("current");
    expect(data.cycle).toEqual(cycle);
    expect(data.totals).toEqual(summarize(inCycle));
    expect(data.opening).toBe(opening);
    expect(data.balance).toBe(balance);
    expect(data.daily).toEqual(aggregateByDay(inCycle, cycle));
    expect(data.expensesByCategory).toEqual(aggregateByCategory(inCycle, cycle, DEFAULT_CATEGORIES, "expense"));
    expect(data.incomeByCategory).toEqual(aggregateByCategory(inCycle, cycle, DEFAULT_CATEGORIES, "income"));
    expect(data.upcoming).toEqual(upcoming);
    expect(data.safeToSpend).toEqual(
      calculateSafeToSpend({ balance, upcomingTotal: upcoming.total, todayIso: TODAY, cycleEndIso: cycle.end }),
    );
    expect(data.isEmpty).toBe(false);
  });

  it("offset 0 to zawsze cykl z dzisiejszą datą (także po zmianie dnia)", () => {
    expect(buildDashboard(input({ todayIso: "2027-01-01" })).cycle).toEqual({ start: "2027-01-01", end: "2027-01-31" });
  });
});

describe("buildDashboard — przełączanie cykli", () => {
  it("przełom roku: +1 to styczeń 2027, −12 to grudzień 2025", () => {
    const next = buildDashboard(input({ offset: 1 }));
    expect(next.cycle).toEqual({ start: "2027-01-01", end: "2027-01-31" });
    expect(next.title).toBe("Styczeń 2027");
    expect(next.daily).toHaveLength(31);

    const yearAgo = buildDashboard(input({ offset: -12 }));
    expect(yearAgo.cycle).toEqual({ start: "2025-12-01", end: "2025-12-31" });
    expect(yearAgo.title).toBe("Grudzień 2025");
  });

  it("luty: wykres ma 28 dni (29 w roku przestępnym)", () => {
    const feb = buildDashboard(input({ offset: 2 }));
    expect(feb.title).toBe("Luty 2027");
    expect(feb.daily).toHaveLength(28);
    expect(feb.daily.at(-1)?.date).toBe("2027-02-28");
    expect(buildDashboard(input({ offset: 14 })).daily).toHaveLength(29);
  });

  it("powrót do bieżącego (offset 0) daje te same dane co na starcie", () => {
    expect(buildDashboard(input({ offset: 0 }))).toEqual(buildDashboard(input()));
  });

  it("miniony cykl: bez Safe-to-Spend i bez nadchodzących płatności", () => {
    const nov = buildDashboard(input({ offset: -1 }));
    expect(nov.kind).toBe("past");
    expect(nov.title).toBe("Listopad 2026");
    expect(nov.safeToSpend).toBeNull();
    expect(nov.upcoming).toEqual({ occurrences: [], total: 0 });
    expect(nov.totals).toEqual({ income: 5200, expense: 305.77, balance: 4894.23 });
  });

  it("przyszły cykl: tylko płatności subskrypcji w tym cyklu, bez limitu dziennego", () => {
    const jan = buildDashboard(input({ offset: 1 }));
    expect(jan.kind).toBe("future");
    expect(jan.safeToSpend).toBeNull();
    expect(jan.upcoming.occurrences.map((o) => [o.date, o.subscription.name])).toEqual([
      ["2027-01-05", "Netflix"],
      ["2027-01-20", "Spotify"],
    ]);
    expect(jan.upcoming.total).toBe(66.99);
    // Płatności nie trafiają do sum ani wykresów — to nie są transakcje.
    expect(jan.totals).toEqual({ income: 0, expense: 0, balance: 0 });
    expect(jan.isEmpty).toBe(true);
  });

  it("przegląd przyszłych i minionych cykli nie zmienia ani nie tworzy transakcji", () => {
    const transactions = Object.freeze([...TRANSACTIONS]) as readonly Transaction[];
    const snapshot = structuredClone(transactions);
    for (let offset = -14; offset <= 14; offset += 1) buildDashboard(input({ transactions, offset }));
    expect(transactions).toEqual(snapshot);
  });
});

describe("buildDashboard — pusty okres", () => {
  it("przychody i wydatki 0, wykresy puste, a saldo z przeniesionym rolloverem", () => {
    const old = buildDashboard(input({ offset: -6 })); // czerwiec 2026 — przed pierwszą operacją
    expect(old.isEmpty).toBe(true);
    expect(old.totals).toEqual({ income: 0, expense: 0, balance: 0 });
    expect(old.balance).toBe(0);
    expect(old.expensesByCategory).toEqual([]);
    expect(old.incomeByCategory).toEqual([]);
    expect(old.daily.every((d) => d.income === 0 && d.expense === 0)).toBe(true);

    // Przyszły pusty cykl: saldo = wszystko zapisane przed jego początkiem.
    const future = buildDashboard(input({ offset: 3 }));
    expect(future.isEmpty).toBe(true);
    expect(future.totals.income).toBe(0);
    expect(future.totals.expense).toBe(0);
    expect(future.opening).toBe(roundMoney(summarize(TRANSACTIONS).balance));
    expect(future.balance).toBe(future.opening);
    expect(future.balance).toBe(7343.43); // 8320 przychodów − 976,57 wydatków
  });

  it("pusty cykl między dwoma niepustymi: saldo = saldo końca poprzedniego", () => {
    const transactions = [income("2026-08-10", 1000), expense("2026-10-03", 200)];
    const sep = buildDashboard(input({ transactions, offset: -3 }));
    expect(sep.cycle.start).toBe("2026-09-01");
    expect(sep.isEmpty).toBe(true);
    expect(sep.totals).toEqual({ income: 0, expense: 0, balance: 0 });
    expect(sep.balance).toBe(1000);
    expect(buildDashboard(input({ transactions, offset: -4 })).balance).toBe(1000);
    expect(buildDashboard(input({ transactions, offset: -2 })).balance).toBe(800);
  });
});

describe("buildDashboard — sumy zgodne we wszystkich blokach", () => {
  it("karty, wykres dzienny, wykresy kategorii, podsumowanie i saldo dla każdego cyklu", () => {
    for (const cycleStartDay of [1, 15, 31]) {
      for (let offset = -4; offset <= 2; offset += 1) {
        const d = buildDashboard(input({ cycleStartDay, offset }));
        const label = `start ${cycleStartDay}, offset ${offset}`;

        expect(sum(d.daily.map((p) => p.income)), label).toBe(d.totals.income);
        expect(sum(d.daily.map((p) => p.expense)), label).toBe(d.totals.expense);
        expect(sum(d.incomeByCategory.map((s) => s.amount)), label).toBe(d.totals.income);
        expect(sum(d.expensesByCategory.map((s) => s.amount)), label).toBe(d.totals.expense);
        expect(d.totals.balance, label).toBe(roundMoney(d.totals.income - d.totals.expense));
        expect(d.balance, label).toBe(roundMoney(d.opening + d.totals.income - d.totals.expense));

        for (const slices of [d.incomeByCategory, d.expensesByCategory]) {
          if (slices.length > 0) expect(sum(slices.map((s) => s.share)), label).toBeCloseTo(1, 9);
        }
        // Saldo końca cyklu = saldo otwarcia następnego.
        expect(buildDashboard(input({ cycleStartDay, offset: offset + 1 })).opening, label).toBe(d.balance);
      }
    }
  });
});
