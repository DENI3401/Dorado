// @vitest-environment jsdom
/**
 * Zakładka Transakcje: puste stany (README 4.3.3), potwierdzenie i Undo przy usuwaniu (README 4.2)
 * oraz formularz wydatku bez systemowej kategorii „Subskrypcje”.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useTransactionsStore } from "@/features/transactions/store";
import type { Transaction } from "@/features/transactions/types";
import { formatPLN } from "@/features/transactions/utils/money";
import { resetStores } from "@/test/subscriptionFixtures";
import Transactions from "./Transactions";

const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const pln = (amount: number) => formatPLN(amount).replace(/\s/g, " ");

const salary: Transaction = {
  id: "t-salary",
  type: "income",
  incomeKind: "salary",
  amount: 5200,
  categoryId: "cat-income-salary",
  date: "2026-11-10",
  note: "Pensja",
  createdAt: "2026-11-10T08:00:00.000Z",
};
const groceries: Transaction = {
  ...salary,
  id: "t-food",
  type: "expense",
  incomeKind: null,
  amount: 142.37,
  categoryId: "cat-expense-food",
  date: "2026-11-27",
  note: "Zakupy — Biedronka",
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 28, 12, 0, 0));
  resetStores();
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderPage(transactions: Transaction[] = [salary, groceries]) {
  useTransactionsStore.setState({ transactions });
  const user = userEvent.setup();
  render(<Transactions />);
  return { user };
}

const rows = () => within(screen.getByRole("region", { name: "Lista operacji" })).getAllByRole("listitem");

describe("Transakcje — puste stany", () => {
  it("bez operacji: zaproszenie, a przycisk otwiera formularz wydatku", async () => {
    const { user } = renderPage([]);
    expect(screen.getByRole("heading", { name: "Nie masz jeszcze żadnych operacji" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Podsumowanie" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Dodaj pierwszą operację" }));
    expect(await screen.findByRole("dialog", { name: "Nowy wydatek" })).toBeTruthy();
  });

  it("filtr bez wyników: osobny komunikat i „Wyczyść filtry” przywraca listę", async () => {
    const { user } = renderPage();
    await user.type(screen.getByLabelText("Szukaj operacji"), "nie ma takiej operacji");

    expect(screen.getByRole("heading", { name: "Nic nie znaleziono" })).toBeTruthy();
    expect(screen.getByText("Podsumowanie obejmuje tylko operacje spełniające filtry.")).toBeTruthy();

    const clear = screen.getAllByRole("button", { name: /Wyczyść filtry/ });
    await user.click(clear[clear.length - 1]);
    expect(rows()).toHaveLength(2);
  });
});

describe("Transakcje — lista i podsumowanie", () => {
  it("pokazuje operacje od najnowszej i sumy", () => {
    renderPage();
    expect(rows().map((r) => within(r).getByText(/^(Jedzenie|Wynagrodzenie)$/).textContent)).toEqual([
      "Jedzenie",
      "Wynagrodzenie",
    ]);
    const summary = within(screen.getByRole("region", { name: "Podsumowanie" }));
    expect(summary.getByText(pln(5200))).toBeTruthy();
    expect(summary.getByText(pln(142.37))).toBeTruthy();
    expect(summary.getByText(pln(5057.63))).toBeTruthy();
  });

  it("wyszukiwanie działa bez polskich znaków", async () => {
    const { user } = renderPage();
    await user.type(screen.getByLabelText("Szukaj operacji"), "biedronka");
    expect(rows()).toHaveLength(1);
  });
});

describe("Transakcje — usuwanie z potwierdzeniem i Undo (README 4.2)", () => {
  it("usuwa po potwierdzeniu, a „Cofnij” przywraca operację", async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: `Usuń operację: Jedzenie ${formatPLN(142.37)}` }));

    const confirm = await screen.findByRole("alertdialog", { name: "Usunąć operację?" });
    expect(within(confirm).getByText(/usunąć wydatek .* z dnia/)).toBeTruthy();
    await user.click(within(confirm).getByRole("button", { name: "Usuń" }));

    expect(useTransactionsStore.getState().transactions.map((t) => t.id)).toEqual(["t-salary"]);
    expect(toast).toHaveBeenCalledWith(`Usunięto wydatek ${formatPLN(142.37)}`, {
      duration: 8000,
      action: { label: "Cofnij", onClick: expect.any(Function) },
    });

    act(() => (toast.mock.calls[0][1].action.onClick as () => void)());
    expect(rows()).toHaveLength(2);
  });

  it("„Anuluj” niczego nie usuwa", async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: `Usuń operację: Wynagrodzenie ${formatPLN(5200)}` }));
    const confirm = await screen.findByRole("alertdialog", { name: "Usunąć operację?" });
    await user.click(within(confirm).getByRole("button", { name: "Anuluj" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(useTransactionsStore.getState().transactions).toHaveLength(2);
    expect(toast).not.toHaveBeenCalled();
  });

  it("usunięcie ostatniej operacji pokazuje pusty stan", async () => {
    const { user } = renderPage([groceries]);
    await user.click(screen.getByRole("button", { name: `Usuń operację: Jedzenie ${formatPLN(142.37)}` }));
    const confirm = await screen.findByRole("alertdialog", { name: "Usunąć operację?" });
    await user.click(within(confirm).getByRole("button", { name: "Usuń" }));
    expect(await screen.findByRole("heading", { name: "Nie masz jeszcze żadnych operacji" })).toBeTruthy();
  });
});

describe("Transakcje — formularz wydatku (README 4.1)", () => {
  it("bez systemowej kategorii „Subskrypcje”; zapisuje kwotę z przecinkiem zaokrągloną do groszy", async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Wydatek" }));
    const dialog = await screen.findByRole("dialog", { name: "Nowy wydatek" });

    const categories = within(within(dialog).getByRole("group", { name: "Kategoria" }));
    expect(categories.queryByRole("button", { name: "Subskrypcje" })).toBeNull();

    await user.type(within(dialog).getByLabelText("Kwota"), "12,345");
    await user.click(categories.getByRole("button", { name: "Transport" }));
    await user.click(within(dialog).getByRole("button", { name: "Dodaj wydatek" }));

    const [added] = useTransactionsStore.getState().transactions;
    expect(added).toMatchObject({ type: "expense", amount: 12.35, categoryId: "cat-expense-transport", date: "2026-11-28" });
    expect(toast.success).toHaveBeenCalledWith(`Dodano wydatek ${formatPLN(12.35)}`);
  });

  it("odrzuca kwotę ujemną i zero oraz brak kategorii", async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Wydatek" }));
    const dialog = await screen.findByRole("dialog", { name: "Nowy wydatek" });

    await user.type(within(dialog).getByLabelText("Kwota"), "-5");
    await user.click(within(dialog).getByRole("button", { name: "Dodaj wydatek" }));
    expect((await within(dialog).findAllByRole("alert")).map((a) => a.textContent)).toEqual([
      "Kwota musi być większa od zera",
      "Wybierz kategorię",
    ]);

    await user.clear(within(dialog).getByLabelText("Kwota"));
    await user.type(within(dialog).getByLabelText("Kwota"), "0");
    await user.click(within(dialog).getByRole("button", { name: "Dodaj wydatek" }));
    expect(within(dialog).getAllByRole("alert")[0].textContent).toBe("Kwota musi być większa od zera");
    expect(useTransactionsStore.getState().transactions).toHaveLength(2);
  });
});
