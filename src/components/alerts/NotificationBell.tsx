import { useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAlertStore } from "@/features/alerts";
import { AlertsDialog } from "./AlertsDialog";

/**
 * Dzwonek w menu: licznik nowych (jeszcze nieobejrzanych) ostrzeżeń o niskim saldzie.
 * Po kliknięciu otwiera listę wcześniejszych ostrzeżeń i oznacza je jako przeczytane.
 */
export function NotificationBell() {
  const unread = useAlertStore((s) => s.history.filter((e) => !e.read).length);
  const [open, setOpen] = useState(false);
  // Wpisy nowe w chwili otwarcia — dostają znacznik „Nowe”, mimo że od razu są oznaczane jako przeczytane.
  const [freshIds, setFreshIds] = useState<ReadonlySet<string>>(new Set());

  const openList = () => {
    const { history, markAllRead } = useAlertStore.getState();
    setFreshIds(new Set(history.filter((e) => !e.read).map((e) => e.id)));
    markAllRead();
    setOpen(true);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="relative"
        onClick={openList}
        aria-label={unread > 0 ? `Ostrzeżenia: ${unread} nowych` : "Ostrzeżenia"}
      >
        <Bell size={20} />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-none font-semibold text-white"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Button>

      <AlertsDialog open={open} onOpenChange={setOpen} freshIds={freshIds} />
    </>
  );
}
