import { beforeEach, describe, expect, it } from "vitest";
import { useAlertStore } from "./store";
import { MAX_ALERT_HISTORY } from "./types";

const entry = (balance: number, createdAt = "2026-11-10T10:00:00.000Z") => ({
  cycleStart: "2026-11-01",
  balance,
  threshold: 500,
  createdAt,
});

beforeEach(() => {
  useAlertStore.setState({ lowBalanceAlertTriggered: false, alertCycleStart: null, history: [] });
});

describe("historia ostrzeżeń w useAlertStore", () => {
  it("addAlertEntry dopisuje wpis jako nieprzeczytany, najnowszy na początku", () => {
    const first = useAlertStore.getState().addAlertEntry(entry(300));
    const second = useAlertStore.getState().addAlertEntry(entry(200));

    const { history } = useAlertStore.getState();
    expect(history.map((e) => e.id)).toEqual([second.id, first.id]);
    expect(history.every((e) => !e.read)).toBe(true);
    expect(first.id).not.toBe(second.id);
    expect(first).toMatchObject({ balance: 300, threshold: 500, cycleStart: "2026-11-01" });
  });

  it("markAllRead zeruje licznik nieprzeczytanych, ale zostawia wpisy", () => {
    useAlertStore.getState().addAlertEntry(entry(300));
    useAlertStore.getState().addAlertEntry(entry(200));
    useAlertStore.getState().markAllRead();

    const { history } = useAlertStore.getState();
    expect(history).toHaveLength(2);
    expect(history.filter((e) => !e.read)).toHaveLength(0);
  });

  it("markAllRead bez nieprzeczytanych nie zmienia stanu (ten sam obiekt)", () => {
    useAlertStore.getState().addAlertEntry(entry(300));
    useAlertStore.getState().markAllRead();
    const before = useAlertStore.getState();
    useAlertStore.getState().markAllRead();
    expect(useAlertStore.getState()).toBe(before);
  });

  it("nowy alert po przeczytaniu jest znów nieprzeczytany", () => {
    useAlertStore.getState().addAlertEntry(entry(300));
    useAlertStore.getState().markAllRead();
    useAlertStore.getState().addAlertEntry(entry(100));

    const unread = useAlertStore.getState().history.filter((e) => !e.read);
    expect(unread).toHaveLength(1);
    expect(unread[0].balance).toBe(100);
  });

  it("clearHistory usuwa wszystkie wpisy", () => {
    useAlertStore.getState().addAlertEntry(entry(300));
    useAlertStore.getState().clearHistory();
    expect(useAlertStore.getState().history).toEqual([]);
  });

  it("clearHistory i resetLowBalanceFlag są niezależne", () => {
    useAlertStore.getState().markLowBalanceTriggered("2026-11-01");
    useAlertStore.getState().addAlertEntry(entry(300));

    useAlertStore.getState().clearHistory();
    expect(useAlertStore.getState().lowBalanceAlertTriggered).toBe(true);

    useAlertStore.getState().addAlertEntry(entry(300));
    useAlertStore.getState().resetLowBalanceFlag();
    expect(useAlertStore.getState().history).toHaveLength(1);
    expect(useAlertStore.getState().lowBalanceAlertTriggered).toBe(false);
  });

  it(`pamięta tylko ostatnie ${MAX_ALERT_HISTORY} ostrzeżeń`, () => {
    for (let i = 0; i < MAX_ALERT_HISTORY + 5; i += 1) {
      useAlertStore.getState().addAlertEntry(entry(i));
    }
    const { history } = useAlertStore.getState();
    expect(history).toHaveLength(MAX_ALERT_HISTORY);
    expect(history[0].balance).toBe(MAX_ALERT_HISTORY + 4);
    expect(history[history.length - 1].balance).toBe(5);
  });
});
