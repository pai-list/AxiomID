"use client";

import React, { memo } from "react";
import { Award, Heart, MapPin, Star } from "lucide-react";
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

interface StayCardProps {
  stay: StayListing;
  currency: StayXCurrency;
  rates: LiveCurrencyRates | null;
  nights: number;
  showTotal: boolean;
  isSaved: boolean;
  isHighlighted: boolean;
  imageBroken: boolean;
  language: Language;
  copy: StayXCopy;
  theme: AlphaTravelTheme;
  onImageError: (stayId: string) => void;
  onToggleSave: (stayId: string) => void;
  onHover: (stayId: string | null) => void;
  onInspect: (stay: StayListing) => void;
  onReserve: (stay: StayListing) => void;
}

export const StayCard = memo(function StayCard({
  stay,
  currency,
  rates,
  nights,
  showTotal,
  isSaved,
  isHighlighted,
  imageBroken,
  language,
  copy,
  theme,
  onImageError,
  onToggleSave,
  onHover,
  onInspect,
  onReserve,
}: StayCardProps) {
  const isLight = theme === "light";
  const bookingScore = stay.rating > 0 ? toBookingScore(stay.rating) : null;
  const tierLabel =
    bookingScore?.tier === "exceptional"
      ? copy.scoreExceptional
      : bookingScore?.tier === "superb"
        ? copy.scoreSuperb
        : bookingScore?.tier === "veryGood"
          ? copy.scoreVeryGood
          : copy.scorePleasant;

  const totalPriceUsd = stay.pricePerNightUsd * nights;
  const primaryUsd = showTotal ? totalPriceUsd : stay.pricePerNightUsd;
  const extraOtasCount = Math.max(0, (stay.otaQuotes?.length ?? 1) - 1);
  const showSavingsBadge = (stay.savingsPercent ?? 0) >= 12;

  return (
    <article
      data-testid={`alpha-travel-card-${stay.id}`}
      onMouseEnter={() => onHover(stay.id)}
      onMouseLeave={() => onHover(null)}
      className={`group flex flex-col justify-between overflow-hidden rounded-2xl border transition-all [contain:layout_style_paint] ${
        isLight
          ? isHighlighted
            ? "border-rose-500 bg-white shadow-[0_12px_32px_rgba(244,63,94,0.16)]"
            : "border-zinc-200 bg-white shadow-sm hover:shadow-[0_10px_28px_rgba(15,23,42,0.1)]"
          : isHighlighted
            ? "border-amber-400/75 bg-[#0e1629] shadow-[0_0_0_1px_rgba(251,191,36,0.45)]"
            : "border-white/10 bg-[#0b1120]/90 hover:border-sky-400/45"
      }`}
    >
      <div>
        {/* Clean 4:3 Airbnb Photo Container */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onInspect(stay)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onInspect(stay);
            }
          }}
          className={`relative aspect-[4/3] w-full cursor-pointer overflow-hidden bg-gradient-to-br ${stay.accentGradient}`}
        >
          {stay.imageUrl && !imageBroken && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={stay.imageUrl}
              alt={stay.title[language]}
              loading="lazy"
              decoding="async"
              onError={() => onImageError(stay.id)}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          )}

          {/* Top badges only — keeping photo clean */}
          <div className="pointer-events-none absolute top-3 start-3 flex flex-wrap items-center gap-1.5 max-w-[78%]">
            {stay.rating >= 4.7 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-zinc-900 shadow-sm">
                <Award className="h-3 w-3 text-rose-500" />
                {copy.guestFavorite}
              </span>
            )}
            {showSavingsBadge && (
              <span className="rounded-full bg-emerald-600/95 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm">
                {copy.savePercentBadge} {stay.savingsPercent}%
              </span>
            )}
          </div>

          <button
            type="button"
            data-testid={`wishlist-btn-${stay.id}`}
            aria-label={copy.filterSavedOnly}
            aria-pressed={isSaved}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(stay.id);
            }}
            className="absolute top-3 end-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 backdrop-blur-sm transition-transform hover:scale-110 active:scale-95"
          >
            <Heart
              className={`h-4 w-4 ${
                isSaved ? "fill-rose-500 text-rose-500" : "text-white"
              }`}
            />
          </button>
        </div>

        {/* Clean Content Body Below Photo */}
        <div className="p-4 space-y-2.5">
          {/* Location + Distance + Booking.com Blue Score */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <p
                className={`flex items-center gap-1 text-[11px] font-medium ${
                  isLight ? "text-zinc-500" : "text-zinc-400"
                }`}
              >
                <MapPin className={`h-3 w-3 shrink-0 ${isLight ? "text-rose-500" : "text-sky-400"}`} />
                <span className="truncate">
                  {stay.city[language]}
                  {typeof stay.distanceKm === "number"
                    ? ` · ${stay.distanceKm} ${copy.kmFromCenter}`
                    : ""}
                </span>
              </p>
              <button
                type="button"
                onClick={() => onInspect(stay)}
                className={`block w-full text-start text-[15px] font-bold leading-snug hover:underline ${
                  isLight ? "text-zinc-900" : "text-white"
                }`}
              >
                {stay.title[language]}
              </button>
            </div>

            {bookingScore && (
              <div className="shrink-0 flex items-center gap-1.5">
                <div className="text-end leading-tight">
                  <span
                    className={`block text-[10px] font-bold ${
                      isLight ? "text-zinc-800" : "text-zinc-100"
                    }`}
                  >
                    {tierLabel}
                  </span>
                  <span
                    className={`inline-flex items-center gap-0.5 text-[9.5px] ${
                      isLight ? "text-zinc-500" : "text-zinc-400"
                    }`}
                  >
                    <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                    {stay.rating} ({stay.reviews.toLocaleString("en-US")})
                  </span>
                </div>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg rounded-es-sm bg-[#003b95] font-mono text-xs font-extrabold text-white shadow-sm">
                  {bookingScore.score10}
                </span>
              </div>
            )}
          </div>

          {/* Best OTA Rate & Crossed-Out Highest Comparison */}
          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            {stay.bestOta && (
              <span
                className={`rounded-md border px-2 py-0.5 font-semibold ${
                  isLight
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                }`}
              >
                {copy.bestDealTag}: {stay.bestOta}
              </span>
            )}
            {stay.highestOtaRateUsd && stay.highestOtaRateUsd > stay.pricePerNightUsd && (
              <span className={`font-mono line-through ${isLight ? "text-zinc-400" : "text-zinc-500"}`}>
                {formatStayXPrice(
                  showTotal ? stay.highestOtaRateUsd * nights : stay.highestOtaRateUsd,
                  currency,
                  rates,
                )}
              </span>
            )}
            {extraOtasCount > 0 && (
              <span
                className={`font-mono text-[10px] ${
                  isLight ? "text-sky-700" : "text-sky-300"
                }`}
              >
                +{extraOtasCount} {copy.moreOtasLabel}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Price & Dual Action Footer */}
      <div
        className={`flex items-end justify-between gap-2 border-t px-4 py-3 ${
          isLight ? "border-zinc-100 bg-zinc-50/70" : "border-white/10 bg-black/25"
        }`}
      >
        <div>
          <div className="flex items-baseline gap-1">
            <span
              className={`font-mono text-lg font-extrabold ${
                isLight ? "text-zinc-900" : "text-amber-300"
              }`}
            >
              {formatStayXPrice(primaryUsd, currency, rates)}
            </span>
            <span className={`text-[11px] ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
              {showTotal ? `${nights} ${copy.nightsLabel}` : copy.perNight}
            </span>
          </div>
          <span className={`block text-[10px] font-mono ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
            {showTotal
              ? `${formatStayXPrice(stay.pricePerNightUsd, currency, rates)} ${copy.perNight}`
              : `${copy.totalForNights} ${nights} ${copy.nightsLabel}: ${formatStayXPrice(totalPriceUsd, currency, rates)}`}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onInspect(stay)}
            className={`rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
              isLight
                ? "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100"
                : "border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"
            }`}
          >
            {copy.viewDealBtn}
          </button>
          <button
            type="button"
            onClick={() => onReserve(stay)}
            className="rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-3 py-2 text-[11px] font-bold text-white shadow-sm hover:opacity-95 transition-opacity"
          >
            {copy.reserveBtn}
          </button>
        </div>
      </div>
    </article>
  );
});
