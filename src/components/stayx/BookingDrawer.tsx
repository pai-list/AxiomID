"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Landmark,
  Mail,
  MessageCircle,
  Plane,
  Printer,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type { Language } from "@/app/context/language-context";
import {
  convertUsdPrice,
  formatStayXPrice,
  type AlphaTravelTheme,
  type BookableItem,
  type CardBrand,
  type LiveCurrencyRates,
  type StayXCopy,
  type StayXCurrency,
  type TravelPaymentMethod,
} from "./stayx-catalog";

export interface BookingReceipt {
  bookingRef: string;
  bookingType: "stay" | "flight" | "package";
  itemTitle: string;
  guestName: string;
  guestEmail: string;
  guestPhone?: string;
  checkInDate: string;
  checkOutDate?: string;
  guests: number;
  totalAmount: number;
  currency: StayXCurrency;
  paymentMethod?: TravelPaymentMethod;
  liveSource?: string;
  emailDispatch: {
    delivered: boolean;
    fromAddress: string;
    routedVia: string;
    messageId?: string;
    note?: string;
  };
  createdAt: string;
}

interface BookingDrawerProps {
  item: BookableItem | null;
  currency: StayXCurrency;
  rates: LiveCurrencyRates | null;
  defaultCheckIn: string;
  defaultCheckOut: string;
  defaultGuests: number;
  language: Language;
  copy: StayXCopy;
  theme?: AlphaTravelTheme;
  onClose: () => void;
  onBooked: (receipt: BookingReceipt) => void;
}

const CARD_BRANDS: readonly { id: CardBrand; label: string }[] = [
  { id: "visa", label: "Visa" },
  { id: "mastercard", label: "Mastercard" },
  { id: "amex", label: "Amex" },
  { id: "discover", label: "Discover" },
];

const WHATSAPP_PREFIXES = [
  { code: "+1", flag: "US" },
  { code: "+965", flag: "KW" },
  { code: "+971", flag: "AE" },
  { code: "+966", flag: "SA" },
  { code: "+20", flag: "EG" },
  { code: "+44", flag: "UK" },
] as const;

