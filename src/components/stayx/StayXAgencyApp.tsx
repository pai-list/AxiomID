"use client";

import React, { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck2,
  Globe,
  Mail,
  Moon,
  Sparkles,
  Star,
  Sun,
} from "lucide-react";
import { useLanguage, type Language } from "@/app/context/language-context";
import { useAuraEmbedMode } from "@/hooks/useAuraEmbedMode";
import {
  AURA_USER_AI_CHANGE_EVENT,
  getUserAIConfig,
  sendUserAIChat,
  type UserAIConfig,
} from "@/lib/ai/user-ai-store";
import { ConnectUserAIModal } from "@/components/os/ConnectUserAIModal";
import {
  STAYX_I18N,
  formatStayXPrice,
  type AlphaTravelTheme,
  type BookableItem,
  type FlightListing,
  type LiveCurrencyRates,
  type PackageListing,
  type StayListing,
  type StayXCabin,
  type StayXCategory,
  type StayXCurrency,
  type TravelSortMode,
} from "./stayx-catalog";
import { AlphaTravelSearchBar } from "./AlphaTravelSearchBar";
import { AlphaTravelFilterBar } from "./AlphaTravelFilterBar";
import { StayCard } from "./StayCard";
import { InteractivePriceMap } from "./InteractivePriceMap";
import { StayDetailModal } from "./StayDetailModal";
import { FlightCard } from "./FlightCard";
import { FlightPriceCalendarStrip } from "./FlightPriceCalendarStrip";
import { BookingDrawer, type BookingReceipt } from "./BookingDrawer";

const LANG_OPTIONS: readonly { id: Language; label: string }[] = [
  { id: "en", label: "EN" },
  { id: "ar", label: "العربية" },
  { id: "zh", label: "中文" },
  { id: "hi", label: "हिन्दी" },
];

const CURRENCY_OPTIONS: readonly StayXCurrency[] = ["USD", "KWD", "PI"];
const THEME_PREF_ID = "alpha_travel_theme";
const WISHLIST_STORE_ID = "alpha_travel_wishlist_v1";

function getDefaultDates(): { checkIn: string; checkOut: string } {
  const now = new Date();
  const inDate = new Date(now.getTime() + 7 * 86_400_000);
  const outDate = new Date(now.getTime() + 10 * 86_400_000);
  return {
    checkIn: inDate.toISOString().slice(0, 10),
    checkOut: outDate.toISOString().slice(0, 10),
  };
}

function addDays(isoDate: string, days: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(ms)) return isoDate;
  return new Date(ms + days * 86_400_000).toISOString().slice(0, 10);
}

interface LiveApiResponse {
  rates: LiveCurrencyRates;
  stays: StayListing[];
  flights: FlightListing[];
  packages: PackageListing[];
  meta: {
    fetchedAt: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    origin: string;
    city: string;
    adults: number;
    cabin: StayXCabin;
    oneWay: boolean;
    sources?: {
      flights?: string;
      hotels?: string;
      fx?: string;
    };
  };
}

