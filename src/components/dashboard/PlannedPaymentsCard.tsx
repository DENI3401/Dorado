import { useId } from "react";
import { CalendarClock } from "lucide-react";
import { formatDayShort } from "@/components/calendar/monthGrid";
import type { UpcomingPayments } from "@/features/dashboard";
import { formatPLN } from "@/features/transactions";

const paymentWord = (n: number) => (n === 1 ? "płatność" : "płatności");

/**
 * Karta przyszłego cyklu zamiast Safe-to-Spend: tylko znane płatności subskrypcji przypadające
 * w tym cyklu (bez limitu dziennego i bez prognoz). Nic nie zapisuje w historii transakcji.
 */
export function PlannedPaymentsCard({ upcoming }: { upcoming: UpcomingPayments }) {
  const headingId = useId();
  const count = upcoming.occurrences.length;

  return (
    <section aria-labelledby={headingId} className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-400"
        >
          <CalendarClock className="size-5" />
        </span>
        <div className="min-w-0">
          <h3 id={headingId} className="text-sm text-muted-foreground">
            Zaplanowane płatności
          </h3>
          <p className="text-3xl font-semibold tabular-nums break-words">{formatPLN(upcoming.total)}</p>
          <p className="text-sm text-muted-foreground">
            {count > 0 ? `${count} ${paymentWord(count)} subskrypcji w tym cyklu` : "Brak zaplanowanych płatności w tym cyklu"}
          </p>
        </div>
      </div>

      {count > 0 && (
        <ul className="grid gap-2 border-t pt-3" aria-label="Płatności subskrypcji w tym cyklu">
          {upcoming.occurrences.map((o) => (
            <li key={`${o.subscriptionId}|${o.date}`} className="flex min-w-0 items-baseline gap-3 text-sm">
              <span className="w-24 shrink-0 text-muted-foreground tabular-nums">{formatDayShort(o.date)}</span>
              <span className="min-w-0 flex-1 truncate">{o.subscription.name}</span>
              <span className="font-medium tabular-nums">{formatPLN(o.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