export function BookingDrawer({
  item,
  currency,
  rates,
  defaultCheckIn,
  defaultCheckOut,
  defaultGuests,
  language,
  copy,
  theme = "dark",
  onClose,
  onBooked,
}: BookingDrawerProps) {
  const isLight = theme === "light";
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [checkInDate, setCheckInDate] = useState(defaultCheckIn);
  const [checkOutDate, setCheckOutDate] = useState(defaultCheckOut);
  const [guests, setGuests] = useState(Math.max(1, defaultGuests));
  const [paymentMethod, setPaymentMethod] = useState<"zelle" | "credit_card">("zelle");
  const [zelleSender, setZelleSender] = useState("");
  const [cardBrand, setCardBrand] = useState<CardBrand>("visa");
  const [cardholderName, setCardholderName] = useState("");
  const [cardLast4, setCardLast4] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const liveSource = useMemo(() => {
    if (!item) return undefined;
    if (item.kind === "stay") return item.bestOta ? `${item.bestOta} via Xotelo` : "Xotelo Live OTA";
    if (item.kind === "flight") return item.seller ? `${item.seller} via Aviasales` : "Aviasales Live GDS";
    return item.liveSource || "Live Flight + Hotel Package";
  }, [item]);

  if (!item) return null;

  const itemTitle =
    item.kind === "stay"
      ? `${item.title[language]} (${item.city[language]})`
      : item.kind === "flight"
        ? `${item.airline} · ${item.originCode} → ${item.destCode}${item.departureDate ? ` (${item.departureDate})` : ""}`
        : `${item.title[language]} (${item.destination[language]})`;

  const effectiveCheckIn = checkInDate || defaultCheckIn;
  const effectiveCheckOut = checkOutDate || defaultCheckOut;

  const nightsCount = (() => {
    if (item.kind !== "stay") return item.kind === "package" ? item.nights : 1;
    const start = Date.parse(effectiveCheckIn);
    const end = Date.parse(effectiveCheckOut);
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 1;
    return Math.max(1, Math.min(30, Math.round((end - start) / 86_400_000)));
  })();

  const totalUsd =
    item.kind === "stay"
      ? item.pricePerNightUsd * nightsCount
      : item.kind === "flight"
        ? item.priceUsd * Math.max(1, guests)
        : item.priceUsd;

  const savingsTotalUsd =
    item.kind === "stay" && (item.savingsUsd ?? 0) > 0
      ? (item.savingsUsd ?? 0) * nightsCount
      : 0;

  const quickRequestOptions =
    item.kind === "flight"
      ? [copy.reqWindowSeat, copy.reqHalalMeal, copy.reqAirportTransfer]
      : [copy.reqLateCheckIn, copy.reqHighFloor, copy.reqAirportTransfer];

  const handleToggleQuickRequest = (reqLabel: string) => {
    setNotes((prev) => {
      const trimmed = prev.trim();
      if (trimmed.includes(reqLabel)) return trimmed;
      return trimmed ? `${trimmed}, ${reqLabel}` : reqLabel;
    });
  };

  const handlePrefixPhone = (code: string) => {
    setGuestPhone((prev) => {
      const stripped = prev.replace(/^\+\d{1,3}\s*/, "");
      return `${code} ${stripped}`.trim();
    });
  };

  const handleCopyRef = async (ref: string) => {
    try {
      await navigator.clipboard?.writeText(ref);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const cleanLast4 = cardLast4.replace(/\D/g, "").slice(0, 4);
      const response = await fetch("/api/alpha-travel/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingType: item.kind,
          itemId: item.id,
          itemTitle,
          destination:
            item.kind === "stay"
              ? `${item.city.en}, ${item.country.en}`
              : item.kind === "flight"
                ? `${item.originCode} -> ${item.destCode}`
                : item.destination.en,
          guestName: guestName.trim(),
          guestEmail: guestEmail.trim(),
          guestPhone: guestPhone.trim(),
          checkInDate: effectiveCheckIn,
          checkOutDate: item.kind === "stay" ? effectiveCheckOut : undefined,
          guests,
          nights: item.kind === "stay" || item.kind === "package" ? nightsCount : undefined,
          totalUsd,
          totalAmount: convertUsdPrice(totalUsd, currency, rates),
          currency,
          paymentMethod,
          liveSource,
          zelleSender: paymentMethod === "zelle" && zelleSender.trim() ? zelleSender.trim() : undefined,
          cardBrand: paymentMethod === "credit_card" ? cardBrand : undefined,
          cardholderName:
            paymentMethod === "credit_card" && cardholderName.trim()
              ? cardholderName.trim()
              : undefined,
          cardLast4:
            paymentMethod === "credit_card" && cleanLast4.length === 4 ? cleanLast4 : undefined,
          notes: notes.trim() || undefined,
          locale: language,
        }),
      });

      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After") || "30";
        setErrorMsg(`Too many booking requests. Please retry in ${retryAfter}s.`);
        return;
      }

      const json: unknown = await response.json().catch(() => null);
      const record = json && typeof json === "object" ? (json as Record<string, unknown>) : null;
      const nestedData =
        record && record.data && typeof record.data === "object"
          ? (record.data as Record<string, unknown>)
          : null;
      const createdBooking = (nestedData?.booking ?? record?.booking) as BookingReceipt | undefined;

      if (!response.ok || !createdBooking) {
        const apiMessage =
          typeof record?.error === "string"
            ? record.error
            : record?.error &&
                typeof record.error === "object" &&
                typeof (record.error as { message?: unknown }).message === "string"
              ? (record.error as { message: string }).message
              : "Failed to complete booking. Please verify your details.";
        setErrorMsg(apiMessage);
        return;
      }

      setReceipt(createdBooking);
      onBooked(createdBooking);
    } catch {
      setErrorMsg("Network error submitting reservation. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const panelClass = isLight
    ? "border-zinc-200 bg-white text-zinc-900"
    : "border-white/15 bg-[#090d1a] text-zinc-100";
  const fieldClass = isLight
    ? "border-zinc-300 bg-zinc-50 text-zinc-900 placeholder:text-zinc-400 focus:border-rose-500"
    : "border-white/15 bg-black/40 text-white placeholder:text-zinc-500 focus:border-sky-400";
  const labelClass = isLight ? "text-zinc-600" : "text-zinc-400";
  const summaryCardClass = isLight
    ? "border-zinc-200 bg-zinc-50"
    : "border-white/10 bg-white/[0.03]";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alpha-travel-booking-drawer-title"
    >
      <div className={`relative w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-3xl border p-5 sm:p-6 shadow-2xl ${panelClass}`}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close booking drawer"
          className={`absolute top-4 end-4 rounded-full p-2 transition-colors ${
            isLight
              ? "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              : "text-zinc-400 hover:bg-white/10 hover:text-white"
          }`}
        >
          <X className="h-4 w-4" />
        </button>

        {receipt ? (
          <div className="space-y-4 py-2">
            <div className="flex flex-wrap items-center justify-between gap-3 pe-8">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-500">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h2 id="alpha-travel-booking-drawer-title" className="text-lg font-extrabold">
                    {copy.bookingConfirmedTitle}
                  </h2>
                  <p className="font-mono text-xs font-bold text-emerald-500">
                    {copy.bookingRefLabel}: {receipt.bookingRef}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 print:hidden">
                <button
                  type="button"
                  onClick={() => void handleCopyRef(receipt.bookingRef)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                    isLight
                      ? "border-zinc-200 bg-zinc-50 text-zinc-800 hover:bg-zinc-100"
                      : "border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"
                  }`}
                >
                  {copiedRef ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedRef ? copy.copiedLabel : copy.copyRefBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                    isLight
                      ? "border-zinc-200 bg-zinc-50 text-zinc-800 hover:bg-zinc-100"
                      : "border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"
                  }`}
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{copy.printVoucherBtn}</span>
                </button>
              </div>
            </div>

            <div className={`rounded-2xl border p-4 space-y-2.5 text-xs ${summaryCardClass}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={labelClass}>Itinerary</span>
                <span className="font-bold text-end">{receipt.itemTitle}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className={labelClass}>{copy.guestNameLabel}</span>
                <span className="font-semibold">{receipt.guestName}</span>
              </div>
              {receipt.guestPhone && (
                <div className="flex items-center justify-between gap-2">
                  <span className={labelClass}>WhatsApp</span>
                  <span className="font-mono font-bold text-emerald-500" dir="ltr">
                    {receipt.guestPhone}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className={labelClass}>{copy.checkInLabel}</span>
                <span className="font-mono">
                  {receipt.checkInDate}
                  {receipt.checkOutDate ? ` → ${receipt.checkOutDate}` : ""}
                </span>
              </div>
              <div className={`flex items-center justify-between gap-2 border-t pt-2.5 ${isLight ? "border-zinc-200" : "border-white/10"}`}>
                <span className="font-bold">Total</span>
                <span className="font-mono text-base font-extrabold text-amber-500">
                  {formatStayXPrice(totalUsd, receipt.currency, rates)}
                </span>
              </div>
            </div>

            <div
              className={`rounded-2xl border p-3.5 space-y-1.5 ${
                receipt.emailDispatch.delivered
                  ? isLight
                    ? "border-emerald-300 bg-emerald-50"
                    : "border-emerald-400/35 bg-emerald-500/10"
                  : isLight
                    ? "border-amber-300 bg-amber-50"
                    : "border-amber-400/30 bg-amber-500/10"
              }`}
            >
              <div
                className={`flex items-center gap-2 text-xs font-bold ${
                  receipt.emailDispatch.delivered
                    ? isLight
                      ? "text-emerald-800"
                      : "text-emerald-200"
                    : isLight
                      ? "text-amber-800"
                      : "text-amber-200"
                }`}
              >
                <Mail className="h-4 w-4 shrink-0" />
                <span>
                  {receipt.emailDispatch.delivered
                    ? copy.emailAlertSentLabel
                    : copy.emailAlertQueuedLabel}
                </span>
              </div>
              <p className="font-mono text-[11px] opacity-85">
                From: {receipt.emailDispatch.fromAddress} · Via: {receipt.emailDispatch.routedVia}
              </p>
              {receipt.emailDispatch.messageId && (
                <p className="font-mono text-[10px] opacity-75 truncate">
                  Message-ID: {receipt.emailDispatch.messageId}
                </p>
              )}
              {receipt.emailDispatch.note && (
                <p className="text-[11px] opacity-80">{receipt.emailDispatch.note}</p>
              )}
            </div>

            <p className="text-xs flex items-center gap-2 opacity-90">
              <MessageCircle className="h-4 w-4 text-emerald-500 shrink-0" />
              <span>{copy.ownerContactNotice}</span>
            </p>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-white hover:opacity-95 transition-opacity"
            >
              {copy.closeBtn}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="pe-8">
              <h2 id="alpha-travel-booking-drawer-title" className="text-lg font-extrabold">
                {copy.drawerTitle}
              </h2>
              <p className={`text-xs ${labelClass}`}>{copy.tripSummaryTitle}</p>
            </div>

            {/* Airbnb Trip Summary & Price Breakdown Card */}
            <div className={`rounded-2xl border p-3.5 ${summaryCardClass}`}>
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br ${item.accentGradient}`}
                >
                  {item.kind === "stay" && item.imageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.imageUrl}
                      alt={item.title[language]}
                      className="h-full w-full object-cover"
                    />
                  ) : item.kind === "flight" ? (
                    <Plane className="h-6 w-6 text-sky-400" />
                  ) : item.kind === "package" ? (
                    <Sparkles className="h-6 w-6 text-amber-400" />
                  ) : (
                    <Building2 className="h-6 w-6 text-sky-400" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{itemTitle}</p>
                  <p className="font-mono text-[10.5px] text-sky-500 mt-0.5">{liveSource}</p>
                  <p className={`text-[11px] mt-0.5 ${labelClass}`}>
                    {item.kind === "stay"
                      ? `${formatStayXPrice(item.pricePerNightUsd, currency, rates)} × ${nightsCount} ${copy.nightsLabel} = ${formatStayXPrice(totalUsd, currency, rates)}`
                      : item.kind === "flight"
                        ? `${formatStayXPrice(item.priceUsd, currency, rates)} × ${guests} ${copy.guestsLabel} = ${formatStayXPrice(totalUsd, currency, rates)}`
                        : `${nightsCount} ${copy.nightsLabel} · ${formatStayXPrice(totalUsd, currency, rates)}`}
                  </p>
                </div>
              </div>

              {savingsTotalUsd > 0 && (
                <div className="mt-2.5 flex items-center justify-between rounded-xl bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
                  <span>{copy.otaSavingsRow}</span>
                  <span className="font-mono">
                    -{formatStayXPrice(savingsTotalUsd, currency, rates)}
                  </span>
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2.5 text-xs text-rose-500">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={`block text-[11px] font-mono mb-1 ${labelClass}`}>
                  {copy.guestNameLabel} *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Mohamed Abdelaziz"
                  className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-none ${fieldClass}`}
                />
              </div>
              <div>
                <label className={`block text-[11px] font-mono mb-1 ${labelClass}`}>
                  {copy.guestEmailLabel} *
                </label>
                <input
                  type="email"
                  required
                  maxLength={160}
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="traveler@example.com"
                  className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-none ${fieldClass}`}
                />
              </div>
            </div>

            {/* Smart WhatsApp Input with 1-Tap Country Prefix Chips */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-mono text-emerald-500 font-bold">
                  {copy.whatsappLabel} *
                </label>
                <div className="flex flex-wrap gap-1">
                  {WHATSAPP_PREFIXES.map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      data-testid={`whatsapp-prefix-${p.code}`}
                      onClick={() => handlePrefixPhone(p.code)}
                      className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                        guestPhone.startsWith(p.code)
                          ? "border-emerald-500 bg-emerald-500/20 text-emerald-500"
                          : isLight
                            ? "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100"
                            : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                      }`}
                    >
                      {p.flag} {p.code}
                    </button>
                  ))}
                </div>
                <input
                  type="tel"
                  required
                  minLength={7}
                  maxLength={32}
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="+1 770 616 0211"
                  dir="ltr"
                  className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-none ${
                    isLight
                      ? "border-emerald-400 bg-emerald-50/40 text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-600"
                      : "border-emerald-400/40 bg-black/40 text-white placeholder:text-zinc-500 focus:border-emerald-400"
                  }`}
                />
                <span className={`block text-[10px] ${labelClass}`}>{copy.whatsappHint}</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 self-end">
                <div className="col-span-2">
                  <label className={`block text-[11px] font-mono mb-1 ${labelClass}`}>
                    {copy.guestsCountLabel}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={9}
                    value={guests}
                    onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                    className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-none ${fieldClass}`}
                  />
                </div>
                <div className={item.kind === "stay" ? "" : "col-span-2"}>
                  <label className={`block text-[10px] font-mono mb-1 ${labelClass}`}>
                    {copy.checkInLabel} *
                  </label>
                  <input
                    type="date"
                    required
                    value={effectiveCheckIn}
                    onChange={(e) => setCheckInDate(e.target.value)}
                    className={`w-full rounded-xl border px-2.5 py-2 text-xs focus:outline-none ${fieldClass}`}
                  />
                </div>
                {item.kind === "stay" && (
                  <div>
                    <label className={`block text-[10px] font-mono mb-1 ${labelClass}`}>
                      {copy.checkOutLabel} *
                    </label>
                    <input
                      type="date"
                      required
                      value={effectiveCheckOut}
                      min={effectiveCheckIn}
                      onChange={(e) => setCheckOutDate(e.target.value)}
                      className={`w-full rounded-xl border px-2.5 py-2 text-xs focus:outline-none ${fieldClass}`}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Payment Method Cards: Zelle vs PCI-safe Credit Card Link */}
            <div className="space-y-2.5">
              <label className={`block text-[11px] font-mono ${labelClass}`}>
                {copy.paymentMethodLabel} *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="payment-option-zelle"
                  onClick={() => setPaymentMethod("zelle")}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-start transition-all ${
                    paymentMethod === "zelle"
                      ? isLight
                        ? "border-violet-500 bg-violet-50 text-zinc-900"
                        : "border-violet-400/70 bg-violet-500/15 text-white"
                      : isLight
                        ? "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                        : "border-white/10 bg-black/35 text-zinc-300 hover:border-white/25"
                  }`}
                >
                  <Landmark className="h-4 w-4 shrink-0 text-violet-500 mt-0.5" />
                  <span>
                    <span className="block text-xs font-bold">{copy.payZelle}</span>
                    <span className={`block text-[10px] mt-0.5 ${labelClass}`}>
                      {copy.payZelleDesc}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="payment-option-credit-card"
                  onClick={() => setPaymentMethod("credit_card")}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-start transition-all ${
                    paymentMethod === "credit_card"
                      ? isLight
                        ? "border-sky-500 bg-sky-50 text-zinc-900"
                        : "border-sky-400/70 bg-sky-500/15 text-white"
                      : isLight
                        ? "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                        : "border-white/10 bg-black/35 text-zinc-300 hover:border-white/25"
                  }`}
                >
                  <CreditCard className="h-4 w-4 shrink-0 text-sky-500 mt-0.5" />
                  <span>
                    <span className="block text-xs font-bold">{copy.payCreditCard}</span>
                    <span className={`block text-[10px] mt-0.5 ${labelClass}`}>
                      {copy.payCreditCardDesc}
                    </span>
                  </span>
                </button>
              </div>

              {paymentMethod === "zelle" ? (
                <div>
                  <label className={`block text-[11px] font-mono mb-1 ${labelClass}`}>
                    {copy.zelleSenderLabel}
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={zelleSender}
                    onChange={(e) => setZelleSender(e.target.value)}
                    placeholder={copy.zelleSenderPlaceholder}
                    className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-none ${fieldClass}`}
                  />
                </div>
              ) : (
                <div
                  className={`rounded-xl border p-3 space-y-2.5 ${
                    isLight ? "border-sky-200 bg-sky-50/70" : "border-sky-400/25 bg-sky-950/20"
                  }`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className={`block text-[10px] font-mono mb-1 ${labelClass}`}>
                        {copy.cardBrandLabel}
                      </label>
                      <select
                        value={cardBrand}
                        onChange={(e) => setCardBrand(e.target.value as CardBrand)}
                        className={`w-full rounded-lg border px-2.5 py-2 text-xs focus:outline-none ${fieldClass}`}
                      >
                        {CARD_BRANDS.map((b) => (
                          <option key={b.id} value={b.id} className={isLight ? "bg-white text-zinc-900" : "bg-[#090d1a] text-white"}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={`block text-[10px] font-mono mb-1 ${labelClass}`}>
                        {copy.cardholderNameLabel}
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={cardholderName}
                        onChange={(e) => setCardholderName(e.target.value)}
                        placeholder="Cardholder Name"
                        className={`w-full rounded-lg border px-2.5 py-2 text-xs focus:outline-none ${fieldClass}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-[10px] font-mono mb-1 ${labelClass}`}>
                        {copy.cardLast4Label}
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        pattern="\d{4}"
                        value={cardLast4}
                        onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
                        placeholder="1234"
                        dir="ltr"
                        className={`w-full rounded-lg border px-2.5 py-2 font-mono text-xs focus:outline-none ${fieldClass}`}
                      />
                    </div>
                  </div>
                  <p className={`flex items-start gap-2 text-[10.5px] leading-relaxed ${isLight ? "text-sky-800" : "text-sky-200/90"}`}>
                    <ShieldCheck className="h-4 w-4 shrink-0 text-sky-500 mt-0.5" />
                    <span>{copy.pciSecurityNotice}</span>
                  </p>
                </div>
              )}
            </div>

            {/* 1-Tap Quick Requests & Notes */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className={`text-[11px] font-mono ${labelClass}`}>
                  {copy.notesLabel}
                </label>
                <span className={`text-[10px] font-mono ${labelClass}`}>
                  {copy.quickRequestsLabel}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickRequestOptions.map((reqLabel) => (
                  <button
                    key={reqLabel}
                    type="button"
                    onClick={() => handleToggleQuickRequest(reqLabel)}
                    className={`rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition-colors ${
                      notes.includes(reqLabel)
                        ? isLight
                          ? "border-rose-400 bg-rose-50 text-rose-700"
                          : "border-amber-400/50 bg-amber-500/20 text-amber-200"
                        : isLight
                          ? "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100"
                          : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    + {reqLabel}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-none ${fieldClass}`}
              />
            </div>

            <div
              className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                isLight
                  ? "border-zinc-200 bg-zinc-50"
                  : "border-amber-400/25 bg-amber-500/10"
              }`}
            >
              <div className="text-xs">
                <span className="block font-mono text-[10px] text-amber-500 font-semibold">
                  {copy.emailBadge}
                </span>
                <span className={labelClass}>
                  {item.kind === "stay"
                    ? `${nightsCount} ${copy.nightsLabel} · ${guests} ${copy.guestsLabel}`
                    : `${guests} ${copy.guestsLabel}`}
                </span>
              </div>
              <div className="text-end">
                <span className="font-mono text-lg font-extrabold text-amber-500">
                  {formatStayXPrice(totalUsd, currency, rates)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 px-4 py-3.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-md hover:opacity-95 disabled:opacity-50 transition-opacity"
            >
              {submitting ? copy.submittingBtn : copy.confirmBookingBtn}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
