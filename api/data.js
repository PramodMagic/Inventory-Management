const { redis, auth, userNames } = require('./_lib');

// Light endpoint: current stock plus the last 50 movements. Heavy reports are built in api/report.js
module.exports = async (req, res) => {
  const user = auth(req, res);
  if (!user) return;
  try {
    const [stock, recent] = await Promise.all([
      redis.hgetall('inv:stock'),
      redis.lrange('inv:tx', -50, -1),
    ]);
    const rows = Object.entries(stock || {}).map(([k, v]) => {
      const i = k.indexOf('||');
      return { sku: k.slice(0, i), bin: k.slice(i + 2), qty: Number(v) };
    });
    const list = (recent || []).map((x) => (typeof x === 'string' ? JSON.parse(x) : x));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ stock: rows, recent: list, user, users: userNames() });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
