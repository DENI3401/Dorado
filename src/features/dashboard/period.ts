/**
 * Dane Dashboardu dla wybranego cyklu (czysta logika, bez Reacta i bez magazynów).
 *
 * Cykl wybiera się przesunięciem względem bieżącego: 0 — bieżący, −1 — poprzedni, +1 — następny.
 * Dla bieżącego liczy się dokładnie to samo co wcześniej (Safe-to-Spend od dziś do końca cyklu).
 * Dla minionych — tylko podsumowanie; dla przyszłych — tylko znane płatności subskrypcji w cyklu.
 * Nic tu nie tworzy transakcji i nie prognozuje kwot.
 */
import { monthOf, sameMonth, type MonthRef } from "@/components/calendar/monthGrid";
import { formatDate } from "@/components/transactions/format";
import { getCycleBalance, getCycleRange, shiftCycleRange } from "@/features/budget-cycle/cycle";
import type { Category } from "@/features/categories/types";
import type { Subscription } from "@/features/subscriptions/types";
import { summarize } from "@/features/transactions/filters";
import type { Transaction } from "@/features/transactions/types";
import { aggregateByCategory, aggregateByDay, transactionsInRange, type DateRange } from "./aggregate";
import { calculateSafeToSpend, getUpcomingPayments, type UpcomingPayments } from "./safeToSpend";

export type PeriodKind = "past" | "current" | "future";

export function getPeriodKind(offset: number): PeriodKind {
  if (offset < 0) return "past";
  return offset > 0 ? "future" : "current";
}

const MONTH_NAME = {
  long: new Intl.DateTimeFormat("pl-PL", { month: "long" }),
  short: new Intl.DateTimeFormat("pl-PL", { month: "short" }),
};

function monthName({ year, month }: MonthRef, short: boolean): string {
  const name = MONTH_NAME[short ? "short" : "long"].format(new Date(year, month - 1, 1));
  return name.charAt(0).toLocaleUpperCase("pl-PL") + name.slice(1);
}

/**
 * Nazwa cyklu z miesięcy, przez które przechodzi (cykl obejmuje najwyżej dwa):
 * „Październik 2026”, „Październik – Listopad 2026”, „Grudzień 2026 – Styczeń 2027”.
 * Kolejne cykle zaczynają się w kolejnych miesiącach, więc sąsiednie nazwy nigdy się nie powtarzają.
 * `short` skraca miesiące w nazwach dwumiesięcznych („Paź – Lis 2026”) — na wąskie ekrany.
 */
export function formatCycleTitle({ start, end }: DateRange, { short = false } = {}): string {
  const first = monthOf(start);
  const last = monthOf(end);
  if (sameMonth(first, last)) return `${monthName(first, false)} ${first.year}`;
  if (first.year === last.year) return `${monthName(first, short)} – ${monthName(last, short)} ${first.year}`;
  return `${monthName(first, short)} ${first.year} – ${monthName(last, short)} ${last.year}`;
}

/** Dokładne daty cyklu: „1 gru 2026 – 31 gru 2026”. */
export function formatCycleDates({ start, end }: DateRange): string {
  return `${formatDate(start)} – ${formatDate(end)}`;
}

export interface DashboardInput {
  transactions: readonly Transaction[];
  subscriptions: readonly Subscription[];
  categories: readonly Category[];
  cycleStartDay: number;
  todayIso: string;
  /** Przesunięcie względem bieżącego cyklu (liczba całkowita). */
  offset?: number;
}

const NO_PAYMENTS: UpcomingPayments = { occurrences: [], total: 0 };

export function buildDashboard({
  transactions,
  subscriptions,
  categories,
  cycleStartDay,
  todayIso,
  offset = 0,
}: DashboardInput) {
  const kind = getPeriodKind(offset);
  const current = getCycleRange(todayIso, cycleStartDay);
  const cycle = kind === "current" ? current : shiftCycleRange(current, cycleStartDay, offset);

  const inCycle = transactionsInRange(transactions, cycle);
  const totals = summarize(inCycle);
  // Saldo z rolloverem dla każdego cyklu: wszystko sprzed początku + przychody − wydatki cyklu.
  const { opening, balance } = getCycleBalance(transactions, cycle);

  // Bieżący: nieopłacone płatności od dziś; przyszły: wszystkie znane płatności w cyklu;
  // miniony: płatności są już w historii transakcji, więc nic nie dodajemy.
  const upcoming =
    kind === "past"
      ? NO_PAYMENTS
      : getUpcomingPayments(subscriptions, transactions, kind === "current" ? todayIso : cycle.start, cycle.end);

  const expensesByCategory = aggregateByCategory(inCycle, cycle, categories, "expense");
  const incomeByCategory = aggregateByCategory(inCycle, cycle, categories, "income");

  return {
    kind,
    cycle,
    title: formatCycleTitle(cycle),
    shortTitle: formatCycleTitle(cycle, { short: true }),
    dates: formatCycleDates(cycle),
    totals,
    opening,
    balance,
    daily: aggregateByDay(inCycle, cycle),
    expensesByCategory,
    incomeByCategory,
    upcoming,
    safeToSpend:
      kind === "current"
        ? calculateSafeToSpend({ balance, upcomingTotal: upcoming.total, todayIso, cycleEndIso: cycle.end })
        : null,
    isEmpty: inCycle.length === 0,
  };
}

export type DashboardData = ReturnType<typeof buildDashboard>;
