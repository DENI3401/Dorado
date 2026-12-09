// @vitest-environment jsdom
/**
 * Alert niskiego salda w całości (README 3.4 i 4.3.3): hook z AppLayout + magazyny + localStorage.
 * Czysta logika ma osobne testy (features/alerts) — tu sprawdzamy, że elementy działają razem.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useAlertStore } from "@/features/alerts/store";
import { lowBalanceMessage } from "@/features/alerts/messages";
import { useSettingsStore } from "@/features/settings/store";
import { useTransactionsStore } from "@/features/transactions/store";
import type { Transaction } from "@/features/transactions/types";
import { useLowBalanceAlert } from "./useLowBalanceAlert";

const toast = vi.hoisted(() => ({ warning: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

/** Stary przychód i wydatek z listopada: wpływ 1000, wydatek 700 → saldo 300 < próg 500. */
const oldIncome: Transaction = {
  id: "inc-old",
  type: "income",
  incomeKind: "salary",
  amount: 1000,
  categoryId: "cat-income-salary",
  date: "2026-11-02",
  note: "",
  createdAt: "2026-11-02T08:00:00.000Z",
};
const oldExpense: Transaction = {
  ...oldIncome,
  id: "exp-old",
  type: "expense",
  incomeKind: null,
  amount: 700,
  categoryId: "cat-expense-housing",
  date: "2026-11-03",
};

const expense = (amount: number, date = "2026-11-20") =>
  useTransactionsStore.getState().addTransaction({ type: "expense", amount, categoryId: "cat-expense-food", date, note: "" });
const income = (amount: number, date = "2026-11-20") =>
  useTransactionsStore
    .getState()
    .addTransaction({ type: "income", incomeKind: "bonus", amount, categoryId: "cat-income-bonus", date, note: "" });

function setDay(year: number, monthIndex: number, day: number) {
  vi.setSystemTime(new Date(year, monthIndex, day, 12, 0, 0));
}

