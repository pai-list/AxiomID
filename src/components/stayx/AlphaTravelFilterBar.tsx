"use client";

import React from "react";
import {
  ArrowUpDown,
  Building2,
  Coffee,
  Compass,
  Heart,
  LayoutGrid,
  Map as MapIcon,
  Plane,
  RefreshCw,
  Sparkles,
  Star,
} from "lucide-react";
import type {
  AlphaTravelTheme,
  StayXCategory,
  StayXCopy,
  TravelSortMode,
} from "./stayx-catalog";

interface AlphaTravelFilterBarProps {
  category: StayXCategory;
  staysCount: number;
  flightsCount: number;
  packagesCount: number;
  sortMode: TravelSortMode;
  topRatedOnly: boolean;
  breakfastOnly: boolean;
  directOnly: boolean;
  savedOnly: boolean;
  wishlistCount: number;
  showTotal: boolean;
  viewMode: "grid" | "split";
  loading: boolean;
  copy: StayXCopy;
  theme: AlphaTravelTheme;
  onCategoryChange: (cat: StayXCategory) => void;
  onSortChange: (mode: TravelSortMode) => void;
  onToggleTopRated: () => void;
  onToggleBreakfast: () => void;
  onToggleDirect: () => void;
  onToggleSaved: () => void;
  onToggleShowTotal: () => void;
  onToggleViewMode: () => void;
  onRefresh: () => void;
}

