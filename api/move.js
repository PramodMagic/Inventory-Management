const { redis, auth } = require('./_lib');

// One movement = 1 leg (in/out/adjust) or 2 legs (transfer). Runs atomically inside Redis:
// stock can never go below zero, even when many people post at the same time.
const SCRIPT = [
  "local f1,d1,j1,f2,d2,j2=ARGV[1],tonumber(ARGV[2]),ARGV[3],ARGV[4],tonumber(ARGV[5]),ARGV[6]",
  "local c1=tonumber(redis.call('HGET',KEYS[1],f1) or '0')",
  "if c1+d1<0 then return {0,c1} end",
  "local n1=c1+d1",
  "redis.call('HSET',KEYS[1],f1,n1)",
  "local t=cjson.decode(j1); t.bal=n1; redis.call('RPUSH',KEYS[2],cjson.encode(t))",
  "if f2~='' then",
  "  local c2=tonumber(redis.call('HGET',KEYS[1],f2) or '0')",
  "  local n2=c2+d2",
  "  redis.call('HSET',KEYS[1],f2,n2)",
  "  local t2=cjson.decode(j2); t2.bal=n2; redis.call('RPUSH',KEYS[2],cjson.encode(t2))",
  "end",
  "return {1,n1}",
].join('\n');

const TYPES = ['NEW', 'RTV', 'DISPATCH', 'DAMAGE', 'TRANSFER', 'ADJUST', 'IN', 'OUT'];

function clean(x, u) {
  if (
    !x || typeof x.sku !== 'string' || typeof x.bin !== 'string' || !x.sku || !x.bin ||
    x.sku.includes('||') || x.bin.includes('||') ||
    !Number.isInteger(x.d) || !Number.isFinite(x.t) || !TYPES.includes(x.type)
  ) throw new Error('Invalid movement');
  return { t: x.t, sku: x.sku.slice(0, 60), bin: x.bin.slice(0, 60), type: x.type, d: x.d, ref: String(x.ref || '').slice(0, 100), u: u };
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const user = auth(req, res);
  if (!user) return;
  try {
    const moves = req.body && req.body.moves;
    if (!Array.isArray(moves) || moves.length < 1 || moves.length > 500) {
      return res.status(400).json({ error: 'Send 1 to 500 movements' });
    }
    const p = redis.pipeline();
    for (const m of moves) {
      if (!Array.isArray(m) || m.length < 1 || m.length > 2) throw new Error('Invalid movement');
      const a = clean(m[0], user);
      const b = m[1] ? clean(m[1], user) : null;
      if (b && !(a.d < 0 && b.d === -a.d)) throw new Error('Invalid transfer');
      p.eval(
        SCRIPT,
        ['inv:stock', 'inv:tx'],
        [a.sku + '||' + a.bin, String(a.d), JSON.stringify(a), b ? b.sku + '||' + b.bin : '', b ? String(b.d) : '0', b ? JSON.stringify(b) : '']
      );
    }
    const out = await p.exec();
    res.status(200).json({ res: out });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
