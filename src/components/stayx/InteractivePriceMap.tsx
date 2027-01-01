"use client";

import React, { memo, useMemo, useState } from "react";
import { ExternalLink, MapPin, Star, ZoomIn, ZoomOut } from "lucide-react";
import type { Language } from "@/app/context/language-context";
import {
  CITY_HUB_BY_CODE,
  formatStayXPrice,
  type AlphaTravelTheme,
  type LiveCurrencyRates,
  type StayListing,
  type StayXCopy,
  type StayXCurrency,
} from "./stayx-catalog";

interface InteractivePriceMapProps {
  stays: readonly StayListing[];
  selectedCity: string;
  currency: StayXCurrency;
  rates: LiveCurrencyRates | null;
  nights: number;
  showTotal: boolean;
  highlightedStayId: string | null;
  language: Language;
  copy: StayXCopy;
  theme: AlphaTravelTheme;
  onSelectPin: (stayId: string) => void;
  onInspect: (stay: StayListing) => void;
  onReserve: (stay: StayListing) => void;
}

interface ProjectedPin {
  stay: StayListing;
  xPct: number;
  yPct: number;
}

const PIN_MIN_DX = 11;
const PIN_MIN_DY = 6.5;

function clampPin(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function pushAxisPair(
  aVal: number,
  bVal: number,
  dir: number,
  shift: number,
  min: number,
  max: number,
): [number, number] {
  const nextA = clampPin(aVal - dir * shift, min, max);
  const nextB = clampPin(bVal + dir * shift, min, max);
  const appliedA = Math.abs(nextA - aVal);
  const appliedB = Math.abs(nextB - bVal);
  const leftoverA = Math.max(0, shift - appliedA);
  const leftoverB = Math.max(0, shift - appliedB);
  return [
    clampPin(nextA - dir * leftoverB, min, max),
    clampPin(nextB + dir * leftoverA, min, max),
  ];
}

function separateOverlappingPins(pins: ProjectedPin[]): ProjectedPin[] {
  const result = pins.map((pin) => ({ ...pin }));
  const maxIterations = 12;
  for (let iter = 0; iter < maxIterations; iter += 1) {
    let moved = false;
    for (let i = 0; i < result.length; i += 1) {
      for (let j = i + 1; j < result.length; j += 1) {
        const a = result[i];
        const b = result[j];
        const dx = b.xPct - a.xPct;
        const dy = b.yPct - a.yPct;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        if (absDx < PIN_MIN_DX && absDy < PIN_MIN_DY) {
          moved = true;
          if (absDx < 0.01 && absDy < 0.01) {
            const angle = ((i + j) * Math.PI) / 3;
            const pushX = Math.cos(angle) * (PIN_MIN_DX / 2 + 0.5);
            const pushY = Math.sin(angle) * (PIN_MIN_DY / 2 + 0.5);
            [a.xPct, b.xPct] = pushAxisPair(a.xPct, b.xPct, pushX >= 0 ? 1 : -1, Math.abs(pushX), 9, 91);
            [a.yPct, b.yPct] = pushAxisPair(a.yPct, b.yPct, pushY >= 0 ? 1 : -1, Math.abs(pushY), 13, 68);
          } else {
            const overlapX = PIN_MIN_DX - absDx;
            const overlapY = PIN_MIN_DY - absDy;
            const dirX = dx >= 0 ? 1 : -1;
            const dirY = dy >= 0 ? 1 : -1;
            if (overlapY <= overlapX) {
              [a.yPct, b.yPct] = pushAxisPair(a.yPct, b.yPct, dirY, overlapY / 2 + 0.25, 13, 68);
              [a.xPct, b.xPct] = pushAxisPair(a.xPct, b.xPct, dirX, overlapX * 0.15, 9, 91);
            } else {
              [a.xPct, b.xPct] = pushAxisPair(a.xPct, b.xPct, dirX, overlapX / 2 + 0.25, 9, 91);
              [a.yPct, b.yPct] = pushAxisPair(a.yPct, b.yPct, dirY, overlapY * 0.15, 13, 68);
            }
          }
        }
      }
    }
    if (!moved) break;
  }
  return result;
}

export const InteractivePriceMap = memo(function InteractivePriceMap({
  stays,
  selectedCity,
  currency,
  rates,
  nights,
  showTotal,
  highlightedStayId,
  language,
  copy,
  theme,
  onSelectPin,
  onInspect,
  onReserve,
}: InteractivePriceMapProps) {
  const isLight = theme === "light";
  const [zoom, setZoom] = useState(1);
  const [activePinId, setActivePinId] = useState<string | null>(stays[0]?.id ?? null);

  const cityHub = selectedCity !== "ALL" ? CITY_HUB_BY_CODE[selectedCity] : undefined;

  const projectedPins = useMemo<ProjectedPin[]>(() => {
    if (stays.length === 0) return [];
    const withGeo = stays.filter((s) => Boolean(s.geo));

    if (withGeo.length >= 2) {
      const lats = withGeo.map((s) => s.geo!.lat);
      const lngs = withGeo.map((s) => s.geo!.lng);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);
      const latSpan = Math.max(0.015, maxLat - minLat);
      const lngSpan = Math.max(0.015, maxLng - minLng);

      const rawPins = stays.map((stay, idx) => {
        if (!stay.geo) {
          const angle = (idx / Math.max(1, stays.length)) * Math.PI * 2;
          return {
            stay,
            xPct: 50 + Math.cos(angle) * 28,
            yPct: 48 + Math.sin(angle) * 24,
          };
        }
        const rawX = ((stay.geo.lng - minLng) / lngSpan) * 72 + 14;
        const rawY = ((maxLat - stay.geo.lat) / latSpan) * 60 + 14;
        const centeredX = 50 + (rawX - 50) * zoom;
        const centeredY = 44 + (rawY - 44) * zoom;
        return {
          stay,
          xPct: clampPin(centeredX, 9, 91),
          yPct: clampPin(centeredY, 13, 68),
        };
      });
      return separateOverlappingPins(rawPins);
    }

    return separateOverlappingPins(
      stays.map((stay, idx) => {
        const angle = (idx / Math.max(1, stays.length)) * Math.PI * 2;
        const radiusX = Math.min(34, 24 * zoom);
        const radiusY = Math.min(26, 20 * zoom);
        return {
          stay,
          xPct: 50 + Math.cos(angle) * radiusX,
          yPct: 44 + Math.sin(angle) * radiusY,
        };
      }),
    );
  }, [stays, zoom]);

  const effectiveActiveId = highlightedStayId ?? activePinId ?? stays[0]?.id ?? null;
  const activeStay = stays.find((s) => s.id === effectiveActiveId) ?? stays[0] ?? null;

  const mapBgStyle = isLight
    ? "bg-[#e8eff7] border-zinc-200"
    : "bg-[#081020] border-white/10";

  return (
    <div
      data-testid="alpha-travel-price-map"
      className={`relative h-[460px] lg:h-[620px] w-full overflow-hidden rounded-3xl border shadow-sm [contain:layout_style_paint] ${mapBgStyle}`}
    >
      {/* Subtle Geographic Grid & Distance Rings */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          isLight
            ? "bg-[radial-gradient(circle_at_50%_44%,rgba(14,165,233,0.14),transparent_62%),linear-gradient(to_right,rgba(15,23,42,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.06)_1px,transparent_1px)]"
            : "bg-[radial-gradient(circle_at_50%_44%,rgba(14,165,233,0.18),transparent_62%),linear-gradient(to_right,rgba(148,163,184,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.08)_1px,transparent_1px)]"
        } bg-[size:100%_100%,44px_44px,44px_44px]`}
      />

      {/* Top Header Overlay */}
      <div className="absolute top-3 start-3 end-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <div
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold shadow-sm backdrop-blur-md ${
            isLight
              ? "border-zinc-200/90 bg-white/90 text-zinc-900"
              : "border-white/15 bg-[#0c1428]/90 text-white"
          }`}
        >
          <MapPin className="h-3.5 w-3.5 text-rose-500" />
          <span>
            {copy.mapTitle}
            {cityHub ? ` · ${cityHub.city[language]}` : ""}
          </span>
        </div>

        <div
          className={`pointer-events-auto inline-flex items-center rounded-full border shadow-sm backdrop-blur-md p-0.5 ${
            isLight
              ? "border-zinc-200/90 bg-white/90 text-zinc-700"
              : "border-white/15 bg-[#0c1428]/90 text-zinc-200"
          }`}
        >
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoom <= 1}
            onClick={() => setZoom((z) => Math.max(1, Math.round((z - 0.5) * 10) / 10))}
            className="rounded-full p-1.5 hover:bg-black/10 disabled:opacity-35"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="px-1.5 font-mono text-[10px] font-bold">{zoom}x</span>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoom >= 2}
            onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.5) * 10) / 10))}
            className="rounded-full p-1.5 hover:bg-black/10 disabled:opacity-35"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Price Pin Markers */}
      {projectedPins.map(({ stay, xPct, yPct }) => {
        const isActive = stay.id === effectiveActiveId;
        const pinPrice = showTotal ? stay.pricePerNightUsd * nights : stay.pricePerNightUsd;

        return (
          <button
            key={stay.id}
            type="button"
            data-testid={`map-pin-${stay.id}`}
            onClick={() => {
              setActivePinId(stay.id);
              onSelectPin(stay.id);
            }}
            onMouseEnter={() => {
              setActivePinId(stay.id);
              onSelectPin(stay.id);
            }}
            style={{ left: `${xPct}%`, top: `${yPct}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2.5 py-1 font-mono text-[11px] font-extrabold shadow-md transition-transform ${
              isActive
                ? isLight
                  ? "z-30 scale-115 border-zinc-900 bg-zinc-900 text-white"
                  : "z-30 scale-115 border-amber-300 bg-amber-400 text-zinc-950"
                : isLight
                  ? "z-10 border-zinc-300 bg-white text-zinc-900 hover:z-20 hover:scale-105"
                  : "z-10 border-white/25 bg-[#0e172a] text-white hover:z-20 hover:scale-105"
            }`}
          >
            {formatStayXPrice(pinPrice, currency, rates)}
          </button>
        );
      })}

      {/* Bottom Selected Hotel Mini-Card */}
      {activeStay && (
        <div
          className={`absolute bottom-3 start-3 end-3 z-30 rounded-2xl border p-2.5 shadow-xl backdrop-blur-md ${
            isLight
              ? "border-zinc-200 bg-white/95 text-zinc-900"
              : "border-white/15 bg-[#0b1222]/95 text-white"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br ${activeStay.accentGradient}`}
            >
              {activeStay.imageUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={activeStay.imageUrl}
                  alt={activeStay.title[language]}
                  className="h-full w-full object-cover"
                />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-bold">{activeStay.title[language]}</span>
                {activeStay.rating > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10.5px] font-bold text-amber-500">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {activeStay.rating}
                  </span>
                )}
              </div>

              <p className={`text-[10.5px] ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                {activeStay.city[language]}
                {typeof activeStay.distanceKm === "number"
                  ? ` · ${activeStay.distanceKm} ${copy.kmFromCenter}`
                  : ""}
                {activeStay.bestOta ? ` · ${activeStay.bestOta}` : ""}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                <span className={`font-mono text-sm font-extrabold ${isLight ? "text-zinc-900" : "text-amber-300"}`}>
                  {formatStayXPrice(
                    showTotal ? activeStay.pricePerNightUsd * nights : activeStay.pricePerNightUsd,
                    currency,
                    rates,
                  )}
                </span>

                <div className="flex items-center gap-1.5">
                  {activeStay.geo && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${activeStay.geo.lat},${activeStay.geo.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold ${
                        isLight
                          ? "border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                          : "border-white/15 text-sky-300 hover:bg-white/10"
                      }`}
                    >
                      <span>{copy.openMapsBtn}</span>
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onInspect(activeStay)}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-semibold ${
                      isLight
                        ? "border-zinc-300 text-zinc-800 hover:bg-zinc-100"
                        : "border-white/15 text-zinc-200 hover:bg-white/10"
                    }`}
                  >
                    {copy.viewDealBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => onReserve(activeStay)}
                    className="rounded-lg bg-gradient-to-r from-rose-500 to-amber-500 px-2.5 py-1 text-[10px] font-bold text-white"
                  >
                    {copy.reserveBtn}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
