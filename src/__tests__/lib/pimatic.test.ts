import {
  pimaticApprovePayment,
  pimaticCompletePayment,
  pimaticGetPayment,
  sanitizePiApiKey,
  PimaticApiError,
} from "@/lib/pimatic";

describe("Pimatic idempotent payment handshake", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("retries transient 503 responses and skips /approve when already developer_approved", async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          identifier: "pay-1",
          user_uid: "uid-1",
          amount: 10,
          status: { developer_approved: true },
        }),
      });
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await pimaticApprovePayment({
      paymentId: "pay-1",
      apiKey: "pi-key",
      expectedPiUid: "uid-1",
      maxRetries: 2,
    });

    expect(result.alreadyApproved).toBe(true);
    expect(result.paymentData.amount).toBe(10);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("rejects mismatched Pi UID with 403 PimaticApiError", async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        identifier: "pay-2",
        user_uid: "attacker-uid",
        amount: 5,
      }),
    }) as unknown as typeof fetch;

    await expect(
      pimaticApprovePayment({
        paymentId: "pay-2",
        apiKey: "pi-key",
        expectedPiUid: "victim-uid",
      }),
    ).rejects.toMatchObject({ status: 403, name: "PimaticApiError" });
  });

  it("treats already-completed Pi payment as idempotent success on 400 race", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ error: "already_completed" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          identifier: "pay-3",
          user_uid: "uid-1",
          amount: 5,
          status: { developer_completed: true },
        }),
      }) as unknown as typeof fetch;

    const res = await pimaticCompletePayment({
      paymentId: "pay-3",
      txid: "tx-abc",
      apiKey: "pi-key",
    });

    expect(res.alreadyCompleted).toBe(true);
    expect(PimaticApiError).toBeDefined();
  });

  it("rejects unsafe paymentId characters to prevent SSRF/path traversal", async () => {
    await expect(
      pimaticApprovePayment({
        paymentId: "../../admin",
        apiKey: "pi-key",
        expectedPiUid: "uid-1",
      }),
    ).rejects.toMatchObject({ status: 400, name: "PimaticApiError" });
  });

  it("sanitizes whitespace, wrapping quotes, newlines, and duplicate Key prefix", () => {
    expect(sanitizePiApiKey('  "Key abc123\\r\\n"  '.replace("\\r\\n", "\r\n"))).toBe("abc123");
    expect(sanitizePiApiKey("key my-secret-token\n")).toBe("my-secret-token");
    expect(sanitizePiApiKey("  plain-key  ")).toBe("plain-key");
  });

  it("sends sanitized Authorization header and surfaces error status on non-JSON failure", async () => {
    const fetchMock = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 502,
      text: async () => "<html>Bad Gateway</html>",
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(pimaticGetPayment("pay-99", "Key abc123\n")).rejects.toMatchObject({
      status: 502,
      name: "PimaticApiError",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.minepi.com/v2/payments/pay-99",
      expect.objectContaining({
        headers: { Authorization: "Key abc123" },
      }),
    );
  });
});
