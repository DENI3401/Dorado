/**
 * Lista cykli budżetowych do tabeli „Cykle”: dla każdego cyklu saldo na początku (rollover),
 * przychody, wydatki i saldo na końcu. Czysta logika — bez Reacta i bez magazynów.
 */
import type { DateRange } from "@/features/dashboard/aggregate";
import type { Transaction } from "@/features/transactions/types";
import { getCycleBalance, getCycleRange, getPreviousCycleRange } from "./cycle";

/** Najwyżej tyle ostatnich cykli (20 lat) — chroni przed bardzo starymi, błędnymi datami. */
export const MAX_CYCLES = 240;

/** Ile cykli pokazuje jedna strona tabeli. */
export const CYCLES_PAGE_SIZE = 6;

export interface CycleSummary {
  range: DateRange;
  /** Saldo na początku cyklu (nadwyżka lub niedobór z wcześniejszych okresów). */
  opening: number;
  income: number;
  expense: number;
  /** Saldo na końcu cyklu = opening + income − expense. */
  closing: number;
  /** true tylko dla cyklu, w którym leży „dzisiaj”. */
  isCurrent: boolean;
}

/**
 * Cykle od bieżącego wstecz do tego, który zawiera najstarszą operację (najnowszy pierwszy).
 * Bez żadnych operacji zwraca sam bieżący cykl. Operacje z przyszłych cykli są pomijane.
 */
export function listCycles(
  transactions: readonly Transaction[],
  startDay: number,
  todayIso: string,
): CycleSummary[] {
  const current = getCycleRange(todayIso, startDay);
  let oldestDate = current.start;
  for (const t of transactions) {
    if (t.date < oldestDate) oldestDate = t.date;
  }

  const cycles: CycleSummary[] = [];
  let range = current;
  for (let i = 0; i < MAX_CYCLES; i += 1) {
    const { opening, income, expense, balance } = getCycleBalance(transactions, range);
    cycles.push({
      range,
      opening,
      income,
      expense,
      closing: balance,
      isCurrent: i === 0,
    });
    if (range.start <= oldestDate) break;
    range = getPreviousCycleRange(range, startDay);
  }
  return cycles;
}

export interface CyclePage {
  items: CycleSummary[];
  /** Numer strony od 0 (0 = najnowsze cykle), po przycięciu do poprawnego zakresu. */
  page: number;
  pageCount: number;
  /** Są jeszcze starsze cykle (przycisk „Poprzedni”). */
  hasOlder: boolean;
  /** Są nowsze cykle (przycisk „Następny”). */
  hasNewer: boolean;
}

/** Wycina jedną stronę z listy cykli (najnowszy pierwszy). Zbyt duży lub ujemny numer jest przycinany. */
export function getCyclePage(
  cycles: readonly CycleSummary[],
  page: number,
  pageSize: number = CYCLES_PAGE_SIZE,
): CyclePage {
  const pageCount = Math.max(1, Math.ceil(cycles.length / pageSize));
  const safe = Math.min(Math.max(0, Math.trunc(Number.isFinite(page) ? page : 0)), pageCount - 1);
  return {
    items: cycles.slice(safe * pageSize, safe * pageSize + pageSize),
    page: safe,
    pageCount,
    hasOlder: safe < pageCount - 1,
    hasNewer: safe > 0,
  };
}
