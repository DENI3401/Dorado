import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/components/transactions/format";
import { getCyclePage } from "@/features/budget-cycle";
import { useCycles } from "@/features/budget-cycle/hooks/useCycles";
import { useToday } from "@/features/dashboard";
import { useSettingsStore } from "@/features/settings";
import { formatPLN } from "@/features/transactions";
import { cn } from "@/lib/utils";

const POSITIVE = "text-emerald-600 dark:text-emerald-400";
const NEGATIVE = "text-rose-600 dark:text-rose-400";

export default function Cycles() {
  const today = useToday();
  const cycles = useCycles(today);
  const cycleStartDay = useSettingsStore((s) => s.cycleStartDay);
  const [pageIndex, setPageIndex] = useState(0);

  // getCyclePage przycina numer strony, więc po zmianie liczby cykli nie trafimy poza zakres.
  const page = getCyclePage(cycles, pageIndex);

  return (
    <div className="mx-auto grid max-w-5xl gap-5">
      <div className="grid gap-1">
        <h2 className="text-2xl font-semibold">Cykle</h2>
        <p className="text-sm text-muted-foreground">
          Cykl zaczyna się {cycleStartDay}. dnia miesiąca. Saldo na początku to nadwyżka (lub niedobór)
          przeniesiona z wcześniejszych cykli.
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[40rem] text-sm">
          <caption className="sr-only">Cykle budżetowe: saldo na początku, przychody, wydatki i saldo na końcu</caption>
          <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-2 text-left font-medium">
                Cykl
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                Saldo na początku
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                Przychody
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                Wydatki
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                Saldo na końcu
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {page.items.map((cycle) => (
              <tr key={cycle.range.start}>
                <th scope="row" className="px-4 py-3 text-left font-medium whitespace-nowrap">
                  {formatDate(cycle.range.start)} – {formatDate(cycle.range.end)}
                  {cycle.isCurrent && (
                    <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                      bieżący
                    </span>
                  )}
                </th>
                <td className={cn("px-4 py-3 text-right tabular-nums", cycle.opening < 0 && NEGATIVE)}>
                  {formatPLN(cycle.opening)}
                </td>
                <td className={cn("px-4 py-3 text-right tabular-nums", cycle.income > 0 && POSITIVE)}>
                  {formatPLN(cycle.income)}
                </td>
                <td className={cn("px-4 py-3 text-right tabular-nums", cycle.expense > 0 && NEGATIVE)}>
                  {formatPLN(cycle.expense)}
                </td>
                <td
                  className={cn(
                    "px-4 py-3 text-right font-semibold tabular-nums",
                    cycle.closing < 0 && NEGATIVE,
                  )}
                >
                  {formatPLN(cycle.closing)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <nav aria-label="Strony cykli" className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={!page.hasOlder}
          onClick={() => setPageIndex(page.page + 1)}
        >
          <ChevronLeft /> Poprzedni
        </Button>
        <span className="text-sm text-muted-foreground" aria-live="polite">
          Strona {page.page + 1} z {page.pageCount}
        </span>
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={!page.hasNewer}
          onClick={() => setPageIndex(page.page - 1)}
        >
          Następny <ChevronRight />
        </Button>
      </nav>
    </div>
  );
}
