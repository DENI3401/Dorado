import { useId } from "react";
import { History } from "lucide-react";
import { formatPLN, type TransactionTotals } from "@/features/transactions";
import { cn } from "@/lib/utils";

/** Karta minionego cyklu zamiast Safe-to-Spend: przychody, wydatki i różnica — bez limitu dziennego. */
export function PeriodSummaryCard({ totals }: { totals: TransactionTotals }) {
  const headingId = useId();
  const difference = totals.balance;
  const tone = (value: number) =>
    value < 0 ? "text-rose-600 dark:text-rose-400" : value > 0 ? "text-emerald-600 dark:text-emerald-400" : undefined;

  return (
    <section aria-labelledby={headingId} className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
        >
          <History className="size-5" />
        </span>
        <div className="min-w-0">
          <h3 id={headingId} className="text-sm text-muted-foreground">
            Podsumowanie cyklu
          </h3>
          <p className="text-sm text-muted-foreground">Cykl zakończony — tylko zapisane operacje.</p>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-3 border-t pt-3 min-[420px]:grid-cols-3">
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Przychody</dt>
          <dd className="truncate font-medium tabular-nums">{formatPLN(totals.income)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Wydatki</dt>
          <dd className="truncate font-medium tabular-nums">{formatPLN(totals.expense)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Różnica</dt>
          <dd className={cn("truncate font-semibold tabular-nums", tone(difference))}>{formatPLN(difference)}</dd>
          <dd className="truncate text-xs text-muted-foreground">przychody − wydatki</dd>
        </div>
      </dl>
    </section>
  );
}
