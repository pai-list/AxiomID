"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BedDouble,
  Building2,
  CalendarCheck2,
  Compass,
  Globe,
  Luggage,
  Mail,
  MapPin,
  Plane,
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
  FLIGHT_LISTINGS,
  PACKAGE_LISTINGS,
  STAY_LISTINGS,
  STAYX_I18N,
  formatStayXPrice,
  type BookableItem,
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

export function StayXAgencyApp() {
  const { language, setLanguage } = useLanguage();
  const { isEmbedded } = useAuraEmbedMode();
  const copy = STAYX_I18N[language] ?? STAYX_I18N.en;
  const isRtl = language === "ar";

  const [category, setCategory] = useState<StayXCategory>("stays");
  const [currency, setCurrency] = useState<StayXCurrency>("USD");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState<string>("ALL");
  const [selectedItem, setSelectedItem] = useState<BookableItem | null>(null);

  // Persisted bookings drawer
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
      const res = await fetch("/api/stayx/bookings", { cache: "no-store" });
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

  const destinationPills = useMemo(
    () => [
      { code: "ALL", label: copy.allDestinations },
      { code: "KWI", label: language === "ar" ? "الكويت (KWI)" : "Kuwait (KWI)" },
      { code: "DXB", label: language === "ar" ? "دبي (DXB)" : "Dubai (DXB)" },
      { code: "JED", label: language === "ar" ? "مكة / جدة" : "Makkah (JED)" },
      { code: "CAI", label: language === "ar" ? "القاهرة (CAI)" : "Cairo (CAI)" },
      { code: "IST", label: language === "ar" ? "إسطنبول (IST)" : "Istanbul (IST)" },
      { code: "LHR", label: language === "ar" ? "لندن (LHR)" : "London (LHR)" },
    ],
    [copy.allDestinations, language],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredStays = useMemo(
    () =>
      STAY_LISTINGS.filter((s) => {
        if (selectedCity !== "ALL" && s.cityCode !== selectedCity) return false;
        if (!normalizedQuery) return true;
        const haystack = [
          s.cityCode,
          s.city.en,
          s.city.ar,
          s.country.en,
          s.country.ar,
          s.title.en,
          s.title.ar,
          ...s.amenities,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      }),
    [normalizedQuery, selectedCity],
  );

  const filteredFlights = useMemo(
    () =>
      FLIGHT_LISTINGS.filter((f) => {
        if (selectedCity !== "ALL" && f.destCode !== selectedCity && f.originCode !== selectedCity) {
          return false;
        }
        if (!normalizedQuery) return true;
        const haystack = [
          f.originCode,
          f.destCode,
          f.originCity.en,
          f.originCity.ar,
          f.destCity.en,
          f.destCity.ar,
          f.airline,
          f.flightNumber,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      }),
    [normalizedQuery, selectedCity],
  );

  const filteredPackages = useMemo(
    () =>
      PACKAGE_LISTINGS.filter((p) => {
        if (!normalizedQuery) return true;
        const haystack = [
          p.destination.en,
          p.destination.ar,
          p.title.en,
          p.title.ar,
          p.includes.en,
          p.includes.ar,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      }),
    [normalizedQuery],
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
      "Available StayX Hotels: " +
        STAY_LISTINGS.map((s) => `${s.title.en} in ${s.city.en} ($${s.pricePerNightUsd}/night)`).join("; "),
      "Available StayX Direct Flights: " +
        FLIGHT_LISTINGS.map((f) => `${f.airline} ${f.flightNumber} ${f.originCode}->${f.destCode} ($${f.priceUsd})`).join("; "),
    ].join("\n");

    const res = await sendUserAIChat(cfg, [
      {
        role: "system",
        content: `You are StayX AI Travel Concierge on Aura OS (travel@axiomid.app). Reply in the user's language (${language}) with a concise day-by-day itinerary and recommend matching flights & hotels from this live catalog:\n${catalogContext}`,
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
      data-testid="stayx-agency-root"
      className={`min-h-dvh bg-[#060913] text-zinc-100 ${
        isEmbedded ? "px-3 py-3 sm:px-5 sm:py-4" : "px-4 pt-6 pb-14 sm:px-8"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(244,63,94,0.14),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(245,158,11,0.12),transparent_55%)]"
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
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-amber-500 text-zinc-950 font-black text-sm shadow-lg">
              SX
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                  StayX
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[10px] text-amber-200">
                  <Mail className="h-3 w-3" />
                  {copy.emailBadge}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 truncate">{copy.brandSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Currency switcher */}
            <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-0.5">
              {CURRENCY_OPTIONS.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setCurrency(cur)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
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
                      ? "bg-rose-500 text-white"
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
                      <span className="font-mono text-[10px] text-amber-200">
                        {b.emailDispatch?.fromAddress || "travel@axiomid.app"}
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

        {/* Airbnb + Booking.com Search & Category Bar */}
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "stays", label: copy.tabStays, icon: Building2 },
                { id: "flights", label: copy.tabFlights, icon: Plane },
                { id: "packages", label: copy.tabPackages, icon: Compass },
                { id: "concierge", label: copy.tabConcierge, icon: Sparkles },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                data-testid={`stayx-tab-${id}`}
                onClick={() => setCategory(id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                  category === id
                    ? "bg-gradient-to-r from-rose-500 to-amber-500 text-zinc-950 shadow-md"
                    : "border border-white/10 bg-black/30 text-zinc-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {category !== "concierge" && (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-zinc-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={copy.searchPlaceholder}
                  className="w-full rounded-xl border border-white/15 bg-black/45 ps-10 pe-4 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-rose-400 focus:outline-none"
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

        {/* TAB 1: STAYS & HOTELS */}
        {category === "stays" && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredStays.map((stay) => (
              <article
                key={stay.id}
                data-testid={`stayx-card-${stay.id}`}
                className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden hover:border-rose-400/40 transition-all"
              >
                <div>
                  <div
                    className={`relative h-36 bg-gradient-to-br ${stay.accentGradient} p-3.5 flex flex-col justify-between`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-black/60 backdrop-blur-md px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                        {stay.propertyType[language]}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                        <Star className="h-3 w-3 fill-amber-300" />
                        {stay.rating} ({stay.reviews})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {stay.superhost && (
                        <span className="rounded-md bg-rose-500/90 px-2 py-0.5 text-[10px] font-bold text-white">
                          {copy.superhost}
                        </span>
                      )}
                      {stay.instantBook && (
                        <span className="rounded-md bg-emerald-500/85 px-2 py-0.5 text-[10px] font-bold text-zinc-950">
                          {copy.instantBook}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                      <MapPin className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                      <span>
                        {stay.city[language]}, {stay.country[language]}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-white leading-snug">
                      {stay.title[language]}
                    </h3>

                    <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {stay.maxGuests} {copy.guestsLabel}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BedDouble className="h-3.5 w-3.5" />
                        {stay.bedrooms} {copy.bedroomsLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {stay.amenities.map((am) => (
                        <span
                          key={am}
                          className="rounded-md border border-white/10 bg-black/35 px-2 py-0.5 text-[10px] text-zinc-300"
                        >
                          {am}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-black/25 px-4 py-3">
                  <div>
                    <span className="font-mono text-sm font-bold text-amber-300">
                      {formatStayXPrice(stay.pricePerNightUsd, currency)}
                    </span>
                    <span className="text-[11px] text-zinc-400"> {copy.perNight}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedItem(stay)}
                    className="rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-3.5 py-2 text-xs font-bold text-zinc-950 hover:opacity-95 transition-opacity"
                  >
                    {copy.reserveBtn}
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}

        {/* TAB 2: FLIGHTS */}
        {category === "flights" && (
          <section className="space-y-3">
            {filteredFlights.map((flight) => (
              <article
                key={flight.id}
                data-testid={`stayx-flight-${flight.id}`}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-gradient-to-r ${flight.accentGradient} p-4 hover:border-amber-400/40 transition-all`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-black/50 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                      {flight.airline} · {flight.flightNumber}
                    </span>
                    <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                      {copy.nonStop}
                    </span>
                    <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 font-mono text-[10px] uppercase text-amber-200">
                      {flight.cabin}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <div>
                      <p className="font-mono text-lg font-extrabold text-white">
                        {flight.departTime}
                      </p>
                      <p className="text-xs text-zinc-300">
                        {flight.originCode} · {flight.originCity[language]}
                      </p>
                    </div>

                    <div className="flex flex-col items-center px-3">
                      <span className="font-mono text-[10px] text-zinc-300">{flight.duration}</span>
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
                      <p className="text-xs text-zinc-300">
                        {flight.destCode} · {flight.destCity[language]}
                      </p>
                    </div>
                  </div>

                  <p className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300">
                    <Luggage className="h-3.5 w-3.5 text-amber-300" />
                    {flight.baggageKg}kg {copy.baggageLabel}
                  </p>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 border-t sm:border-t-0 border-white/10 pt-3 sm:pt-0">
                  <div className="text-end">
                    <span className="font-mono text-lg font-extrabold text-amber-300">
                      {formatStayXPrice(flight.priceUsd, currency)}
                    </span>
                    <span className="block text-[10px] text-zinc-300">{copy.perPassenger}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedItem(flight)}
                    className="rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:opacity-95 transition-opacity"
                  >
                    {copy.bookFlightBtn}
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}

        {/* TAB 3: PACKAGES */}
        {category === "packages" && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-amber-300">
                      <Star className="h-3.5 w-3.5 fill-amber-300" />
                      {pkg.rating}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-rose-200">{pkg.destination[language]}</p>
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
                      {formatStayXPrice(pkg.priceUsd, currency)}
                    </span>
                    <span className="text-[10px] text-zinc-300"> {copy.perPackage}</span>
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
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:opacity-95 disabled:opacity-50"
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
      </div>

      <BookingDrawer
        item={selectedItem}
        currency={currency}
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
