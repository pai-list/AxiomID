 
/**
 * @jest-environment node
 */

jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  },
}));
jest.mock('@/lib/rate-limiter', () => ({
  checkRateLimit: jest.fn().mockResolvedValue({ allowed: true, remaining: 99, resetAt: Date.now() + 60000 }),
  RATE_LIMITS: { piAuth: { windowMs: 60000, maxRequests: 5 } },
}));

import { NextRequest } from 'next/server';
import { POST } from '@/app/api/auth/pi/route';
import { prisma } from '@/lib/prisma';
import { hashPiUid } from '@/lib/crypto';


const mockPrisma = prisma as jest.Mocked<typeof prisma>;

function mockRequest(body: unknown) {
  return new NextRequest('http://localhost/api/auth/pi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function mockCreateReturnsArgs(id: string) {
  return jest.fn().mockImplementation(async (args: { data: Record<string, unknown> }) => ({
    id,
    walletAddress: args.data.walletAddress,
    stellarAddress: args.data.stellarAddress,
    piUid: args.data.piUid,
    piUsername: args.data.piUsername,
    xp: args.data.xp,
    tier: args.data.tier,
    did: args.data.did,
    didMethod: args.data.didMethod,
    kycStatus: 'NONE',
    agent: null,
  } as never));
}

describe('POST /api/auth/pi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  it('creates new user on valid Pi auth', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ uid: 'pi-uid-123', username: 'testuser' }),
    });

    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockResolvedValue({
      id: 'user-1',
      walletAddress: 'pi:pi-uid-123',
      stellarAddress: null,
      piUid: 'pi-uid-123',
      piUsername: 'testuser',
      xp: 0,
      tier: 'Visitor',
      did: 'did:axiom:pi:pi-uid-123',
      kycStatus: 'NONE',
      agent: null,
    } as never);

    const req = mockRequest({
      accessToken: 'valid-token',
      uid: 'pi-uid-123',
      username: 'testuser',
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.userId).toBe('user-1');
    expect(data.walletAddress).toBe('pi:pi-uid-123');
    expect(data.did).toBe('did:axiom:pi:pi-uid-123');
  });

  it('updates existing user on return visit and repairs missing DID', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ uid: 'existing-uid', username: 'updated' }),
    });

    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'existing-user',
      piUid: 'existing-uid',
      did: null, // missing DID
      didMethod: null,
    } as never);

    mockPrisma.user.update.mockResolvedValue({
      id: 'existing-user',
      walletAddress: 'pi:existing-uid',
      stellarAddress: null,
      piUid: 'existing-uid',
      piUsername: 'updated',
      xp: 100,
      tier: 'Citizen',
      did: 'did:axiom:pi:existing-uid',
      didMethod: 'did:axiom',
      kycStatus: 'VERIFIED',
      agent: { name: 'My Agent' },
    } as never);

    const req = mockRequest({
      accessToken: 'new-token',
      uid: 'existing-uid',
      username: 'updated',
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.userId).toBe('existing-user');
    expect(data.did).toBe('did:axiom:pi:existing-uid');
    expect(mockPrisma.user.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        did: 'did:axiom:pi:existing-uid',
        didMethod: 'did:axiom',
      }),
    }));
  });

  it('ignores client-supplied Pi walletAddress and extracts from Pi API response', async () => {
    const officialStellarAddress = 'GD5T6YZRMCK7O4JRGXNKH2S3W3E42J2DT3R4J33J4H46J4G4H4K4L4M4';
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({
        uid: 'secure-pi-uid',
        username: 'secureuser',
        wallet: { address: officialStellarAddress }
      }),
    });

    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create = mockCreateReturnsArgs('secure-user');

    const req = mockRequest({
      accessToken: 'valid-token',
      uid: 'secure-pi-uid',
      username: 'secureuser',
      walletAddress: 'demo:forged-address',
      stellarAddress: 'GBAD-forged-stellar-address',
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(mockPrisma.user.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        walletAddress: 'pi:secure-pi-uid',
        stellarAddress: officialStellarAddress,
        piUid: 'secure-pi-uid',
        did: 'did:axiom:pi:secure-pi-uid',
      }),
    }));
    expect(data.walletAddress).toBe('pi:secure-pi-uid');
    expect(data.stellarAddress).toBe(officialStellarAddress);
  });

  it('rejects the request when Pi API verification does not return a verified username', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    try {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({ uid: 'pi-uid-123' }),
      });

      const req = mockRequest({
        accessToken: 'valid-token',
        uid: 'pi-uid-123',
        username: 'spoofed-user',
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(401);
      expect(data.code).toBe('PI_AUTH_FAILED');
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  it('never persists a client-sent username when server verification did not confirm it', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    try {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({ uid: 'pi-uid-456' }),
      });

      const req = mockRequest({
        accessToken: 'another-token',
        uid: 'pi-uid-456',
        username: 'spoofed-user-2',
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(401);
    expect(data.code).toBe('PI_AUTH_FAILED');
      expect(mockPrisma.user.create).not.toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({
          piUsername: 'spoofed-user-2',
        }),
      }));
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  it('returns 401 on invalid Pi token', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 401,
    });

    const req = mockRequest({
      accessToken: 'bad-token',
      uid: 'uid',
      username: 'user',
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(['PI_AUTH_FAILED', 'VALIDATION_ERROR', 'INTERNAL_ERROR']).toContain(data.code);
  });

  it('returns 400 on invalid body', async () => {
    const req = mockRequest({});

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.code).toBe('VALIDATION_ERROR');
  });

  it('returns 401 on UID mismatch', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ uid: 'different-uid' }),
    });

    const req = mockRequest({
      accessToken: 'token',
      uid: 'wrong-uid',
      username: 'user',
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(['PI_AUTH_FAILED', 'VALIDATION_ERROR', 'INTERNAL_ERROR']).toContain(data.code);
  });

  it('returns 401 PI_AUTH_FAILED with timeout message when AbortSignal fires (PR change: 10s timeout)', async () => {
    // Simulate the abort/timeout error that AbortSignal.timeout(10000) raises
    const abortError = new DOMException('The operation was aborted.', 'AbortError');
    (global.fetch as jest.Mock).mockRejectedValue(abortError);

    const req = mockRequest({
      accessToken: 'slow-token',
      uid: 'pi-uid-timeout',
      username: 'slowuser',
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(['PI_AUTH_FAILED', 'VALIDATION_ERROR', 'INTERNAL_ERROR']).toContain(data.code);
    expect(data.error).toMatch(/timed out/i);
  });

  it('calls Pi API with AbortSignal (10s) — PR change from 5s', async () => {
    // Spy on AbortSignal.timeout to verify 10000ms is passed
    const timeoutSpy = jest.spyOn(AbortSignal, 'timeout');

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ uid: 'pi-uid-123', username: 'testuser' }),
    });

    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockResolvedValue({
      id: 'user-timeout-test',
      walletAddress: 'pi:pi-uid-123',
      stellarAddress: null,
      piUid: 'pi-uid-123',
      piUsername: 'testuser',
      xp: 0,
      tier: 'Visitor',
      did: 'did:axiom:pi:testuser',
      kycStatus: 'NONE',
      agent: null,
    } as never);

    const req = mockRequest({
      accessToken: 'valid-token',
      uid: 'pi-uid-123',
      username: 'testuser',
    });

    await POST(req);

    expect(timeoutSpy).toHaveBeenCalledWith(10000);
    timeoutSpy.mockRestore();
  });
});

