"use client";

import React, { memo, useEffect, useState } from "react";
import { CalendarDays, Loader2, Sparkles } from "lucide-react";
import {
  formatStayXPrice,
  type AlphaTravelTheme,
  type LiveCurrencyRates,
  type StayXCabin,
  type StayXCopy,
  type StayXCurrency,
} from "./stayx-catalog";

interface FlightDateBarEntry {
  date: string;
  return_date: string | null;
  price: number;
  per_passenger_price: number;
  currency: string;
  tier: "cheap" | "average" | "high";
  booking_url?: string;
}

interface FlightDatesApiResponse {
  cheapestDate: string | null;
  cheapestPriceUsd: number | null;
  source: string;
  dates: FlightDateBarEntry[];
}

interface FlightPriceCalendarStripProps {
  origin: string;
  destination: string;
  checkIn: string;
  nights: number;
  adults: number;
  cabin: StayXCabin;
  oneWay: boolean;
  currency: StayXCurrency;
  rates: LiveCurrencyRates | null;
  copy: StayXCopy;
  theme: AlphaTravelTheme;
  onSelectDate: (isoDate: string) => void;
}

export const FlightPriceCalendarStrip = memo(function FlightPriceCalendarStrip({
  origin,
  destination,
  checkIn,
  nights,
  adults,
  cabin,
  oneWay,
  currency,
  rates,
  copy,
  theme,
  onSelectDate,
}: FlightPriceCalendarStripProps) {
  const isLight = theme === "light";
  const [data, setData] = useState<FlightDatesApiResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!origin || !destination || destination === "ALL" || origin === destination) {
      setData(null);
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({
      origin,
      destination,
      departureDate: checkIn,
      tripDuration: String(nights),
      adults: String(adults),
      cabin,
      oneWay: String(oneWay),
    });

    const loadDates = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/alpha-travel/flight-dates?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) {
          if (!controller.signal.aborted) setData(null);
          return;
        }
        const json = (await res.json()) as FlightDatesApiResponse;
        if (!controller.signal.aborted && Array.isArray(json.dates) && json.dates.length > 0) {
          setData(json);
        }
      } catch {
        if (!controller.signal.aborted) setData(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void loadDates();
    return () => controller.abort();
  }, [adults, cabin, checkIn, destination, nights, oneWay, origin]);

  if (!origin || !destination || destination === "ALL" || origin === destination) {
    return null;
  }

  if (!loading && (!data || data.dates.length === 0)) {
    return null;
  }

  const prices = data ? data.dates.map((d) => d.per_passenger_price) : [];
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 1;
  const minPrice = prices.length > 0 ? Math.min(...prices) : 1;
  const priceSpan = Math.max(1, maxPrice - minPrice);

  return (
    <section
      data-testid="alpha-travel-flight-dates-strip"
      className={`rounded-2xl border p-4 space-y-2.5 [contain:layout_style_paint] ${
        isLight
          ? "border-zinc-200 bg-white shadow-sm"
          : "border-white/10 bg-[#0b1120]/90"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-sky-500 shrink-0" />
          <h3 className="text-xs sm:text-sm font-extrabold">
            {copy.flightDatesCalendarTitle}
          </h3>
          {data?.source && (
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
                isLight
                  ? "border-sky-200 bg-sky-50 text-sky-700"
                  : "border-sky-400/30 bg-sky-500/15 text-sky-200"
              }`}
            >
              {data.source}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 text-[10px] font-semibold">
          <span className="inline-flex items-center gap-1 text-emerald-500">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {copy.cheapDaysLabel}
          </span>
          <span className={isLight ? "inline-flex items-center gap-1 text-zinc-500" : "inline-flex items-center gap-1 text-zinc-400"}>
            <span className="h-2 w-2 rounded-full bg-sky-400" />
            {copy.averageDaysLabel}
          </span>
          <span className="inline-flex items-center gap-1 text-amber-500">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            {copy.peakDaysLabel}
          </span>
        </div>
      </div>

      {loading && !data ? (
        <div className="flex items-center gap-2 py-2 text-xs text-sky-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>{copy.loadingLiveOffers}</span>
        </div>
      ) : data ? (
        <>
          <p className={`text-[11px] ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
            {copy.flightDatesClickHint}
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
            {data.dates.map((entry) => {
              const isSelected = entry.date === checkIn;
              const isCheapest = entry.date === data.cheapestDate;
              const ratio = (entry.per_passenger_price - minPrice) / priceSpan;
              const barPct = Math.round(32 + ratio * 68);

              const cardStyle =
                entry.tier === "cheap"
                  ? isLight
                    ? "border-emerald-300 bg-emerald-50/90 text-emerald-950"
                    : "border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
                  : entry.tier === "high"
                    ? isLight
                      ? "border-amber-200 bg-amber-50/80 text-amber-950"
                      : "border-amber-400/35 bg-amber-500/10 text-amber-100"
                    : isLight
                      ? "border-zinc-200 bg-zinc-50 text-zinc-800"
                      : "border-white/10 bg-white/[0.04] text-zinc-200";

              const barFill =
                entry.tier === "cheap"
                  ? "bg-emerald-500"
                  : entry.tier === "high"
                    ? "bg-amber-500"
                    : "bg-sky-500";

              return (
                <button
                  key={entry.date}
                  type="button"
                  data-testid={`flight-date-bar-${entry.date}`}
                  onClick={() => onSelectDate(entry.date)}
                  className={`flex flex-col items-center justify-between rounded-xl border px-2 py-2 text-center transition-transform hover:scale-[1.03] ${cardStyle} ${
                    isSelected ? "ring-2 ring-sky-500" : ""
                  }`}
                >
                  <div className="flex items-center gap-1 font-mono text-[10px] font-bold">
                    <span>{entry.date.slice(5)}</span>
                    {isCheapest && <Sparkles className="h-2.5 w-2.5 text-emerald-500" />}
                  </div>

                  <div className="my-1.5 flex h-8 w-full items-end justify-center">
                    <span
                      style={{ height: `${barPct}%` }}
                      className={`w-3 rounded-t-md ${barFill} transition-all`}
                    />
                  </div>

                  <span className="font-mono text-[11px] font-extrabold">
                    {formatStayXPrice(entry.per_passenger_price, currency, rates)}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : null}
    </section>
  );
});
