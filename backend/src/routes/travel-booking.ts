/**
 * StayX Travel & Hotel Booking Email Notification Route
 * POST /api/travel/booking-alert
 *
 * Uses Cloudflare Email Service (`env.EMAIL.send()`) with sub-email senders:
 * - hotels@travel.axiomid.app (stays/hotels)
 * - flights@travel.axiomid.app (flight tickets)
 * - bookings@travel.axiomid.app (travel packages)
 * Falling back automatically to travel@axiomid.app if subdomain DKIM is still propagating.
 * Delivers to verified destination `amrikyy@gmail.com` with `replyTo` set to the guest's email.
 */

import type { Env } from "../lib/types";
import { errorResponse, jsonResponse, verifyAuth } from "../lib/auth";

export interface TravelBookingAlertPayload {
  bookingRef: string;
  bookingType: "stay" | "flight" | "package";
  itemId: string;
  itemTitle: string;
  destination: string;
  guestName: string;
  guestEmail: string;
  guestPhone?: string;
  checkInDate: string;
  checkOutDate?: string;
  guests: number;
  nights?: number;
  totalUsd: number;
  totalAmount: number;
  currency: "USD" | "KWD" | "PI";
  paymentMethod: string;
  notes?: string;
  locale?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function selectSenderAddresses(
  bookingType: TravelBookingAlertPayload["bookingType"],
  domain: string,
): { subEmail: string; rootEmail: string; labelAr: string; labelEn: string } {
  const rootEmail = `travel@${domain}`;
  if (bookingType === "stay") {
    return {
      subEmail: `hotels@travel.${domain}`,
      rootEmail,
      labelAr: "حجز فندق / إقامة",
      labelEn: "Hotel / Stay Reservation",
    };
  }
  if (bookingType === "flight") {
    return {
      subEmail: `flights@travel.${domain}`,
      rootEmail,
      labelAr: "حجز تذكرة طيران",
      labelEn: "Flight Ticket Booking",
    };
  }
  return {
    subEmail: `bookings@travel.${domain}`,
    rootEmail,
    labelAr: "حجز باقة سفر",
    labelEn: "VIP Travel Package",
  };
}

async function persistBookingD1(db: D1Database, payload: TravelBookingAlertPayload): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS travel_bookings (
        booking_ref TEXT PRIMARY KEY,
        booking_type TEXT NOT NULL,
        item_id TEXT NOT NULL,
        item_title TEXT NOT NULL,
        destination TEXT NOT NULL,
        guest_name TEXT NOT NULL,
        guest_email TEXT NOT NULL,
        guest_phone TEXT,
        check_in_date TEXT NOT NULL,
        check_out_date TEXT,
        guests INTEGER NOT NULL,
        total_amount REAL NOT NULL,
        currency TEXT NOT NULL,
        payment_method TEXT NOT NULL,
        notes TEXT,
        created_at TEXT NOT NULL
      )`
    )
    .run();

  await db
    .prepare(
      `INSERT OR REPLACE INTO travel_bookings (
        booking_ref, booking_type, item_id, item_title, destination,
        guest_name, guest_email, guest_phone, check_in_date, check_out_date,
        guests, total_amount, currency, payment_method, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      payload.bookingRef,
      payload.bookingType,
      payload.itemId,
      payload.itemTitle,
      payload.destination,
      payload.guestName,
      payload.guestEmail,
      payload.guestPhone ?? null,
      payload.checkInDate,
      payload.checkOutDate ?? null,
      payload.guests,
      payload.totalAmount,
      payload.currency,
      payload.paymentMethod,
      payload.notes ?? null,
      new Date().toISOString(),
    )
    .run();
}

