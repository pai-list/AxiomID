import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { requireAuth } from "@/lib/auth-middleware";

export const dynamic = "force-dynamic";

const BOOKING_SOURCE = "stayx_booking";
const SESSION_COOKIE_NAME = "alpha_travel_sid";
const RAW_PAN_RE = /\d{12,19}/;

function containsRawCardNumber(value: string | undefined): boolean {
  if (!value) return false;
  const compact = value.replace(/[\s-]/g, "");
  return RAW_PAN_RE.test(compact);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatPaymentLabel(method: string): string {
  switch (method) {
    case "zelle":
      return "Zelle Transfer (تحويل Zelle)";
    case "credit_card":
      return "Credit Card — Secure Payment Link (بطاقة ائتمان — رابط دفع آمن)";
    case "pay_at_property":
      return "Pay on Confirmation / Arrival (الدفع عند التأكيد / الوصول)";
    case "pi_escrow":
      return "Pi Network Escrow (π)";
    case "invoice_hold":
      return "Agency Invoice Hold (حجز فاتورة مبدئي)";
    default:
      return method;
  }
}

const CreateBookingSchema = z
  .object({
    bookingType: z.enum(["stay", "flight", "package"]),
    itemId: z.string().trim().min(1).max(120),
    itemTitle: z.string().trim().min(2).max(240),
    destination: z.string().trim().min(2).max(160),
    guestName: z.string().trim().min(2, "Guest name is required").max(100),
    guestEmail: z.string().trim().email("Valid email address is required").max(160),
    guestPhone: z
      .string()
      .trim()
      .min(7, "Valid WhatsApp phone number is required")
      .max(36)
      .regex(/^[+\d][\d\s().-]{6,34}$/, "Enter a valid WhatsApp number with country code"),
    checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date YYYY-MM-DD required"),
    checkOutDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date YYYY-MM-DD required")
      .optional(),
    guests: z.number().int().min(1).max(20),
    nights: z.number().int().min(1).max(60).optional(),
    totalUsd: z.number().positive().max(250_000),
    totalAmount: z.number().positive().max(1_000_000),
    currency: z.enum(["USD", "KWD", "PI"]),
    paymentMethod: z
      .enum(["zelle", "credit_card", "pay_at_property", "pi_escrow", "invoice_hold"])
      .default("zelle"),
    liveSource: z.string().trim().max(120).optional(),
    zelleSender: z.string().trim().max(120).optional(),
    cardBrand: z.enum(["visa", "mastercard", "amex", "discover"]).optional(),
    cardholderName: z.string().trim().max(100).optional(),
    cardLast4: z
      .string()
      .trim()
      .regex(/^\d{4}$/, "Only last 4 digits allowed")
      .optional(),
    notes: z.string().trim().max(500).optional(),
    locale: z.enum(["en", "ar", "zh", "hi"]).default("en"),
  })
  .superRefine((data, ctx) => {
    const fieldsToCheck: Array<[keyof typeof data, string | undefined]> = [
      ["guestName", data.guestName],
      ["zelleSender", data.zelleSender],
      ["cardholderName", data.cardholderName],
      ["notes", data.notes],
    ];
    for (const [field, value] of fieldsToCheck) {
      if (containsRawCardNumber(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message:
            "For your security (PCI-DSS), never enter a full credit card number in booking forms.",
        });
      }
    }
  });

export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;

interface EmailDispatchResult {
  delivered: boolean;
  fromAddress: string;
  routedVia: string;
  messageId?: string;
  note?: string;
}

function hashSessionId(sid: string): string {
  return createHash("sha256").update(sid).digest("hex");
}

function generateBookingRef(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  return `ALP-${datePart}-${randPart}`;
}

function resolveDefaultSubSender(bookingType: CreateBookingInput["bookingType"], domain: string): string {
  if (bookingType === "stay") return `hotels@travel.${domain}`;
  if (bookingType === "flight") return `flights@travel.${domain}`;
  return `bookings@travel.${domain}`;
}

