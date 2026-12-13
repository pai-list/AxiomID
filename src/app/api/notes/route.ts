import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { requireAuth } from "@/lib/auth-middleware";

export const dynamic = "force-dynamic";

const NOTE_SOURCE = "aura_note";

const CreateNoteSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  content: z.string().trim().min(1, "Content is required").max(1900),
  tag: z.string().trim().max(40).optional(),
});

const DeleteNoteSchema = z.object({
  id: z.string().uuid("Valid note id is required"),
});

async function resolveNotesUserId(request: NextRequest): Promise<string | null> {
  const auth = await requireAuth(request);
  if (!auth.error) {
    return auth.user.id;
  }

  const rawSessionId =
    request.headers.get("x-aura-session-id") ||
    request.nextUrl.searchParams.get("sessionId") ||
    "default-sandbox";
  const safeSessionId = rawSessionId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "default-sandbox";
  const sandboxWallet = `sandbox:${safeSessionId}`;

  const user = await prisma.user.upsert({
    where: { walletAddress: sandboxWallet },
    update: { lastActive: new Date() },
    create: {
      walletAddress: sandboxWallet,
      tier: "Visitor",
    },
    select: { id: true },
  });
  return user.id;
}

function parseNoteMetadata(raw: string | null): { title: string; tag: string } {
  if (!raw) return { title: "Untitled Note", tag: "general" };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      const record = parsed as Record<string, unknown>;
      return {
        title: typeof record.title === "string" && record.title ? record.title : "Untitled Note",
        tag: typeof record.tag === "string" && record.tag ? record.tag : "general",
      };
    }
  } catch {
    // ignore malformed metadata
  }
  return { title: "Untitled Note", tag: "general" };
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`notes-get:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many requests. Try again later.", undefined, rateLimitHeaders(rateLimit));
  }

  try {
    const userId = await resolveNotesUserId(request);
    if (!userId) {
      return apiError("UNAUTHORIZED", "Unable to resolve notes session");
    }

    const rows = await prisma.agentLog.findMany({
      where: { userId, source: NOTE_SOURCE },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        message: true,
        metadata: true,
        createdAt: true,
      },
    });

    const notes = rows.map((row) => {
      const meta = parseNoteMetadata(row.metadata);
      return {
        id: row.id,
        title: meta.title,
        content: row.message,
        tag: meta.tag,
        createdAt: row.createdAt.toISOString(),
      };
    });

    return apiSuccess({ notes });
  } catch (error) {
    logger.error("[NOTES-GET] Database error:", error);
    return apiError("INTERNAL_ERROR", "Failed to load notes");
  }
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`notes-post:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many requests. Try again later.", undefined, rateLimitHeaders(rateLimit));
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid JSON body");
  }

  const parsed = CreateNoteSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid note payload", parsed.error.issues);
  }

  try {
    const userId = await resolveNotesUserId(request);
    if (!userId) {
      return apiError("UNAUTHORIZED", "Unable to resolve notes session");
    }

    const created = await prisma.agentLog.create({
      data: {
        userId,
        level: "info",
        source: NOTE_SOURCE,
        message: parsed.data.content,
        metadata: JSON.stringify({
          title: parsed.data.title,
          tag: parsed.data.tag || "general",
        }),
      },
      select: {
        id: true,
        message: true,
        metadata: true,
        createdAt: true,
      },
    });

    const meta = parseNoteMetadata(created.metadata);
    return apiSuccess({
      note: {
        id: created.id,
        title: meta.title,
        content: created.message,
        tag: meta.tag,
        createdAt: created.createdAt.toISOString(),
      },
    });
  } catch (error) {
    logger.error("[NOTES-POST] Database error:", error);
    return apiError("INTERNAL_ERROR", "Failed to save note");
  }
}

export async function DELETE(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`notes-del:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many requests. Try again later.", undefined, rateLimitHeaders(rateLimit));
  }

  const idParam = request.nextUrl.searchParams.get("id");
  let bodyId: string | undefined;
  if (!idParam) {
    try {
      const json: unknown = await request.json();
      const parsed = DeleteNoteSchema.safeParse(json);
      if (parsed.success) {
        bodyId = parsed.data.id;
      }
    } catch {
      // ignore empty body
    }
  }

  const targetId = idParam || bodyId;
  const validated = DeleteNoteSchema.safeParse({ id: targetId });
  if (!validated.success) {
    return apiError("VALIDATION_ERROR", "Valid note id is required");
  }

  try {
    const userId = await resolveNotesUserId(request);
    if (!userId) {
      return apiError("UNAUTHORIZED", "Unable to resolve notes session");
    }

    const deleted = await prisma.agentLog.deleteMany({
      where: {
        id: validated.data.id,
        userId,
        source: NOTE_SOURCE,
      },
    });

    if (deleted.count === 0) {
      return apiError("NOT_FOUND", "Note not found");
    }

    return apiSuccess({ deletedId: validated.data.id });
  } catch (error) {
    logger.error("[NOTES-DELETE] Database error:", error);
    return apiError("INTERNAL_ERROR", "Failed to delete note");
  }
}
