import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockLimit, mockFixedWindow } = vi.hoisted(() => ({
  mockLimit: vi.fn(),
  mockFixedWindow: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('@upstash/redis', () => ({
  Redis: class Redis {},
}));

vi.mock('@upstash/ratelimit', () => ({
  Ratelimit: class Ratelimit {
    static fixedWindow = mockFixedWindow;

    private prefix: string;

    constructor(options: { prefix: string }) {
      this.prefix = options.prefix;
    }

    limit(identifier: string) {
      return mockLimit(this.prefix, identifier);
    }
  },
}));

function createRequest(ip?: string) {
  const headers = new Headers();

  if (ip) {
    headers.set('x-vercel-forwarded-for', ip);
  }

  return new Request('http://localhost/api/analyses', {
    method: 'POST',
    headers,
  });
}

function configureVercel() {
  vi.stubEnv('VERCEL', '1');
  vi.stubEnv('VERCEL_ENV', 'production');
}

describe('checkRateLimit', () => {
  beforeEach(() => {
    vi.resetModules();

    mockLimit.mockReset();
    mockFixedWindow.mockReset();

    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('VERCEL', undefined);
    vi.stubEnv('VERCEL_ENV', undefined);

    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://example.upstash.io');

    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test-token');

    vi.stubEnv('RATE_LIMIT_IP_SECRET', 'test-secret');

    mockLimit.mockResolvedValue({
      success: true,
      reset: Date.now() + 60_000,
    });

    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('uses only the global limit locally and ignores forwarded IP headers', async () => {
    const { checkRateLimit } = await import('./rate-limit');

    const result = await checkRateLimit(createRequest('192.0.2.1'), 'analysis');

    expect(result).toEqual({ allowed: true });

    expect(mockLimit).toHaveBeenCalledTimes(1);

    expect(mockLimit).toHaveBeenCalledWith(
      'resume-jd:test:analysis:global',
      'global',
    );

    expect(mockFixedWindow).toHaveBeenCalledWith(30, '1 h');
  });

  it('checks the hashed visitor identifier before the global limit on Vercel', async () => {
    configureVercel();

    const { checkRateLimit } = await import('./rate-limit');

    const result = await checkRateLimit(createRequest('192.0.2.1'), 'analysis');

    expect(result).toEqual({ allowed: true });

    expect(mockLimit).toHaveBeenCalledTimes(2);

    expect(mockLimit).toHaveBeenNthCalledWith(
      1,
      'resume-jd:production:analysis:visitor',
      expect.stringMatching(/^[a-f0-9]{64}$/),
    );

    expect(mockLimit).toHaveBeenNthCalledWith(
      2,
      'resume-jd:production:analysis:global',
      'global',
    );

    expect(mockFixedWindow).toHaveBeenNthCalledWith(1, 3, '1 h');

    expect(mockFixedWindow).toHaveBeenNthCalledWith(2, 30, '1 h');
  });

  it('rejects a visitor who exceeds the visitor limit', async () => {
    configureVercel();

    mockLimit.mockResolvedValueOnce({
      success: false,
      reset: Date.now() + 60_000,
    });

    const { checkRateLimit } = await import('./rate-limit');

    const result = await checkRateLimit(createRequest('192.0.2.1'), 'analysis');

    expect(result).toMatchObject({
      allowed: false,
      status: 429,
    });

    expect(mockLimit).toHaveBeenCalledTimes(1);
  });

  it('rejects requests exceeding the global limit with Retry-After', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(100_000);

    mockLimit.mockResolvedValueOnce({
      success: false,
      reset: 160_000,
    });

    const { checkRateLimit } = await import('./rate-limit');

    const result = await checkRateLimit(createRequest(), 'analysis');

    expect(result).toEqual({
      allowed: false,
      status: 429,
      retryAfter: 60,
    });
  });

  it('uses separate policies for PDF extraction', async () => {
    configureVercel();

    const { checkRateLimit } = await import('./rate-limit');

    const result = await checkRateLimit(
      createRequest('192.0.2.1'),
      'resume-text',
    );

    expect(result).toEqual({ allowed: true });

    expect(mockFixedWindow).toHaveBeenNthCalledWith(1, 10, '1 h');

    expect(mockFixedWindow).toHaveBeenNthCalledWith(2, 120, '1 h');

    expect(mockLimit).toHaveBeenNthCalledWith(
      1,
      'resume-jd:production:resume-text:visitor',
      expect.stringMatching(/^[a-f0-9]{64}$/),
    );

    expect(mockLimit).toHaveBeenNthCalledWith(
      2,
      'resume-jd:production:resume-text:global',
      'global',
    );
  });

  it('fails closed when the rate limiter times out', async () => {
    mockLimit.mockResolvedValueOnce({
      success: true,
      reason: 'timeout',
      reset: Date.now() + 60_000,
    });

    const { checkRateLimit } = await import('./rate-limit');

    const result = await checkRateLimit(createRequest(), 'analysis');

    expect(result).toEqual({
      allowed: false,
      status: 503,
    });
  });

  it('fails closed when Redis throws an error', async () => {
    mockLimit.mockRejectedValueOnce(new Error('Redis unavailable'));

    const { checkRateLimit } = await import('./rate-limit');

    const result = await checkRateLimit(createRequest(), 'analysis');

    expect(result).toEqual({
      allowed: false,
      status: 503,
    });
  });

  it('rejects requests when Redis credentials are missing', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', undefined);

    const { checkRateLimit } = await import('./rate-limit');

    const result = await checkRateLimit(createRequest(), 'analysis');

    expect(result).toEqual({
      allowed: false,
      status: 503,
    });

    expect(mockLimit).not.toHaveBeenCalled();
  });

  it('rejects Vercel requests when the IP secret is missing', async () => {
    configureVercel();

    vi.stubEnv('RATE_LIMIT_IP_SECRET', undefined);

    const { checkRateLimit } = await import('./rate-limit');

    const result = await checkRateLimit(createRequest('192.0.2.1'), 'analysis');

    expect(result).toEqual({
      allowed: false,
      status: 503,
    });

    expect(mockLimit).not.toHaveBeenCalled();
  });

  it('uses a shared fallback identifier when the trusted IP is missing', async () => {
    configureVercel();

    const { checkRateLimit } = await import('./rate-limit');

    const result = await checkRateLimit(createRequest(), 'analysis');

    expect(result).toEqual({ allowed: true });

    expect(mockLimit).toHaveBeenNthCalledWith(
      1,
      'resume-jd:production:analysis:visitor',
      'unknown',
    );
  });
});