export function StayXAgencyApp() {
  const { language, setLanguage } = useLanguage();
  const { isEmbedded } = useAuraEmbedMode();
  const copy = STAYX_I18N[language] ?? STAYX_I18N.en;
  const isRtl = language === "ar";
  const defaults = useMemo(() => getDefaultDates(), []);
  const [, startTransition] = useTransition();

  // Core UI state (deterministic defaults for SSR hydration safety)
  const [theme, setTheme] = useState<AlphaTravelTheme>("dark");
  const [category, setCategory] = useState<StayXCategory>("stays");
  const [currency, setCurrency] = useState<StayXCurrency>("USD");
  const [searchQuery, setSearchQuery] = useState("");
  const [origin, setOrigin] = useState<string>("KWI");
  const [selectedCity, setSelectedCity] = useState<string>("DXB");
  const [checkIn, setCheckIn] = useState<string>(defaults.checkIn);
  const [checkOut, setCheckOut] = useState<string>(defaults.checkOut);
  const [adults, setAdults] = useState<number>(2);
  const [cabin, setCabin] = useState<StayXCabin>("economy");
  const [oneWay, setOneWay] = useState<boolean>(false);

  // Airbnb + Booking.com experience state
  const [sortMode, setSortMode] = useState<TravelSortMode>("recommended");
  const [topRatedOnly, setTopRatedOnly] = useState(false);
  const [breakfastOnly, setBreakfastOnly] = useState(false);
  const [directOnly, setDirectOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [showTotal, setShowTotal] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "split">("split");
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [highlightedStayId, setHighlightedStayId] = useState<string | null>(null);
  const [inspectedStay, setInspectedStay] = useState<StayListing | null>(null);
  const [selectedItem, setSelectedItem] = useState<BookableItem | null>(null);

  // Live API state (zero hardcoded/mock listings)
  const [liveStays, setLiveStays] = useState<StayListing[]>([]);
  const [liveFlights, setLiveFlights] = useState<FlightListing[]>([]);
  const [livePackages, setLivePackages] = useState<PackageListing[]>([]);
  const [liveRates, setLiveRates] = useState<LiveCurrencyRates | null>(null);
  const [liveFetchedAt, setLiveFetchedAt] = useState<string | null>(null);
  const [liveFlightsSource, setLiveFlightsSource] = useState<string>("Google Flights (fli MCP)");
  const [liveLoading, setLiveLoading] = useState<boolean>(true);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [refreshTick, setRefreshTick] = useState(0);

  // Persisted session bookings drawer
  const [showBookingsPanel, setShowBookingsPanel] = useState(false);
  const [bookings, setBookings] = useState<BookingReceipt[]>([]);

  // $0 BYOK AI Concierge
  const [aiConfig, setAiConfig] = useState<UserAIConfig | null>(null);
  const [connectAiOpen, setConnectAiOpen] = useState(false);
  const [conciergePrompt, setConciergePrompt] = useState("");
  const [conciergeReply, setConciergeReply] = useState<string | null>(null);
  const [conciergeLoading, setConciergeLoading] = useState(false);

  const isLight = theme === "light";

  // Hydrate theme, wishlist & BYOK AI config post-mount via microtask (SSR-safe & React 19 strict effect rule)
  useEffect(() => {
    const timer = setTimeout(() => {
      setAiConfig(getUserAIConfig());
      try {
        const savedTheme = window.localStorage.getItem(THEME_PREF_ID);
        if (savedTheme === "light" || savedTheme === "dark") {
          setTheme(savedTheme);
        }
        const savedWishlist = window.localStorage.getItem(WISHLIST_STORE_ID);
        if (savedWishlist) {
          const parsed: unknown = JSON.parse(savedWishlist);
          if (Array.isArray(parsed)) {
            setWishlist(parsed.filter((id): id is string => typeof id === "string"));
          }
        }
      } catch {
        // Ignore storage restrictions
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: AlphaTravelTheme = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(THEME_PREF_ID, next);
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }, []);

  const handleToggleWishlist = useCallback((stayId: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(stayId);
      const next = exists ? prev.filter((id) => id !== stayId) : [...prev, stayId];
      try {
        window.localStorage.setItem(WISHLIST_STORE_ID, JSON.stringify(next));
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }, []);

  const handleImageError = useCallback((stayId: string) => {
    setBrokenImages((prev) => (prev[stayId] ? prev : { ...prev, [stayId]: true }));
  }, []);

  useEffect(() => {
    const syncAi = () => setAiConfig(getUserAIConfig());
    window.addEventListener(AURA_USER_AI_CHANGE_EVENT, syncAi);
    window.addEventListener("storage", syncAi);
    return () => {
      window.removeEventListener(AURA_USER_AI_CHANGE_EVENT, syncAi);
      window.removeEventListener("storage", syncAi);
    };
  }, []);

  const loadBookings = useCallback(async () => {
    try {
      const res = await fetch("/api/alpha-travel/bookings", { cache: "no-store" });
      if (!res.ok) return;
      const json: unknown = await res.json();
      if (json && typeof json === "object") {
        const record = json as {
          bookings?: BookingReceipt[];
          data?: { bookings?: BookingReceipt[] };
        };
        const list = record.bookings ?? record.data?.bookings;
        if (Array.isArray(list)) {
          setBookings(list);
        }
      }
    } catch {
      // Non-fatal offline state
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadBookings();
    }, 0);
    return () => clearTimeout(t);
  }, [loadBookings]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      city: selectedCity,
      origin,
      checkIn,
      checkOut,
      adults: String(adults),
      cabin,
      oneWay: String(oneWay),
    });

    const loadLive = async () => {
      setLiveLoading(true);
      setLiveError(null);
      try {
        const res = await fetch(`/api/alpha-travel/live?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as LiveApiResponse;
        setLiveStays(Array.isArray(data.stays) ? data.stays : []);
        setLiveFlights(Array.isArray(data.flights) ? data.flights : []);
        setLivePackages(Array.isArray(data.packages) ? data.packages : []);
        if (data.rates) setLiveRates(data.rates);
        if (data.meta?.fetchedAt) setLiveFetchedAt(data.meta.fetchedAt);
        if (data.meta?.sources?.flights) setLiveFlightsSource(data.meta.sources.flights);
      } catch (err) {
        if (controller.signal.aborted) return;
        setLiveError(err instanceof Error ? err.message : copy.liveErrorTitle);
        setLiveStays([]);
        setLiveFlights([]);
        setLivePackages([]);
      } finally {
        if (!controller.signal.aborted) {
          setLiveLoading(false);
        }
      }
    };

    void loadLive();
    return () => controller.abort();
  }, [adults, cabin, checkIn, checkOut, copy.liveErrorTitle, oneWay, origin, refreshTick, selectedCity]);

  const nights = useMemo(() => {
    const start = Date.parse(checkIn);
    const end = Date.parse(checkOut);
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 1;
    return Math.max(1, Math.min(30, Math.round((end - start) / 86_400_000)));
  }, [checkIn, checkOut]);

  const wishlistSet = useMemo(() => new Set(wishlist), [wishlist]);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredStays = useMemo(() => {
    const filtered = liveStays.filter((s) => {
      if (topRatedOnly && s.rating < 4.5) return false;
      if (
        breakfastOnly &&
        !s.amenities.some((a) => a.toLowerCase().includes("breakfast"))
      ) {
        return false;
      }
      if (savedOnly && !wishlistSet.has(s.id)) return false;
      if (!normalizedQuery) return true;
      const haystack = [
        s.cityCode,
        s.city.en,
        s.city.ar,
        s.country.en,
        s.title.en,
        s.bestOta ?? "",
        ...s.amenities,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });

    const sorted = [...filtered];
    if (sortMode === "price_asc") {
      sorted.sort((a, b) => a.pricePerNightUsd - b.pricePerNightUsd);
    } else if (sortMode === "rating_desc") {
      sorted.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
    } else if (sortMode === "distance_asc") {
      sorted.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    }
    return sorted;
  }, [breakfastOnly, liveStays, normalizedQuery, savedOnly, sortMode, topRatedOnly, wishlistSet]);

  const filteredFlights = useMemo(() => {
    const filtered = liveFlights.filter((f) => {
      if (directOnly && f.stops > 0) return false;
      if (!normalizedQuery) return true;
      const haystack = [
        f.originCode,
        f.destCode,
        f.originCity.en,
        f.destCity.en,
        f.airline,
        f.flightNumber,
        f.seller ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });

    const sorted = [...filtered];
    if (sortMode === "price_asc") {
      sorted.sort((a, b) => a.priceUsd - b.priceUsd);
    }
    return sorted;
  }, [directOnly, liveFlights, normalizedQuery, sortMode]);

  const filteredPackages = useMemo(() => {
    const filtered = livePackages.filter((p) => {
      if (topRatedOnly && p.rating < 4.5) return false;
      if (!normalizedQuery) return true;
      const haystack = [
        p.destination.en,
        p.destination.ar,
        p.title.en,
        p.includes.en,
        p.hotelName ?? "",
        p.airline ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });

    const sorted = [...filtered];
    if (sortMode === "price_asc") sorted.sort((a, b) => a.priceUsd - b.priceUsd);
    if (sortMode === "rating_desc") sorted.sort((a, b) => b.rating - a.rating);
    return sorted;
  }, [livePackages, normalizedQuery, sortMode, topRatedOnly]);

  const handleCommitSearch = useCallback(
    (next: { origin: string; city: string; checkIn: string; checkOut: string; adults: number }) => {
      startTransition(() => {
        setOrigin(next.origin);
        setSelectedCity(next.city);
        setCheckIn(next.checkIn);
        setCheckOut(next.checkOut > next.checkIn ? next.checkOut : addDays(next.checkIn, 3));
        setAdults(next.adults);
      });
    },
    [],
  );

  const handleSelectCityInstant = useCallback((cityCode: string) => {
    startTransition(() => {
      setSelectedCity(cityCode);
    });
  }, []);

  const handleSelectCheckInFromHeatmap = useCallback(
    (newCheckIn: string) => {
      startTransition(() => {
        setCheckIn(newCheckIn);
        setCheckOut(addDays(newCheckIn, nights));
        setInspectedStay(null);
      });
    },
    [nights],
  );

  const handleConciergeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = conciergePrompt.trim();
    if (!prompt) return;

    const cfg = getUserAIConfig();
    if (!cfg) {
      setConnectAiOpen(true);
      return;
    }

    setConciergeLoading(true);
    setConciergeReply(null);

    const catalogContext = [
      "Live Alpha Travel Hotels: " +
        (liveStays.length > 0
          ? liveStays
              .slice(0, 6)
              .map(
                (s) =>
                  `${s.title.en} in ${s.city.en} ($${s.pricePerNightUsd}/night via ${s.bestOta || "OTA"})`,
              )
              .join("; ")
          : "No hotels loaded yet."),
      "Live Alpha Travel Flights: " +
        (liveFlights.length > 0
          ? liveFlights
              .slice(0, 6)
              .map(
                (f) =>
                  `${f.airline} ${f.originCode}->${f.destCode} ${f.departureDate || ""} ($${f.priceUsd} via ${f.seller || "GDS"})`,
              )
              .join("; ")
          : "No flights loaded yet."),
    ].join("\n");

    const res = await sendUserAIChat(cfg, [
      {
        role: "system",
        content: `You are Alpha Travel AI Concierge on Aura OS (travel@axiomid.app). Reply in the user's language (${language}) with a concise itinerary using ONLY the live hotels & flights listed below:\n${catalogContext}`,
      },
      { role: "user", content: prompt },
    ]);

    setConciergeLoading(false);
    if (res.ok) {
      setConciergeReply(res.text);
    } else {
      setConciergeReply(`⚠️ ${res.message}`);
    }
  };

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      data-testid="alpha-travel-root"
      data-theme={theme}
      className={`min-h-dvh transition-colors duration-200 ${
        isLight
          ? "bg-[#f8fafc] text-zinc-900"
          : "bg-[#060913] text-zinc-100"
      } ${isEmbedded ? "px-3 py-3 sm:px-5 sm:py-4" : "px-4 pt-5 pb-14 sm:px-8"}`}
    >
      {!isLight && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(14,165,233,0.16),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(244,63,94,0.1),transparent_55%)]"
        />
      )}

      <div className="mx-auto max-w-7xl space-y-4">
        {/* Refined Header */}
        <header
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 backdrop-blur-md ${
            isLight
              ? "border-zinc-200 bg-white/95 shadow-sm"
              : "border-white/10 bg-white/[0.03]"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            {!isEmbedded && (
              <a
                href="https://axiomid.app"
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                  isLight
                    ? "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                    : "border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"
                }`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>AuraOS</span>
              </a>
            )}
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 via-orange-500 to-amber-500 text-white font-black text-sm shadow-md">
              AT
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight">
                  {copy.brandName}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[9.5px] font-bold text-emerald-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {copy.liveFeedBadge}
                </span>
                <span
                  className={`hidden xl:inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${
                    isLight
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : "border-amber-400/30 bg-amber-500/15 text-amber-200"
                  }`}
                >
                  <Mail className="h-3 w-3" />
                  {copy.emailBadge}
                </span>
              </div>
              <p className={`text-[11px] truncate ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                {copy.brandSubtitle}
                {liveRates?.kwd ? ` · 1 USD = ${liveRates.kwd.toFixed(3)} KWD` : ""}
                {liveRates?.piUsd ? ` · 1 π = $${liveRates.piUsd.toFixed(4)}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Theme Toggle (Airbnb Crisp Light / AuraOS Dark) */}
            <button
              type="button"
              data-testid="alpha-travel-theme-toggle"
              onClick={handleToggleTheme}
              aria-label={isLight ? copy.themeDark : copy.themeLight}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                isLight
                  ? "border-zinc-200 bg-zinc-50 text-zinc-800 hover:bg-zinc-100"
                  : "border-white/15 bg-black/45 text-amber-300 hover:bg-white/10"
              }`}
            >
              {isLight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isLight ? copy.themeDark : copy.themeLight}</span>
            </button>

            {/* Currency switcher */}
            <div
              className={`inline-flex rounded-full border p-0.5 ${
                isLight ? "border-zinc-200 bg-zinc-100" : "border-white/10 bg-black/40"
              }`}
            >
              {CURRENCY_OPTIONS.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  disabled={
                    (cur === "KWD" && !liveRates?.kwd) || (cur === "PI" && !liveRates?.piPerUsd)
                  }
                  onClick={() => setCurrency(cur)}
                  className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors disabled:opacity-40 ${
                    currency === cur
                      ? "bg-amber-500 text-zinc-950"
                      : isLight
                        ? "text-zinc-700 hover:text-zinc-950"
                        : "text-zinc-300 hover:text-white"
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>

            {/* Language switcher */}
            <div
              className={`inline-flex items-center rounded-full border p-0.5 ${
                isLight ? "border-zinc-200 bg-zinc-100" : "border-white/10 bg-black/40"
              }`}
            >
              <Globe className={`ms-2 me-1 h-3.5 w-3.5 ${isLight ? "text-zinc-500" : "text-zinc-400"}`} />
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguage(opt.id)}
                  className={`rounded-full px-2 py-1 text-[11px] font-medium transition-colors ${
                    language === opt.id
                      ? isLight
                        ? "bg-zinc-900 text-white font-semibold"
                        : "bg-sky-500 text-zinc-950 font-semibold"
                      : isLight
                        ? "text-zinc-700 hover:text-zinc-950"
                        : "text-zinc-300 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Bookings history toggle */}
            <button
              type="button"
              onClick={() => setShowBookingsPanel((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                isLight
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  : "border-emerald-400/30 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
              }`}
            >
              <CalendarCheck2 className="h-3.5 w-3.5" />
              <span>
                {copy.myBookings} ({bookings.length})
              </span>
            </button>
          </div>
        </header>

        {/* Recent Bookings Collapsible Panel */}
        {showBookingsPanel && (
          <section
            className={`rounded-2xl border p-4 space-y-2.5 ${
              isLight
                ? "border-emerald-200 bg-emerald-50/60"
                : "border-emerald-400/25 bg-emerald-950/20"
            }`}
          >
            <h2 className="text-xs font-mono uppercase tracking-wider text-emerald-500 font-bold">
              {copy.myBookings} · travel@axiomid.app
            </h2>
            {bookings.length === 0 ? (
              <p className={`text-xs ${isLight ? "text-zinc-600" : "text-zinc-400"}`}>
                {copy.noBookingsYet}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {bookings.map((b) => (
                  <div
                    key={b.bookingRef}
                    className={`rounded-xl border p-3 text-xs space-y-1 ${
                      isLight ? "border-zinc-200 bg-white" : "border-white/10 bg-black/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-emerald-500">{b.bookingRef}</span>
                      <span
                        className={`font-mono text-[10px] font-bold ${
                          b.emailDispatch?.delivered ? "text-emerald-500" : "text-amber-500"
                        }`}
                      >
                        {b.emailDispatch?.delivered ? "EMAIL SENT" : "PENDING"}
                      </span>
                    </div>
                    <p className="font-bold truncate">{b.itemTitle}</p>
                    <p className={`text-[11px] ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                      {b.guestName} · {b.checkInDate}
                      {b.checkOutDate ? ` → ${b.checkOutDate}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Airbnb Unified Floating Search Capsule + City Hub Pills */}
        {category !== "concierge" && (
          <AlphaTravelSearchBar
            category={category}
            origin={origin}
            selectedCity={selectedCity}
            checkIn={checkIn}
            checkOut={checkOut}
            adults={adults}
            cabin={cabin}
            oneWay={oneWay}
            searchQuery={searchQuery}
            loading={liveLoading}
            nights={nights}
            language={language}
            copy={copy}
            theme={theme}
            onSearchQueryChange={setSearchQuery}
            onSelectCityInstant={handleSelectCityInstant}
            onOneWayChange={setOneWay}
            onCabinChange={setCabin}
            onCommitSearch={handleCommitSearch}
          />
        )}

        {/* Category Tabs + Smart Filter/Sort/Total/Map Bar */}
        <AlphaTravelFilterBar
          category={category}
          staysCount={filteredStays.length}
          flightsCount={filteredFlights.length}
          packagesCount={filteredPackages.length}
          sortMode={sortMode}
          topRatedOnly={topRatedOnly}
          breakfastOnly={breakfastOnly}
          directOnly={directOnly}
          savedOnly={savedOnly}
          wishlistCount={wishlist.length}
          showTotal={showTotal}
          viewMode={viewMode}
          loading={liveLoading}
          copy={copy}
          theme={theme}
          onCategoryChange={setCategory}
          onSortChange={setSortMode}
          onToggleTopRated={() => setTopRatedOnly((v) => !v)}
          onToggleBreakfast={() => setBreakfastOnly((v) => !v)}
          onToggleDirect={() => setDirectOnly((v) => !v)}
          onToggleSaved={() => setSavedOnly((v) => !v)}
          onToggleShowTotal={() => setShowTotal((v) => !v)}
          onToggleViewMode={() => setViewMode((m) => (m === "split" ? "grid" : "split"))}
          onRefresh={() => setRefreshTick((n) => n + 1)}
        />

        {/* Shimmer Skeleton Loading Grid (Zero CLS) */}
        {category !== "concierge" && liveLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <div
                key={i}
                className={`overflow-hidden rounded-2xl border animate-pulse ${
                  isLight ? "border-zinc-200 bg-white" : "border-white/10 bg-[#0b1120]"
                }`}
              >
                <div className={`aspect-[4/3] w-full ${isLight ? "bg-zinc-200" : "bg-white/10"}`} />
                <div className="p-4 space-y-2.5">
                  <div className={`h-3.5 w-2/3 rounded ${isLight ? "bg-zinc-200" : "bg-white/10"}`} />
                  <div className={`h-4 w-5/6 rounded ${isLight ? "bg-zinc-200" : "bg-white/10"}`} />
                  <div className={`h-3 w-1/2 rounded ${isLight ? "bg-zinc-200" : "bg-white/10"}`} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Upstream Error State */}
        {category !== "concierge" && !liveLoading && liveError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-500">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="font-semibold">
                {copy.liveErrorTitle} ({liveError})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRefreshTick((n) => n + 1)}
              className="rounded-lg bg-rose-500 px-3 py-1.5 font-bold text-white hover:bg-rose-400"
            >
              {copy.retryBtn}
            </button>
          </div>
        )}

        {/* TAB 1: LIVE STAYS & HOTELS (Grid or Split Price-Pin Map View) */}
        {category === "stays" && !liveLoading && !liveError && (
          filteredStays.length === 0 ? (
            <div
              className={`rounded-2xl border p-8 text-center text-xs ${
                isLight ? "border-zinc-200 bg-white text-zinc-500" : "border-white/10 bg-white/[0.02] text-zinc-400"
              }`}
            >
              {copy.noLiveOffers}
            </div>
          ) : viewMode === "split" ? (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredStays.map((stay) => (
                  <StayCard
                    key={stay.id}
                    stay={stay}
                    currency={currency}
                    rates={liveRates}
                    nights={nights}
                    showTotal={showTotal}
                    isSaved={wishlistSet.has(stay.id)}
                    isHighlighted={highlightedStayId === stay.id}
                    imageBroken={Boolean(brokenImages[stay.id])}
                    language={language}
                    copy={copy}
                    theme={theme}
                    onImageError={handleImageError}
                    onToggleSave={handleToggleWishlist}
                    onHover={setHighlightedStayId}
                    onInspect={setInspectedStay}
                    onReserve={setSelectedItem}
                  />
                ))}
              </div>

              <div className="lg:col-span-5 lg:sticky lg:top-4">
                <InteractivePriceMap
                  stays={filteredStays}
                  selectedCity={selectedCity}
                  currency={currency}
                  rates={liveRates}
                  nights={nights}
                  showTotal={showTotal}
                  highlightedStayId={highlightedStayId}
                  language={language}
                  copy={copy}
                  theme={theme}
                  onSelectPin={setHighlightedStayId}
                  onInspect={setInspectedStay}
                  onReserve={setSelectedItem}
                />
              </div>
            </section>
          ) : (
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStays.map((stay) => (
                <StayCard
                  key={stay.id}
                  stay={stay}
                  currency={currency}
                  rates={liveRates}
                  nights={nights}
                  showTotal={showTotal}
                  isSaved={wishlistSet.has(stay.id)}
                  isHighlighted={highlightedStayId === stay.id}
                  imageBroken={Boolean(brokenImages[stay.id])}
                  language={language}
                  copy={copy}
                  theme={theme}
                  onImageError={handleImageError}
                  onToggleSave={handleToggleWishlist}
                  onHover={setHighlightedStayId}
                  onInspect={setInspectedStay}
                  onReserve={setSelectedItem}
                />
              ))}
            </section>
          )
        )}

        {/* TAB 2: LIVE FLIGHTS (Google Flights Cheapest Dates Strip + Boarding-Pass Dual-Leg Cards) */}
        {category === "flights" && (
          <FlightPriceCalendarStrip
            origin={origin}
            destination={selectedCity}
            checkIn={checkIn}
            nights={nights}
            adults={adults}
            cabin={cabin}
            oneWay={oneWay}
            currency={currency}
            rates={liveRates}
            copy={copy}
            theme={theme}
            onSelectDate={handleSelectCheckInFromHeatmap}
          />
        )}

        {category === "flights" && !liveLoading && !liveError && (
          filteredFlights.length === 0 ? (
            <div
              className={`rounded-2xl border p-8 text-center text-xs ${
                isLight ? "border-zinc-200 bg-white text-zinc-500" : "border-white/10 bg-white/[0.02] text-zinc-400"
              }`}
            >
              {copy.noLiveOffers}
            </div>
          ) : (
            <section className="space-y-3">
              {filteredFlights.map((flight) => (
                <FlightCard
                  key={flight.id}
                  flight={flight}
                  adults={adults}
                  currency={currency}
                  rates={liveRates}
                  showTotal={showTotal}
                  language={language}
                  copy={copy}
                  theme={theme}
                  onSelect={setSelectedItem}
                />
              ))}
            </section>
          )
        )}

        {/* TAB 3: LIVE PACKAGES */}
        {category === "packages" && !liveLoading && !liveError && (
          filteredPackages.length === 0 ? (
            <div
              className={`rounded-2xl border p-8 text-center text-xs ${
                isLight ? "border-zinc-200 bg-white text-zinc-500" : "border-white/10 bg-white/[0.02] text-zinc-400"
              }`}
            >
              {copy.noLiveOffers}
            </div>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPackages.map((pkg) => (
                <article
                  key={pkg.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 space-y-4 transition-shadow ${
                    isLight
                      ? "border-zinc-200 bg-white shadow-sm hover:shadow-md"
                      : `border-white/10 bg-gradient-to-br ${pkg.accentGradient}`
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                          isLight ? "bg-amber-100 text-amber-800" : "bg-black/55 text-amber-200"
                        }`}
                      >
                        {pkg.nights} {copy.nightsLabel}
                      </span>
                      {pkg.rating > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-amber-500">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {pkg.rating}
                        </span>
                      )}
                    </div>
                    <p className={`text-xs font-bold ${isLight ? "text-sky-700" : "text-sky-200"}`}>
                      {pkg.destination[language]}
                    </p>
                    <h3 className="text-base font-extrabold leading-snug">
                      {pkg.title[language]}
                    </h3>
                    <p className={`text-xs leading-relaxed ${isLight ? "text-zinc-600" : "text-zinc-200/90"}`}>
                      {pkg.includes[language]}
                    </p>
                  </div>

                  <div className={`flex items-center justify-between border-t pt-3 ${isLight ? "border-zinc-100" : "border-white/15"}`}>
                    <div>
                      <span className={`font-mono text-lg font-extrabold ${isLight ? "text-zinc-900" : "text-amber-300"}`}>
                        {formatStayXPrice(pkg.priceUsd, currency, liveRates)}
                      </span>
                      <span className={`text-[10px] ${isLight ? "text-zinc-500" : "text-zinc-300"}`}>
                        {" "}
                        {copy.perPackage}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedItem(pkg)}
                      className="rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:opacity-95 transition-opacity"
                    >
                      {copy.bookPackageBtn}
                    </button>
                  </div>
                </article>
              ))}
            </section>
          )
        )}

        {/* TAB 4: $0 BYOK AI TRAVEL CONCIERGE */}
        {category === "concierge" && (
          <section
            className={`rounded-3xl border p-5 space-y-4 ${
              isLight ? "border-zinc-200 bg-white shadow-sm" : "border-white/10 bg-white/[0.03]"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  <span>{copy.conciergeTitle}</span>
                </h2>
                <p className={`text-xs mt-0.5 ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                  {copy.conciergeSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConnectAiOpen(true)}
                className="rounded-full border border-sky-500/35 bg-sky-500/15 px-3.5 py-1.5 font-mono text-xs font-semibold text-sky-500 hover:bg-sky-500/25 transition-colors"
              >
                {aiConfig ? `${aiConfig.provider.toUpperCase()} · ${aiConfig.model}` : copy.connectAiBtn}
              </button>
            </div>

            <form onSubmit={handleConciergeSubmit} className="space-y-3">
              <textarea
                rows={3}
                value={conciergePrompt}
                onChange={(e) => setConciergePrompt(e.target.value)}
                placeholder={copy.conciergePlaceholder}
                className={`w-full rounded-2xl border p-3.5 text-xs focus:outline-none ${
                  isLight
                    ? "border-zinc-200 bg-zinc-50 text-zinc-900 placeholder:text-zinc-400 focus:border-sky-500"
                    : "border-white/15 bg-black/50 text-white placeholder:text-zinc-500 focus:border-amber-400"
                }`}
              />
              <button
                type="submit"
                disabled={conciergeLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-5 py-2.5 text-xs font-extrabold text-white hover:opacity-95 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{conciergeLoading ? "..." : copy.conciergeAskBtn}</span>
              </button>
            </form>

            {conciergeReply && (
              <div
                className={`rounded-2xl border p-4 text-xs leading-relaxed whitespace-pre-wrap ${
                  isLight
                    ? "border-amber-200 bg-amber-50/70 text-zinc-800"
                    : "border-amber-400/25 bg-black/55 text-zinc-200"
                }`}
              >
                {conciergeReply}
              </div>
            )}
          </section>
        )}

        {/* Attribution footer */}
        <footer className={`flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] font-mono ${isLight ? "text-zinc-500" : "text-zinc-500"}`}>
          <span>
            Live Hotels: Xotelo / TripAdvisor · Live Flights: {liveFlightsSource} · FX: ExchangeRate-API &amp; OKX PI/USDT
          </span>
          {liveFetchedAt && <span>Updated: {new Date(liveFetchedAt).toUTCString()}</span>}
        </footer>
      </div>

      {/* Hotel Detail Modal with Full OTA Comparison + Live Heatmap */}
      <StayDetailModal
        key={inspectedStay?.id ?? "stay-modal-closed"}
        stay={inspectedStay}
        currency={currency}
        rates={liveRates}
        checkIn={checkIn}
        checkOut={checkOut}
        nights={nights}
        isSaved={inspectedStay ? wishlistSet.has(inspectedStay.id) : false}
        language={language}
        copy={copy}
        theme={theme}
        onClose={() => setInspectedStay(null)}
        onToggleSave={handleToggleWishlist}
        onSelectCheckIn={handleSelectCheckInFromHeatmap}
        onReserve={setSelectedItem}
      />

      {/* Upgraded Booking Drawer */}
      <BookingDrawer
        key={selectedItem?.id ?? "booking-drawer-closed"}
        item={selectedItem}
        currency={currency}
        rates={liveRates}
        defaultCheckIn={checkIn}
        defaultCheckOut={checkOut}
        defaultGuests={adults}
        language={language}
        copy={copy}
        theme={theme}
        onClose={() => setSelectedItem(null)}
        onBooked={(newReceipt) => {
          setBookings((prev) => [newReceipt, ...prev]);
        }}
      />

      <ConnectUserAIModal
        open={connectAiOpen}
        onClose={() => setConnectAiOpen(false)}
        onConnected={(cfg) => {
          setAiConfig(cfg);
          setConnectAiOpen(false);
        }}
      />
    </div>
  );
}
