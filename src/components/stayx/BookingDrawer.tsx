"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Mail, Plane, Building2, Sparkles, X, AlertCircle } from "lucide-react";
import type { Language } from "@/app/context/language-context";
import {
  convertUsdPrice,
  formatStayXPrice,
  type BookableItem,
  type StayXCopy,
  type StayXCurrency,
} from "./stayx-catalog";

export interface BookingReceipt {
  bookingRef: string;
  bookingType: "stay" | "flight" | "package";
  itemTitle: string;
  guestName: string;
  guestEmail: string;
  checkInDate: string;
  checkOutDate?: string;
  guests: number;
  totalAmount: number;
  currency: StayXCurrency;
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
  language: Language;
  copy: StayXCopy;
  onClose: () => void;
  onBooked: (receipt: BookingReceipt) => void;
}

function getDefaultDates(): { checkIn: string; checkOut: string } {
  const now = new Date();
  const inDate = new Date(now.getTime() + 7 * 86400_000);
  const outDate = new Date(now.getTime() + 10 * 86400_000);
  return {
    checkIn: inDate.toISOString().slice(0, 10),
    checkOut: outDate.toISOString().slice(0, 10),
  };
}

export function BookingDrawer({
  item,
  currency,
  language,
  copy,
  onClose,
  onBooked,
}: BookingDrawerProps) {
  const defaults = useMemo(() => getDefaultDates(), []);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [checkInDate, setCheckInDate] = useState(defaults.checkIn);
  const [checkOutDate, setCheckOutDate] = useState(defaults.checkOut);
  const [guests, setGuests] = useState(2);
  const [paymentMethod, setPaymentMethod] = useState<"pay_at_property" | "pi_escrow" | "invoice_hold">("pay_at_property");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);

  if (!item) return null;

  const itemTitle =
    item.kind === "stay"
      ? `${item.title[language]} (${item.city[language]})`
      : item.kind === "flight"
        ? `${item.airline} ${item.flightNumber} · ${item.originCode} → ${item.destCode}`
        : `${item.title[language]} (${item.destination[language]})`;

  const nightsCount = (() => {
    if (item.kind !== "stay") return item.kind === "package" ? item.nights : 1;
    const start = Date.parse(checkInDate);
    const end = Date.parse(checkOutDate);
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 1;
    return Math.max(1, Math.min(30, Math.round((end - start) / 86400_000)));
  })();

  const totalUsd =
    item.kind === "stay"
      ? item.pricePerNightUsd * nightsCount
      : item.kind === "flight"
        ? item.priceUsd * Math.max(1, guests)
        : item.priceUsd * Math.max(1, Math.ceil(guests / 2));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/stayx/bookings", {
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
          guestPhone: guestPhone.trim() || undefined,
          checkInDate,
          checkOutDate: item.kind === "stay" ? checkOutDate : undefined,
          guests,
          nights: item.kind === "stay" || item.kind === "package" ? nightsCount : undefined,
          totalUsd,
          totalAmount: convertUsdPrice(totalUsd, currency),
          currency,
          paymentMethod,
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
      aria-labelledby="stayx-booking-drawer-title"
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
                <h2 id="stayx-booking-drawer-title" className="text-lg font-bold text-white">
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
                  {formatStayXPrice(totalUsd, receipt.currency)}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                <Mail className="h-4 w-4 text-amber-300 shrink-0" />
                <span>{copy.emailAlertSentLabel}</span>
              </div>
              <p className="font-mono text-[11px] text-amber-100/90">
                From: {receipt.emailDispatch.fromAddress} · Via: {receipt.emailDispatch.routedVia}
              </p>
              {receipt.emailDispatch.messageId && (
                <p className="font-mono text-[10px] text-amber-200/75 truncate">
                  Message-ID: {receipt.emailDispatch.messageId}
                </p>
              )}
              {receipt.emailDispatch.note && (
                <p className="text-[11px] text-zinc-300">{receipt.emailDispatch.note}</p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 py-3 text-xs font-bold uppercase tracking-wider text-zinc-950 hover:opacity-95 transition-opacity"
            >
              {copy.closeBtn}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-start gap-3 pe-7">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-400/35 bg-gradient-to-br from-rose-500/20 to-amber-500/20 text-rose-300">
                {item.kind === "flight" ? (
                  <Plane className="h-5 w-5" />
                ) : item.kind === "package" ? (
                  <Sparkles className="h-5 w-5" />
                ) : (
                  <Building2 className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <h2 id="stayx-booking-drawer-title" className="text-base font-bold text-white">
                  {copy.drawerTitle}
                </h2>
                <p className="text-xs text-zinc-300 truncate">{itemTitle}</p>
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
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-rose-400 focus:outline-none"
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
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-rose-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                  {copy.guestPhoneLabel}
                </label>
                <input
                  type="tel"
                  maxLength={32}
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="+965 ..."
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-rose-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                  {copy.guestsCountLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  max={item.kind === "stay" ? item.maxGuests : 9}
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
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
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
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
                    value={checkOutDate}
                    min={checkInDate}
                    onChange={(e) => setCheckOutDate(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                {copy.paymentMethodLabel}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(
                    e.target.value as "pay_at_property" | "pi_escrow" | "invoice_hold",
                  )
                }
                className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
              >
                <option value="pay_at_property">{copy.payAtProperty}</option>
                <option value="pi_escrow">{copy.payPiEscrow}</option>
                <option value="invoice_hold">{copy.payInvoiceHold}</option>
              </select>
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
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-rose-400 focus:outline-none"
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
                  {formatStayXPrice(totalUsd, currency)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 px-4 py-3 text-xs font-bold uppercase tracking-wider text-zinc-950 hover:opacity-95 disabled:opacity-50 transition-opacity"
            >
              {submitting ? copy.submittingBtn : copy.confirmBookingBtn}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
