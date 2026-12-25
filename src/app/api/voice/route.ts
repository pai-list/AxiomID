import { NextRequest, NextResponse } from 'next/server';

/**
 * Cloudflare Workers AI Voice Agent Endpoint
 * Converts voice / audio input using Workers AI (@cf/zai-org/glm-4.7-flash)
 */
const WORKERS_AI_VOICE_MODEL = '@cf/zai-org/glm-4.7-flash';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const textPrompt = body.prompt || 'Hello, I am your sovereign AI agent.';
    const voiceLang = body.language || 'en';

    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (!accountId || !apiToken) {
      // Return structured fallback response when Cloudflare environment variables are unconfigured
      return NextResponse.json({
        success: true,
        mode: 'simulated_edge_voice',
        text: textPrompt,
        audioUrl: `https://axiomid.app/api/voice/tts?text=${encodeURIComponent(textPrompt)}&lang=${voiceLang}`,
        status: 'READY',
      });
    }

    // Live Cloudflare Workers AI Execution (@cf/zai-org/glm-4.7-flash)
    const cfUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${WORKERS_AI_VOICE_MODEL}`;
    const cfRes = await fetch(cfUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: 'You are a sovereign AI voice agent operating under AxiomID OpenIdentity.' },
          { role: 'user', content: textPrompt },
        ],
      }),
    });

    if (!cfRes.ok) {
      return NextResponse.json(
        {
          success: false,
          mode: 'cloudflare_workers_ai',
          error: `Cloudflare Workers AI request failed (${cfRes.status})`,
          status: 'ERROR',
        },
        { status: 502 }
      );
    }

    const cfData = await cfRes.json();
    const replyText = cfData.result?.response || 'Voice agent standing by.';

    return NextResponse.json({
      success: true,
      mode: 'cloudflare_workers_ai',
      text: replyText,
      audioUrl: `https://axiomid.app/api/voice/tts?text=${encodeURIComponent(replyText)}&lang=${voiceLang}`,
      status: 'EXECUTED',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected voice endpoint error';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
