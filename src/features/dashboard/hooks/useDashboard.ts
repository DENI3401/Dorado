import { useMemo } from "react";
import { useAllCategories } from "@/features/categories/hooks/useAllCategories";
import { useSettingsStore } from "@/features/settings";
import { useSubscriptionsStore } from "@/features/subscriptions/store";
import { useTransactionsStore } from "@/features/transactions/store";
import { buildDashboard } from "../period";

/**
 * Wszystkie dane Dashboardu dla wybranego cyklu (dzień startu z ustawień): `offset` 0 — bieżący,
 * ujemny — miniony, dodatni — przyszły. Przelicza się przy każdej zmianie transakcji, subskrypcji,
 * kategorii, ustawień albo daty (nowy dzień = być może nowy cykl). `balance` uwzględnia rollover;
 * `opening` to saldo otwarcia cyklu (np. do pokazania „zostało z poprzedniego cyklu”).
 */
export function useDashboard(todayIso: string, offset = 0) {
  const transactions = useTransactionsStore((s) => s.transactions);
  const subscriptions = useSubscriptionsStore((s) => s.subscriptions);
  const categories = useAllCategories();
  const cycleStartDay = useSettingsStore((s) => s.cycleStartDay);

  return useMemo(
    () => buildDashboard({ transactions, subscriptions, categories, cycleStartDay, todayIso, offset }),
    [transactions, subscriptions, categories, todayIso, cycleStartDay, offset],
  );
}
