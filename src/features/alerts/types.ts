/** Wpis w historii ostrzeżeń o niskim saldzie (centrum powiadomień). */
export interface AlertEntry {
  id: string;
  /** ISO timestamp pokazania ostrzeżenia. */
  createdAt: string;
  /** Początek cyklu (YYYY-MM-DD), w którym ostrzeżenie padło. */
  cycleStart: string;
  /** Saldo cyklu (z rollover) w chwili ostrzeżenia. */
  balance: number;
  /** Próg ostrzegawczy obowiązujący w chwili ostrzeżenia. */
  threshold: number;
  /** false = jeszcze nieobejrzane (liczy się do licznika przy dzwonku). */
  read: boolean;
}

/** Tyle ostatnich ostrzeżeń pamiętamy; starsze są usuwane. */
export const MAX_ALERT_HISTORY = 50;
