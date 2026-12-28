import { createHash, timingSafeEqual } from "node:crypto";

/** Compare fixed-length digests, avoiding plaintext comparisons. */
export function validAccessCode(value, configured) {
  if (typeof value !== "string" || typeof configured !== "string") return false;
  if (configured.length < 16 || configured.length > 128 || value.length > 128)
    return false;
  const digest = (text) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(value), digest(configured));
}

/** Instance-local abuse controls. They are supplementary, not global quotas. */
export function makeLimiter({
  windowMs = 60_000,
  limit = 6,
  maxKeys = 1024,
  now = Date.now,
} = {}) {
  const buckets = new Map();
  return (key) => {
    const t = now();
    for (const [id, bucket] of buckets)
      if (bucket.expires <= t) buckets.delete(id);
    let bucket = buckets.get(key);
    if (!bucket) {
      if (buckets.size >= maxKeys) return false;
      bucket = { count: 0, expires: t + windowMs };
      buckets.set(key, bucket);
    }
    if (bucket.count >= limit) return false;
    bucket.count++;
    return true;
  };
}

/** Time-bounded demo access. Future expiry must be explicitly configured in UTC. */
export function validDemoWindow(expiry, now) {
  const maxWindow = 14 * 24 * 60 * 60 * 1000;
  if (
    typeof expiry !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(expiry)
  )
    return false;
  const timestamp = Date.parse(expiry);
  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().replace(".000Z", "Z") !== expiry
  )
    return false;
  return timestamp > now && timestamp <= now + maxWindow;
}