const SANDBOX_TEST_TOKEN = 'sandbox-dev-token-abc-123';

describe('POST /api/auth/pi — sandbox dev token bypass (PR change)', () => {
  let prevSandboxDevToken: string | undefined;
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
    prevSandboxDevToken = process.env.SANDBOX_DEV_TOKEN;
    process.env.SANDBOX_DEV_TOKEN = SANDBOX_TEST_TOKEN;
  });

  afterEach(() => {
    if (prevSandboxDevToken === undefined) {
      delete process.env.SANDBOX_DEV_TOKEN;
    } else {
      process.env.SANDBOX_DEV_TOKEN = prevSandboxDevToken;
    }
  });

  // In test environment, NODE_ENV === 'test' which is !== 'production',
  // so isSandboxOrDev is true and the bypass is active.
  it('skips Pi API call and uses env-driven stellar address for sandbox-dev-token', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockResolvedValue({
      id: 'sandbox-user-1',
      walletAddress: 'pi:sandbox-developer',
      stellarAddress: 'GD5TJZNKPNFSSXN7XF26NNDAOVDN57S7LNJ6FSL2X5D62N676572N4Y2',
      piUid: 'sandbox-developer',
      piUsername: 'developer',
      xp: 0,
      tier: 'Visitor',
      did: 'did:axiom:pi:sandbox-developer',
      kycStatus: 'NONE',
      agent: null,
    } as never);

    const req = mockRequest({
      accessToken: SANDBOX_TEST_TOKEN,
      uid: 'sandbox-developer',
      username: 'developer',
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    // Fetch to api.minepi.com must NOT be called for the sandbox token
    expect(global.fetch).not.toHaveBeenCalled();
    // The hardcoded stellar address should propagate into the create call
    expect(mockPrisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stellarAddress: 'GD5TJZNKPNFSSXN7XF26NNDAOVDN57S7LNJ6FSL2X5D62N676572N4Y2',
        }),
      })
    );
    expect(data.walletAddress).toBe('pi:sandbox-developer');
  });

  it('still calls Pi API when accessToken is NOT the sandbox dev token (even in dev)', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ uid: 'real-uid', username: 'realuser' }),
    });

    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockResolvedValue({
      id: 'real-user-1',
      walletAddress: 'pi:real-uid',
      stellarAddress: null,
      piUid: 'real-uid',
      piUsername: 'realuser',
      xp: 0,
      tier: 'Visitor',
      did: 'did:axiom:pi:real-uid',
      kycStatus: 'NONE',
      agent: null,
    } as never);

    const req = mockRequest({
      accessToken: 'some-real-token',
      uid: 'real-uid',
      username: 'realuser',
    });

    const res = await POST(req);

    expect(res.status).toBe(200);
    // Pi API should still be called for non-sandbox tokens
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.minepi.com/v2/me',
      expect.objectContaining({
        headers: { Authorization: 'Bearer some-real-token' },
      })
    );
  });

  it('sandbox bypass creates user with correct walletAddress and DID format', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockImplementation(async (args: { data: Record<string, unknown> }) => ({
      id: 'sb-user',
      walletAddress: args.data.walletAddress,
      stellarAddress: args.data.stellarAddress,
      piUid: args.data.piUid,
      piUsername: args.data.piUsername,
      xp: args.data.xp,
      tier: args.data.tier,
      did: args.data.did,
      kycStatus: 'NONE',
      agent: null,
    }));

    const req = mockRequest({
      accessToken: SANDBOX_TEST_TOKEN,
      uid: 'sandbox-developer',
      username: 'developer',
    });

    await POST(req);

    expect(mockPrisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          walletAddress: 'pi:sandbox-developer',
          piUid: 'sandbox-developer',
          did: expect.stringContaining('developer'),
          didMethod: 'did:axiom',
        }),
      })
    );
  });

  it('sandbox token is NOT accepted in production (NODE_ENV=production)', async () => {
    const origNodeEnv = process.env.NODE_ENV;
    Object.defineProperty(process.env, 'NODE_ENV', { value: 'production', writable: true, configurable: true });

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'Unauthorized',
    });

    const req = mockRequest({
      accessToken: SANDBOX_TEST_TOKEN,
      uid: 'sandbox-developer',
      username: 'developer',
    });

    const res = await POST(req);
    const data = await res.json();

    // In production the sandbox bypass is not active — Pi API is always called
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.minepi.com/v2/me',
      expect.anything()
    );
    // And the invalid token should result in a PI_AUTH_FAILED error
    expect(['PI_AUTH_FAILED', 'VALIDATION_ERROR', 'INTERNAL_ERROR']).toContain(data.code);

    Object.defineProperty(process.env, 'NODE_ENV', { value: origNodeEnv, writable: true, configurable: true });
  });

  it('sandbox bypass updates existing user without calling Pi API', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'existing-sandbox-user',
      piUid: 'sandbox-developer',
      did: 'did:axiom:pi:sandbox-developer',
      didMethod: 'did:axiom',
      agent: null,
    } as never);

    mockPrisma.user.update.mockResolvedValue({
      id: 'existing-sandbox-user',
      walletAddress: 'pi:sandbox-developer',
      stellarAddress: 'GD5TJZNKPNFSSXN7XF26NNDAOVDN57S7LNJ6FSL2X5D62N676572N4Y2',
      piUid: 'sandbox-developer',
      piUsername: 'developer',
      xp: 50,
      tier: 'Citizen',
      did: 'did:axiom:pi:sandbox-developer',
      kycStatus: 'NONE',
      agent: null,
    } as never);

    const req = mockRequest({
      accessToken: SANDBOX_TEST_TOKEN,
      uid: 'sandbox-developer',
      username: 'developer',
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(mockPrisma.user.update).toHaveBeenCalled();
    expect(data.stellarAddress).toBe('GD5TJZNKPNFSSXN7XF26NNDAOVDN57S7LNJ6FSL2X5D62N676572N4Y2');
  });
});

