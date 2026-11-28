// @vitest-environment jsdom
/** Routing: strony ładowane na żądanie (React.lazy) i strona 404 dla nieznanych adresów. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { resetStores } from "@/test/subscriptionFixtures";
import App from "./App";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), warning: vi.fn() }),
  Toaster: () => null,
}));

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
    expect(await screen.findByRole("heading", { name: "Nie znaleziono strony" })).toBeTruthy();
    // Menu zostaje — z 404 da się normalnie nawigować.
    expect(screen.getByRole("navigation", { name: "Menu główne" })).toBeTruthy();

    await user.click(screen.getByRole("link", { name: "Wróć do Dashboardu" }));
    expect(await screen.findByRole("heading", { name: "Dashboard", level: 2 })).toBeTruthy();
    expect(window.location.pathname).toBe("/");
  });

  it("strony ładują się na żądanie i przełączają z menu", async () => {
    const { user } = renderAt("/subscriptions");
    expect(await screen.findByRole("heading", { name: "Subskrypcje", level: 2 })).toBeTruthy();

    await user.click(screen.getByRole("link", { name: "Ustawienia" }));
    expect(await screen.findByRole("heading", { name: "Ustawienia", level: 2 })).toBeTruthy();
    expect(window.location.pathname).toBe("/settings");
  });
});
