import { useMemo } from "react";
import { useSettingsStore } from "@/features/settings";
import { useTransactionsStore } from "@/features/transactions/store";
import { listCycles } from "../cycles";

/**
 * Cykle budżetowe do tabeli „Cykle” (najnowszy pierwszy). Przelicza się po zmianie transakcji,
 * dnia cyklu w ustawieniach albo daty (nowy dzień = być może nowy cykl).
 */
export function useCycles(todayIso: string) {
  const transactions = useTransactionsStore((s) => s.transactions);
  const cycleStartDay = useSettingsStore((s) => s.cycleStartDay);

  return useMemo(
    () => listCycles(transactions, cycleStartDay, todayIso),
    [transactions, cycleStartDay, todayIso],
  );
}
