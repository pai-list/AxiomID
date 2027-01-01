"use client";

import React, { useState } from "react";
import { ArrowLeftRight, Calendar, Minus, Plus, Search, Users } from "lucide-react";
import type { Language } from "@/app/context/language-context";
import {
  CITY_HUBS,
  type AlphaTravelTheme,
  type StayXCategory,
  type StayXCopy,
} from "./stayx-catalog";

interface AlphaTravelSearchBarProps {
  category: StayXCategory;
  origin: string;
  selectedCity: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  cabin: "economy" | "business";
  oneWay: boolean;
  searchQuery: string;
  loading: boolean;
  nights: number;
  language: Language;
  copy: StayXCopy;
  theme: AlphaTravelTheme;
  onSearchQueryChange: (val: string) => void;
  onSelectCityInstant: (cityCode: string) => void;
  onOneWayChange: (val: boolean) => void;
  onCabinChange: (val: "economy" | "business") => void;
  onCommitSearch: (next: {
    origin: string;
    city: string;
    checkIn: string;
    checkOut: string;
    adults: number;
  }) => void;
}

export function AlphaTravelSearchBar({
  category,
  origin,
  selectedCity,
  checkIn,
  checkOut,
  adults,
  cabin,
  oneWay,
  searchQuery,
  loading,
  nights,
  language,
  copy,
  theme,
  onSearchQueryChange,
  onSelectCityInstant,
  onOneWayChange,
  onCabinChange,
  onCommitSearch,
}: AlphaTravelSearchBarProps) {
  const isLight = theme === "light";
  const [draftOrigin, setDraftOrigin] = useState(origin);
  const [draftCity, setDraftCity] = useState(selectedCity);
  const [draftCheckIn, setDraftCheckIn] = useState(checkIn);
  const [draftCheckOut, setDraftCheckOut] = useState(checkOut);
  const [draftAdults, setDraftAdults] = useState(adults);

  // Keep local drafts synced when parent updates via city pill or heatmap
  const [prevPropsKey, setPrevPropsKey] = useState(`${origin}:${selectedCity}:${checkIn}:${checkOut}:${adults}`);
  const nextPropsKey = `${origin}:${selectedCity}:${checkIn}:${checkOut}:${adults}`;
  if (prevPropsKey !== nextPropsKey) {
    setPrevPropsKey(nextPropsKey);
    setDraftOrigin(origin);
    setDraftCity(selectedCity);
    setDraftCheckIn(checkIn);
    setDraftCheckOut(checkOut);
    setDraftAdults(adults);
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCommitSearch({
      origin: draftOrigin,
      city: draftCity,
      checkIn: draftCheckIn,
      checkOut: draftCheckOut,
      adults: draftAdults,
    });
  };

  const handleSwap = () => {
    if (draftCity === "ALL") return;
    const nextOrigin = draftCity;
    const nextCity = draftOrigin;
    setDraftOrigin(nextOrigin);
    setDraftCity(nextCity);
    onCommitSearch({
      origin: nextOrigin,
      city: nextCity,
      checkIn: draftCheckIn,
      checkOut: draftCheckOut,
      adults: draftAdults,
    });
  };

  const capsuleClass = isLight
    ? "bg-white border-zinc-200 shadow-[0_6px_28px_rgba(15,23,42,0.08)]"
    : "bg-[#0c1222]/95 border-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.45)]";
  const dividerClass = isLight ? "border-zinc-200" : "border-white/10";
  const labelClass = isLight ? "text-zinc-500" : "text-zinc-400";
  const inputClass = isLight
    ? "text-zinc-900 placeholder:text-zinc-400"
    : "text-white placeholder:text-zinc-500";
  const pillInactiveClass = isLight
    ? "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
    : "border-white/10 bg-black/30 text-zinc-300 hover:bg-white/10 hover:text-white";
  const pillActiveClass = isLight
    ? "bg-zinc-900 text-white border-zinc-900"
    : "bg-white text-zinc-950 border-white";

  return (
    <div className="space-y-3">
      {/* Flight Trip Mode Row */}
      {category === "flights" && (
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex rounded-full border p-0.5 ${
              isLight ? "border-zinc-200 bg-zinc-100" : "border-white/10 bg-black/45"
            }`}
          >
            <button
              type="button"
              onClick={() => onOneWayChange(false)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                !oneWay
                  ? isLight
                    ? "bg-white text-zinc-900 shadow-sm"
                    : "bg-sky-500 text-zinc-950"
                  : isLight
                    ? "text-zinc-600 hover:text-zinc-900"
                    : "text-zinc-300 hover:text-white"
              }`}
            >
              {copy.roundTripLabel}
            </button>
            <button
              type="button"
              onClick={() => onOneWayChange(true)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                oneWay
                  ? isLight
                    ? "bg-white text-zinc-900 shadow-sm"
                    : "bg-sky-500 text-zinc-950"
                  : isLight
                    ? "text-zinc-600 hover:text-zinc-900"
                    : "text-zinc-300 hover:text-white"
              }`}
            >
              {copy.oneWayLabel}
            </button>
          </div>

          <div
            className={`inline-flex rounded-full border p-0.5 ${
              isLight ? "border-zinc-200 bg-zinc-100" : "border-white/10 bg-black/45"
            }`}
          >
            <button
              type="button"
              onClick={() => onCabinChange("economy")}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                cabin === "economy"
                  ? isLight
                    ? "bg-white text-zinc-900 shadow-sm"
                    : "bg-amber-500 text-zinc-950"
                  : isLight
                    ? "text-zinc-600 hover:text-zinc-900"
                    : "text-zinc-300 hover:text-white"
              }`}
            >
              {copy.cabinEconomy}
            </button>
            <button
              type="button"
              onClick={() => onCabinChange("business")}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                cabin === "business"
                  ? isLight
                    ? "bg-white text-zinc-900 shadow-sm"
                    : "bg-amber-500 text-zinc-950"
                  : isLight
                    ? "text-zinc-600 hover:text-zinc-900"
                    : "text-zinc-300 hover:text-white"
              }`}
            >
              {copy.cabinBusiness}
            </button>
          </div>
        </div>
      )}

      {/* Airbnb Unified Floating Search Capsule */}
      <form
        onSubmit={handleSubmit}
        className={`rounded-3xl lg:rounded-full border p-2 transition-colors ${capsuleClass}`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-2 lg:gap-0">
          {/* Origin + Swap + Destination */}
          <div className={`flex items-center gap-1.5 px-3 py-1.5 lg:flex-[1.5] lg:border-e ${dividerClass}`}>
            <div className="min-w-0 flex-1">
              <label className={`block text-[10px] font-bold uppercase tracking-wider ${labelClass}`}>
                {copy.originLabel}
              </label>
              <select
                value={draftOrigin}
                onChange={(e) => setDraftOrigin(e.target.value)}
                className={`w-full bg-transparent text-xs font-semibold focus:outline-none ${inputClass}`}
              >
                {CITY_HUBS.map((hub) => (
                  <option
                    key={hub.code}
                    value={hub.code}
                    className={isLight ? "bg-white text-zinc-900" : "bg-[#0c1222] text-white"}
                  >
                    {hub.code} · {hub.city[language]}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              data-testid="alpha-travel-swap-btn"
              disabled={draftCity === "ALL"}
              onClick={handleSwap}
              title={copy.swapLocationsLabel}
              aria-label={copy.swapLocationsLabel}
              className={`shrink-0 rounded-full border p-1.5 transition-colors disabled:opacity-35 ${
                isLight
                  ? "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-200"
                  : "border-white/15 bg-white/5 text-sky-300 hover:bg-white/15"
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>

            <div className="min-w-0 flex-1">
              <label className={`block text-[10px] font-bold uppercase tracking-wider ${labelClass}`}>
                {copy.whereToLabel}
              </label>
              <select
                value={draftCity}
                onChange={(e) => setDraftCity(e.target.value)}
                className={`w-full bg-transparent text-xs font-semibold focus:outline-none ${inputClass}`}
              >
                <option
                  value="ALL"
                  className={isLight ? "bg-white text-zinc-900" : "bg-[#0c1222] text-white"}
                >
                  {copy.allDestinations}
                </option>
                {CITY_HUBS.map((hub) => (
                  <option
                    key={hub.code}
                    value={hub.code}
                    className={isLight ? "bg-white text-zinc-900" : "bg-[#0c1222] text-white"}
                  >
                    {hub.code} · {hub.city[language]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Dates */}
          <div className={`flex items-center gap-2 px-3 py-1.5 lg:flex-[1.2] lg:border-e ${dividerClass}`}>
            <Calendar className={`h-4 w-4 shrink-0 ${isLight ? "text-rose-500" : "text-sky-400"}`} />
            <div className="min-w-0 flex-1">
              <label className={`block text-[10px] font-bold uppercase tracking-wider ${labelClass}`}>
                {copy.checkInSearchLabel}
              </label>
              <input
                type="date"
                value={draftCheckIn}
                onChange={(e) => setDraftCheckIn(e.target.value)}
                className={`w-full bg-transparent text-xs font-semibold focus:outline-none ${inputClass}`}
              />
            </div>

            {!(category === "flights" && oneWay) && (
              <div className="min-w-0 flex-1">
                <label className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${labelClass}`}>
                  <span>{copy.checkOutSearchLabel}</span>
                  <span className="rounded bg-amber-500/20 px-1 text-[9px] font-bold text-amber-500">
                    {nights}n
                  </span>
                </label>
                <input
                  type="date"
                  value={draftCheckOut}
                  min={draftCheckIn}
                  onChange={(e) => setDraftCheckOut(e.target.value)}
                  className={`w-full bg-transparent text-xs font-semibold focus:outline-none ${inputClass}`}
                />
              </div>
            )}
          </div>

          {/* Guests Stepper */}
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 lg:flex-[0.85]">
            <div className="flex items-center gap-2 min-w-0">
              <Users className={`h-4 w-4 shrink-0 ${isLight ? "text-rose-500" : "text-amber-400"}`} />
              <div>
                <span className={`block text-[10px] font-bold uppercase tracking-wider ${labelClass}`}>
                  {copy.guestsCountLabel}
                </span>
                <span className={`text-xs font-bold ${inputClass}`}>
                  {draftAdults} {copy.guestsLabel}
                </span>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                aria-label={copy.guestsDecrementLabel}
                disabled={draftAdults <= 1}
                onClick={() => setDraftAdults((v) => Math.max(1, v - 1))}
                className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors disabled:opacity-35 ${
                  isLight
                    ? "border-zinc-300 text-zinc-700 hover:bg-zinc-100"
                    : "border-white/20 text-zinc-200 hover:bg-white/10"
                }`}
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label={copy.guestsIncrementLabel}
                disabled={draftAdults >= 9}
                onClick={() => setDraftAdults((v) => Math.min(9, v + 1))}
                className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors disabled:opacity-35 ${
                  isLight
                    ? "border-zinc-300 text-zinc-700 hover:bg-zinc-100"
                    : "border-white/20 text-zinc-200 hover:bg-white/10"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Primary Search CTA */}
          <button
            type="submit"
            data-testid="alpha-travel-search-btn"
            disabled={loading}
            className="inline-flex h-12 w-full lg:w-auto shrink-0 items-center justify-center gap-2 rounded-2xl lg:rounded-full bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 px-6 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            <Search className="h-4 w-4" />
            <span>{copy.searchBtn}</span>
          </button>
        </div>
      </form>

      {/* Instant Filter + Destination City Pills Rail */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative sm:w-72 shrink-0">
          <Search className={`pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-3.5 w-3.5 ${labelClass}`} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={copy.searchPlaceholder}
            className={`w-full rounded-full border ps-9 pe-4 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-sky-400/50 ${
              isLight
                ? "border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400"
                : "border-white/10 bg-black/40 text-white placeholder:text-zinc-500"
            }`}
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => onSelectCityInstant("ALL")}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold transition-colors ${
              selectedCity === "ALL" ? pillActiveClass : pillInactiveClass
            }`}
          >
            {copy.allDestinations}
          </button>
          {CITY_HUBS.map((hub) => (
            <button
              key={hub.code}
              type="button"
              onClick={() => onSelectCityInstant(hub.code)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold transition-colors ${
                selectedCity === hub.code ? pillActiveClass : pillInactiveClass
              }`}
            >
              {hub.city[language]}{" "}
              <span className="opacity-65 font-mono text-[10px]">({hub.code})</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
