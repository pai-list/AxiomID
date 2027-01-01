"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarCheck2,
  Compass,
  ExternalLink,
  Globe,
  Loader2,
  Luggage,
  Mail,
  MapPin,
  Plane,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Users,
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
  CITY_HUBS,
  STAYX_I18N,
  formatStayXPrice,
  type BookableItem,
  type FlightListing,
  type LiveCurrencyRates,
  type PackageListing,
  type StayListing,
  type StayXCategory,
  type StayXCurrency,
} from "./stayx-catalog";
import { BookingDrawer, type BookingReceipt } from "./BookingDrawer";

const LANG_OPTIONS: readonly { id: Language; label: string }[] = [
  { id: "en", label: "EN" },
  { id: "ar", label: "العربية" },
  { id: "zh", label: "中文" },
  { id: "hi", label: "हिन्दी" },
];

const CURRENCY_OPTIONS: readonly StayXCurrency[] = ["USD", "KWD", "PI"];

function getDefaultDates(): { checkIn: string; checkOut: string } {
  const now = new Date();
  const inDate = new Date(now.getTime() + 7 * 86_400_000);
  const outDate = new Date(now.getTime() + 10 * 86_400_000);
  return {
    checkIn: inDate.toISOString().slice(0, 10),
    checkOut: outDate.toISOString().slice(0, 10),
  };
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
    cabin: "economy" | "business";
    sources: {
      flights: string;
      hotels: string;
      fx: string;
    };
  };
}

