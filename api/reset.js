const { redis, auth } = require('./_lib');

// Disabled unless ALLOW_RESET=true is set in Vercel (protects real warehouse data)
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!auth(req, res)) return;
  if (process.env.ALLOW_RESET !== 'true') {
    return res.status(403).json({ error: 'Reset is disabled. Set ALLOW_RESET=true in Vercel to enable it.' });
  }
  try {
    await redis.del('inv:stock', 'inv:tx');
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