export function AlphaTravelFilterBar({
  category,
  staysCount,
  flightsCount,
  packagesCount,
  sortMode,
  topRatedOnly,
  breakfastOnly,
  directOnly,
  savedOnly,
  wishlistCount,
  showTotal,
  viewMode,
  loading,
  copy,
  theme,
  onCategoryChange,
  onSortChange,
  onToggleTopRated,
  onToggleBreakfast,
  onToggleDirect,
  onToggleSaved,
  onToggleShowTotal,
  onToggleViewMode,
  onRefresh,
}: AlphaTravelFilterBarProps) {
  const isLight = theme === "light";

  const inactiveTabClass = isLight
    ? "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
    : "border-white/10 bg-black/30 text-zinc-300 hover:bg-white/10 hover:text-white";
  const activeTabClass = isLight
    ? "border-zinc-900 bg-zinc-900 text-white shadow-sm"
    : "border-transparent bg-gradient-to-r from-sky-500 to-amber-500 text-zinc-950 shadow-md";

  const chipClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
      active
        ? isLight
          ? "border-rose-500 bg-rose-50 text-rose-700"
          : "border-sky-400 bg-sky-500/20 text-sky-200"
        : isLight
          ? "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
          : "border-white/10 bg-black/35 text-zinc-300 hover:bg-white/10"
    }`;

  return (
    <div className="space-y-3">
      {/* Primary Category Tabs + Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "stays", label: `${copy.tabStays} (${staysCount})`, icon: Building2 },
              { id: "flights", label: `${copy.tabFlights} (${flightsCount})`, icon: Plane },
              { id: "packages", label: `${copy.tabPackages} (${packagesCount})`, icon: Compass },
              { id: "concierge", label: copy.tabConcierge, icon: Sparkles },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-testid={`alpha-travel-tab-${id}`}
              onClick={() => onCategoryChange(id)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-all ${
                category === id ? activeTabClass : inactiveTabClass
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
            isLight
              ? "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
              : "border-sky-400/30 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25"
          }`}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{copy.refreshLiveBtn}</span>
        </button>
      </div>

      {/* Smart Filters, Sort, Total Price Toggle & Map Toggle */}
      {category !== "concierge" && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 ${
            isLight
              ? "border-zinc-200 bg-white/90"
              : "border-white/10 bg-white/[0.03]"
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Sort Select */}
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] ${
                isLight
                  ? "border-zinc-200 bg-zinc-50 text-zinc-700"
                  : "border-white/10 bg-black/45 text-zinc-300"
              }`}
            >
              <ArrowUpDown className="h-3 w-3 opacity-70" />
              <label htmlFor="alpha-travel-sort-select" className="sr-only">
                {copy.sortLabel}
              </label>
              <select
                id="alpha-travel-sort-select"
                data-testid="alpha-travel-sort-select"
                value={sortMode}
                onChange={(e) => onSortChange(e.target.value as TravelSortMode)}
                className="bg-transparent font-semibold focus:outline-none"
              >
                <option value="recommended" className={isLight ? "bg-white text-zinc-900" : "bg-[#0c1222] text-white"}>
                  {copy.sortRecommended}
                </option>
                <option value="price_asc" className={isLight ? "bg-white text-zinc-900" : "bg-[#0c1222] text-white"}>
                  {copy.sortPriceLow}
                </option>
                {category !== "flights" && (
                  <option value="rating_desc" className={isLight ? "bg-white text-zinc-900" : "bg-[#0c1222] text-white"}>
                    {copy.sortTopRated}
                  </option>
                )}
                {category === "stays" && (
                  <option value="distance_asc" className={isLight ? "bg-white text-zinc-900" : "bg-[#0c1222] text-white"}>
                    {copy.sortClosest}
                  </option>
                )}
              </select>
            </div>

            {category !== "flights" && (
              <button
                type="button"
                aria-pressed={topRatedOnly}
                onClick={onToggleTopRated}
                className={chipClass(topRatedOnly)}
              >
                <Star className="h-3 w-3" />
                <span>{copy.filterTopRated}</span>
              </button>
            )}

            {category === "stays" && (
              <button
                type="button"
                aria-pressed={breakfastOnly}
                onClick={onToggleBreakfast}
                className={chipClass(breakfastOnly)}
              >
                <Coffee className="h-3 w-3" />
                <span>{copy.filterBreakfast}</span>
              </button>
            )}

            {category === "flights" && (
              <button
                type="button"
                aria-pressed={directOnly}
                onClick={onToggleDirect}
                className={chipClass(directOnly)}
              >
                <Plane className="h-3 w-3" />
                <span>{copy.filterDirectOnly}</span>
              </button>
            )}

            {category === "stays" && (
              <button
                type="button"
                aria-pressed={savedOnly}
                onClick={onToggleSaved}
                className={chipClass(savedOnly)}
              >
                <Heart className={`h-3 w-3 ${savedOnly ? "fill-current" : ""}`} />
                <span>
                  {copy.filterSavedOnly} ({wishlistCount})
                </span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Airbnb Total Price Toggle */}
            <button
              type="button"
              data-testid="alpha-travel-total-toggle"
              aria-pressed={showTotal}
              onClick={onToggleShowTotal}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                showTotal
                  ? isLight
                    ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                    : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                  : isLight
                    ? "border-zinc-200 bg-white text-zinc-600"
                    : "border-white/10 bg-black/40 text-zinc-300"
              }`}
            >
              <span>{copy.showTotalToggle}</span>
              <span
                className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                  showTotal ? "bg-emerald-500 justify-end" : isLight ? "bg-zinc-300 justify-start" : "bg-zinc-700 justify-start"
                }`}
              >
                <span className="h-3 w-3 rounded-full bg-white shadow-sm" />
              </span>
            </button>

            {/* Split Map Toggle on Stays */}
            {category === "stays" && (
              <button
                type="button"
                data-testid="alpha-travel-map-toggle"
                aria-pressed={viewMode === "split"}
                onClick={onToggleViewMode}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition-colors ${
                  viewMode === "split"
                    ? isLight
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-amber-400 bg-amber-500 text-zinc-950"
                    : isLight
                      ? "border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100"
                      : "border-white/15 bg-black/45 text-zinc-200 hover:bg-white/10"
                }`}
              >
                {viewMode === "split" ? (
                  <>
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span>{copy.viewGridOnly}</span>
                  </>
                ) : (
                  <>
                    <MapIcon className="h-3.5 w-3.5" />
                    <span>{copy.viewSplitMap}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
