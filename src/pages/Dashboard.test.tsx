// @vitest-environment jsdom
/**
 * Dashboard: przełącznik cykli steruje całą stroną (karty, wykresy, blok pod kartami),
 * przechodzi przez przełom roku i wraca do bieżącego cyklu.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { useSettingsStore } from "@/features/settings";
import type { Transaction } from "@/features/transactions/types";
import { formatPLN } from "@/features/transactions/utils/money";
import { useTransactionsStore } from "@/features/transactions/store";
import { makeSubscription, resetStores, seedSubscriptions } from "@/test/subscriptionFixtures";
import Dashboard from "./Dashboard";

vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), warning: vi.fn() }) }));

/** Recharts (ResponsiveContainer) potrzebuje ResizeObserver, którego jsdom nie ma. */
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const pln = (amount: number) => formatPLN(amount).replace(/\s/g, " ");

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
const income = (date: string, amount: number): Transaction => ({
  ...expense(date, amount, "cat-income-salary"),
  type: "income",
  incomeKind: "salary",
});

const TRANSACTIONS = [
  income("2026-11-10", 5200),
  expense("2026-11-03", 300),
  income("2026-12-03", 120),
  expense("2026-12-01", 260),
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0)); // 7 grudnia 2026, czas lokalny
  resetStores();
  useSettingsStore.setState({ cycleStartDay: 1 });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderPage(transactions: Transaction[] = TRANSACTIONS) {
  useTransactionsStore.setState({ transactions });
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>,
  );
  return { user };
}

const switcher = () => screen.getByRole("navigation", { name: "Wybór cyklu" });
/** Nazwa cyklu w przełączniku tak, jak słyszy ją czytnik ekranu (pełna nazwa + daty). */
const periodTitle = () => switcher().querySelector("p .sr-only")!;
/** Widoczne warianty nazwy: [skrócony (telefon), pełny]. */
const visibleTitles = () =>
  [...switcher().querySelectorAll('p [aria-hidden="true"]')].map((el) => el.textContent);
const prev = () => screen.getByRole("button", { name: "Poprzedni cykl" });
const next = () => screen.getByRole("button", { name: "Następny cykl" });
const backToCurrent = () => screen.queryByRole("button", { name: "Bieżący cykl" });

/** Wartość z paska Przychody / Wydatki / Saldo. */
function stat(label: "Przychody" | "Wydatki" | "Saldo") {
  const strip = screen.getByRole("region", { name: /^Podsumowanie cyklu / });
  return within(strip).getByText(label).nextElementSibling?.textContent?.replace(/\s/g, " ");
}

