import { useState } from "react";
import { Link } from "react-router-dom";
import { ChartColumn } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { StatStrip } from "@/components/ui/stat-strip";
import { CashflowChart } from "@/components/dashboard/CashflowChart";
import { CategoryBreakdownChart } from "@/components/dashboard/CategoryBreakdownChart";
import { PeriodSummaryCard } from "@/components/dashboard/PeriodSummaryCard";
import { PeriodSwitcher } from "@/components/dashboard/PeriodSwitcher";
import { PlannedPaymentsCard } from "@/components/dashboard/PlannedPaymentsCard";
import { DemoDataBanner } from "@/components/demo/DemoDataBanner";
import { SafeToSpendCard } from "@/components/dashboard/SafeToSpendCard";
import { EmptyState } from "@/components/transactions/TransactionsEmptyState";
import { useDashboard, useToday, type PeriodKind } from "@/features/dashboard";
import { formatPLN } from "@/features/transactions";
import { cn } from "@/lib/utils";

const PERIOD_LABEL: Record<PeriodKind, string> = {
  past: "Miniony cykl",
  current: "Bieżący cykl",
  future: "Przyszły cykl",
};

export default function Dashboard() {
  const today = useToday();
  // Przesunięcie względem bieżącego cyklu: 0 = bieżący (także po północy, gdy zacznie się nowy cykl).
  const [offset, setOffset] = useState(0);
  const {
    kind,
    cycle,
    title,
    shortTitle,
    dates,
    totals,
    balance,
    daily,
    expensesByCategory,
    incomeByCategory,
    upcoming,
    safeToSpend,
    isEmpty,
  } = useDashboard(today, offset);

  return (
    <div className="mx-auto grid max-w-5xl gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h2 className="text-2xl font-semibold">Dashboard</h2>
          <p className="text-sm text-muted-foreground">
            {PERIOD_LABEL[kind]}: {dates}
          </p>
        </div>
        <PeriodSwitcher
          title={title}
          shortTitle={shortTitle}
          dates={dates}
          isCurrent={kind === "current"}
          onPrevious={() => setOffset((o) => o - 1)}
          onNext={() => setOffset((o) => o + 1)}
          onCurrent={() => setOffset(0)}
        />
      </div>

      <DemoDataBanner />

      <StatStrip
        label={`Podsumowanie cyklu ${dates}`}
        items={[
          { label: "Przychody", value: formatPLN(totals.income), className: "text-emerald-600 dark:text-emerald-400" },
          { label: "Wydatki", value: formatPLN(totals.expense), className: "text-rose-600 dark:text-rose-400" },
          {
            label: "Saldo",
            value: formatPLN(balance),
            className: balance < 0 ? "text-rose-600 dark:text-rose-400" : undefined,
          },
        ]}
        footnote={
          kind === "future"
            ? "Saldo uwzględnia tylko zapisane operacje — bez zaplanowanych płatności i wpływów."
            : undefined
        }
      />

      {safeToSpend ? (
        <SafeToSpendCard
          value={safeToSpend}
          balance={balance}
          upcomingTotal={upcoming.total}
          upcomingCount={upcoming.occurrences.length}
        />
      ) : kind === "past" ? (
        <PeriodSummaryCard totals={totals} />
      ) : (
        <PlannedPaymentsCard upcoming={upcoming} />
      )}

      {isEmpty ? (
        <EmptyState
          icon={ChartColumn}
          title="Brak danych za ten okres"
          description={
            kind === "current"
              ? "Dodaj przychód lub wydatek z datą z bieżącego cyklu, a pojawią się tu wykresy."
              : "W tym cyklu nie ma zapisanych przychodów ani wydatków."
          }
        >
          {kind === "current" && (
            <Link to="/transactions" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
              Przejdź do transakcji
            </Link>
          )}
        </EmptyState>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="min-w-0 lg:col-span-2">
            {/* Klucz = cykl: nowy cykl to świeży wykres (liczba dni, oś Y, suwak na cały okres). */}
            <CashflowChart key={cycle.start} data={daily} />
          </div>
          <div className="min-w-0">
            <CategoryBreakdownChart type="expense" slices={expensesByCategory} total={totals.expense} />
          </div>
          <div className="min-w-0">
            <CategoryBreakdownChart type="income" slices={incomeByCategory} total={totals.income} />
          </div>
        </div>
      )}
    </div>
  );
}
