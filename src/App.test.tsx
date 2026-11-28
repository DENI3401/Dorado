// @vitest-environment jsdom
/** Routing: strony ładowane na żądanie (React.lazy) i strona 404 dla nieznanych adresów. */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { resetStores } from "@/test/subscriptionFixtures";
import App from "./App";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), warning: vi.fn() }),
  Toaster: () => null,
}));

/**
 * Strony to osobne moduły (React.lazy). Pierwszy import Dashboardu przekształca całe Recharts, co na
 * wolniejszym komputerze trwa dłużej niż domyślna 1 s w findBy*. Wczytujemy je raz przed testami
 * (ten sam moduł trafia potem do React.lazy z pamięci), a findBy* dostaje zapas czasu.
 */
const PAGE_LOAD = { timeout: 10_000 };

beforeAll(async () => {
  await Promise.all([
    import("./pages/Dashboard"),
    import("./pages/Subscriptions"),
    import("./pages/Settings"),
    import("./pages/NotFound"),
  ]);
}, 60_000);

beforeEach(() => {
  resetStores();
});

afterEach(() => {
  cleanup();
  window.history.pushState({}, "", "/");
});

function renderAt(path: string) {
  window.history.pushState({}, "", path);
  const user = userEvent.setup();
  render(<App />);
  return { user };
}

describe("App — routing", () => {
  it("nieznany adres pokazuje stronę 404 z powrotem do Dashboardu", async () => {
    const { user } = renderAt("/nie-ma-takiej-strony");
    expect(await screen.findByRole("heading", { name: "Nie znaleziono strony" }, PAGE_LOAD)).toBeTruthy();
    // Menu zostaje — z 404 da się normalnie nawigować.
    expect(screen.getByRole("navigation", { name: "Menu główne" })).toBeTruthy();

    await user.click(screen.getByRole("link", { name: "Wróć do Dashboardu" }));
    expect(await screen.findByRole("heading", { name: "Dashboard", level: 2 }, PAGE_LOAD)).toBeTruthy();
    expect(window.location.pathname).toBe("/");
  }, 20_000);

  it("strony ładują się na żądanie i przełączają z menu", async () => {
    const { user } = renderAt("/subscriptions");
    expect(await screen.findByRole("heading", { name: "Subskrypcje", level: 2 }, PAGE_LOAD)).toBeTruthy();

    await user.click(screen.getByRole("link", { name: "Ustawienia" }));
    expect(await screen.findByRole("heading", { name: "Ustawienia", level: 2 }, PAGE_LOAD)).toBeTruthy();
    expect(window.location.pathname).toBe("/settings");
  }, 20_000);
});