describe("Dashboard — przełącznik cykli", () => {
  it("domyślnie bieżący cykl: nazwa, daty, „Bieżący cykl:” i bez przycisku powrotu", () => {
    renderPage();
    expect(periodTitle().textContent).toBe("Grudzień 2026, 1 gru 2026 – 31 gru 2026");
    expect(screen.getByText("Bieżący cykl: 1 gru 2026 – 31 gru 2026")).toBeTruthy();
    expect(backToCurrent()).toBeNull();
    expect(screen.getByRole("heading", { name: "Bezpiecznie do wydania dziennie" })).toBeTruthy();
    expect(stat("Przychody")).toBe(pln(120));
    expect(stat("Wydatki")).toBe(pln(260));
    expect(stat("Saldo")).toBe(pln(4760));
  });

  it("przełom roku w obie strony i powrót przyciskiem „Bieżący cykl”", async () => {
    const { user } = renderPage();

    await user.click(next());
    expect(periodTitle().textContent).toBe("Styczeń 2027, 1 sty 2027 – 31 sty 2027");
    expect(screen.getByText("Przyszły cykl: 1 sty 2027 – 31 sty 2027")).toBeTruthy();
    expect(screen.queryByText(/^Bieżący cykl:/)).toBeNull();

    for (let i = 0; i < 13; i += 1) await user.click(prev());
    expect(periodTitle().textContent).toBe("Grudzień 2025, 1 gru 2025 – 31 gru 2025");
    expect(screen.getByText("Miniony cykl: 1 gru 2025 – 31 gru 2025")).toBeTruthy();

    await user.click(next());
    expect(periodTitle().textContent).toMatch(/^Styczeń 2026/);

    await user.click(backToCurrent()!);
    expect(periodTitle().textContent).toMatch(/^Grudzień 2026/);
    expect(screen.getByText("Bieżący cykl: 1 gru 2026 – 31 gru 2026")).toBeTruthy();
    expect(backToCurrent()).toBeNull();
    // Przycisk powrotu znika — fokus przechodzi na strzałkę, a nie ginie.
    expect(document.activeElement).toBe(prev());
  });

  it("luty: daty do 28 lutego", async () => {
    const { user } = renderPage();
    await user.click(next());
    await user.click(next());
    expect(periodTitle().textContent).toBe("Luty 2027, 1 lut 2027 – 28 lut 2027");
  });

  it("działa z klawiatury (Tab + Enter / spacja)", async () => {
    const { user } = renderPage();
    prev().focus();
    await user.keyboard("{Enter}");
    expect(periodTitle().textContent).toMatch(/^Listopad 2026/);
    await user.tab();
    expect(document.activeElement).toBe(next());
    await user.keyboard(" ");
    expect(periodTitle().textContent).toMatch(/^Grudzień 2026/);
  });

  it("miniony cykl: karty i podsumowanie z tymi samymi kwotami, bez limitu dziennego", async () => {
    const { user } = renderPage();
    await user.click(prev());

    expect(stat("Przychody")).toBe(pln(5200));
    expect(stat("Wydatki")).toBe(pln(300));
    expect(stat("Saldo")).toBe(pln(4900));

    const summary = screen.getByRole("region", { name: "Podsumowanie cyklu" });
    expect(within(summary).getByText("Różnica").nextElementSibling?.textContent?.replace(/\s/g, " ")).toBe(pln(4900));
    expect(within(summary).getByText("Przychody").nextElementSibling?.textContent?.replace(/\s/g, " ")).toBe(pln(5200));
    expect(within(summary).getByText("Wydatki").nextElementSibling?.textContent?.replace(/\s/g, " ")).toBe(pln(300));
    expect(screen.queryByText("Bezpiecznie do wydania dziennie")).toBeNull();
    expect(screen.queryByText("Do końca cyklu")).toBeNull();

    // Wykresy kategorii: suma „Razem” = karta.
    const incomeCard = screen.getByRole("region", { name: "Przychody wg kategorii" });
    expect(within(incomeCard).getByText("Razem").nextElementSibling?.textContent?.replace(/\s/g, " ")).toBe(pln(5200));
    const expenseCard = screen.getByRole("region", { name: "Wydatki wg kategorii" });
    expect(within(expenseCard).getByText("Razem").nextElementSibling?.textContent?.replace(/\s/g, " ")).toBe(pln(300));
  });

  it("przyszły cykl: tylko zaplanowane płatności subskrypcji, bez tworzenia transakcji", async () => {
    seedSubscriptions([makeSubscription({ name: "Netflix", amount: 43, startDate: "2026-09-05" })]);
    const { user } = renderPage();
    const before = useTransactionsStore.getState().transactions;

    await user.click(next());
    const planned = screen.getByRole("region", { name: "Zaplanowane płatności" });
    expect(within(planned).getByText(pln(43), { selector: "p" })).toBeTruthy();
    expect(within(planned).getByText("1 płatność subskrypcji w tym cyklu")).toBeTruthy();
    expect(within(planned).getByText("Netflix")).toBeTruthy();
    expect(screen.queryByText("Bezpiecznie do wydania dziennie")).toBeNull();
    expect(screen.queryByText(/\/ dzień/)).toBeNull();
    expect(screen.getByText(/Saldo uwzględnia tylko zapisane operacje/)).toBeTruthy();

    expect(useTransactionsStore.getState().transactions).toBe(before);
  });

  it("pusty okres: zera w przychodach i wydatkach, saldo z rolloverem, „Brak danych za ten okres”", async () => {
    const { user } = renderPage();
    await user.click(next());

    expect(stat("Przychody")).toBe(pln(0));
    expect(stat("Wydatki")).toBe(pln(0));
    expect(stat("Saldo")).toBe(pln(4760)); // wszystko zapisane przed styczniem
    expect(screen.getByRole("heading", { name: "Brak danych za ten okres" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Przychody i wydatki" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Przejdź do transakcji" })).toBeNull();
  });

  it("tylko wydatki: „Brak danych za ten okres” tylko w wykresie przychodów", () => {
    renderPage([expense("2026-12-02", 50)]);
    const incomeCard = screen.getByRole("region", { name: "Przychody wg kategorii" });
    const expenseCard = screen.getByRole("region", { name: "Wydatki wg kategorii" });
    expect(within(incomeCard).getByText("Brak danych za ten okres")).toBeTruthy();
    expect(within(expenseCard).queryByText("Brak danych za ten okres")).toBeNull();
    expect(screen.getByRole("region", { name: "Przychody i wydatki" })).toBeTruthy();
  });

  it("cykl od 16.: nazwa z obu miesięcy, sąsiednie cykle różne, daty pod nagłówkiem bez zmian", async () => {
    useSettingsStore.setState({ cycleStartDay: 16 });
    const { user } = renderPage();
    // 7 grudnia leży w cyklu 16 lis – 15 gru.
    expect(periodTitle().textContent).toBe("Listopad – Grudzień 2026, 16 lis 2026 – 15 gru 2026");
    expect(visibleTitles()).toEqual(["Lis – Gru 2026", "Listopad – Grudzień 2026"]);
    expect(screen.getByText("Bieżący cykl: 16 lis 2026 – 15 gru 2026")).toBeTruthy();

    await user.click(prev());
    await user.click(prev());
    expect(periodTitle().textContent).toBe("Wrzesień – Październik 2026, 16 wrz 2026 – 15 paź 2026");
    await user.click(next());
    expect(periodTitle().textContent).toBe("Październik – Listopad 2026, 16 paź 2026 – 15 lis 2026");

    await user.click(next());
    await user.click(next());
    expect(periodTitle().textContent).toBe("Grudzień 2026 – Styczeń 2027, 16 gru 2026 – 15 sty 2027");
    expect(visibleTitles()).toEqual(["Gru 2026 – Sty 2027", "Grudzień 2026 – Styczeń 2027"]);
    expect(screen.getByText("Przyszły cykl: 16 gru 2026 – 15 sty 2027")).toBeTruthy();
  });
});
