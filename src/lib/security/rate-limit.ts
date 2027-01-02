import 'server-only';

import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';

import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';

type Endpoint = 'analysis' | 'resume-text';

type RateLimitDecision =
  | { allowed: true }
  | { allowed: false; status: 429; retryAfter: number }
  | { allowed: false; status: 503 };

const policies = {
  analysis: {
    visitor: 3,
    global: 30,
  },
  'resume-text': {
    visitor: 10,
    global: 120,
  },
} as const;

let redis: Redis | undefined;

const limiters = new Map<string, Ratelimit>();

function getRedis() {
  if (!redis) {
    const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
    const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

    if (!url || !token) {
      throw new Error('Redis credentials are missing.');
    }

    redis = new Redis({ url, token });
  }

  return redis;
}

function getLimiter(endpoint: Endpoint, scope: 'visitor' | 'global') {
  const environment = process.env.VERCEL_ENV ?? process.env.NODE_ENV;

  const prefix = `resume-jd:${environment}:${endpoint}:${scope}`;
  const existing = limiters.get(prefix);

  if (existing) {
    return existing;
  }

  const limiter = new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.fixedWindow(policies[endpoint][scope], '1 h'),
    prefix,
    analytics: false,
    timeout: 1000,
  });

  limiters.set(prefix, limiter);

  return limiter;
}

function getVisitorId(request: Request): string | null {
  if (process.env.VERCEL !== '1') {
    return null;
  }

  const secret = process.env.RATE_LIMIT_IP_SECRET?.trim();

  if (!secret) {
    throw new Error('Rate limit IP secret is missing.');
  }

  const ip = request.headers.get('x-vercel-forwarded-for')?.trim();

  if (!ip || isIP(ip) === 0) {
    return 'unknown';
  }

  return createHmac('sha256', secret).update(ip).digest('hex');
}

async function checkLimit(
  limiter: Ratelimit,
  identifier: string,
): Promise<RateLimitDecision> {
  const result = await limiter.limit(identifier);

  if (result.reason === 'timeout') {
    return {
      allowed: false,
      status: 503,
    };
  }

  if (!result.success) {
    return {
      allowed: false,
      status: 429,
      retryAfter: Math.max(1, Math.ceil((result.reset - Date.now()) / 1000)),
    };
  }

  return { allowed: true };
}

export async function checkRateLimit(
  request: Request,
  endpoint: Endpoint,
): Promise<RateLimitDecision> {
  try {
    const visitorId = getVisitorId(request);

    if (visitorId !== null) {
      const visitorResult = await checkLimit(
        getLimiter(endpoint, 'visitor'),
        visitorId,
      );

      if (!visitorResult.allowed) {
        return visitorResult;
      }
    }

    return await checkLimit(getLimiter(endpoint, 'global'), 'global');
  } catch {
    console.error('[RateLimit] Check failed.', {
      endpoint,
    });

    return {
      allowed: false,
      status: 503,
    };
  }
}
