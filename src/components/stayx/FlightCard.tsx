"use client";

import React, { memo } from "react";
import { ExternalLink, Leaf, Luggage, Plane, Sparkles, Tag } from "lucide-react";
import type { Language } from "@/app/context/language-context";
import {
  formatStayXPrice,
  type AlphaTravelTheme,
  type FlightListing,
  type LiveCurrencyRates,
  type StayXCopy,
  type StayXCurrency,
} from "./stayx-catalog";

interface FlightCardProps {
  flight: FlightListing;
  adults: number;
  currency: StayXCurrency;
  rates: LiveCurrencyRates | null;
  showTotal: boolean;
  language: Language;
  copy: StayXCopy;
  theme: AlphaTravelTheme;
  onSelect: (flight: FlightListing) => void;
}

function getSafeExternalFlightUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function isGoogleFlightsBookingUrl(safeUrl: string | null): boolean {
  if (!safeUrl) return false;
  try {
    const parsed = new URL(safeUrl);
    return parsed.hostname === "www.google.com" || parsed.hostname === "google.com";
  } catch {
    return false;
  }
}

export const FlightCard = memo(function FlightCard({
  flight,
  adults,
  currency,
  rates,
  showTotal,
  language,
  copy,
  theme,
  onSelect,
}: FlightCardProps) {
  const isLight = theme === "light";
  const initials = (flight.airlineCode || flight.airline).slice(0, 2).toUpperCase();
  const totalUsd = flight.priceUsd * Math.max(1, adults);
  const displayUsd = showTotal ? totalUsd : flight.priceUsd;
  const hasReturnLeg = Boolean(!flight.oneWay && flight.returnDate);
  const safeBookUrl = getSafeExternalFlightUrl(flight.bookUrl);
  const hasGoogleDeepLink = isGoogleFlightsBookingUrl(safeBookUrl);

  const cabinLabel = flight.cabin.replace("_", " ").toUpperCase();
  const aircraftInfo = [flight.aircraft, flight.legroom].filter(Boolean).join(" · ");
  const layoverSummary =
    flight.layovers && flight.layovers.length > 0
      ? `${copy.layoverViaLabel} ${flight.layovers.map((l) => `${l.airport} (${l.duration})`).join(", ")}`
      : null;
  const returnLayoverSummary =
    flight.returnLayovers && flight.returnLayovers.length > 0
      ? `${copy.layoverViaLabel} ${flight.returnLayovers.map((l) => `${l.airport} (${l.duration})`).join(", ")}`
      : null;

  return (
    <article
      data-testid={`alpha-travel-flight-${flight.id}`}
      className={`overflow-hidden rounded-2xl border transition-all [contain:layout_style_paint] ${
        isLight
          ? "border-zinc-200 bg-white shadow-sm hover:border-sky-400 hover:shadow-md"
          : "border-white/10 bg-[#0b1120]/90 hover:border-amber-400/45"
      }`}
    >
      <div className="flex flex-col md:flex-row">
        {/* Left Boarding-Pass Schedule */}
        <div className="flex-1 p-4 sm:p-5 space-y-3.5">
          {/* Airline Header + Smart Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 font-mono text-xs font-extrabold text-white shadow-sm">
                {initials}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className={`text-sm font-bold leading-tight ${isLight ? "text-zinc-900" : "text-white"}`}>
                    {flight.airline}
                  </p>
                  {flight.flightNumber && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        isLight
                          ? "bg-zinc-100 text-zinc-700"
                          : "bg-white/10 text-sky-200"
                      }`}
                    >
                      {flight.flightNumber}
                    </span>
                  )}
                </div>
                <p className={`text-[10.5px] font-mono ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                  {cabinLabel} · {flight.seller || "Google Flights (fli MCP)"}
                  {aircraftInfo ? ` · ${aircraftInfo}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {flight.badge === "cheapest" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
                  <Tag className="h-2.5 w-2.5" />
                  {copy.cheapestTag}
                </span>
              )}
              {flight.badge === "direct_best" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
                  <Sparkles className="h-2.5 w-2.5" />
                  {copy.bestDirectTag}
                </span>
              )}
              {flight.emissionsTag === "lower" && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                    isLight
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                      : "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                  }`}
                >
                  <Leaf className="h-2.5 w-2.5" />
                  {typeof flight.emissionsDeltaPct === "number" && flight.emissionsDeltaPct < 0
                    ? `${flight.emissionsDeltaPct}% CO₂`
                    : copy.lowerEmissionsTag}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  isLight
                    ? "border-zinc-200 bg-zinc-50 text-zinc-700"
                    : "border-white/10 bg-white/5 text-zinc-300"
                }`}
              >
                <Luggage className="h-3 w-3 text-amber-500" />
                {flight.baggageKg}kg
              </span>
            </div>
          </div>

          {/* Outbound Leg */}
          <div className="flex items-center gap-3">
            <span
              className={`hidden sm:inline-block w-16 shrink-0 rounded-md px-2 py-0.5 text-center font-mono text-[9.5px] font-bold uppercase ${
                isLight ? "bg-sky-50 text-sky-700" : "bg-sky-500/15 text-sky-300"
              }`}
            >
              {copy.outboundLegLabel}
            </span>

            <div className="w-16 shrink-0">
              <p className={`font-mono text-base font-extrabold ${isLight ? "text-zinc-900" : "text-white"}`}>
                {flight.departTime}
              </p>
              <p className={`text-[10.5px] font-semibold ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                {flight.originCode} · {flight.originCity[language]}
              </p>
            </div>

            <div className="flex-1 flex flex-col items-center px-1">
              <span className={`font-mono text-[10px] ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                {flight.duration}
              </span>
              <div className="my-1 flex w-full items-center gap-1.5">
                <span className={`h-px flex-1 ${isLight ? "bg-zinc-300" : "bg-white/25"}`} />
                <Plane className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                <span className={`h-px flex-1 ${isLight ? "bg-zinc-300" : "bg-white/25"}`} />
              </div>
              <span
                className={`text-center text-[9.5px] font-bold ${
                  flight.stops === 0 ? "text-emerald-500" : "text-amber-500"
                }`}
              >
                {flight.stops === 0 ? copy.nonStop : `${flight.stops} ${copy.stopsLabel}`}
                {layoverSummary ? ` · ${layoverSummary}` : ""}
                {flight.departureDate ? ` · ${flight.departureDate}` : ""}
              </span>
            </div>

            <div className="w-16 shrink-0 text-end">
              <p className={`font-mono text-base font-extrabold ${isLight ? "text-zinc-900" : "text-white"}`}>
                {flight.arriveTime}
              </p>
              <p className={`text-[10.5px] font-semibold ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                {flight.destCode} · {flight.destCity[language]}
              </p>
            </div>
          </div>

          {/* Return Leg (when round-trip) */}
          {hasReturnLeg && (
            <div
              className={`flex items-center gap-3 border-t pt-3 ${
                isLight ? "border-zinc-100" : "border-white/10"
              }`}
            >
              <span
                className={`hidden sm:inline-block w-16 shrink-0 rounded-md px-2 py-0.5 text-center font-mono text-[9.5px] font-bold uppercase ${
                  isLight ? "bg-amber-50 text-amber-700" : "bg-amber-500/15 text-amber-300"
                }`}
              >
                {copy.returnLegLabel}
              </span>

              <div className="w-16 shrink-0">
                <p className={`font-mono text-base font-extrabold ${isLight ? "text-zinc-900" : "text-white"}`}>
                  {flight.returnDepartTime || "--:--"}
                </p>
                <p className={`text-[10.5px] font-semibold ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                  {flight.destCode}
                  {flight.returnFlightNumber ? ` · ${flight.returnFlightNumber}` : ""}
                </p>
              </div>

              <div className="flex-1 flex flex-col items-center px-1">
                <span className={`font-mono text-[10px] ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                  {flight.returnDuration || flight.returnDate}
                </span>
                <div className="my-1 flex w-full items-center gap-1.5">
                  <span className={`h-px flex-1 ${isLight ? "bg-zinc-300" : "bg-white/25"}`} />
                  <Plane className="h-3.5 w-3.5 rotate-180 text-amber-500 shrink-0" />
                  <span className={`h-px flex-1 ${isLight ? "bg-zinc-300" : "bg-white/25"}`} />
                </div>
                <span
                  className={`text-center text-[9.5px] font-bold ${
                    (flight.returnStops ?? 0) === 0 ? "text-emerald-500" : "text-amber-500"
                  }`}
                >
                  {(flight.returnStops ?? 0) === 0
                    ? copy.nonStop
                    : `${flight.returnStops} ${copy.stopsLabel}`}
                  {returnLayoverSummary ? ` · ${returnLayoverSummary}` : ""}
                  {flight.returnDate ? ` · ${flight.returnDate}` : ""}
                </span>
              </div>

              <div className="w-16 shrink-0 text-end">
                <p className={`font-mono text-base font-extrabold ${isLight ? "text-zinc-900" : "text-white"}`}>
                  {flight.returnArriveTime || "--:--"}
                </p>
                <p className={`text-[10.5px] font-semibold ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                  {flight.originCode}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Dashed Ticket Stub Price Column */}
        <div
          className={`flex md:flex-col items-center md:justify-center justify-between gap-2.5 border-t md:border-t-0 md:border-s border-dashed p-4 md:w-52 shrink-0 ${
            isLight
              ? "border-zinc-200 bg-zinc-50/70"
              : "border-white/15 bg-black/25"
          }`}
        >
          <div className="text-start md:text-center">
            <span
              className={`block font-mono text-2xl font-extrabold ${
                isLight ? "text-zinc-900" : "text-amber-300"
              }`}
            >
              {formatStayXPrice(displayUsd, currency, rates)}
            </span>
            <span className={`block text-[10.5px] ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
              {showTotal
                ? `${copy.totalForTravelers} ${adults} ${copy.guestsLabel}`
                : copy.perPassenger}
            </span>
            {!showTotal && adults > 1 && (
              <span className={`block text-[9.5px] font-mono ${isLight ? "text-zinc-400" : "text-zinc-500"}`}>
                {formatStayXPrice(totalUsd, currency, rates)} ({adults}×)
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1.5 md:w-full">
            <button
              type="button"
              onClick={() => onSelect(flight)}
              className="rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:opacity-95 transition-opacity md:w-full"
            >
              {copy.selectFlightBtn}
            </button>

            {safeBookUrl && hasGoogleDeepLink && (
              <a
                href={safeBookUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid={`alpha-travel-google-flights-link-${flight.id}`}
                className={`inline-flex items-center justify-center gap-1 rounded-xl border px-3 py-1.5 text-[10.5px] font-bold transition-colors md:w-full ${
                  isLight
                    ? "border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100"
                    : "border-sky-400/30 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20"
                }`}
              >
                <span>{copy.openGoogleFlightsBtn}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
});
