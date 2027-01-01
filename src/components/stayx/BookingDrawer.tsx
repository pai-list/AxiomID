"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  CreditCard,
  Landmark,
  Mail,
  MessageCircle,
  Plane,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type { Language } from "@/app/context/language-context";
import {
  convertUsdPrice,
  formatStayXPrice,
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
  onClose: () => void;
  onBooked: (receipt: BookingReceipt) => void;
}

const CARD_BRANDS: readonly { id: CardBrand; label: string }[] = [
  { id: "visa", label: "Visa" },
  { id: "mastercard", label: "Mastercard" },
  { id: "amex", label: "Amex" },
  { id: "discover", label: "Discover" },
];

export function BookingDrawer({
  item,
  currency,
  rates,
  defaultCheckIn,
  defaultCheckOut,
  defaultGuests,
  language,
  copy,
  onClose,
  onBooked,
}: BookingDrawerProps) {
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alpha-travel-booking-drawer-title"
    >
      <div className="relative w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl border border-white/15 bg-[#090d1a] p-5 sm:p-6 text-zinc-100 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close booking drawer"
          className="absolute top-4 end-4 rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        {receipt ? (
          <div className="space-y-4 py-2">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h2 id="alpha-travel-booking-drawer-title" className="text-lg font-bold text-white">
                  {copy.bookingConfirmedTitle}
                </h2>
                <p className="font-mono text-xs text-emerald-300">
                  {copy.bookingRefLabel}: {receipt.bookingRef}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">Itinerary</span>
                <span className="font-semibold text-white text-end">{receipt.itemTitle}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">{copy.guestNameLabel}</span>
                <span className="text-zinc-200">{receipt.guestName}</span>
              </div>
              {receipt.guestPhone && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-400">WhatsApp</span>
                  <span className="font-mono text-emerald-300" dir="ltr">
                    {receipt.guestPhone}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">{copy.checkInLabel}</span>
                <span className="font-mono text-zinc-200">
                  {receipt.checkInDate}
                  {receipt.checkOutDate ? ` → ${receipt.checkOutDate}` : ""}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                <span className="text-zinc-300 font-semibold">Total</span>
                <span className="font-mono text-sm font-bold text-amber-300">
                  {formatStayXPrice(totalUsd, receipt.currency, rates)}
                </span>
              </div>
            </div>

            <div
              className={`rounded-xl border p-3.5 space-y-1.5 ${
                receipt.emailDispatch.delivered
                  ? "border-emerald-400/35 bg-emerald-500/10"
                  : "border-amber-400/30 bg-amber-500/10"
              }`}
            >
              <div
                className={`flex items-center gap-2 text-xs font-semibold ${
                  receipt.emailDispatch.delivered ? "text-emerald-200" : "text-amber-200"
                }`}
              >
                <Mail className="h-4 w-4 shrink-0" />
                <span>
                  {receipt.emailDispatch.delivered
                    ? copy.emailAlertSentLabel
                    : copy.emailAlertQueuedLabel}
                </span>
              </div>
              <p className="font-mono text-[11px] text-zinc-200/90">
                From: {receipt.emailDispatch.fromAddress} · Via: {receipt.emailDispatch.routedVia}
              </p>
              {receipt.emailDispatch.messageId && (
                <p className="font-mono text-[10px] text-emerald-200/80 truncate">
                  Message-ID: {receipt.emailDispatch.messageId}
                </p>
              )}
              {receipt.emailDispatch.note && (
                <p className="text-[11px] text-zinc-300">{receipt.emailDispatch.note}</p>
              )}
            </div>

            <p className="text-xs text-zinc-300 flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>{copy.ownerContactNotice}</span>
            </p>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-amber-500 px-4 py-3 text-xs font-bold uppercase tracking-wider text-zinc-950 hover:opacity-95 transition-opacity"
            >
              {copy.closeBtn}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-start gap-3 pe-7">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/35 bg-gradient-to-br from-sky-500/20 to-amber-500/20 text-sky-300">
                {item.kind === "flight" ? (
                  <Plane className="h-5 w-5" />
                ) : item.kind === "package" ? (
                  <Sparkles className="h-5 w-5" />
                ) : (
                  <Building2 className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <h2 id="alpha-travel-booking-drawer-title" className="text-base font-bold text-white">
                  {copy.drawerTitle}
                </h2>
                <p className="text-xs text-zinc-300 truncate">{itemTitle}</p>
                {liveSource && (
                  <p className="font-mono text-[10px] text-sky-300/90 mt-0.5">{liveSource}</p>
                )}
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2.5 text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-mono text-zinc-400 mb-1">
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
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                  {copy.guestEmailLabel} *
                </label>
                <input
                  type="email"
                  required
                  maxLength={160}
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="traveler@example.com"
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-mono text-emerald-300 mb-1">
                  {copy.whatsappLabel} *
                </label>
                <input
                  type="tel"
                  required
                  minLength={7}
                  maxLength={32}
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="+1 770 616 0211"
                  dir="ltr"
                  className="w-full rounded-xl border border-emerald-400/35 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                />
                <span className="mt-1 block text-[10px] text-zinc-400">{copy.whatsappHint}</span>
              </div>
              <div>
                <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                  {copy.guestsCountLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  max={9}
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                  {copy.checkInLabel} *
                </label>
                <input
                  type="date"
                  required
                  value={effectiveCheckIn}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              {item.kind === "stay" && (
                <div>
                  <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                    {copy.checkOutLabel} *
                  </label>
                  <input
                    type="date"
                    required
                    value={effectiveCheckOut}
                    min={effectiveCheckIn}
                    onChange={(e) => setCheckOutDate(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Payment Method Cards: Zelle vs PCI-safe Credit Card Link */}
            <div className="space-y-2.5">
              <label className="block text-[11px] font-mono text-zinc-400">
                {copy.paymentMethodLabel} *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="payment-option-zelle"
                  onClick={() => setPaymentMethod("zelle")}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-start transition-all ${
                    paymentMethod === "zelle"
                      ? "border-violet-400/70 bg-violet-500/15 text-white"
                      : "border-white/10 bg-black/35 text-zinc-300 hover:border-white/25"
                  }`}
                >
                  <Landmark className="h-4 w-4 shrink-0 text-violet-300 mt-0.5" />
                  <span>
                    <span className="block text-xs font-bold">{copy.payZelle}</span>
                    <span className="block text-[10px] text-zinc-400 mt-0.5">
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
                      ? "border-sky-400/70 bg-sky-500/15 text-white"
                      : "border-white/10 bg-black/35 text-zinc-300 hover:border-white/25"
                  }`}
                >
                  <CreditCard className="h-4 w-4 shrink-0 text-sky-300 mt-0.5" />
                  <span>
                    <span className="block text-xs font-bold">{copy.payCreditCard}</span>
                    <span className="block text-[10px] text-zinc-400 mt-0.5">
                      {copy.payCreditCardDesc}
                    </span>
                  </span>
                </button>
              </div>

              {paymentMethod === "zelle" ? (
                <div>
                  <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                    {copy.zelleSenderLabel}
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={zelleSender}
                    onChange={(e) => setZelleSender(e.target.value)}
                    placeholder={copy.zelleSenderPlaceholder}
                    className="w-full rounded-xl border border-violet-400/25 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-sky-400/25 bg-sky-950/20 p-3 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-mono text-zinc-400 mb-1">
                        {copy.cardBrandLabel}
                      </label>
                      <select
                        value={cardBrand}
                        onChange={(e) => setCardBrand(e.target.value as CardBrand)}
                        className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                      >
                        {CARD_BRANDS.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-zinc-400 mb-1">
                        {copy.cardholderNameLabel}
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={cardholderName}
                        onChange={(e) => setCardholderName(e.target.value)}
                        placeholder="Cardholder Name"
                        className="w-full rounded-lg border border-white/15 bg-black/40 px-2.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-zinc-400 mb-1">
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
                        className="w-full rounded-lg border border-white/15 bg-black/40 px-2.5 py-2 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                  </div>
                  <p className="flex items-start gap-2 text-[10.5px] leading-relaxed text-sky-200/90">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-sky-300 mt-0.5" />
                    <span>{copy.pciSecurityNotice}</span>
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                {copy.notesLabel}
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-3">
              <div className="text-xs text-zinc-300">
                <span className="block font-mono text-[10px] text-amber-200/80">
                  {copy.emailBadge}
                </span>
                <span>
                  {item.kind === "stay"
                    ? `${nightsCount} ${copy.nightsLabel} · ${guests} ${copy.guestsLabel}`
                    : `${guests} ${copy.guestsLabel}`}
                </span>
              </div>
              <div className="text-end">
                <span className="font-mono text-base font-bold text-amber-300">
                  {formatStayXPrice(totalUsd, currency, rates)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-sky-500 via-cyan-500 to-amber-500 px-4 py-3 text-xs font-bold uppercase tracking-wider text-zinc-950 hover:opacity-95 disabled:opacity-50 transition-opacity"
            >
              {submitting ? copy.submittingBtn : copy.confirmBookingBtn}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
