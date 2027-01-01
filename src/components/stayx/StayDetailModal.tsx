"use client";

import React, { useEffect, useState } from "react";
import {
  CalendarDays,
  ExternalLink,
  Heart,
  Loader2,
  MapPin,
  Star,
  Trophy,
  X,
} from "lucide-react";
import type { Language } from "@/app/context/language-context";
import {
  formatStayXPrice,
  toBookingScore,
  type AlphaTravelTheme,
  type LiveCurrencyRates,
  type StayListing,
  type StayXCopy,
  type StayXCurrency,
} from "./stayx-catalog";

interface HeatmapResponse {
  cheapDays: string[];
  averageDays: string[];
  highDays: string[];
}

interface StayDetailModalProps {
  stay: StayListing | null;
  currency: StayXCurrency;
  rates: LiveCurrencyRates | null;
  checkIn: string;
  checkOut: string;
  nights: number;
  isSaved: boolean;
  language: Language;
  copy: StayXCopy;
  theme: AlphaTravelTheme;
  onClose: () => void;
  onToggleSave: (stayId: string) => void;
  onSelectCheckIn: (newCheckIn: string) => void;
  onReserve: (stay: StayListing) => void;
}

export function StayDetailModal({
  stay,
  currency,
  rates,
  checkIn,
  checkOut,
  nights,
  isSaved,
  language,
  copy,
  theme,
  onClose,
  onToggleSave,
  onSelectCheckIn,
  onReserve,
}: StayDetailModalProps) {
  const isLight = theme === "light";
  const [heatmap, setHeatmap] = useState<HeatmapResponse | null>(null);
  const [heatmapLoading, setHeatmapLoading] = useState(false);

  useEffect(() => {
    if (!stay) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, stay]);

  useEffect(() => {
    const hotelKey = stay?.hotelKey;
    if (!hotelKey) {
      return;
    }

    const controller = new AbortController();
    const fetchHeatmap = async () => {
      setHeatmapLoading(true);
      try {
        const res = await fetch(
          `/api/alpha-travel/heatmap?hotelKey=${encodeURIComponent(hotelKey)}&checkOut=${encodeURIComponent(checkOut)}`,
          { signal: controller.signal, cache: "no-store" },
        );
        if (!res.ok) {
          setHeatmap(null);
          return;
        }
        const json = (await res.json()) as HeatmapResponse;
        setHeatmap({
          cheapDays: Array.isArray(json.cheapDays) ? json.cheapDays : [],
          averageDays: Array.isArray(json.averageDays) ? json.averageDays : [],
          highDays: Array.isArray(json.highDays) ? json.highDays : [],
        });
      } catch {
        if (!controller.signal.aborted) setHeatmap(null);
      } finally {
        if (!controller.signal.aborted) setHeatmapLoading(false);
      }
    };

    void fetchHeatmap();
    return () => controller.abort();
  }, [checkOut, stay?.hotelKey]);

  if (!stay) return null;

  const bookingScore = stay.rating > 0 ? toBookingScore(stay.rating) : null;
  const maxQuote = Math.max(
    stay.pricePerNightUsd,
    ...(stay.otaQuotes?.map((q) => q.rateUsd) ?? []),
  );

  const visibleHeatmap = stay?.hotelKey ? heatmap : null;
  const heatmapEntries = visibleHeatmap
    ? [
        ...visibleHeatmap.cheapDays.map((date) => ({ date, tier: "cheap" as const })),
        ...visibleHeatmap.averageDays.map((date) => ({ date, tier: "average" as const })),
        ...visibleHeatmap.highDays.map((date) => ({ date, tier: "high" as const })),
      ]
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 14)
    : [];

  return (
    <div
      data-testid="alpha-travel-stay-detail-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stay-detail-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-3xl border shadow-2xl ${
          isLight
            ? "border-zinc-200 bg-white text-zinc-900"
            : "border-white/15 bg-[#090d1a] text-zinc-100"
        }`}
      >
        {/* Hero Image */}
        <div className={`relative aspect-[16/9] max-h-64 w-full overflow-hidden bg-gradient-to-br ${stay.accentGradient}`}>
          {stay.imageUrl && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={stay.imageUrl}
              alt={stay.title[language]}
              className="h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/30" />

          <div className="absolute top-3 end-3 flex items-center gap-2">
            <button
              type="button"
              aria-label={copy.filterSavedOnly}
              aria-pressed={isSaved}
              onClick={() => onToggleSave(stay.id)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-black/50 backdrop-blur-sm text-white hover:scale-105"
            >
              <Heart className={`h-4 w-4 ${isSaved ? "fill-rose-500 text-rose-500" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-black/50 backdrop-blur-sm text-white hover:bg-black/75"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="absolute bottom-3 start-4 end-4 flex flex-wrap items-end justify-between gap-2 text-white">
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-xs text-white/90">
                <MapPin className="h-3.5 w-3.5 text-amber-400" />
                <span>
                  {stay.city[language]}, {stay.country[language]}
                  {typeof stay.distanceKm === "number" ? ` · ${stay.distanceKm} ${copy.kmFromCenter}` : ""}
                </span>
              </p>
              <h2 id="stay-detail-title" className="text-lg sm:text-xl font-extrabold leading-tight">
                {stay.title[language]}
              </h2>
            </div>

            {bookingScore && (
              <div className="flex items-center gap-2 rounded-xl bg-black/55 px-2.5 py-1.5 backdrop-blur-sm">
                <span className="inline-flex items-center gap-1 text-xs font-semibold">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {stay.rating} ({stay.reviews.toLocaleString("en-US")})
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#003b95] font-mono text-xs font-extrabold">
                  {bookingScore.score10}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Quick External Links & Amenities */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {stay.amenities.map((am) => (
                <span
                  key={am}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                    isLight
                      ? "border-zinc-200 bg-zinc-50 text-zinc-700"
                      : "border-white/10 bg-white/5 text-zinc-200"
                  }`}
                >
                  {am}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {stay.geo && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${stay.geo.lat},${stay.geo.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-500 hover:underline"
                >
                  <span>{copy.openMapsBtn}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {stay.tripAdvisorUrl && (
                <a
                  href={stay.tripAdvisorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-500 hover:underline"
                >
                  <span>TripAdvisor</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          {/* Full Live OTA Price Comparison Table */}
          {stay.otaQuotes && stay.otaQuotes.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold flex items-center gap-1.5">
                  <Trophy className="h-4 w-4 text-amber-500" />
                  <span>{copy.allOtaRatesTitle}</span>
                </h3>
                {(stay.savingsUsd ?? 0) > 0 && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-500">
                    {copy.savePercentBadge} {formatStayXPrice(stay.savingsUsd ?? 0, currency, rates)}{" "}
                    ({stay.savingsPercent}%)
                  </span>
                )}
              </div>

              <div className={`divide-y rounded-2xl border overflow-hidden ${isLight ? "divide-zinc-100 border-zinc-200" : "divide-white/10 border-white/10"}`}>
                {stay.otaQuotes.map((quote, idx) => {
                  const pctWidth = Math.max(22, Math.round((quote.rateUsd / maxQuote) * 100));
                  const isBest = idx === 0;
                  return (
                    <div
                      key={quote.provider}
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 text-xs ${
                        isBest
                          ? isLight
                            ? "bg-emerald-50/70"
                            : "bg-emerald-500/10"
                          : ""
                      }`}
                    >
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold">{quote.provider}</span>
                          {isBest && (
                            <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                              {copy.bestDealTag}
                            </span>
                          )}
                        </div>
                        <div className={`h-1.5 w-full rounded-full overflow-hidden ${isLight ? "bg-zinc-200" : "bg-white/10"}`}>
                          <div
                            style={{ width: `${pctWidth}%` }}
                            className={`h-full rounded-full ${isBest ? "bg-emerald-500" : "bg-sky-500/60"}`}
                          />
                        </div>
                      </div>
                      <span className="font-mono text-sm font-extrabold">
                        {formatStayXPrice(quote.rateUsd, currency, rates)}
                        <span className="text-[10px] font-normal opacity-65"> {copy.perNight}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Live Xotelo Price Heatmap Strip */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-sky-500" />
                <span>{copy.priceCalendarTitle}</span>
              </h3>
              <div className="flex items-center gap-2 text-[10px] font-semibold">
                <span className="inline-flex items-center gap-1 text-emerald-500">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  {copy.cheapDaysLabel}
                </span>
                <span className={isLight ? "inline-flex items-center gap-1 text-zinc-500" : "inline-flex items-center gap-1 text-zinc-400"}>
                  <span className="h-2 w-2 rounded-full bg-zinc-400" />
                  {copy.averageDaysLabel}
                </span>
                <span className="inline-flex items-center gap-1 text-amber-500">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  {copy.peakDaysLabel}
                </span>
              </div>
            </div>

            {heatmapLoading ? (
              <div className="flex items-center gap-2 rounded-xl border border-sky-400/20 bg-sky-500/10 p-3 text-xs text-sky-400">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{copy.loadingLiveOffers}</span>
              </div>
            ) : heatmapEntries.length > 0 ? (
              <>
                <p className={`text-[11px] ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                  {copy.clickDateHint}
                </p>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                  {heatmapEntries.map(({ date, tier }) => {
                    const selected = date === checkIn;
                    const tierClass =
                      tier === "cheap"
                        ? isLight
                          ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                          : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                        : tier === "high"
                          ? isLight
                            ? "border-amber-300 bg-amber-50 text-amber-900"
                            : "border-amber-400/40 bg-amber-500/15 text-amber-200"
                          : isLight
                            ? "border-zinc-200 bg-zinc-50 text-zinc-700"
                            : "border-white/10 bg-white/5 text-zinc-300";

                    return (
                      <button
                        key={date}
                        type="button"
                        onClick={() => onSelectCheckIn(date)}
                        className={`rounded-xl border px-1.5 py-2 text-center font-mono text-[10px] font-bold transition-transform hover:scale-105 ${tierClass} ${
                          selected ? "ring-2 ring-sky-500" : ""
                        }`}
                      >
                        <span className="block">{date.slice(5)}</span>
                        <span className="block text-[8.5px] font-sans opacity-75">
                          {tier === "cheap"
                            ? copy.cheapDaysLabel
                            : tier === "high"
                              ? copy.peakDaysLabel
                              : copy.averageDaysLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}
          </section>

          {/* Sticky Action Bar */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
              isLight
                ? "border-zinc-200 bg-zinc-50"
                : "border-amber-400/25 bg-amber-500/10"
            }`}
          >
            <div>
              <span className="block font-mono text-lg font-extrabold text-amber-500">
                {formatStayXPrice(stay.pricePerNightUsd * nights, currency, rates)}
                <span className={`text-xs font-normal ${isLight ? "text-zinc-600" : "text-zinc-300"}`}>
                  {" "}
                  · {nights} {copy.nightsLabel}
                </span>
              </span>
              <span className={`text-[11px] font-mono ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                {formatStayXPrice(stay.pricePerNightUsd, currency, rates)} {copy.perNight}
                {stay.bestOta ? ` · ${stay.bestOta}` : ""}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onReserve(stay);
              }}
              className="rounded-xl bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-white shadow-md hover:opacity-95"
            >
              {copy.reserveThisRateBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
