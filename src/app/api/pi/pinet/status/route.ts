import { NextResponse } from "next/server";
import { existsSync } from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Reports PiNet (*.pinet.com) and `.pi` Domain claiming readiness:
 * - Verifies `public/validation-key.txt` domain ownership proof is present
 * - Confirms canonical PiNet host (`axiomid8992.pinet.com`) & target `.pi` domains
 * - Reports organic Developer Console usage metrics (verified Pioneers & active agents)
 */
export async function GET() {
  const validationKeyPath = path.join(process.cwd(), "public", "validation-key.txt");
  const hasValidationKey = existsSync(validationKeyPath);
  const piNetUrl =
    process.env.NEXT_PUBLIC_PI_PINET_URL ||
    process.env.NEXT_PUBLIC_DEV_URL ||
    "https://axiomid8992.pinet.com";

  let registeredUsers = 0;
  let verifiedPioneers = 0;
  let activeAgents = 0;

  try {
    [registeredUsers, verifiedPioneers, activeAgents] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { kycStatus: "VERIFIED" } }),
      prisma.userAgent.count({ where: { status: "ACTIVE" } }),
    ]);
  } catch {
    // Graceful fallback if DB is unreachable during build/health probe
  }

  return NextResponse.json({
    ok: true,
    primaryDomain: "https://axiomid.app",
    piNetUrl,
    validationKeyPresent: hasValidationKey,
    validationKeyUrl: "https://axiomid.app/validation-key.txt",
    targetPiDomains: ["axiomid.pi", "pai.pi"],
    developerConsole: {
      oauthConfigured: Boolean(process.env.NEXT_PUBLIC_PI_OAUTH_CLIENT_ID),
      piApiConfigured: Boolean(process.env.PI_API_KEY),
      piVerifyConfigured: Boolean(process.env.PI_VERIFY_API_KEY),
      organicUsage: {
        registeredUsers,
        verifiedPioneers,
        activeAgents,
      },
    },
  });
}
