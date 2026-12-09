import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAlertStore } from "@/features/alerts";
import { formatPLN } from "@/features/transactions";

const dateTimeFormatter = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

interface AlertsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Id ostrzeżeń, które były nowe w chwili otwarcia okna. */
  freshIds: ReadonlySet<string>;
}

/** Lista wcześniejszych ostrzeżeń o niskim saldzie (zostaje po odświeżeniu strony) z przyciskiem „Wyczyść”. */
export function AlertsDialog({ open, onOpenChange, freshIds }: AlertsDialogProps) {
  const history = useAlertStore((s) => s.history);
  const clearHistory = useAlertStore((s) => s.clearHistory);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ostrzeżenia o niskim saldzie</DialogTitle>
          <DialogDescription>
            {history.length === 0
              ? "Brak ostrzeżeń: saldo nie spadło poniżej progu."
              : "Wcześniejsze ostrzeżenia: data, saldo cyklu i próg w chwili ostrzeżenia."}
          </DialogDescription>
        </DialogHeader>

        {history.length > 0 && (
          <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
            {history.map((entry) => (
              <li key={entry.id} className="grid gap-1 py-3">
                <div className="flex items-center justify-between gap-2">
                  <time dateTime={entry.createdAt} className="text-xs text-muted-foreground">
                    {dateTimeFormatter.format(new Date(entry.createdAt))}
                  </time>
                  {freshIds.has(entry.id) && (
                    <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
                      Nowe
                    </span>
                  )}
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Saldo</dt>
                    <dd className="font-semibold tabular-nums">{formatPLN(entry.balance)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Próg</dt>
                    <dd className="font-semibold tabular-nums">{formatPLN(entry.threshold)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" disabled={history.length === 0} onClick={clearHistory}>
            Wyczyść
          </Button>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Zamknij
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
