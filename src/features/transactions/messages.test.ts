import { describe, expect, it } from "vitest";
import {
  INCOME_KIND_LABELS,
  TRANSACTION_TYPE_LABELS,
  confirmRemoveTransactionText,
  removedTransactionMessage,
  savedTransactionMessage,
} from "./messages";
import type { Transaction } from "./types";
import { formatPLN } from "./utils/money";

const expense: Transaction = {
  id: "t1",
  type: "expense",
  incomeKind: null,
  amount: 142.37,
  categoryId: "cat-expense-food",
  date: "2026-11-27",
  note: "",
  createdAt: "2026-11-27T10:00:00.000Z",
};
const income: Transaction = { ...expense, type: "income", incomeKind: "bonus", amount: 1000 };

describe("komunikaty operacji", () => {
  it("etykiety po polsku", () => {
    expect(TRANSACTION_TYPE_LABELS).toEqual({ income: "Przychód", expense: "Wydatek" });
    expect(INCOME_KIND_LABELS.salary).toBe("Wynagrodzenie stałe");
  });

  it("toasty po dodaniu i edycji rozróżniają przychód i wydatek", () => {
    expect(savedTransactionMessage({ action: "created", transaction: expense })).toBe(
      `Dodano wydatek ${formatPLN(142.37)}`,
    );
    expect(savedTransactionMessage({ action: "updated", transaction: income })).toBe(
      `Zapisano zmiany: przychód ${formatPLN(1000)}`,
    );
  });

  it("usunięcie: toast i pytanie w modalu z kwotą i datą", () => {
    expect(removedTransactionMessage(expense)).toBe(`Usunięto wydatek ${formatPLN(142.37)}`);
    expect(confirmRemoveTransactionText(income)).toBe(
      `Czy na pewno usunąć przychód ${formatPLN(1000)} z dnia 2026-11-27?`,
    );
  });
});
