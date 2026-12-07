import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PeriodSwitcherProps {
  /** Nazwa cyklu, np. „Październik – Listopad 2026”. */
  title: string;
  /** Ta sama nazwa ze skróconymi miesiącami („Paź – Lis 2026”) — dla wąskich ekranów. */
  shortTitle: string;
  /** Dokładne daty cyklu — dla czytników ekranu (na ekranie są pod nagłówkiem strony). */
  dates: string;
  isCurrent: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onCurrent: () => void;
}

/**
 * Przełącznik cykli Dashboardu: wstecz, nazwa cyklu, naprzód oraz powrót do bieżącego.
 * Strzałki są przypięte do prawej krawędzi, a nazwa ma stałą szerokość — pojawienie się
 * przycisku „Bieżący cykl” (od `sm` po lewej, na telefonie pod strzałkami) ani dłuższa nazwa
 * nie przesuwają ich pod kursorem/palcem. Szerokości dobrane do najdłuższych nazw zmierzonych
 * w Chrome czcionką strony (Geist 16 px, 600): pełna „Grudzień 2026 – Styczeń 2027” = 238 px
 * (w-64 = 256 px), skrócona „Gru 2026 – Sty 2027” = 160 px i „Październik 2026” = 136 px
 * (w-44 = 176 px). Poniżej 420 px pełna nazwa ze strzałkami się nie mieści, więc tam są skrócone
 * miesiące. Na telefonie grupa strzałek zajmuje cały wiersz, więc „Bieżący cykl” zawsze trafia pod nią.
 */
export function PeriodSwitcher({
  title,
  shortTitle,
  dates,
  isCurrent,
  onPrevious,
  onNext,
  onCurrent,
}: PeriodSwitcherProps) {
  const previousRef = useRef<HTMLButtonElement>(null);

  return (
    <nav aria-label="Wybór cyklu" className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
      {!isCurrent && (
        <Button
          type="button"
          variant="outline"
          size="lg"
          // Telefon: pod strzałkami (nie mieszczą się w jednym rzędzie, a przycisk nad nimi zepchnąłby je spod palca).
          className="order-last sm:order-none"
          onClick={() => {
            onCurrent();
            // Przycisk znika po kliknięciu — fokus nie może przepaść.
            previousRef.current?.focus();
          }}
        >
          Bieżący cykl
        </Button>
      )}
      <div className="flex w-full items-center justify-end gap-1 sm:w-auto">
        <Button
          ref={previousRef}
          type="button"
          variant="outline"
          size="icon-lg"
          onClick={onPrevious}
          aria-label="Poprzedni cykl"
        >
          <ChevronLeft />
        </Button>
        <p aria-live="polite" className="w-44 truncate text-center font-semibold min-[420px]:w-64" title={title}>
          <span aria-hidden="true" className="min-[420px]:hidden">
            {shortTitle}
          </span>
          <span aria-hidden="true" className="hidden min-[420px]:inline">
            {title}
          </span>
          {/* Czytnik ekranu zawsze dostaje pełną nazwę i daty (bez skrótów). */}
          <span className="sr-only">
            {title}, {dates}
          </span>
        </p>
        <Button type="button" variant="outline" size="icon-lg" onClick={onNext} aria-label="Następny cykl">
          <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}
