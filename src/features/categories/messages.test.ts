import { describe, expect, it } from "vitest";
import { confirmRemoveCategoryText, removedCategoryMessage, savedCategoryMessage } from "./messages";
import type { Category } from "./types";

const category: Category = {
  id: "c1",
  name: "Ubezpieczenia",
  type: "expense",
  icon: "ShieldCheck",
  color: "#22c55e",
  isDefault: false,
  forSubscriptions: true,
};

describe("komunikaty kategorii", () => {
  it("toast po zapisie", () => {
    expect(savedCategoryMessage({ action: "created", category })).toBe("Dodano kategorię „Ubezpieczenia”");
    expect(savedCategoryMessage({ action: "updated", category })).toBe("Zapisano kategorię „Ubezpieczenia”");
  });

  it("potwierdzenie usunięcia ostrzega o przeniesieniu operacji", () => {
    expect(confirmRemoveCategoryText("Ubezpieczenia", 0)).toBe("Czy na pewno usunąć kategorię „Ubezpieczenia”?");
    expect(confirmRemoveCategoryText("Ubezpieczenia", 3)).toContain("jest użyta w 3 operacjach");
  });

  it("wynik usunięcia: przeniesione operacje i subskrypcje", () => {
    const base = { ok: true as const, category, reassignedRecurringIncomes: 0 };
    expect(removedCategoryMessage({ ...base, reassigned: 0, reassignedSubscriptions: 0 })).toBe(
      "Usunięto kategorię „Ubezpieczenia”",
    );
    expect(removedCategoryMessage({ ...base, reassigned: 4, reassignedSubscriptions: 1 })).toBe(
      "Usunięto kategorię „Ubezpieczenia”, przeniesiono operacje: 4, subskrypcje: 1",
    );
    expect(removedCategoryMessage({ ...base, reassigned: 0, reassignedSubscriptions: 2 })).toBe(
      "Usunięto kategorię „Ubezpieczenia”, przeniesiono subskrypcje: 2",
    );
  });

  it("odmowa usunięcia", () => {
    expect(removedCategoryMessage({ ok: false, reason: "default" })).toBe("Kategorii domyślnych nie można usuwać");
    expect(removedCategoryMessage({ ok: false, reason: "not_found" })).toBe("Nie znaleziono kategorii");
  });
});
