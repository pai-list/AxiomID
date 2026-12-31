import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { requireAuth } from "@/lib/auth-middleware";

export const dynamic = "force-dynamic";

const STAYX_SOURCE = "stayx_booking";

const CreateBookingSchema = z.object({
  bookingType: z.enum(["stay", "flight", "package"]),
  itemId: z.string().trim().min(1).max(80),
  itemTitle: z.string().trim().min(2).max(200),
  destination: z.string().trim().min(2).max(160),
  guestName: z.string().trim().min(2, "Guest name is required").max(100),
  guestEmail: z.string().trim().email("Valid email address is required").max(160),
  guestPhone: z.string().trim().max(36).optional(),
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
  paymentMethod: z.enum(["pay_at_property", "pi_escrow", "invoice_hold"]).default("pay_at_property"),
  notes: z.string().trim().max(500).optional(),
  locale: z.enum(["en", "ar", "zh", "hi"]).default("en"),
});

export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;

interface EmailDispatchResult {
  delivered: boolean;
  fromAddress: string;
  routedVia: string;
  messageId?: string;
  note?: string;
}

function generateBookingRef(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  return `STX-${datePart}-${randPart}`;
}

function resolveDefaultSubSender(bookingType: CreateBookingInput["bookingType"], domain: string): string {
  if (bookingType === "stay") return `hotels@travel.${domain}`;
  if (bookingType === "flight") return `flights@travel.${domain}`;
  return `bookings@travel.${domain}`;
}

async function resolveBookingUserId(request: NextRequest): Promise<string> {
  const auth = await requireAuth(request);
  if (!auth.error) {
    return auth.user.id;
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
  return user.id;
}

async function dispatchCloudflareBookingEmail(
  bookingRef: string,
  payload: CreateBookingInput,
): Promise<EmailDispatchResult> {
  const domain = process.env.STAYX_EMAIL_DOMAIN || "axiomid.app";
  const defaultSender = resolveDefaultSubSender(payload.bookingType, domain);
  const backendUrl = process.env.CLOUDFLARE_BACKEND_URL;
  const sharedSecret = process.env.SHARED_SECRET_TOKEN_VERCEL_CF;

  if (!backendUrl || !sharedSecret) {
    return {
      delivered: false,
      fromAddress: defaultSender,
      routedVia: `travel@${domain}`,
      note: "Saved in database; Cloudflare Email Worker env vars not configured in this environment.",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(`${backendUrl.replace(/\/+$/, "")}/api/travel/booking-alert`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shared-Secret": sharedSecret,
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
      return {
        delivered: Boolean(record.delivered),
        fromAddress: typeof record.fromAddress === "string" ? record.fromAddress : defaultSender,
        routedVia: typeof record.routedVia === "string" ? record.routedVia : `travel@${domain}`,
        messageId: typeof record.messageId === "string" ? record.messageId : undefined,
        note: typeof record.note === "string" ? record.note : undefined,
      };
    }

    logger.error("[STAYX-EMAIL-DISPATCH] Cloudflare Worker returned non-OK:", {
      status: res.status,
      bookingRef,
    });
    return {
      delivered: false,
      fromAddress: defaultSender,
      routedVia: `travel@${domain}`,
      note: `Recorded in database (Worker HTTP ${res.status}).`,
    };
  } catch (error) {
    logger.error("[STAYX-EMAIL-DISPATCH] Cloudflare Worker fetch error:", error);
    return {
      delivered: false,
      fromAddress: defaultSender,
      routedVia: `travel@${domain}`,
      note: "Recorded in database; email dispatch queued.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`stayx-bookings-post:${ip}`, RATE_LIMITS.authenticated);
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
    const userId = await resolveBookingUserId(request);
    const bookingRef = generateBookingRef();
    const emailDispatch = await dispatchCloudflareBookingEmail(bookingRef, parsed.data);

    const bookingRecord = {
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
      notes: parsed.data.notes,
      emailDispatch,
    };

    const row = await prisma.agentLog.create({
      data: {
        userId,
        level: "info",
        source: STAYX_SOURCE,
        message: `[${bookingRef}] ${parsed.data.bookingType.toUpperCase()}: ${parsed.data.itemTitle} (${parsed.data.guestName})`,
        metadata: JSON.stringify(bookingRecord),
      },
      select: {
        createdAt: true,
      },
    });

    return apiSuccess({
      booking: {
        ...bookingRecord,
        createdAt: row.createdAt.toISOString(),
      },
    });
  } catch (error) {
    logger.error("[STAYX-BOOKINGS-POST] Failed to persist booking:", error);
    return apiError("INTERNAL_ERROR", "Failed to process travel booking");
  }
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`stayx-bookings-get:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many requests. Try again later.",
      undefined,
      rateLimitHeaders(rateLimit),
    );
  }

  try {
    const userId = await resolveBookingUserId(request);
    const rows = await prisma.agentLog.findMany({
      where: { userId, source: STAYX_SOURCE },
      orderBy: { createdAt: "desc" },
      take: 20,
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
          if (parsed && typeof parsed === "object" && "bookingRef" in parsed) {
            return {
              ...(parsed as Record<string, unknown>),
              createdAt: row.createdAt.toISOString(),
            };
          }
        } catch {
          // Ignore malformed row metadata
        }
        return null;
      })
      .filter((item): item is Record<string, unknown> & { createdAt: string } => item !== null);

    return apiSuccess({ bookings });
  } catch (error) {
    logger.error("[STAYX-BOOKINGS-GET] Database error:", error);
    return apiError("INTERNAL_ERROR", "Failed to fetch bookings");
  }
}
