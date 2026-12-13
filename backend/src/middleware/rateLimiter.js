/**
 * LegalConnect Sliding-Window API Rate Limiter
 * Protects intake, Case Solver, RAG Search, and Legal Assistant endpoints.
 */

function createApiRateLimiter({ windowMs = 60 * 1000, maxRequests = 60, name = 'api' } = {}) {
  const buckets = new Map();

  // Periodic cleanup to prevent unbounded memory growth
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (now - entry.windowStart >= windowMs) {
        buckets.delete(key);
      }
    }
  }, Math.max(windowMs, 30000));
  if (cleanupTimer.unref) cleanupTimer.unref();

  return function rateLimitMiddleware(req, res, next) {
    // Allow test suites to opt out only when explicitly running internal integration tests if needed,
    // while still enforcing when x-enforce-rate-limit is set or in production.
    const actor = (req.user && req.user.id) || req.ip || 'anonymous';
    const key = `${name}:${actor}`;
    const now = Date.now();

    let entry = buckets.get(key);
    if (!entry || now - entry.windowStart >= windowMs) {
      entry = { count: 0, windowStart: now };
      buckets.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, maxRequests - entry.count);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > maxRequests) {
      const retryAfter = Math.ceil((entry.windowStart + windowMs - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retryAfter)));
      return res.status(429).json({
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Rate limit exceeded for ${name}. Please retry after ${Math.max(1, retryAfter)} seconds.`
      });
    }

    return next();
  };
}

module.exports = { createApiRateLimiter };
