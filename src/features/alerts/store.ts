import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MAX_ALERT_HISTORY, type AlertEntry } from "./types";

export type NewAlertEntry = Pick<AlertEntry, "cycleStart" | "balance" | "threshold"> & {
  /** Domyślnie „teraz”; do testów. */
  createdAt?: string;
};

interface AlertState {
  /** Czy alert niskiego salda został już pokazany w cyklu `alertCycleStart` (README 4.3.3). */
  lowBalanceAlertTriggered: boolean;
  /**
   * Początek cyklu (YYYY-MM-DD), w którym alert zadziałał. Flaga jest aktywna tylko wtedy, gdy
   * `alertCycleStart` równa się początkowi bieżącego cyklu — nowy cykl (także po zmianie dnia
   * cyklu) „resetuje” flagę sam, bez timerów.
   */
  alertCycleStart: string | null;
  /** Historia pokazanych ostrzeżeń, najnowsze pierwsze (centrum powiadomień, ikona dzwonka). */
  history: AlertEntry[];
  markLowBalanceTriggered: (cycleStart: string) => void;
  resetLowBalanceFlag: () => void;
  /** Dopisuje ostrzeżenie do historii jako nieprzeczytane i zwraca je. */
  addAlertEntry: (entry: NewAlertEntry) => AlertEntry;
  /** Oznacza wszystkie ostrzeżenia jako przeczytane (zeruje licznik przy dzwonku). */
  markAllRead: () => void;
  /** Usuwa całą historię ostrzeżeń (przycisk „Wyczyść”). Flaga Trigger Once zostaje bez zmian. */
  clearHistory: () => void;
}

export const useAlertStore = create<AlertState>()(
  persist(
    (set) => ({
      lowBalanceAlertTriggered: false,
      alertCycleStart: null,
      history: [],

      markLowBalanceTriggered: (cycleStart) =>
        set({ lowBalanceAlertTriggered: true, alertCycleStart: cycleStart }),

      resetLowBalanceFlag: () => set({ lowBalanceAlertTriggered: false, alertCycleStart: null }),

      addAlertEntry: (entry) => {
        const created: AlertEntry = {
          id: crypto.randomUUID(),
          createdAt: entry.createdAt ?? new Date().toISOString(),
          cycleStart: entry.cycleStart,
          balance: entry.balance,
          threshold: entry.threshold,
          read: false,
        };
        set((s) => ({ history: [created, ...s.history].slice(0, MAX_ALERT_HISTORY) }));
        return created;
      },

      markAllRead: () =>
        set((s) =>
          // Ten sam obiekt, gdy nic się nie zmienia — bez zbędnych renderów.
          s.history.every((e) => e.read) ? s : { history: s.history.map((e) => ({ ...e, read: true })) },
        ),

      clearHistory: () => set({ history: [] }),
    }),
    {
      name: "dorado-alerts",
      version: 1,
      partialize: (s) => ({
        lowBalanceAlertTriggered: s.lowBalanceAlertTriggered,
        alertCycleStart: s.alertCycleStart,
        history: s.history,
      }),
    },
  ),
);
