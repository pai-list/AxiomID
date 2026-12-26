/**
 * Email sending route — Cloudflare Email Service binding
 * POST /api/email/send — send an internal notification email.
 *
 * Workers Free note: [[send_email]] only delivers to verified destination
 * addresses (external recipients fail with E_RECIPIENT_PLAN_RESTRICTED).
 * Keep Resend for external user transactional emails.
 */

import type { Env } from "../lib/types";
import { jsonResponse, errorResponse, verifyAuth } from "../lib/auth";

interface EmailSendRequest {
  to: string;
  subject: string;
  html?: string;
  text?: string;
  fromName?: string;
}

const FROM_EMAIL = "notifications@axiomid.app";
const FROM_NAME_DEFAULT = "AxiomID";

export async function handleEmailSend(
  request: Request,
  env: Env
): Promise<Response> {
  // Verify auth — require shared secret
  const auth = verifyAuth(request, env);
  if (!auth.authorized) {
    return errorResponse("Unauthorized", 401);
  }

  try {
    const body: EmailSendRequest = await request.json();

    if (!body.to || !body.subject) {
      return errorResponse("Missing required fields: to, subject", 400);
    }

    if (!body.html && !body.text) {
      return errorResponse("Provide at least one of: html, text", 400);
    }

    const result = await env.EMAIL.send({
      to: body.to,
      from: {
        email: FROM_EMAIL,
        name: body.fromName || FROM_NAME_DEFAULT,
      },
      subject: body.subject,
      html: body.html || "",
      text: body.text || "",
    });

    return jsonResponse(
      {
        success: true,
        messageId: result.messageId,
      },
      200
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return errorResponse(`Email send failed: ${message}`, 500);
  }
}
