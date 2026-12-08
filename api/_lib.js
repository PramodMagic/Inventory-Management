const { Redis } = require('@upstash/redis');

// Works with a manual Upstash setup (UPSTASH_REDIS_REST_*) and with the Vercel integration (KV_REST_API_*)
const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
});

// Optional shared password: set APP_PASSWORD in Vercel to protect the data
function auth(req, res) {
  const pw = process.env.APP_PASSWORD;
  if (pw && req.headers['x-app-password'] !== pw) {
    res.status(401).json({ error: 'Wrong password' });
    return false;
  }
  return true;
}

module.exports = { redis, auth };
