const { redis, auth } = require('./_lib');

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });
const tf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
const ds = (t) => fmt.format(t);
const LABEL = { NEW: 'New stock IN', IN: 'New stock IN', RTV: 'RTV stock IN', DISPATCH: 'Dispatch OUT', OUT: 'Dispatch OUT', DAMAGE: 'Damage & scrap OUT', TRANSFER: 'Transfer', ADJUST: 'Adjust' };
const CAT = { NEW: 'n', IN: 'n', RTV: 'r', DISPATCH: 'd', OUT: 'd', DAMAGE: 'x' };
const CAP = 20000; // keeps the response under Vercel's 4.5 MB limit
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function bucket(t, p) {
  const d = ds(t);
  if (p === 'month') return d.slice(0, 7);
  if (p !== 'week') return d;
  const [y, m, day] = d.split('-').map(Number);
  const u = new Date(Date.UTC(y, m - 1, day));
  u.setUTCDate(u.getUTCDate() - ((u.getUTCDay() + 6) % 7));
  return 'Week of ' + u.toISOString().slice(0, 10);
}

// Pure report logic (tx = all movements). Exported for testing.
function build(tx, b) {
  const from = DATE.test(b.from || '') ? b.from : '';
  const to = DATE.test(b.to || '') ? b.to : '';
  const asof = DATE.test(b.asof || '') ? b.asof : ds(Date.now());
  const actL = b.act && b.act !== 'ALL' ? LABEL[b.act] : '';
  const userQ = String(b.user || '').trim().toLowerCase();
  const inRange = (x) => { const d = ds(x.t); return (!from || d >= from) && (!to || d <= to); };
  const pass = (x) => inRange(x) && (!actL || LABEL[x.type] === actL) && (!userQ || String(x.u || '').toLowerCase() === userQ);
  const range = from === to ? from : from + ' to ' + to;
  let title, head, rows;

  if (b.type === 'detail') {
    title = 'Movement detail, ' + range;
    head = ['Date', 'Time', 'User', 'Action', 'SKU', 'Bin', 'Final bin', 'Qty change', 'Balance after', 'Reference'];
    rows = tx.filter(pass).map((x) => [ds(x.t), tf.format(x.t), x.u || '(old data)', LABEL[x.type] || x.type, x.sku, x.bin, x.sku + '-' + x.bin, x.d, x.bal, x.ref || '']);
  } else if (b.type === 'summary') {
    title = 'Movement summary, ' + range;
    head = ['Period', { sku: 'SKU', bin: 'Bin' }[b.g] || 'Final bin', 'Opening', 'New stock IN', 'RTV stock IN', 'Dispatch OUT', 'Damage & scrap OUT', 'Transfer / adjust', 'Closing'];
    const run = {}, map = {};
    tx.forEach((x) => {
      const g = b.g === 'sku' ? x.sku : b.g === 'bin' ? x.bin : x.sku + '-' + x.bin;
      run[g] = (run[g] || 0) + x.d;
      if (!inRange(x)) return;
      const bk = bucket(x.t, b.p), k = bk + '\t' + g;
      const e = map[k] || (map[k] = { b: bk, g, n: 0, r: 0, d: 0, x: 0, o: 0, c: 0 });
      e.c = run[g];
      e[CAT[x.type] || 'o'] += x.d;
    });
    rows = Object.values(map)
      .map((e) => [e.b, e.g, e.c - e.n - e.r - e.d - e.x - e.o, e.n, e.r, -e.d, -e.x, e.o, e.c])
      .sort((a, c) => (a[0] < c[0] ? 1 : a[0] > c[0] ? -1 : a[1] < c[1] ? -1 : 1));
  } else if (b.type === 'stock') {
    title = 'Stock as on ' + asof;
    head = ['SKU', 'Bin', 'Final bin', 'Qty'];
    const m = {};
    tx.forEach((x) => {
      if (ds(x.t) > asof) return;
      const k = x.sku + '||' + x.bin;
      (m[k] = m[k] || { sku: x.sku, bin: x.bin, q: 0 }).q += x.d;
    });
    rows = Object.values(m).filter((e) => e.q !== 0)
      .sort((a, c) => (a.sku + a.bin < c.sku + c.bin ? -1 : 1))
      .map((e) => [e.sku, e.bin, e.sku + '-' + e.bin, e.q]);
  } else {
    title = 'User activity, ' + range;
    head = ['Date', 'User', 'Action', 'Entries', 'Total qty', 'SKUs'];
    const m = {};
    tx.filter(pass).forEach((x) => {
      if (x.type === 'TRANSFER' && x.d > 0) return; // a transfer is counted once (its out leg)
      const date = ds(x.t), u = x.u || '(old data)', a = LABEL[x.type] || x.type, k = date + '\t' + u + '\t' + a;
      const e = m[k] || (m[k] = { date, u, a, n: 0, q: 0, s: new Set() });
      e.n++; e.q += Math.abs(x.d); e.s.add(x.sku);
    });
    rows = Object.values(m)
      .sort((a, c) => (a.date + a.u + a.a < c.date + c.u + c.a ? -1 : 1))
      .map((e) => [e.date, e.u, e.a, e.n, e.q, e.s.size]);
  }
  return { title, head, rows: rows.slice(0, CAP), total: rows.length, truncated: rows.length > CAP };
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!auth(req, res)) return;
  try {
    const raw = await redis.lrange('inv:tx', 0, -1);
    const tx = (raw || []).map((x) => (typeof x === 'string' ? JSON.parse(x) : x)).sort((a, c) => a.t - c.t);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(build(tx, req.body || {}));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
module.exports.build = build;