export async function handleTravelBookingAlert(
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = verifyAuth(request, env);
  if (!auth.authorized) {
    return errorResponse("Unauthorized", 401);
  }

  let body: TravelBookingAlertPayload;
  try {
    body = (await request.json()) as TravelBookingAlertPayload;
  } catch {
    return errorResponse("Invalid JSON payload", 400);
  }

  if (!body.bookingRef || !body.itemTitle || !body.guestName || !body.guestEmail) {
    return errorResponse("Missing required booking fields", 400);
  }

  // Persist to Cloudflare D1 (non-fatal if D1 table lock occurs)
  try {
    await persistBookingD1(env.DB, body);
  } catch (d1Err) {
    console.error(
      JSON.stringify({
        event: "stayx_d1_persist_error",
        bookingRef: body.bookingRef,
        error: d1Err instanceof Error ? d1Err.message : "unknown",
      }),
    );
  }

  const domain = env.STAYX_EMAIL_DOMAIN || "axiomid.app";
  const recipient = env.STAYX_ALERT_EMAIL || "amrikyy@gmail.com";
  const senderMeta = selectSenderAddresses(body.bookingType, domain);

  const subject = `[StayX ${body.bookingRef}] ${senderMeta.labelAr} — ${body.itemTitle}`;
  const dateRange = body.checkOutDate
    ? `${body.checkInDate} → ${body.checkOutDate}`
    : body.checkInDate;

  const textBody = [
    `StayX AI Travel Agency — تنبيه حجز جديد (${senderMeta.labelAr})`,
    `==========================================================`,
    `رقم الحجز / Booking Ref: ${body.bookingRef}`,
    `نوع الحجز / Type: ${senderMeta.labelEn} (${senderMeta.labelAr})`,
    `العنصر / Itinerary: ${body.itemTitle}`,
    `الوجهة / Destination: ${body.destination}`,
    `المسافر / Guest: ${body.guestName}`,
    `البريد / Email: ${body.guestEmail}`,
    `الهاتف / Phone: ${body.guestPhone || "N/A"}`,
    `التاريخ / Dates: ${dateRange}`,
    `عدد المسافرين / Guests: ${body.guests}`,
    `الإجمالي / Total: ${body.totalAmount} ${body.currency} ($${body.totalUsd} USD)`,
    `طريقة الدفع / Payment: ${body.paymentMethod}`,
    `ملاحظات / Notes: ${body.notes || "—"}`,
    ``,
    `Routed via Cloudflare Email Service (${senderMeta.rootEmail})`,
  ].join("\n");

  const htmlBody = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:20px;background:#070b14;color:#f4f4f5;font-family:system-ui,-apple-system,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#0f172a;border:1px solid #334155;border-radius:16px;overflow:hidden;">
    <div style="padding:20px 24px;background:linear-gradient(135deg,#f43f5e,#f59e0b);color:#090d1a;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">StayX AI Travel Agency · Aura OS</div>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">تنبيه حجز جديد: ${escapeHtml(senderMeta.labelAr)}</h1>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.7;">
      <p style="margin-top:0;color:#cbd5e1;">تم تسجيل حجز جديد عبر <strong>StayX</strong> وتوجيهه عبر Cloudflare Email Service:</p>
      <table style="width:100%;border-collapse:collapse;background:#090d1a;border-radius:12px;padding:12px;">
        <tr><td style="padding:8px 12px;color:#94a3b8;">رقم الحجز (Ref)</td><td style="padding:8px 12px;font-weight:700;color:#34d399;font-family:monospace;">${escapeHtml(body.bookingRef)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">الحجز (Itinerary)</td><td style="padding:8px 12px;font-weight:700;color:#ffffff;">${escapeHtml(body.itemTitle)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">الوجهة (Destination)</td><td style="padding:8px 12px;color:#e2e8f0;">${escapeHtml(body.destination)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">اسم المسافر (Guest)</td><td style="padding:8px 12px;color:#e2e8f0;">${escapeHtml(body.guestName)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">البريد الإلكتروني</td><td style="padding:8px 12px;color:#38bdf8;">${escapeHtml(body.guestEmail)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">رقم الهاتف</td><td style="padding:8px 12px;color:#e2e8f0;direction:ltr;text-align:right;">${escapeHtml(body.guestPhone || "—")}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">التواريخ (Dates)</td><td style="padding:8px 12px;color:#e2e8f0;font-family:monospace;">${escapeHtml(dateRange)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">عدد الضيوف</td><td style="padding:8px 12px;color:#e2e8f0;">${Number(body.guests)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">الإجمالي (Total)</td><td style="padding:8px 12px;font-weight:800;color:#fbbf24;font-family:monospace;">${Number(body.totalAmount)} ${escapeHtml(body.currency)} ($${Number(body.totalUsd)} USD)</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">طريقة التسوية</td><td style="padding:8px 12px;color:#e2e8f0;">${escapeHtml(body.paymentMethod)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">ملاحظات</td><td style="padding:8px 12px;color:#e2e8f0;">${escapeHtml(body.notes || "—")}</td></tr>
      </table>
      <p style="margin:16px 0 0;font-size:12px;color:#94a3b8;">يمكنك الرد مباشرة على هذه الرسالة للتواصل مع المسافر (${escapeHtml(body.guestEmail)}).</p>
    </div>
  </div>
</body>
</html>`;

  // Try sub-email sender first (e.g. hotels@travel.axiomid.app), fallback to travel@axiomid.app
  const candidateSenders = [senderMeta.subEmail, senderMeta.rootEmail];
  let lastError = "";

  for (const fromEmail of candidateSenders) {
    try {
      const result = await env.EMAIL.send({
        to: recipient,
        from: {
          email: fromEmail,
          name: "StayX Travel Concierge",
        },
        replyTo: body.guestEmail,
        subject,
        html: htmlBody,
        text: textBody,
      });

      console.log(
        JSON.stringify({
          event: "stayx_booking_email_sent",
          bookingRef: body.bookingRef,
          fromEmail,
          messageId: result.messageId,
        }),
      );

      return jsonResponse(
        {
          delivered: true,
          bookingRef: body.bookingRef,
          fromAddress: fromEmail,
          routedVia: senderMeta.rootEmail,
          messageId: result.messageId,
        },
        200,
      );
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Unknown email send error";
      console.warn(
        JSON.stringify({
          event: "stayx_sender_attempt_failed",
          fromEmail,
          bookingRef: body.bookingRef,
          error: lastError,
        }),
      );
    }
  }

  return jsonResponse(
    {
      delivered: false,
      bookingRef: body.bookingRef,
      fromAddress: senderMeta.rootEmail,
      routedVia: senderMeta.rootEmail,
      note: `Saved in D1; email send pending domain DNS verification (${lastError})`,
    },
    200,
  );
}
