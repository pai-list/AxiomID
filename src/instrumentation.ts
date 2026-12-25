import * as Sentry from "@sentry/nextjs";
import { registerMcpOTel } from "mcp-handler/otel";

export async function register() {
  registerMcpOTel();

  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