export function StayXAgencyApp() {
  const { language, setLanguage } = useLanguage();
  const { isEmbedded } = useAuraEmbedMode();
  const copy = STAYX_I18N[language] ?? STAYX_I18N.en;
  const isRtl = language === "ar";
  const defaults = useMemo(() => getDefaultDates(), []);

  const [category, setCategory] = useState<StayXCategory>("stays");
  const [currency, setCurrency] = useState<StayXCurrency>("USD");
  const [searchQuery, setSearchQuery] = useState("");
  const [origin, setOrigin] = useState<string>("KWI");
  const [selectedCity, setSelectedCity] = useState<string>("DXB");
  const [checkIn, setCheckIn] = useState<string>(defaults.checkIn);
  const [checkOut, setCheckOut] = useState<string>(defaults.checkOut);
  const [adults, setAdults] = useState<number>(2);
  const [cabin, setCabin] = useState<"economy" | "business">("economy");
  const [selectedItem, setSelectedItem] = useState<BookableItem | null>(null);

  // Live API state (zero hardcoded/mock listings)
  const [liveStays, setLiveStays] = useState<StayListing[]>([]);
  const [liveFlights, setLiveFlights] = useState<FlightListing[]>([]);
  const [livePackages, setLivePackages] = useState<PackageListing[]>([]);
  const [liveRates, setLiveRates] = useState<LiveCurrencyRates | null>(null);
  const [liveFetchedAt, setLiveFetchedAt] = useState<string | null>(null);
  const [liveLoading, setLiveLoading] = useState<boolean>(true);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [refreshTick, setRefreshTick] = useState(0);

  // Persisted session bookings drawer
  const [showBookingsPanel, setShowBookingsPanel] = useState(false);
  const [bookings, setBookings] = useState<BookingReceipt[]>([]);

  // $0 BYOK AI Concierge
  const [aiConfig, setAiConfig] = useState<UserAIConfig | null>(() => getUserAIConfig());
  const [connectAiOpen, setConnectAiOpen] = useState(false);
  const [conciergePrompt, setConciergePrompt] = useState("");
  const [conciergeReply, setConciergeReply] = useState<string | null>(null);
  const [conciergeLoading, setConciergeLoading] = useState(false);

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
  }, [adults, cabin, checkIn, checkOut, copy.liveErrorTitle, origin, refreshTick, selectedCity]);

  const destinationPills = useMemo(
    () => [
      { code: "ALL", label: copy.allDestinations },
      ...CITY_HUBS.map((hub) => ({
        code: hub.code,
        label: `${hub.city[language]} (${hub.code})`,
      })),
    ],
    [copy.allDestinations, language],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredStays = useMemo(
    () =>
      liveStays.filter((s) => {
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
      }),
    [liveStays, normalizedQuery],
  );

  const filteredFlights = useMemo(
    () =>
      liveFlights.filter((f) => {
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
      }),
    [liveFlights, normalizedQuery],
  );

  const filteredPackages = useMemo(
    () =>
      livePackages.filter((p) => {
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
      }),
    [livePackages, normalizedQuery],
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
      className={`min-h-dvh bg-[#060913] text-zinc-100 ${
        isEmbedded ? "px-3 py-3 sm:px-5 sm:py-4" : "px-4 pt-6 pb-14 sm:px-8"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(14,165,233,0.16),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(245,158,11,0.12),transparent_55%)]"
      />

      <div className="mx-auto max-w-6xl space-y-4">
        {/* Top bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            {!isEmbedded && (
              <a
                href="https://axiomid.app"
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] text-zinc-200 hover:bg-white/10"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>AuraOS</span>
              </a>
            )}
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-amber-500 text-zinc-950 font-black text-sm shadow-lg">
              AT
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                  {copy.brandName}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[9.5px] font-bold text-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {copy.liveFeedBadge}
                </span>
                <span className="hidden md:inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[10px] text-amber-200">
                  <Mail className="h-3 w-3" />
                  {copy.emailBadge}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 truncate">
                {copy.brandSubtitle}
                {liveRates?.kwd ? ` · 1 USD = ${liveRates.kwd.toFixed(3)} KWD` : ""}
                {liveRates?.piUsd ? ` · 1 π = $${liveRates.piUsd.toFixed(4)}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Currency switcher */}
            <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-0.5">
              {CURRENCY_OPTIONS.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  disabled={
                    (cur === "KWD" && !liveRates?.kwd) || (cur === "PI" && !liveRates?.piPerUsd)
                  }
                  onClick={() => setCurrency(cur)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors disabled:opacity-40 ${
                    currency === cur
                      ? "bg-amber-500 text-zinc-950"
                      : "text-zinc-300 hover:text-white"
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>

            {/* Language switcher */}
            <div className="inline-flex items-center rounded-xl border border-white/10 bg-black/40 p-0.5">
              <Globe className="ms-2 me-1 h-3.5 w-3.5 text-zinc-400" />
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguage(opt.id)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                    language === opt.id
                      ? "bg-sky-500 text-zinc-950 font-semibold"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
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
          <section className="rounded-2xl border border-emerald-400/25 bg-emerald-950/20 p-4 space-y-2.5">
            <h2 className="text-xs font-mono uppercase tracking-wider text-emerald-300">
              {copy.myBookings} · travel@axiomid.app
            </h2>
            {bookings.length === 0 ? (
              <p className="text-xs text-zinc-400">{copy.noBookingsYet}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {bookings.map((b) => (
                  <div
                    key={b.bookingRef}
                    className="rounded-xl border border-white/10 bg-black/40 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-emerald-300">{b.bookingRef}</span>
                      <span
                        className={`font-mono text-[10px] ${
                          b.emailDispatch?.delivered ? "text-emerald-300" : "text-amber-300"
                        }`}
                      >
                        {b.emailDispatch?.delivered ? "EMAIL SENT" : "PENDING"}
                      </span>
                    </div>
                    <p className="font-semibold text-white truncate">{b.itemTitle}</p>
                    <p className="text-[11px] text-zinc-400">
                      {b.guestName} · {b.checkInDate}
                      {b.checkOutDate ? ` → ${b.checkOutDate}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Live Search Controls & Category Tabs */}
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "stays", label: `${copy.tabStays} (${liveStays.length})`, icon: Building2 },
                  { id: "flights", label: `${copy.tabFlights} (${liveFlights.length})`, icon: Plane },
                  { id: "packages", label: `${copy.tabPackages} (${livePackages.length})`, icon: Compass },
                  { id: "concierge", label: copy.tabConcierge, icon: Sparkles },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`alpha-travel-tab-${id}`}
                  onClick={() => setCategory(id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    category === id
                      ? "bg-gradient-to-r from-sky-500 to-amber-500 text-zinc-950 shadow-md"
                      : "border border-white/10 bg-black/30 text-zinc-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setRefreshTick((n) => n + 1)}
              disabled={liveLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/15 px-3 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${liveLoading ? "animate-spin" : ""}`} />
              <span>{copy.refreshLiveBtn}</span>
            </button>
          </div>

          {category !== "concierge" && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">
                    {copy.originLabel}
                  </label>
                  <select
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-2.5 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                  >
                    {CITY_HUBS.map((hub) => (
                      <option key={hub.code} value={hub.code}>
                        {hub.code} · {hub.city[language]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">
                    {copy.checkInSearchLabel}
                  </label>
                  <input
                    type="date"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-2.5 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">
                    {copy.checkOutSearchLabel}
                  </label>
                  <input
                    type="date"
                    value={checkOut}
                    min={checkIn}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-2.5 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">
                    {copy.guestsCountLabel}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={9}
                    value={adults}
                    onChange={(e) => setAdults(Math.max(1, Math.min(9, Number(e.target.value) || 1)))}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-2.5 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">Cabin</label>
                  <div className="grid grid-cols-2 rounded-xl border border-white/15 bg-black/50 p-0.5">
                    <button
                      type="button"
                      onClick={() => setCabin("economy")}
                      className={`rounded-lg py-1.5 text-[11px] font-semibold ${
                        cabin === "economy" ? "bg-sky-500 text-zinc-950" : "text-zinc-300"
                      }`}
                    >
                      {copy.cabinEconomy}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCabin("business")}
                      className={`rounded-lg py-1.5 text-[11px] font-semibold ${
                        cabin === "business" ? "bg-amber-500 text-zinc-950" : "text-zinc-300"
                      }`}
                    >
                      {copy.cabinBusiness}
                    </button>
                  </div>
                </div>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-zinc-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={copy.searchPlaceholder}
                  className="w-full rounded-xl border border-white/15 bg-black/45 ps-10 pe-4 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {destinationPills.map((pill) => (
                  <button
                    key={pill.code}
                    type="button"
                    onClick={() => setSelectedCity(pill.code)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                      selectedCity === pill.code
                        ? "bg-white text-zinc-950 font-semibold"
                        : "border border-white/10 bg-black/30 text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Loading / Error states */}
        {category !== "concierge" && liveLoading && (
          <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-sky-400/20 bg-sky-950/20 py-10 text-sm text-sky-200">
            <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
            <span>{copy.loadingLiveOffers}</span>
          </div>
        )}

        {category !== "concierge" && !liveLoading && liveError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/35 bg-rose-950/25 p-4 text-xs text-rose-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>
                {copy.liveErrorTitle} ({liveError})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRefreshTick((n) => n + 1)}
              className="rounded-lg bg-rose-500 px-3 py-1.5 font-bold text-zinc-950 hover:bg-rose-400"
            >
              {copy.retryBtn}
            </button>
          </div>
        )}

        {/* TAB 1: LIVE STAYS & HOTELS */}
        {category === "stays" && !liveLoading && !liveError && (
          filteredStays.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-xs text-zinc-400">
              {copy.noLiveOffers}
            </div>
          ) : (
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStays.map((stay) => (
                <article
                  key={stay.id}
                  data-testid={`alpha-travel-card-${stay.id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden hover:border-sky-400/45 transition-all"
                >
                  <div>
                    <div
                      className={`relative h-40 bg-gradient-to-br ${stay.accentGradient} overflow-hidden`}
                    >
                      {stay.imageUrl && !brokenImages[stay.id] && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={stay.imageUrl}
                          alt={stay.title[language]}
                          loading="lazy"
                          onError={() => setBrokenImages((prev) => ({ ...prev, [stay.id]: true }))}
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/35 p-3.5 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-black/65 backdrop-blur-md px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                            {stay.propertyType[language]}
                          </span>
                          {stay.rating > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                              <Star className="h-3 w-3 fill-amber-300" />
                              {stay.rating} ({stay.reviews.toLocaleString("en-US")})
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {stay.superhost && (
                            <span className="rounded-md bg-sky-500/90 px-2 py-0.5 text-[10px] font-bold text-zinc-950">
                              {copy.superhost}
                            </span>
                          )}
                          <span className="rounded-md bg-emerald-500/90 px-2 py-0.5 text-[10px] font-bold text-zinc-950">
                            {stay.bestOta ? `${copy.instantBook}: ${stay.bestOta}` : copy.instantBook}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                          <span>
                            {stay.city[language]}, {stay.country[language]}
                          </span>
                        </span>
                        {stay.tripAdvisorUrl && (
                          <a
                            href={stay.tripAdvisorUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] text-sky-300 hover:underline"
                          >
                            <span>TripAdvisor</span>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-white leading-snug">
                        {stay.title[language]}
                      </h3>

                      <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {stay.maxGuests} {copy.guestsLabel}
                        </span>
                      </div>

                      {stay.otaQuotes && stay.otaQuotes.length > 0 && (
                        <div className="space-y-1">
                          <span className="block font-mono text-[9.5px] uppercase text-zinc-500">
                            {copy.liveRatesCompareLabel}
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {stay.otaQuotes.map((q) => (
                              <span
                                key={q.provider}
                                className="rounded-md border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[10px] text-zinc-200"
                              >
                                {q.provider}:{" "}
                                <strong className="text-amber-300">
                                  {formatStayXPrice(q.rateUsd, currency, liveRates)}
                                </strong>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-black/25 px-4 py-3">
                    <div>
                      <span className="font-mono text-sm font-bold text-amber-300">
                        {formatStayXPrice(stay.pricePerNightUsd, currency, liveRates)}
                      </span>
                      <span className="text-[11px] text-zinc-400"> {copy.perNight}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedItem(stay)}
                      className="rounded-xl bg-gradient-to-r from-sky-500 to-amber-500 px-3.5 py-2 text-xs font-bold text-zinc-950 hover:opacity-95 transition-opacity"
                    >
                      {copy.reserveBtn}
                    </button>
                  </div>
                </article>
              ))}
            </section>
          )
        )}

        {/* TAB 2: LIVE FLIGHTS */}
        {category === "flights" && !liveLoading && !liveError && (
          filteredFlights.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-xs text-zinc-400">
              {copy.noLiveOffers}
            </div>
          ) : (
            <section className="space-y-3">
              {filteredFlights.map((flight) => (
                <article
                  key={flight.id}
                  data-testid={`alpha-travel-flight-${flight.id}`}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-gradient-to-r ${flight.accentGradient} p-4 hover:border-amber-400/40 transition-all`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-black/55 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                        {flight.airline}
                      </span>
                      <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                        {flight.stops === 0 ? copy.nonStop : `${flight.stops} ${copy.stopsLabel}`}
                      </span>
                      <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 font-mono text-[10px] uppercase text-amber-200">
                        {flight.cabin}
                      </span>
                      {flight.seller && (
                        <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 font-mono text-[10px] text-sky-200">
                          {flight.seller}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <div>
                        <p className="font-mono text-lg font-extrabold text-white">
                          {flight.departTime}
                        </p>
                        <p className="text-xs text-zinc-200">
                          {flight.originCode} · {flight.originCity[language]}
                        </p>
                      </div>

                      <div className="flex flex-col items-center px-3">
                        <span className="font-mono text-[10px] text-zinc-200">{flight.duration}</span>
                        <div className="my-1 flex items-center gap-1 text-amber-300">
                          <span className="h-px w-10 sm:w-16 bg-amber-300/60" />
                          <Plane className="h-3.5 w-3.5" />
                          <span className="h-px w-10 sm:w-16 bg-amber-300/60" />
                        </div>
                      </div>

                      <div>
                        <p className="font-mono text-lg font-extrabold text-white">
                          {flight.arriveTime}
                        </p>
                        <p className="text-xs text-zinc-200">
                          {flight.destCode} · {flight.destCity[language]}
                        </p>
                      </div>
                    </div>

                    <p className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-200/90">
                      {flight.departureDate && (
                        <span className="font-mono">
                          {flight.departureDate}
                          {flight.returnDate ? ` → ${flight.returnDate}` : ""}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Luggage className="h-3.5 w-3.5 text-amber-300" />
                        {flight.baggageKg}kg {copy.baggageLabel}
                      </span>
                    </p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 border-t sm:border-t-0 border-white/10 pt-3 sm:pt-0">
                    <div className="text-end">
                      <span className="font-mono text-lg font-extrabold text-amber-300">
                        {formatStayXPrice(flight.priceUsd, currency, liveRates)}
                      </span>
                      <span className="block text-[10px] text-zinc-200">{copy.perPassenger}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedItem(flight)}
                      className="rounded-xl bg-gradient-to-r from-sky-500 to-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:opacity-95 transition-opacity"
                    >
                      {copy.bookFlightBtn}
                    </button>
                  </div>
                </article>
              ))}
            </section>
          )
        )}

        {/* TAB 3: LIVE PACKAGES */}
        {category === "packages" && !liveLoading && !liveError && (
          filteredPackages.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-xs text-zinc-400">
              {copy.noLiveOffers}
            </div>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPackages.map((pkg) => (
                <article
                  key={pkg.id}
                  className={`flex flex-col justify-between rounded-2xl border border-white/10 bg-gradient-to-br ${pkg.accentGradient} p-5 space-y-4`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-black/55 px-2.5 py-0.5 font-mono text-[10px] text-amber-200">
                        {pkg.nights} {copy.nightsLabel}
                      </span>
                      {pkg.rating > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-amber-300">
                          <Star className="h-3.5 w-3.5 fill-amber-300" />
                          {pkg.rating}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-sky-200">{pkg.destination[language]}</p>
                    <h3 className="text-base font-bold text-white leading-snug">
                      {pkg.title[language]}
                    </h3>
                    <p className="text-xs text-zinc-200/90 leading-relaxed">
                      {pkg.includes[language]}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/15 pt-3">
                    <div>
                      <span className="font-mono text-base font-extrabold text-amber-300">
                        {formatStayXPrice(pkg.priceUsd, currency, liveRates)}
                      </span>
                      <span className="text-[10px] text-zinc-200"> {copy.perPackage}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedItem(pkg)}
                      className="rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-200 transition-colors"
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
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <span>{copy.conciergeTitle}</span>
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">{copy.conciergeSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setConnectAiOpen(true)}
                className="rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 font-mono text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors"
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
                className="w-full rounded-xl border border-white/15 bg-black/50 p-3 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={conciergeLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-amber-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:opacity-95 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{conciergeLoading ? "..." : copy.conciergeAskBtn}</span>
              </button>
            </form>

            {conciergeReply && (
              <div className="rounded-xl border border-amber-400/25 bg-black/55 p-4 text-xs leading-relaxed text-zinc-200 whitespace-pre-wrap">
                {conciergeReply}
              </div>
            )}
          </section>
        )}

        {/* Attribution footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] font-mono text-zinc-500">
          <span>
            Live Hotels: Xotelo / TripAdvisor · Live Flights: Aviasales / Travelpayouts · FX: ExchangeRate-API &amp; OKX PI/USDT
          </span>
          {liveFetchedAt && <span>Updated: {new Date(liveFetchedAt).toUTCString()}</span>}
        </footer>
      </div>

      <BookingDrawer
        key={selectedItem?.id ?? "closed"}
        item={selectedItem}
        currency={currency}
        rates={liveRates}
        defaultCheckIn={checkIn}
        defaultCheckOut={checkOut}
        defaultGuests={adults}
        language={language}
        copy={copy}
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
