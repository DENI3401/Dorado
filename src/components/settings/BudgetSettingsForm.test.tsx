// @vitest-environment jsdom
/**
 * Formularz ustawień (F6) razem z alertem (F3): natychmiastowy alert po zmianie progu (README 3.4)
 * i zmiana dnia cyklu w trakcie miesiąca z potwierdzeniem i Undo (README 4.3.1, 4.2).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useAlertStore } from "@/features/alerts/store";
import { currentCycleMessage } from "@/features/settings/messages";
import { useSettingsStore } from "@/features/settings/store";
import { useTransactionsStore } from "@/features/transactions/store";
import type { Transaction } from "@/features/transactions/types";
import { BudgetSettingsForm } from "./BudgetSettingsForm";

const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const base: Transaction = {
  id: "inc",
  type: "income",
  incomeKind: "salary",
  amount: 1000,
  categoryId: "cat-income-salary",
  date: "2026-11-02",
  note: "",
  createdAt: "2026-11-02T08:00:00.000Z",
};
/** Listopad: wpływ 1000 (2.11), wydatek 700 (3.11) i 50 (16.11) → saldo cyklu od 1.: 250 zł. */
const transactions: Transaction[] = [
  base,
  { ...base, id: "rent", type: "expense", incomeKind: null, amount: 700, categoryId: "cat-expense-housing", date: "2026-11-03" },
  { ...base, id: "food", type: "expense", incomeKind: null, amount: 50, categoryId: "cat-expense-food", date: "2026-11-16" },
];

const text = (s: string) => s.replace(/\s/g, " ");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 20, 12, 0, 0));
  localStorage.clear();
  vi.clearAllMocks();
  useSettingsStore.getState().resetSettings(); // cykl od 1., próg 500 zł
  // Alert w tym cyklu już się pokazał (Trigger Once).
  useAlertStore.setState({ lowBalanceAlertTriggered: true, alertCycleStart: "2026-11-01" });
  useTransactionsStore.setState({ transactions });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderForm() {
  const user = userEvent.setup();
  render(<BudgetSettingsForm />);
  return {
    user,
    day: screen.getByLabelText<HTMLSelectElement>("Dzień początku cyklu"),
    threshold: screen.getByLabelText<HTMLInputElement>("Próg alertu"),
    save: screen.getByRole<HTMLButtonElement>("button", { name: "Zapisz" }),
  };
}

async function setThreshold(user: ReturnType<typeof userEvent.setup>, input: HTMLInputElement, value: string) {
  await user.clear(input);
  await user.type(input, value);
}

describe("BudgetSettingsForm — próg alertu (README 3.4)", () => {
  it("podniesienie progu ponad saldo: alert od razu po zapisie, mimo że w tym cyklu już był", async () => {
    const { user, threshold, save } = renderForm();
    await setThreshold(user, threshold, "1000");
    expect(screen.getByText("Saldo jest niższe niż próg — alert pojawi się od razu po zapisaniu.")).toBeTruthy();

    await user.click(save);

    expect(useSettingsStore.getState().lowBalanceThreshold).toBe(1000);
    expect(toast.success).toHaveBeenCalledWith("Zapisano ustawienia", expect.objectContaining({ duration: 8000 }));
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it("obniżenie progu poniżej salda: zapis bez alertu", async () => {
    const { user, threshold, save } = renderForm();
    await setThreshold(user, threshold, "100,50");
    expect(screen.getByText("Saldo jest powyżej progu — alert nie zadziała.")).toBeTruthy();
    await user.click(save);

    expect(useSettingsStore.getState().lowBalanceThreshold).toBe(100.5);
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it("próg 0 wyłącza alert", async () => {
    const { user, threshold, save } = renderForm();
    await setThreshold(user, threshold, "0");
    expect(screen.getByText("Alert jest wyłączony.")).toBeTruthy();
    await user.click(save);
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it("ujemny próg: komunikat przy polu i nic się nie zapisuje", async () => {
    const { user, threshold, save } = renderForm();
    await setThreshold(user, threshold, "-5");
    await user.click(save);

    expect((await screen.findByRole("alert")).textContent).toBe("Próg nie może być ujemny");
    expect(threshold.getAttribute("aria-invalid")).toBe("true");
    expect(useSettingsStore.getState().lowBalanceThreshold).toBe(500);
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe("BudgetSettingsForm — zmiana dnia cyklu w trakcie miesiąca (README 4.3.1)", () => {
  it("podgląd przelicza cykl i saldo otwarcia jeszcze przed zapisem", async () => {
    const { user, day } = renderForm();
    expect(screen.getByText(text(currentCycleMessage({ start: "2026-11-01", end: "2026-11-30" }, 0)))).toBeTruthy();

    await user.selectOptions(day, "15");
    // Od 15.: wpływ i czynsz z początku listopadu przechodzą do salda otwarcia (300 zł).
    expect(screen.getByText(text(currentCycleMessage({ start: "2026-11-15", end: "2026-12-14" }, 300)))).toBeTruthy();
    expect(useSettingsStore.getState().cycleStartDay).toBe(1);
  });

  it("wymaga potwierdzenia; „Anuluj” zostawia zapisane ustawienia i wpis w formularzu", async () => {
    const { user, day, save } = renderForm();
    await user.selectOptions(day, "15");
    await user.click(save);

    const dialog = await screen.findByRole("alertdialog", { name: "Zmienić początek cyklu?" });
    expect(within(dialog).getByText(/Nowy cykl: 15\.11–14\.12\. Historia transakcji się nie zmieni/)).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: "Anuluj" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(useSettingsStore.getState().cycleStartDay).toBe(1);
    expect(day.value).toBe("15");
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("„Zmień cykl” zapisuje, a „Cofnij” w toaście przywraca poprzednie ustawienia", async () => {
    const { user, day, save } = renderForm();
    await user.selectOptions(day, "15");
    await user.click(save);
    const dialog = await screen.findByRole("alertdialog", { name: "Zmienić początek cyklu?" });
    await user.click(within(dialog).getByRole("button", { name: "Zmień cykl" }));

    expect(useSettingsStore.getState().cycleStartDay).toBe(15);
    // Saldo się nie zmienia (250 zł < 500), ale nowy cykl to nowa ocena „Trigger Once” → alert.
    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(useAlertStore.getState().alertCycleStart).toBe("2026-11-15");

    const undo = toast.success.mock.calls[0][1].action.onClick as () => void;
    act(() => undo());
    expect(useSettingsStore.getState().cycleStartDay).toBe(1);
    expect(day.value).toBe("1");
    expect(toast).toHaveBeenCalledWith("Przywrócono poprzednie ustawienia");
  });
});

describe("BudgetSettingsForm — stan formularza", () => {
  it("„Zapisz” jest nieaktywny bez zmian, a „Odrzuć zmiany” wraca do zapisanych wartości", async () => {
    const { user, threshold, save } = renderForm();
    expect(save.disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Odrzuć zmiany" })).toBeNull();

    await setThreshold(user, threshold, "750");
    expect(save.disabled).toBe(false);
    await user.click(screen.getByRole("button", { name: "Odrzuć zmiany" }));

    expect(threshold.value).toBe("500");
    expect(save.disabled).toBe(true);
  });

  it("zmiana ustawień poza formularzem (import kopii, Undo) od razu pokazuje się w polach", () => {
    const { day, threshold } = renderForm();
    act(() => {
      useSettingsStore.getState().updateSettings({ cycleStartDay: 10, lowBalanceThreshold: 750.5 });
    });
    expect(day.value).toBe("10");
    expect(threshold.value).toBe("750,5");
  });
});