/** Użytkownik wraca do karty (np. następnego dnia). */
function returnToTab() {
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  setDay(2026, 10, 20);
  localStorage.clear();
  vi.clearAllMocks();
  useSettingsStore.getState().resetSettings(); // cykl od 1., próg 500 zł
  useAlertStore.setState({
    lowBalanceAlertTriggered: false,
    alertCycleStart: null,
    history: [],
  });
  useTransactionsStore.setState({ transactions: [oldIncome, oldExpense] });
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useLowBalanceAlert — Trigger Once", () => {
  it("przy starcie z saldem poniżej progu pokazuje jeden alert z kwotami", () => {
    renderHook(() => useLowBalanceAlert());
    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(toast.warning).toHaveBeenCalledWith(lowBalanceMessage(700, 300), {
      id: "low-balance",
      duration: 10_000,
    });
    expect(useAlertStore.getState()).toMatchObject({
      lowBalanceAlertTriggered: true,
      alertCycleStart: "2026-11-01",
    });
  });

  it("kolejne wydatki w tym samym cyklu nie powtarzają alertu", () => {
    renderHook(() => useLowBalanceAlert());
    act(() => {
      expense(50);
      expense(20);
    });
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it("saldo powyżej progu: brak alertu, a pierwszy wydatek, który zejdzie poniżej, go uruchamia", () => {
    useTransactionsStore.setState({ transactions: [oldIncome] }); // saldo 1000
    renderHook(() => useLowBalanceAlert());
    expect(toast.warning).not.toHaveBeenCalled();

    act(() => {
      expense(400); // 600 — nadal powyżej
    });
    expect(toast.warning).not.toHaveBeenCalled();

    act(() => {
      expense(150); // 450 < 500
    });
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it("saldo równe progowi to jeszcze nie alert", () => {
    useTransactionsStore.setState({ transactions: [oldIncome] });
    renderHook(() => useLowBalanceAlert());
    act(() => {
      expense(500); // dokładnie 500
    });
    expect(toast.warning).not.toHaveBeenCalled();
  });
});

describe("useLowBalanceAlert — reset flagi", () => {
  it("nowy przychód zeruje flagę: gdy saldo nadal jest poniżej progu, alert wraca", () => {
    renderHook(() => useLowBalanceAlert());
    act(() => {
      income(100); // saldo 400
    });
    expect(toast.warning).toHaveBeenCalledTimes(2);
    expect(toast.warning).toHaveBeenLastCalledWith(lowBalanceMessage(700, 400), expect.anything());
  });

  it("przychód podnoszący saldo ponad próg: flaga wyzerowana, a kolejny spadek znów alarmuje", () => {
    renderHook(() => useLowBalanceAlert());
    act(() => {
      income(1000); // saldo 1300
    });
    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(useAlertStore.getState().lowBalanceAlertTriggered).toBe(false);

    act(() => {
      expense(900); // saldo 400
    });
    expect(toast.warning).toHaveBeenCalledTimes(2);
  });

  it("cofnięcie usunięcia starego przychodu (Undo) nie jest nowym wpływem", () => {
    renderHook(() => useLowBalanceAlert());
    act(() => {
      useTransactionsStore.getState().removeTransaction(oldIncome.id); // saldo −700 (flaga już jest)
      useTransactionsStore.getState().restoreTransaction(oldIncome);
    });
    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(useAlertStore.getState().lowBalanceAlertTriggered).toBe(true);
  });

  it("nowy cykl (powrót do karty 1 grudnia): saldo z rollover nadal niskie → alert dla nowego cyklu", () => {
    renderHook(() => useLowBalanceAlert());
    setDay(2026, 11, 1);
    returnToTab();
    expect(toast.warning).toHaveBeenCalledTimes(2);
    // W grudniu nic jeszcze nie wydano; saldo 300 to przeniesienie z listopada.
    expect(toast.warning).toHaveBeenLastCalledWith(lowBalanceMessage(0, 300), expect.anything());
    expect(useAlertStore.getState().alertCycleStart).toBe("2026-12-01");
  });

  it("powrót do karty tego samego dnia niczego nie powtarza", () => {
    renderHook(() => useLowBalanceAlert());
    returnToTab();
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });
});

describe("useLowBalanceAlert — flaga w localStorage (README 4.3.3)", () => {
  it("po odświeżeniu strony w tym samym cyklu alert nie wyskakuje drugi raz", async () => {
    const first = renderHook(() => useLowBalanceAlert());
    expect(toast.warning).toHaveBeenCalledTimes(1);
    const saved = localStorage.getItem("dorado-alerts");
    const parsedState = JSON.parse(saved ?? "{}").state;
    expect(parsedState).toMatchObject({
      lowBalanceAlertTriggered: true,
      alertCycleStart: "2026-11-01",
    });
    expect(parsedState.history).toHaveLength(1);
    expect(parsedState.history[0]).toMatchObject({
      balance: 300,
      threshold: 500,
      cycleStart: "2026-11-01",
      read: false,
    });
    first.unmount();

    // „Odświeżenie”: pamięć wraca do wartości domyślnych, a stan wczytuje się z localStorage.
    useAlertStore.setState({
      lowBalanceAlertTriggered: false,
      alertCycleStart: null,
      history: [],
    });
    localStorage.setItem("dorado-alerts", saved!);
    await act(() => useAlertStore.persist.rehydrate());

    renderHook(() => useLowBalanceAlert());
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it("po odświeżeniu w nowym cyklu zapisana flaga nie blokuje alertu", async () => {
    renderHook(() => useLowBalanceAlert()).unmount();
    const saved = localStorage.getItem("dorado-alerts")!;

    setDay(2026, 11, 5);
    localStorage.setItem("dorado-alerts", saved);
    await act(() => useAlertStore.persist.rehydrate());
    renderHook(() => useLowBalanceAlert());
    expect(toast.warning).toHaveBeenCalledTimes(2);
  });

  it("po odpięciu (unmount) zmiany danych nie wywołują alertu", () => {
    useTransactionsStore.setState({ transactions: [oldIncome] });
    renderHook(() => useLowBalanceAlert()).unmount();
    act(() => {
      expense(900);
    });
    expect(toast.warning).not.toHaveBeenCalled();
  });
});