async function resolveBookingIdentity(
  request: NextRequest,
): Promise<{ userId: string; isAuthenticated: boolean }> {
  const auth = await requireAuth(request);
  if (!auth.error) {
    return { userId: auth.user.id, isAuthenticated: true };
  }

  const user = await prisma.user.upsert({
    where: { walletAddress: "sandbox:stayx-guest" },
    update: { lastActive: new Date() },
    create: {
      walletAddress: "sandbox:stayx-guest",
      tier: "Visitor",
    },
    select: { id: true },
  });
  return { userId: user.id, isAuthenticated: false };
}

function buildAdminAlertContent(bookingRef: string, payload: CreateBookingInput, rootEmail: string) {
  const typeLabel =
    payload.bookingType === "stay"
      ? "حجز فندق / إقامة"
      : payload.bookingType === "flight"
        ? "حجز تذكرة طيران"
        : "حجز باقة سفر";
  const dateRange = payload.checkOutDate
    ? `${payload.checkInDate} → ${payload.checkOutDate}`
    : payload.checkInDate;
  const paymentLabel = formatPaymentLabel(payload.paymentMethod);

  const whatsappDigits = payload.guestPhone.replace(/\D/g, "");
  const whatsappMessage = `Hello ${payload.guestName}, regarding your Alpha Travel reservation ${bookingRef} (${payload.itemTitle}, ${dateRange}, $${payload.totalUsd} USD).`;
  const whatsappUrl =
    whatsappDigits.length >= 7
      ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(whatsappMessage)}`
      : null;

  const subject = `[Alpha Travel ${bookingRef}] ${typeLabel} — ${payload.itemTitle}`;

  const text = [
    `Alpha Travel — تنبيه حجز جديد (${typeLabel})`,
    `==========================================================`,
    `رقم الحجز / Booking Ref: ${bookingRef}`,
    `العنصر / Itinerary: ${payload.itemTitle}`,
    `الوجهة / Destination: ${payload.destination}`,
    ...(payload.liveSource ? [`المصدر المباشر / Live Source: ${payload.liveSource}`] : []),
    `المسافر / Guest: ${payload.guestName}`,
    `البريد / Email: ${payload.guestEmail}`,
    `واتساب / WhatsApp: ${payload.guestPhone}`,
    ...(whatsappUrl ? [`رابط واتساب المباشر: ${whatsappUrl}`] : []),
    `التواريخ / Dates: ${dateRange}`,
    `عدد المسافرين / Guests: ${payload.guests}`,
    ...(payload.nights ? [`عدد الليالي / Nights: ${payload.nights}`] : []),
    `الإجمالي / Total: ${payload.totalAmount} ${payload.currency} ($${payload.totalUsd} USD)`,
    `طريقة الدفع / Payment: ${paymentLabel}`,
    ...(payload.zelleSender ? [`مرسل Zelle: ${payload.zelleSender}`] : []),
    ...(payload.cardBrand ? [`نوع البطاقة: ${payload.cardBrand.toUpperCase()}`] : []),
    ...(payload.cardholderName ? [`حامل البطاقة: ${payload.cardholderName}`] : []),
    ...(payload.cardLast4 ? [`آخر 4 أرقام: •••• ${payload.cardLast4}`] : []),
    `ملاحظات / Notes: ${payload.notes || "—"}`,
    ``,
    `PCI-DSS: Full card numbers & CVV are never collected or emailed.`,
    `Routed via Alpha Travel (${rootEmail})`,
  ].join("\n");

  const extraRows = [
    payload.liveSource
      ? `<tr><td style="padding:8px 12px;color:#94a3b8;">المصدر المباشر</td><td style="padding:8px 12px;color:#38bdf8;">${escapeHtml(payload.liveSource)}</td></tr>`
      : "",
    payload.nights
      ? `<tr><td style="padding:8px 12px;color:#94a3b8;">عدد الليالي</td><td style="padding:8px 12px;color:#e2e8f0;">${Number(payload.nights)}</td></tr>`
      : "",
    payload.zelleSender
      ? `<tr><td style="padding:8px 12px;color:#94a3b8;">مرسل Zelle</td><td style="padding:8px 12px;color:#a78bfa;font-weight:600;">${escapeHtml(payload.zelleSender)}</td></tr>`
      : "",
    payload.cardBrand
      ? `<tr><td style="padding:8px 12px;color:#94a3b8;">نوع البطاقة</td><td style="padding:8px 12px;color:#e2e8f0;font-weight:600;">${escapeHtml(payload.cardBrand.toUpperCase())}</td></tr>`
      : "",
    payload.cardholderName
      ? `<tr><td style="padding:8px 12px;color:#94a3b8;">اسم حامل البطاقة</td><td style="padding:8px 12px;color:#e2e8f0;">${escapeHtml(payload.cardholderName)}</td></tr>`
      : "",
    payload.cardLast4
      ? `<tr><td style="padding:8px 12px;color:#94a3b8;">آخر 4 أرقام</td><td style="padding:8px 12px;color:#fbbf24;font-family:monospace;font-weight:700;">•••• ${escapeHtml(payload.cardLast4)}</td></tr>`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const whatsappButton = whatsappUrl
    ? `<div style="margin:18px 0 6px;text-align:center;">
        <a href="${escapeHtml(whatsappUrl)}" style="display:inline-block;background:#10b981;color:#052e16;font-weight:800;font-size:14px;text-decoration:none;padding:12px 24px;border-radius:10px;">
          💬 تواصل عبر واتساب (${escapeHtml(payload.guestPhone)})
        </a>
      </div>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:20px;background:#070b14;color:#f4f4f5;font-family:system-ui,-apple-system,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#0f172a;border:1px solid #334155;border-radius:16px;overflow:hidden;">
    <div style="padding:20px 24px;background:linear-gradient(135deg,#0ea5e9,#f59e0b);color:#090d1a;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">Alpha Travel · Aura OS</div>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">تنبيه حجز جديد: ${escapeHtml(typeLabel)}</h1>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.7;">
      <p style="margin-top:0;color:#cbd5e1;">تم تسجيل طلب حجز جديد عبر <strong>Alpha Travel</strong>:</p>
      <table style="width:100%;border-collapse:collapse;background:#090d1a;border-radius:12px;">
        <tr><td style="padding:8px 12px;color:#94a3b8;">رقم الحجز</td><td style="padding:8px 12px;font-weight:700;color:#34d399;font-family:monospace;">${escapeHtml(bookingRef)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">الحجز</td><td style="padding:8px 12px;font-weight:700;color:#ffffff;">${escapeHtml(payload.itemTitle)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">الوجهة</td><td style="padding:8px 12px;color:#e2e8f0;">${escapeHtml(payload.destination)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">اسم المسافر</td><td style="padding:8px 12px;color:#e2e8f0;">${escapeHtml(payload.guestName)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">البريد الإلكتروني</td><td style="padding:8px 12px;color:#38bdf8;">${escapeHtml(payload.guestEmail)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">واتساب</td><td style="padding:8px 12px;color:#34d399;font-weight:700;direction:ltr;text-align:right;">${escapeHtml(payload.guestPhone)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">التواريخ</td><td style="padding:8px 12px;color:#e2e8f0;font-family:monospace;">${escapeHtml(dateRange)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">عدد الضيوف</td><td style="padding:8px 12px;color:#e2e8f0;">${Number(payload.guests)}</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">الإجمالي</td><td style="padding:8px 12px;font-weight:800;color:#fbbf24;font-family:monospace;">${Number(payload.totalAmount)} ${escapeHtml(payload.currency)} ($${Number(payload.totalUsd)} USD)</td></tr>
        <tr><td style="padding:8px 12px;color:#94a3b8;">طريقة الدفع</td><td style="padding:8px 12px;color:#e2e8f0;font-weight:600;">${escapeHtml(paymentLabel)}</td></tr>
        ${extraRows}
        <tr><td style="padding:8px 12px;color:#94a3b8;">ملاحظات</td><td style="padding:8px 12px;color:#e2e8f0;">${escapeHtml(payload.notes || "—")}</td></tr>
      </table>
      ${whatsappButton}
      <p style="margin:14px 0 0;font-size:11px;color:#94a3b8;">PCI-DSS: لا يتم جمع أو إرسال رقم البطاقة الكامل أو CVV. تواصل مع المسافر عبر واتساب لإرسال رابط دفع آمن أو بيانات تحويل Zelle.</p>
    </div>
  </div>
</body>
</html>`;

  return { subject, text, html };
}

async function dispatchResendFallback(
  bookingRef: string,
  payload: CreateBookingInput,
  domain: string,
  defaultSender: string,
): Promise<EmailDispatchResult | null> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;

  const recipient = process.env.STAYX_ALERT_EMAIL || "amrikyy@gmail.com";
  const rootEmail = `travel@${domain}`;
  const { subject, text, html } = buildAdminAlertContent(bookingRef, payload, rootEmail);

  const senders = [`Alpha Travel Concierge <${rootEmail}>`, "Alpha Travel Concierge <onboarding@resend.dev>"];
  let lastError = "";

  for (const from of senders) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [recipient],
          reply_to: payload.guestEmail,
          subject,
          html,
          text,
        }),
        signal: controller.signal,
      });

      const json: unknown = await res.json().catch(() => null);
      if (res.ok && json && typeof json === "object") {
        const id = (json as { id?: unknown }).id;
        return {
          delivered: true,
          fromAddress: from,
          routedVia: "Resend API",
          messageId: typeof id === "string" ? id : undefined,
        };
      }
      lastError = `Resend HTTP ${res.status}`;
      logger.warn("[ALPHA-TRAVEL-RESEND] Sender rejected", { from, status: res.status, bookingRef });
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Resend fetch error";
      logger.error("[ALPHA-TRAVEL-RESEND] Fetch failed:", err);
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    delivered: false,
    fromAddress: defaultSender,
    routedVia: rootEmail,
    note: `Recorded in database; fallback email failed (${lastError}).`,
  };
}

async function dispatchCloudflareBookingEmail(
  bookingRef: string,
  payload: CreateBookingInput,
): Promise<EmailDispatchResult> {
  const domain = process.env.STAYX_EMAIL_DOMAIN || "axiomid.app";
  const defaultSender = resolveDefaultSubSender(payload.bookingType, domain);
  const backendUrl = process.env.CLOUDFLARE_BACKEND_URL?.trim();
  const sharedSecret = process.env.SHARED_SECRET_TOKEN_VERCEL_CF?.trim();

  let workerNote = "Cloudflare Email Worker env vars not configured.";

  if (backendUrl && sharedSecret) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    try {
      const res = await fetch(`${backendUrl.replace(/\/+$/, "")}/api/travel/booking-alert`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shared-Secret": sharedSecret,
          "User-Agent": "AxiomID-AlphaTravel/1.0",
        },
        body: JSON.stringify({
          bookingRef,
          ...payload,
        }),
        signal: controller.signal,
      });

      const json: unknown = await res.json().catch(() => null);
      if (res.ok && json && typeof json === "object") {
        const record = json as {
          delivered?: unknown;
          fromAddress?: unknown;
          routedVia?: unknown;
          messageId?: unknown;
          note?: unknown;
        };
        if (record.delivered === true) {
          return {
            delivered: true,
            fromAddress: typeof record.fromAddress === "string" ? record.fromAddress : defaultSender,
            routedVia: typeof record.routedVia === "string" ? record.routedVia : `travel@${domain}`,
            messageId: typeof record.messageId === "string" ? record.messageId : undefined,
            note: typeof record.note === "string" ? record.note : undefined,
          };
        }
        workerNote =
          typeof record.note === "string"
            ? record.note
            : "Cloudflare Email Worker reported delivered=false.";
      } else {
        workerNote = `Worker HTTP ${res.status}`;
        logger.error("[ALPHA-TRAVEL-EMAIL] Cloudflare Worker returned non-OK:", {
          status: res.status,
          bookingRef,
        });
      }
    } catch (error) {
      workerNote = "Cloudflare Worker unreachable";
      logger.error("[ALPHA-TRAVEL-EMAIL] Cloudflare Worker fetch error:", error);
    } finally {
      clearTimeout(timeout);
    }
  }

  const resendResult = await dispatchResendFallback(bookingRef, payload, domain, defaultSender);
  if (resendResult) {
    return resendResult;
  }

  return {
    delivered: false,
    fromAddress: defaultSender,
    routedVia: `travel@${domain}`,
    note: `Saved in database (${workerNote}).`,
  };
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`alpha-travel-post:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many booking requests. Please wait before trying again.",
      undefined,
      rateLimitHeaders(rateLimit),
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid JSON body");
  }

  const parsed = CreateBookingSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid booking payload",
      parsed.error.issues,
    );
  }

  try {
    const { userId, isAuthenticated } = await resolveBookingIdentity(request);
    const existingSid = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const guestSid = isAuthenticated
      ? null
      : existingSid && existingSid.length >= 16
        ? existingSid
        : crypto.randomUUID().replace(/-/g, "");
    const sessionHash = guestSid ? hashSessionId(guestSid) : undefined;

    const bookingRef = generateBookingRef();
    const emailDispatch = await dispatchCloudflareBookingEmail(bookingRef, parsed.data);

    const publicBooking = {
      bookingRef,
      bookingType: parsed.data.bookingType,
      itemId: parsed.data.itemId,
      itemTitle: parsed.data.itemTitle,
      destination: parsed.data.destination,
      guestName: parsed.data.guestName,
      guestEmail: parsed.data.guestEmail,
      guestPhone: parsed.data.guestPhone,
      checkInDate: parsed.data.checkInDate,
      checkOutDate: parsed.data.checkOutDate,
      guests: parsed.data.guests,
      nights: parsed.data.nights,
      totalUsd: parsed.data.totalUsd,
      totalAmount: parsed.data.totalAmount,
      currency: parsed.data.currency,
      paymentMethod: parsed.data.paymentMethod,
      liveSource: parsed.data.liveSource,
      zelleSender: parsed.data.zelleSender,
      cardBrand: parsed.data.cardBrand,
      cardholderName: parsed.data.cardholderName,
      cardLast4: parsed.data.cardLast4,
      notes: parsed.data.notes,
      emailDispatch,
    };

    const storedRecord = sessionHash ? { ...publicBooking, sessionHash } : publicBooking;

    const row = await prisma.agentLog.create({
      data: {
        userId,
        level: "info",
        source: BOOKING_SOURCE,
        message: `[${bookingRef}] ${parsed.data.bookingType.toUpperCase()}: ${parsed.data.itemTitle} (${parsed.data.guestName})`,
        metadata: JSON.stringify(storedRecord),
      },
      select: {
        createdAt: true,
      },
    });

    const response = NextResponse.json(
      {
        booking: {
          ...publicBooking,
          createdAt: row.createdAt.toISOString(),
        },
      },
      { status: 200 },
    );

    if (guestSid && !existingSid) {
      response.cookies.set(SESSION_COOKIE_NAME, guestSid, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch (error) {
    logger.error("[ALPHA-TRAVEL-POST] Failed to persist booking:", error);
    return apiError("INTERNAL_ERROR", "Failed to process travel booking");
  }
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`alpha-travel-get:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many requests. Try again later.",
      undefined,
      rateLimitHeaders(rateLimit),
    );
  }

  try {
    const { userId, isAuthenticated } = await resolveBookingIdentity(request);
    const sidCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;

    // Never expose other unauthenticated guests' PII without a matching session cookie
    if (!isAuthenticated && (!sidCookie || sidCookie.length < 16)) {
      return apiSuccess({ bookings: [] });
    }

    const expectedSessionHash = !isAuthenticated && sidCookie ? hashSessionId(sidCookie) : null;

    const rows = await prisma.agentLog.findMany({
      where: { userId, source: BOOKING_SOURCE },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        metadata: true,
        createdAt: true,
      },
    });

    const bookings = rows
      .map((row) => {
        if (!row.metadata) return null;
        try {
          const parsed: unknown = JSON.parse(row.metadata);
          if (!parsed || typeof parsed !== "object" || !("bookingRef" in parsed)) return null;
          const record = { ...(parsed as Record<string, unknown>) };
          if (expectedSessionHash && record.sessionHash !== expectedSessionHash) {
            return null;
          }
          delete record.sessionHash;
          return {
            ...record,
            createdAt: row.createdAt.toISOString(),
          };
        } catch {
          // Ignore malformed row metadata
        }
        return null;
      })
      .filter((item): item is Record<string, unknown> & { createdAt: string } => item !== null);

    return apiSuccess({ bookings });
  } catch (error) {
    logger.error("[ALPHA-TRAVEL-GET] Database error:", error);
    return apiError("INTERNAL_ERROR", "Failed to fetch bookings");
  }
}