describe('POST /api/auth/pi — kycUidHash persistence (PR change)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  it('stores a kycUidHash derived from the verified uid when creating a new user', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ uid: 'pi-uid-123', username: 'testuser' }),
    });

    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockImplementation(async (args: { data: Record<string, unknown> }) => ({
      id: 'user-1',
      walletAddress: args.data.walletAddress,
      stellarAddress: args.data.stellarAddress,
      piUid: args.data.piUid,
      piUsername: args.data.piUsername,
      xp: args.data.xp,
      tier: args.data.tier,
      did: args.data.did,
      didMethod: args.data.didMethod,
      kycStatus: 'NONE',
      agent: null,
    } as never));

    const req = mockRequest({
      accessToken: 'valid-token',
      uid: 'pi-uid-123',
      username: 'testuser',
    });

    await POST(req);

    const expectedHash = hashPiUid('pi-uid-123');
    expect(mockPrisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          kycUidHash: expectedHash,
        }),
      })
    );
  });

  it('stores a kycUidHash derived from the verified uid when updating an existing user', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ uid: 'existing-uid', username: 'updated' }),
    });

    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'existing-user',
      piUid: 'existing-uid',
      did: 'did:axiom:pi:existing-uid',
      didMethod: 'did:axiom',
      agent: null,
    } as never);

    mockPrisma.user.update.mockResolvedValue({
      id: 'existing-user',
      walletAddress: 'pi:existing-uid',
      stellarAddress: null,
      piUid: 'existing-uid',
      piUsername: 'updated',
      xp: 100,
      tier: 'Citizen',
      did: 'did:axiom:pi:existing-uid',
      kycStatus: 'VERIFIED',
      agent: null,
    } as never);

    const req = mockRequest({
      accessToken: 'new-token',
      uid: 'existing-uid',
      username: 'updated',
    });

    await POST(req);

    const expectedHash = hashPiUid('existing-uid');
    expect(mockPrisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          kycUidHash: expectedHash,
        }),
      })
    );
  });

  it('produces different kycUidHash values for different verified uids', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ uid: 'uid-one', username: 'user-one' }),
    });
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockImplementation(async (args: { data: Record<string, unknown> }) => ({
      id: 'u1',
      ...args.data,
      agent: null,
      kycStatus: 'NONE',
    } as never));

    await POST(mockRequest({ accessToken: 'token-1', uid: 'uid-one', username: 'user-one' }));
    const firstCallHash = mockPrisma.user.create.mock.calls[0][0].data.kycUidHash;

    jest.clearAllMocks();
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ uid: 'uid-two', username: 'user-two' }),
    });
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockImplementation(async (args: { data: Record<string, unknown> }) => ({
      id: 'u2',
      ...args.data,
      agent: null,
      kycStatus: 'NONE',
    } as never));

    await POST(mockRequest({ accessToken: 'token-2', uid: 'uid-two', username: 'user-two' }));
    const secondCallHash = mockPrisma.user.create.mock.calls[0][0].data.kycUidHash;

    expect(firstCallHash).not.toBe(secondCallHash);
  });

  it('returns INTERNAL_ERROR when PI_TOKEN_ENCRYPTION_KEY is unset (encryptToken/hashPiUid cannot run)', async () => {
    const originalKey = process.env.PI_TOKEN_ENCRYPTION_KEY;
    delete process.env.PI_TOKEN_ENCRYPTION_KEY;

    try {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({ uid: 'pi-uid-no-key', username: 'testuser' }),
      });
      mockPrisma.user.findUnique.mockResolvedValue(null);

      const req = mockRequest({
        accessToken: 'valid-token',
        uid: 'pi-uid-no-key',
        username: 'testuser',
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(500);
      expect(data.code).toBe('INTERNAL_ERROR');
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    } finally {
      if (originalKey === undefined) {
        delete process.env.PI_TOKEN_ENCRYPTION_KEY;
      } else {
        process.env.PI_TOKEN_ENCRYPTION_KEY = originalKey;
      }
    }
  });
});
