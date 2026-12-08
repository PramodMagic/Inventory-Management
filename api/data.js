const { redis, auth } = require('./_lib');

module.exports = async (req, res) => {
  if (!auth(req, res)) return;
  try {
    const [stock, tx] = await Promise.all([
      redis.hgetall('inv:stock'),
      redis.lrange('inv:tx', 0, -1),
    ]);
    const rows = Object.entries(stock || {}).map(([k, v]) => {
      const i = k.indexOf('||');
      return { sku: k.slice(0, i), bin: k.slice(i + 2), qty: Number(v) };
    });
    const list = (tx || []).map((x) => (typeof x === 'string' ? JSON.parse(x) : x));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ stock: rows, tx: list });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
