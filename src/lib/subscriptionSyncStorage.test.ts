import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SUBSCRIPTION_SYNC_STORAGE_KEY,
  readSyncedThrough,
  writeSyncedThrough,
} from "./subscriptionSyncStorage";

let store: Map<string, string>;

beforeEach(() => {
  store = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("znacznik synchronizacji subskrypcji w localStorage", () => {
  it("zapis i odczyt", () => {
    writeSyncedThrough({ s1: "2026-11-28" });
    expect(readSyncedThrough()).toEqual({ s1: "2026-11-28" });
  });

  it("brak wpisu = nic jeszcze nie zaksięgowano", () => {
    expect(readSyncedThrough()).toEqual({});
  });

  it("uszkodzony wpis (nie-JSON, null, liczba) nie psuje aplikacji", () => {
    for (const raw of ["{zepsute", "null", "42"]) {
      store.set(SUBSCRIPTION_SYNC_STORAGE_KEY, raw);
      expect(readSyncedThrough()).toEqual({});
    }
  });

  it("brak dostępu do localStorage (tryb prywatny, pełny dysk) nie rzuca błędu", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    });
    expect(readSyncedThrough()).toEqual({});
    expect(() => writeSyncedThrough({ s1: "2026-11-28" })).not.toThrow();
  });
});
