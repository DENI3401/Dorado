import { Link } from "react-router-dom";
import { MapPinOff } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/transactions/TransactionsEmptyState";
import { cn } from "@/lib/utils";

/** Nieznany adres (np. literówka w URL albo stary link) — zamiast pustej strony. */
export default function NotFound() {
  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <h2 className="text-2xl font-semibold">Nie znaleziono strony</h2>
      <EmptyState
        icon={MapPinOff}
        title="Ta strona nie istnieje"
        description="Adres mógł się zmienić albo zawiera literówkę. Twoje dane są bezpieczne."
      >
        <Link to="/" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
          Wróć do Dashboardu
        </Link>
      </EmptyState>
    </div>
  );
}
